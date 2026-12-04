package com.docquery.controller;

import com.docquery.dto.ChatDtos.*;
import com.docquery.model.*;
import com.docquery.repo.*;
import com.docquery.service.*;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/chat")
public class ChatController {
    private final EmbeddingRagService ragService;
    private final DocumentService docService;
    private final ConversationRepository convRepo;
    private final ChatMessageRepository msgRepo;
    private final UserPreferencesRepository prefRepo;
    private final CurrentUserService currentUser;
    private final AuditService auditService;
    private final ObjectMapper mapper = new ObjectMapper();

    public ChatController(EmbeddingRagService ragService, DocumentService docService,
                          ConversationRepository convRepo, ChatMessageRepository msgRepo,
                          UserPreferencesRepository prefRepo, CurrentUserService currentUser,
                          AuditService auditService) {
        this.ragService = ragService;
        this.docService = docService;
        this.convRepo = convRepo;
        this.msgRepo = msgRepo;
        this.prefRepo = prefRepo;
        this.currentUser = currentUser;
        this.auditService = auditService;
    }

    @PostMapping("/ask")
    public ResponseEntity<?> ask(@Valid @RequestBody AskRequest req) throws Exception {
        User user = currentUser.get();
        String lang = req.responseLanguage();
        if (lang == null || lang.isBlank()) {
            lang = prefRepo.findByUserId(user.getId())
                    .map(UserPreferences::getAiResponseLanguage)
                    .orElse("English");
        }

        Conversation conv;
        if (req.conversationId() != null) {
            conv = convRepo.findByIdAndUserId(req.conversationId(), user.getId())
                    .orElseThrow(() -> new IllegalArgumentException("Conversation not found"));
            conv.setResponseLanguage(lang);
            convRepo.save(conv);
        } else {
            conv = new Conversation();
            conv.setUserId(user.getId());
            String title = req.question().trim();
            conv.setTitle(title.length() > 64 ? title.substring(0, 61) + "..." : title);
            conv.setResponseLanguage(lang);
            conv = convRepo.save(conv);
        }

        List<Document> authorizedDocs = docService.getAllAuthorizedDocuments(user);
        EmbeddingRagService.RagAnswer result = ragService.queryAuthorizedDocuments(req.question(), authorizedDocs, lang);

        List<Map<String, Object>> sourceDtos = result.sources().stream().map(s -> Map.<String, Object>of(
                "documentId", s.documentId(),
                "documentName", s.documentName(),
                "chunkIndex", s.chunkIndex() + 1,
                "excerpt", s.excerpt(),
                "similarity", Math.round(s.similarity() * 100)
        )).toList();

        ChatMessage msg = new ChatMessage();
        msg.setConversationId(conv.getId());
        msg.setUserId(user.getId());
        msg.setQuestion(req.question().trim());
        msg.setAnswer(result.answer());
        msg.setSourcesJson(mapper.writeValueAsString(sourceDtos));
        msg.setResponseLanguage(lang);
        msg = msgRepo.save(msg);

        auditService.log(user, "AI_QUERY", "CONVERSATION", String.valueOf(conv.getId()),
                "Asked question in " + lang + " (" + sourceDtos.size() + " sources)");

        return ResponseEntity.ok(Map.of(
                "conversationId", conv.getId(),
                "conversationTitle", conv.getTitle(),
                "messageId", msg.getId(),
                "question", msg.getQuestion(),
                "answer", msg.getAnswer(),
                "responseLanguage", lang,
                "sources", sourceDtos,
                "createdAt", msg.getCreatedAt().toString()
        ));
    }

    @PostMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(@Valid @RequestBody AskRequest req) {
        SseEmitter emitter = new SseEmitter(60000L);
        try {
            ResponseEntity<?> res = ask(req);
            @SuppressWarnings("unchecked")
            Map<String, Object> payload = (Map<String, Object>) res.getBody();
            if (payload == null) {
                throw new IllegalStateException("Empty response from AI assistant");
            }
            String answer = String.valueOf(payload.get("answer"));
            String[] words = answer.split("(?<=\\s+)");
            for (String w : words) {
                emitter.send(SseEmitter.event().name("token").data(Map.of("chunk", w)));
            }
            emitter.send(SseEmitter.event().name("done").data(payload));
            emitter.complete();
        } catch (Exception e) {
            try {
                emitter.send(SseEmitter.event().name("error").data(Map.of("message", e.getMessage() != null ? e.getMessage() : "AI query failed")));
                emitter.complete();
            } catch (Exception ignored) {
                try { emitter.completeWithError(e); } catch (Exception ignored2) {}
            }
        }
        return emitter;
    }

