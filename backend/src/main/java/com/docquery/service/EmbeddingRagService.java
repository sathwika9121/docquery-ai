package com.docquery.service;

import com.docquery.model.Document;
import com.docquery.model.DocumentChunk;
import com.docquery.repo.DocumentChunkRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class EmbeddingRagService {
    @Value("${app.openai.api-key:}")
    private String apiKey;

    @Value("${app.openai.model:gpt-4o-mini}")
    private String chatModel;

    @Value("${app.openai.embedding-model:text-embedding-3-small}")
    private String embeddingModel;

    private final DocumentChunkRepository chunkRepository;
    private final ObjectMapper mapper = new ObjectMapper();
    private final RestClient restClient = RestClient.create();

    private static final int VECTOR_DIM = 256;

    private static final Set<String> STOP_WORDS = Set.of(
            "what", "when", "where", "which", "who", "whom", "whose", "why", "how",
            "is", "are", "was", "were", "am", "be", "been", "being",
            "the", "a", "an", "and", "or", "but", "if", "then", "else",
            "of", "at", "by", "for", "with", "about", "against", "between",
            "into", "through", "during", "before", "after", "above", "below",
            "to", "from", "up", "down", "in", "out", "on", "off", "over", "under",
            "this", "that", "these", "those", "it", "its", "they", "them", "their",
            "can", "could", "will", "would", "shall", "should", "may", "might", "must",
            "do", "does", "did", "have", "has", "had", "tell", "me", "give", "show", "please",
            "doc", "document", "file", "txt", "pdf", "docx", "english", "telugu", "explain", "explin"
    );

    public record RetrievedSource(Long documentId, String documentName, int chunkIndex, String excerpt, double similarity) {}
    public record RagAnswer(String answer, List<RetrievedSource> sources) {}

    public EmbeddingRagService(DocumentChunkRepository chunkRepository) {
        this.chunkRepository = chunkRepository;
    }

    public List<String> chunkText(String rawText) {
        String cleaned = rawText == null ? "" : rawText.replaceAll("\\r\\n?", "\n").replaceAll("[ \\t]+", " ").trim();
        if (cleaned.isEmpty()) return List.of();

        int chunkSize = 850;
        int overlap = 150;
        List<String> chunks = new ArrayList<>();
        int start = 0;
        while (start < cleaned.length()) {
            int end = Math.min(cleaned.length(), start + chunkSize);
            if (end < cleaned.length()) {
                int lastSpace = cleaned.lastIndexOf(' ', end);
                if (lastSpace > start + 200) {
                    end = lastSpace;
                }
            }
            String piece = cleaned.substring(start, end).trim();
            if (!piece.isEmpty()) {
                chunks.add(piece);
            }
            if (end >= cleaned.length()) break;
            start = Math.max(start + 1, end - overlap);
        }
        return chunks;
    }

    public void indexDocument(Document doc) {
        chunkRepository.deleteByDocumentId(doc.getId());
        List<String> pieces = chunkText(doc.getExtractedText());
        List<DocumentChunk> entities = new ArrayList<>();
        for (int i = 0; i < pieces.size(); i++) {
            String piece = pieces.get(i);
            double[] vec = embedText(piece);
            DocumentChunk chunk = new DocumentChunk();
            chunk.setDocumentId(doc.getId());
            chunk.setChunkIndex(i);
            chunk.setContent(piece);
            chunk.setEmbeddingJson(serializeVector(vec));
            chunk.setTokenEstimate(Math.max(1, piece.length() / 4));
            entities.add(chunk);
        }
        chunkRepository.saveAll(entities);
        doc.setChunkCount(entities.size());
    }

    public void removeDocumentVectors(Long documentId) {
        chunkRepository.deleteByDocumentId(documentId);
    }

    public double[] embedText(String text) {
        if (apiKey != null && !apiKey.isBlank()) {
            try {
                Map<String, Object> req = Map.of(
                        "model", embeddingModel,
                        "input", text.length() > 6000 ? text.substring(0, 6000) : text
                );
                Map<?, ?> res = restClient.post()
                        .uri("https://api.openai.com/v1/embeddings")
                        .header("Authorization", "Bearer " + apiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(req)
                        .retrieve()
                        .body(Map.class);
                if (res != null && res.get("data") instanceof List<?> dataList && !dataList.isEmpty()) {
                    Map<?, ?> first = (Map<?, ?>) dataList.get(0);
                    List<?> emb = (List<?>) first.get("embedding");
                    double[] arr = new double[emb.size()];
                    for (int i = 0; i < emb.size(); i++) {
                        arr[i] = ((Number) emb.get(i)).doubleValue();
                    }
                    return arr;
                }
            } catch (Exception ignored) {
            }
        }
        return localDenseSemanticEmbedding(text);
    }

    private double[] localDenseSemanticEmbedding(String text) {
        double[] vec = new double[VECTOR_DIM];
        if (text == null || text.isBlank()) return vec;
        String norm = text.toLowerCase().replaceAll("[^\\p{L}\\p{N}\\s]", " ").replaceAll("\\s+", " ").trim();
        String[] tokens = norm.split(" ");
        for (String tok : tokens) {
            if (tok.length() < 2) continue;
            addFeature(vec, "w:" + tok, 1.5);
            for (int i = 0; i <= tok.length() - 3; i++) {
                addFeature(vec, "g:" + tok.substring(i, i + 3), 0.6);
            }
        }
        for (int i = 0; i < tokens.length - 1; i++) {
            addFeature(vec, "b:" + tokens[i] + "_" + tokens[i + 1], 1.2);
        }
        double normVal = 0.0;
        for (double v : vec) normVal += v * v;
        normVal = Math.sqrt(normVal);
        if (normVal > 0) {
            for (int i = 0; i < vec.length; i++) vec[i] /= normVal;
        }
        return vec;
    }

    private void addFeature(double[] vec, String feature, double weight) {
        int h = feature.hashCode();
        int idx = Math.floorMod(h, VECTOR_DIM);
        double sign = ((h >>> 31) == 0) ? 1.0 : -1.0;
        vec[idx] += sign * weight;
    }

    private String serializeVector(double[] vec) {
        try {
            return mapper.writeValueAsString(vec);
        } catch (Exception e) {
            return "[]";
        }
    }

    private double[] deserializeVector(String json) {
        try {
            return mapper.readValue(json, new TypeReference<double[]>() {});
        } catch (Exception e) {
            return new double[0];
        }
    }

    private double cosineSimilarity(double[] a, double[] b) {
        if (a.length == 0 || b.length == 0 || a.length != b.length) return 0.0;
        double dot = 0.0, na = 0.0, nb = 0.0;
        for (int i = 0; i < a.length; i++) {
            dot += a[i] * b[i];
            na += a[i] * a[i];
            nb += b[i] * b[i];
        }
        double denom = Math.sqrt(na) * Math.sqrt(nb);
        return denom == 0.0 ? 0.0 : dot / denom;
    }

    private String resolveEffectiveLanguage(String question, String fallbackLang) {
        if (question != null) {
            String lower = question.toLowerCase(Locale.ROOT);
            if (lower.contains("in english") || lower.contains("english lo") || lower.contains("in eng")) {
                return "English";
            }
            if (lower.contains("in telugu") || lower.contains("telugu lo") || lower.contains("telugu chye") || lower.contains("తెలుగులో")) {
                return "Telugu";
            }
        }
        return (fallbackLang == null || fallbackLang.isBlank()) ? "English" : fallbackLang.trim();
    }

    private Set<String> extractContentKeywords(String text) {
        if (text == null || text.isBlank()) return Set.of();
        String norm = text.toLowerCase(Locale.ROOT)
                .replaceAll("[^\\p{L}\\p{N}\\s]", " ")
                .replaceAll("\\s+", " ")
                .trim();
        Set<String> keywords = new LinkedHashSet<>();
        for (String tok : norm.split(" ")) {
            if (tok.length() >= 3 && !STOP_WORDS.contains(tok)) {
                keywords.add(tok);
            }
        }
        return keywords;
    }

    private boolean isSummaryOrOverviewRequest(String q) {
        if (q == null) return false;
        String lower = q.toLowerCase(Locale.ROOT);
        return lower.contains("summar") || lower.contains("explain") || lower.contains("explin")
                || lower.contains("overview") || lower.contains("key points")
                || lower.contains("what is in") || lower.contains("about this doc") || lower.contains("about the doc")
                || lower.contains("about this document") || lower.contains("about the document")
                || lower.contains("tell me about") || lower.contains("describe this")
                || lower.contains("in english") || lower.contains("in telugu")
                || lower.contains("సారాంశం") || lower.contains("వివరించండి") || lower.contains("డాక్యుమెంట్ గురించి");
    }

    private boolean isPoliteGreetingOrSmallTalk(String q) {
        if (q == null) return false;
        String clean = q.toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}\\s]", " ").replaceAll("\\s+", " ").trim();
        if (clean.isEmpty()) return false;
        if (clean.equals("hi") || clean.startsWith("hi ") || clean.matches("^hi+$")
                || clean.equals("hey") || clean.startsWith("hey ") || clean.matches("^hey+$")
                || clean.equals("hello") || clean.startsWith("hello ") || clean.matches("^hello+$")
                || clean.equals("helo") || clean.startsWith("helo ")
                || clean.contains("namaskaram") || clean.contains("namaste")
                || clean.contains("హాయ్") || clean.contains("నమస్కారం")
                || clean.contains("good morning") || clean.contains("good afternoon")
                || clean.contains("good evening") || clean.contains("good night")
                || clean.contains("how are you") || clean.contains("ela unnav")
                || clean.contains("ela unnar") || clean.contains("em chestunnav")
                || clean.contains("thank you") || clean.equals("thanks")) {
            return true;
        }
        return false;
    }

    private String politeReply(String question, String effectiveLang) {
        boolean isTelugu = "telugu".equalsIgnoreCase(effectiveLang) || "te".equalsIgnoreCase(effectiveLang);
        if (isTelugu) {
            String lower = question.toLowerCase(Locale.ROOT);
            if (lower.contains("ela") || lower.contains("how are")) {
                return "నమస్కారం! 😊 నేను చాలా బాగున్నాను. మీకు ఎలా సహాయం చేయగలను? మీరు అప్‌లోడ్ చేసిన డాక్యుమెంట్ గురించి ఏదైనా ప్రశ్న అడగండి.";
            }
            if (lower.contains("thank")) {
                return "చాలా సంతోషం! 😊 మీకు ఇంకా ఏదైనా సహాయం కావాలంటే తప్పకుండా అడగండి.";
            }
            return "నమస్కారం! 😊 నేను మీకు ఎలా సహాయం చేయగలను? మీరు అప్‌లోడ్ చేసిన డాక్యుమెంట్ ఆధారంగా మాత్రమే సమాధానం ఇస్తాను.";
        }
        return "Hello! 😊 How can I help you today? I will answer strictly based on your uploaded document.";
    }

    public RagAnswer queryAuthorizedDocuments(String question, List<Document> authorizedDocs, String responseLanguage) {
        String effectiveLang = resolveEffectiveLanguage(question, responseLanguage);
        if (isPoliteGreetingOrSmallTalk(question)) {
            return new RagAnswer(politeReply(question, effectiveLang), List.of());
        }

        if (authorizedDocs.isEmpty()) {
            return new RagAnswer(
                    localizedNotFound(effectiveLang, "Please upload a document first. I can only answer questions from your uploaded document."),
                    List.of()
            );
        }

        Map<Long, Document> docMap = authorizedDocs.stream()
                .collect(Collectors.toMap(Document::getId, d -> d, (a, b) -> a));
        List<Long> docIds = new ArrayList<>(docMap.keySet());
        List<DocumentChunk> chunks = chunkRepository.findByDocumentIdIn(docIds);

        Set<String> queryKeywords = extractContentKeywords(question);
        boolean isSummary = isSummaryOrOverviewRequest(question);

        double[] qVec = embedText(question);
        List<RetrievedSource> scored = new ArrayList<>();

        for (DocumentChunk chunk : chunks) {
            Document d = docMap.get(chunk.getDocumentId());
            if (d == null) continue;
            double[] cVec = deserializeVector(chunk.getEmbeddingJson());
            double sim = cosineSimilarity(qVec, cVec);

            if (isSummary) {
                scored.add(new RetrievedSource(d.getId(), d.getOriginalName(), chunk.getChunkIndex(), chunk.getContent(), Math.max(sim, 0.50)));
                continue;
            }

            String chunkLower = chunk.getContent().toLowerCase(Locale.ROOT);
            int keywordMatches = 0;
            for (String kw : queryKeywords) {
                if (chunkLower.contains(kw)) {
                    keywordMatches++;
                }
            }

            if (keywordMatches >= 1 && sim > 0.08) {
                double boostedSim = Math.min(0.99, sim + (keywordMatches * 0.12));
                scored.add(new RetrievedSource(d.getId(), d.getOriginalName(), chunk.getChunkIndex(), chunk.getContent(), boostedSim));
            } else if (sim >= 0.36) {
                scored.add(new RetrievedSource(d.getId(), d.getOriginalName(), chunk.getChunkIndex(), chunk.getContent(), sim));
            }
        }

        scored.sort(Comparator.comparingDouble(RetrievedSource::similarity).reversed());
        List<RetrievedSource> topSources = scored.stream().limit(3).toList();

        if (topSources.isEmpty()) {
            return new RagAnswer(
                    localizedNotFound(effectiveLang, "This topic is not in your uploaded document. Please ask only about content present in your uploaded document."),
                    List.of()
            );
        }

        String context = topSources.stream()
                .map(s -> "[Source: " + s.documentName() + " | Chunk #" + (s.chunkIndex() + 1) + "]\n" + s.excerpt())
                .collect(Collectors.joining("\n\n---\n\n"));

        String answer = (apiKey != null && !apiKey.isBlank())
                ? generateWithOpenAI(question, context, effectiveLang)
                : generateSynthesizedLocalAnswer(question, topSources, effectiveLang);

        return new RagAnswer(answer, topSources);
    }

    @SuppressWarnings("unchecked")
    private String generateWithOpenAI(String question, String context, String responseLanguage) {
        try {
            String systemPrompt = "You are DocQuery AI. Answer ONLY using the provided uploaded document excerpts. " +
                    "Do NOT answer anything outside the uploaded document. If not found in the document, clearly say it is not in the uploaded document. " +
                    "Respond completely in " + responseLanguage + ".";

            Map<String, Object> body = Map.of(
                    "model", chatModel,
                    "temperature", 0.1,
                    "messages", List.of(
                            Map.of("role", "system", "content", systemPrompt),
                            Map.of("role", "user", "content", "Question: " + question + "\n\nUploaded Document Context:\n" + context)
                    )
            );

            Map<?, ?> response = restClient.post()
                    .uri("https://api.openai.com/v1/chat/completions")
                    .header("Authorization", "Bearer " + apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(Map.class);

            if (response != null && response.get("choices") instanceof List<?> choices && !choices.isEmpty()) {
                Map<String, Object> first = (Map<String, Object>) choices.get(0);
                Map<String, Object> msg = (Map<String, Object>) first.get("message");
                if (msg != null && msg.get("content") != null) {
                    return String.valueOf(msg.get("content"));
                }
            }
        } catch (Exception ignored) {}
        return generateSynthesizedLocalAnswer(question, List.of(), responseLanguage);
    }

    private String generateSynthesizedLocalAnswer(String question, List<RetrievedSource> sources, String responseLanguage) {
        if (sources == null || sources.isEmpty()) {
            return localizedNotFound(responseLanguage, "This topic is not in your uploaded document.");
        }
        String lang = (responseLanguage == null || responseLanguage.isBlank()) ? "English" : responseLanguage.trim();
        String targetCode = languageToIsoCode(lang);

        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < sources.size(); i++) {
            RetrievedSource s = sources.get(i);
            String cleaned = sanitizeExcerptForAnswer(s.excerpt());
            if (cleaned.length() > 450) {
                cleaned = cleaned.substring(0, 450);
            }
            boolean srcHasTelugu = containsTeluguScript(cleaned);
            String renderedText = cleaned;

            if ("en".equals(targetCode) && srcHasTelugu) {
                renderedText = translateFullTextBySegments(cleaned, "en", "te");
            } else if ("te".equals(targetCode) && !srcHasTelugu) {
                renderedText = translateFullTextBySegments(cleaned, "te", "en");
            } else if (!"en".equals(targetCode) && !"te".equals(targetCode)) {
                renderedText = translateFullTextBySegments(cleaned, targetCode, srcHasTelugu ? "te" : "en");
            }

            if ("en".equals(targetCode)) {
                sb.append(i + 1).append(". **").append(s.documentName()).append("**: ")
                  .append(renderedText).append("\n\n");
            } else {
                sb.append(i + 1).append(". ").append(renderedText).append("\n\n");
            }
        }
        return sb.toString().trim();
    }

    private boolean containsTeluguScript(String text) {
        if (text == null) return false;
        int teluguChars = 0;
        for (int i = 0; i < text.length(); i++) {
            char ch = text.charAt(i);
            if (ch >= '\u0C00' && ch <= '\u0C7F') {
                teluguChars++;
            }
        }
        return teluguChars >= 8;
    }

    private String sanitizeExcerptForAnswer(String raw) {
        if (raw == null) return "";
        return raw
                .replace("\\r\\n", " ")
                .replace("\\n", " ")
                .replaceAll("#+", " ")
                .replaceAll("\\*\\*", "")
                .replaceAll("\\s+", " ")
                .trim();
    }

    private String translateFullTextBySegments(String text, String targetCode, String sourceCode) {
        if (text == null || text.isBlank()) return "";
        List<String> parts = splitIntoTranslationSegments(text, 220);
        List<String> translatedParts = new ArrayList<>();
        for (String part : parts) {
            String p = part.trim();
            if (p.isEmpty()) continue;
            String tr = translateSingleSegment(p, targetCode, sourceCode);
            translatedParts.add(tr);
        }
        return String.join(" ", translatedParts).trim();
    }

    private List<String> splitIntoTranslationSegments(String text, int maxLen) {
        List<String> chunks = new ArrayList<>();
        String[] sentences = text.split("(?<=[.!?])\\s+|\\s+-\\s+");
        StringBuilder current = new StringBuilder();
        for (String seg : sentences) {
            String s = seg.trim();
            if (s.isEmpty()) continue;
            if (s.length() > maxLen) {
                if (current.length() > 0) {
                    chunks.add(current.toString().trim());
                    current.setLength(0);
                }
                for (int i = 0; i < s.length(); i += maxLen) {
                    chunks.add(s.substring(i, Math.min(s.length(), i + maxLen)).trim());
                }
            } else if (current.length() + s.length() + 1 > maxLen) {
                chunks.add(current.toString().trim());
                current.setLength(0);
                current.append(s);
            } else {
                if (current.length() > 0) current.append(" ");
                current.append(s);
            }
        }
        if (current.length() > 0) {
            chunks.add(current.toString().trim());
        }
        return chunks.isEmpty() ? List.of(text) : chunks;
    }

    private String languageToIsoCode(String lang) {
        return switch (lang.toLowerCase(Locale.ROOT)) {
            case "english", "en" -> "en";
            case "telugu", "te" -> "te";
            case "hindi", "hi" -> "hi";
            case "tamil", "ta" -> "ta";
            case "kannada", "kn" -> "kn";
            case "malayalam", "ml" -> "ml";
            case "marathi", "mr" -> "mr";
            case "bengali", "bn" -> "bn";
            case "gujarati", "gu" -> "gu";
            case "urdu", "ur" -> "ur";
            case "spanish", "es" -> "es";
            case "french", "fr" -> "fr";
            case "german", "de" -> "de";
            default -> "en";
        };
    }

    private String translateSingleSegment(String text, String targetCode, String sourceCode) {
        if (text == null || text.isBlank()) return "";
        try {
            String encoded = URLEncoder.encode(text, StandardCharsets.UTF_8);
            URI uri = URI.create("https://api.mymemory.translated.net/get?q=" + encoded + "&langpair=" + sourceCode + "%7C" + targetCode);
            HttpClient client = HttpClient.newBuilder()
                    .connectTimeout(Duration.ofSeconds(2))
                    .build();
            HttpRequest req = HttpRequest.newBuilder(uri)
                    .timeout(Duration.ofSeconds(3))
                    .GET()
                    .build();
            HttpResponse<String> resp = client.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() == 200 && resp.body() != null) {
                Map<String, Object> parsed = mapper.readValue(resp.body(), new TypeReference<Map<String, Object>>() {});
                Object respDataObj = parsed.get("responseData");
                if (respDataObj instanceof Map<?, ?> respData) {
                    Object translatedText = respData.get("translatedText");
                    if (translatedText != null) {
                        String out = String.valueOf(translatedText).trim();
                        if (!out.isBlank() && !out.equalsIgnoreCase(text) && !out.toUpperCase(Locale.ROOT).contains("MYMEMORY WARNING")) {
                            return out;
                        }
                    }
                }
            }
        } catch (Exception ignored) {
        }
        if ("te".equals(targetCode)) {
            return fallbackTeluguGlossary(text);
        }
        return text;
    }

    private String fallbackTeluguGlossary(String text) {
        return text
                .replace("Standard Core Hours", "ప్రామాణిక పని గంటలు")
                .replace("Monday through Friday", "సోమవారం నుండి శుక్రవారం వరకు")
                .replace("Hybrid Schedule", "హైబ్రిడ్ పని విధానం")
                .replace("remote work days", "ఇంటి నుండి పని చేసే రోజులు")
                .replace("Tuesdays and Thursdays", "మంగళవారాలు మరియు గురువారాలు")
                .replace("Annual Paid Leave", "వార్షిక వేతనంతో కూడిన సెలవులు")
                .replace("Sick Leave", "సిక్ లీవ్")
                .replace("Public Holidays", "ప్రభుత్వ సెలవులు")
                .replace("Document & Data Security", "డాక్యుమెంట్ మరియు డేటా భద్రత")
                .replace("days per year", "సంవత్సరానికి రోజులు")
                .replace("days per week", "వారానికి రోజులు")
                .replace("consecutive days", "వరుస రోజులు")
                .replace("medical note", "వైద్య ధృవీకరణ పత్రం");
    }

    private String localizedNotFound(String lang, String englishMsg) {
        if (lang == null || lang.isBlank() || "English".equalsIgnoreCase(lang.trim())) {
            return englishMsg;
        }
        String targetCode = languageToIsoCode(lang.trim());
        if ("te".equals(targetCode)) {
            if (englishMsg.contains("upload a document first")) {
                return "దయచేసి ముందుగా ఒక డాక్యుమెంట్ అప్‌లోడ్ చేయండి. మీ డాక్యుమెంట్ ఆధారంగా మాత్రమే సమాధానం ఇస్తాను.";
            }
            return "క్షమించండి, ఈ సమాచారం మీరు అప్‌లోడ్ చేసిన డాక్యుమెంట్‌లో లేదు. దయచేసి మీ డాక్యుమెంట్‌కు సంబంధించిన ప్రశ్న మాత్రమే అడగండి.";
        }
        String translated = translateSingleSegment(englishMsg, targetCode, "en");
        return (translated != null && !translated.isBlank()) ? translated : englishMsg;
    }
}