    @GetMapping("/suggestions")
    public List<String> suggestions() {
        User user = currentUser.get();
        List<Document> docs = docService.getAllAuthorizedDocuments(user);
        if (docs.isEmpty()) {
            return List.of(
                    "Upload your first PDF, DOCX, or TXT document to start querying company knowledge",
                    "What documents are shared with me?",
                    "How do I share a document with a teammate?"
            );
        }
        List<String> list = new ArrayList<>();
        for (Document d : docs.stream().limit(4).toList()) {
            list.add("Summarize the key points and policies in " + d.getOriginalName());
        }
        return list;
    }

    @GetMapping("/conversations")
    public List<Map<String, Object>> listConversations(@RequestParam(required = false) String filter,
                                                       @RequestParam(required = false) String q) {
        User user = currentUser.get();
        List<Conversation> all = convRepo.findByUserIdOrderByIsPinnedDescPinnedAtDescUpdatedAtDesc(user.getId());
        return all.stream().filter(c -> {
            if ("archived".equalsIgnoreCase(filter)) return c.isArchived();
            if ("favorites".equalsIgnoreCase(filter)) return c.isFavorite() && !c.isArchived();
            if ("pinned".equalsIgnoreCase(filter)) return c.isPinned() && !c.isArchived();
            return !c.isArchived();
        }).filter(c -> {
            if (q == null || q.isBlank()) return true;
            return c.getTitle().toLowerCase(Locale.ROOT).contains(q.toLowerCase(Locale.ROOT));
        }).map(this::convDto).toList();
    }

    @GetMapping("/conversations/{id}")
    public ResponseEntity<?> getConversation(@PathVariable Long id) {
        User user = currentUser.get();
        Conversation conv = convRepo.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new IllegalArgumentException("Conversation not found"));
        List<ChatMessage> msgs = msgRepo.findByConversationIdOrderByCreatedAtAsc(conv.getId());
        List<Map<String, Object>> messageDtos = msgs.stream().map(m -> {
            List<Map<String, Object>> sources = List.of();
            try {
                if (m.getSourcesJson() != null && !m.getSourcesJson().isBlank()) {
                    sources = mapper.readValue(m.getSourcesJson(), new TypeReference<>() {});
                }
            } catch (Exception ignored) {}
            Map<String, Object> mm = new LinkedHashMap<>();
            mm.put("id", m.getId());
            mm.put("question", m.getQuestion());
            mm.put("answer", m.getAnswer());
            mm.put("sources", sources);
            mm.put("responseLanguage", m.getResponseLanguage());
            mm.put("feedback", m.getFeedback() == null ? "" : m.getFeedback());
            mm.put("createdAt", m.getCreatedAt().toString());
            return mm;
        }).toList();

        return ResponseEntity.ok(Map.of(
                "conversation", convDto(conv),
                "messages", messageDtos
        ));
    }

    @PatchMapping("/conversations/{id}/rename")
    public ResponseEntity<?> rename(@PathVariable Long id, @Valid @RequestBody RenameConversationRequest req) {
        Conversation conv = convRepo.findByIdAndUserId(id, currentUser.get().getId())
                .orElseThrow(() -> new IllegalArgumentException("Conversation not found"));
        conv.setTitle(req.title().trim());
        convRepo.save(conv);
        return ResponseEntity.ok(convDto(conv));
    }

    @PatchMapping("/conversations/{id}/pin")
    public ResponseEntity<?> togglePin(@PathVariable Long id) {
        Conversation conv = convRepo.findByIdAndUserId(id, currentUser.get().getId())
                .orElseThrow(() -> new IllegalArgumentException("Conversation not found"));
        conv.setPinned(!conv.isPinned());
        conv.setPinnedAt(conv.isPinned() ? Instant.now() : null);
        convRepo.save(conv);
        return ResponseEntity.ok(convDto(conv));
    }

    @PatchMapping("/conversations/{id}/favorite")
    public ResponseEntity<?> toggleFavorite(@PathVariable Long id) {
        Conversation conv = convRepo.findByIdAndUserId(id, currentUser.get().getId())
                .orElseThrow(() -> new IllegalArgumentException("Conversation not found"));
        conv.setFavorite(!conv.isFavorite());
        convRepo.save(conv);
        return ResponseEntity.ok(convDto(conv));
    }

    @PatchMapping("/conversations/{id}/archive")
    public ResponseEntity<?> archive(@PathVariable Long id) {
        Conversation conv = convRepo.findByIdAndUserId(id, currentUser.get().getId())
                .orElseThrow(() -> new IllegalArgumentException("Conversation not found"));
        conv.setArchived(true);
        conv.setArchivedAt(Instant.now());
        convRepo.save(conv);
        return ResponseEntity.ok(convDto(conv));
    }

    @PatchMapping("/conversations/{id}/restore")
    public ResponseEntity<?> restore(@PathVariable Long id) {
        Conversation conv = convRepo.findByIdAndUserId(id, currentUser.get().getId())
                .orElseThrow(() -> new IllegalArgumentException("Conversation not found"));
        conv.setArchived(false);
        conv.setArchivedAt(null);
        convRepo.save(conv);
        return ResponseEntity.ok(convDto(conv));
    }

    @DeleteMapping("/conversations/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {
        Conversation conv = convRepo.findByIdAndUserId(id, currentUser.get().getId())
                .orElseThrow(() -> new IllegalArgumentException("Conversation not found"));
        convRepo.delete(conv);
        return ResponseEntity.ok(Map.of("message", "Conversation deleted"));
    }

    @PatchMapping("/messages/{messageId}/feedback")
    public ResponseEntity<?> feedback(@PathVariable Long messageId, @Valid @RequestBody FeedbackRequest req) {
        User u = currentUser.get();
        ChatMessage m = msgRepo.findById(messageId).orElseThrow(() -> new IllegalArgumentException("Message not found"));
        if (!m.getUserId().equals(u.getId())) throw new SecurityException("Not your message");
        m.setFeedback(req.feedback());
        msgRepo.save(m);
        return ResponseEntity.ok(Map.of("message", "Feedback recorded"));
    }

    
    @GetMapping("/shared/{id}")
    public ResponseEntity<?> getSharedConversation(@PathVariable Long id) {
        Conversation conv = convRepo.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Shared chat not found"));
        List<ChatMessage> msgs = msgRepo.findByConversationIdOrderByCreatedAtAsc(conv.getId());
        List<Map<String, Object>> messageDtos = msgs.stream().map(m -> {
            List<Map<String, Object>> sources = List.of();
            try {
                if (m.getSourcesJson() != null && !m.getSourcesJson().isBlank()) {
                    sources = mapper.readValue(m.getSourcesJson(), new TypeReference<>() {});
                }
            } catch (Exception ignored) {}
            Map<String, Object> mm = new LinkedHashMap<>();
            mm.put("id", m.getId());
            mm.put("question", m.getQuestion());
            mm.put("answer", m.getAnswer());
            mm.put("sources", sources);
            mm.put("responseLanguage", m.getResponseLanguage());
            mm.put("createdAt", m.getCreatedAt().toString());
            return mm;
        }).toList();

        return ResponseEntity.ok(Map.of(
                "conversation", convDto(conv),
                "messages", messageDtos
        ));
    }

    private Map<String, Object> convDto(Conversation c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId());
        m.put("title", c.getTitle());
        m.put("responseLanguage", c.getResponseLanguage());
        m.put("isPinned", c.isPinned());
        m.put("isArchived", c.isArchived());
        m.put("isFavorite", c.isFavorite());
        m.put("pinnedAt", c.getPinnedAt() != null ? c.getPinnedAt().toString() : null);
        m.put("archivedAt", c.getArchivedAt() != null ? c.getArchivedAt().toString() : null);
        m.put("createdAt", c.getCreatedAt().toString());
        m.put("updatedAt", c.getUpdatedAt().toString());
        return m;
    }
}
