package com.docquery.controller;

import com.docquery.model.*;
import com.docquery.repo.*;
import com.docquery.service.*;
import org.springframework.web.bind.annotation.*;

import java.time.*;
import java.time.format.TextStyle;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
    private final DocumentService docService;
    private final DocumentPermissionRepository permRepo;
    private final ConversationRepository convRepo;
    private final ChatMessageRepository msgRepo;
    private final DocumentActivityRepository activityRepo;
    private final UserRepository userRepo;
    private final CurrentUserService currentUser;

    public DashboardController(DocumentService docService, DocumentPermissionRepository permRepo,
                               ConversationRepository convRepo, ChatMessageRepository msgRepo,
                               DocumentActivityRepository activityRepo, UserRepository userRepo,
                               CurrentUserService currentUser) {
        this.docService = docService;
        this.permRepo = permRepo;
        this.convRepo = convRepo;
        this.msgRepo = msgRepo;
        this.activityRepo = activityRepo;
        this.userRepo = userRepo;
        this.currentUser = currentUser;
    }

    @GetMapping
    public Map<String, Object> getDashboard(@RequestParam(defaultValue = "30d") String range) {
        User u = currentUser.get();
        List<Document> allDocs = docService.getAllAuthorizedDocuments(u);
        List<Document> myDocs = allDocs.stream().filter(d -> d.getOwnerId().equals(u.getId())).toList();
        List<Document> sharedWithMe = allDocs.stream().filter(d -> !d.getOwnerId().equals(u.getId())).toList();
        List<DocumentPermission> sharedByMePerms = permRepo.findBySharedById(u.getId());
        long sharedByMeCount = sharedByMePerms.stream().map(DocumentPermission::getDocumentId).distinct().count();
        long favoriteDocs = allDocs.stream().filter(Document::isFavorite).count();
        long totalQuestions = msgRepo.countByUserId(u.getId());
        List<Conversation> conversations = convRepo.findByUserIdOrderByIsPinnedDescPinnedAtDescUpdatedAtDesc(u.getId());

        // Weekly AI Question Activity (last 7 days)
        List<ChatMessage> userMsgs = msgRepo.findByUserIdOrderByCreatedAtDesc(u.getId());
        List<Map<String, Object>> weeklyQuestions = new ArrayList<>();
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        for (int i = 6; i >= 0; i--) {
            LocalDate day = today.minusDays(i);
            long count = userMsgs.stream()
                    .filter(m -> m.getCreatedAt().atZone(ZoneOffset.UTC).toLocalDate().equals(day))
                    .count();
            weeklyQuestions.add(Map.of(
                    "day", day.getDayOfWeek().getDisplayName(TextStyle.SHORT, Locale.ENGLISH),
                    "date", day.toString(),
                    "questions", count
            ));
        }

        // Monthly Document Upload Chart (last 6 months)
        List<Map<String, Object>> monthlyUploads = new ArrayList<>();
        YearMonth currentYm = YearMonth.now(ZoneOffset.UTC);
        for (int i = 5; i >= 0; i--) {
            YearMonth ym = currentYm.minusMonths(i);
            long count = myDocs.stream()
                    .filter(d -> YearMonth.from(d.getCreatedAt().atZone(ZoneOffset.UTC)).equals(ym))
                    .count();
            monthlyUploads.add(Map.of(
                    "month", ym.getMonth().getDisplayName(TextStyle.SHORT, Locale.ENGLISH),
                    "uploads", count
            ));
        }

        // Document Type Distribution
        Map<String, Long> typeCounts = allDocs.stream()
                .collect(Collectors.groupingBy(Document::getFileExtension, Collectors.counting()));
        List<Map<String, Object>> docTypes = new ArrayList<>();
        for (String ext : List.of("PDF", "DOCX", "TXT")) {
            docTypes.add(Map.of("type", ext, "count", typeCounts.getOrDefault(ext, 0L)));
        }

        // Document Sharing Activity Chart
        List<Map<String, Object>> sharingStats = List.of(
                Map.of("category", "My Uploads", "count", myDocs.size()),
                Map.of("category", "Shared With Me", "count", sharedWithMe.size()),
                Map.of("category", "Shared By Me", "count", sharedByMeCount)
        );

        Map<Long, User> cache = new HashMap<>();
        Map<Long, DocumentPermission> myPerms = permRepo.findByRecipientId(u.getId()).stream()
                .collect(Collectors.toMap(DocumentPermission::getDocumentId, p -> p, (a, b) -> a));

        List<Map<String, Object>> recentDocs = allDocs.stream()
                .sorted(Comparator.comparing(Document::getLastAccessedAt).reversed())
                .limit(5)
                .map(d -> docService.toDocumentDto(d, u, cache, myPerms))
                .toList();

        List<Map<String, Object>> recentConversations = conversations.stream()
                .filter(c -> !c.isArchived())
                .limit(5)
                .map(c -> Map.<String, Object>of(
                        "id", c.getId(),
                        "title", c.getTitle(),
                        "responseLanguage", c.getResponseLanguage(),
                        "isPinned", c.isPinned(),
                        "updatedAt", c.getUpdatedAt().toString()
                )).toList();

        List<Map<String, Object>> activities = activityRepo.findTop30ByUserIdOrderByCreatedAtDesc(u.getId()).stream()
                .limit(10)
                .map(a -> Map.<String, Object>of(
                        "id", a.getId(),
                        "documentName", a.getDocumentName(),
                        "action", a.getAction(),
                        "details", a.getDetails() == null ? "" : a.getDetails(),
                        "createdAt", a.getCreatedAt().toString()
                )).toList();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("stats", Map.of(
                "totalUploadedDocuments", myDocs.size(),
                "sharedWithMeCount", sharedWithMe.size(),
                "sharedByMeCount", sharedByMeCount,
                "totalQuestionsAsked", totalQuestions,
                "totalConversations", conversations.size(),
                "favoriteDocumentsCount", favoriteDocs,
                "processedCount", allDocs.stream().filter(d -> "PROCESSED".equals(d.getStatus())).count(),
                "processingCount", allDocs.stream().filter(d -> "PROCESSING".equals(d.getStatus())).count(),
                "failedCount", allDocs.stream().filter(d -> "FAILED".equals(d.getStatus())).count()
        ));
        res.put("weeklyQuestions", weeklyQuestions);
        res.put("monthlyUploads", monthlyUploads);
        res.put("documentTypes", docTypes);
        res.put("sharingActivity", sharingStats);
        res.put("recentDocuments", recentDocs);
        res.put("recentConversations", recentConversations);
        res.put("recentActivity", activities);
        return res;
    }

    @GetMapping("/search")
    public Map<String, Object> globalSearch(@RequestParam(defaultValue = "") String q) {
        User u = currentUser.get();
        String query = q.trim().toLowerCase(Locale.ROOT);
        if (query.isEmpty()) {
            return Map.of("documents", List.of(), "conversations", List.of(), "employees", List.of());
        }

        Map<Long, User> cache = new HashMap<>();
        Map<Long, DocumentPermission> myPerms = permRepo.findByRecipientId(u.getId()).stream()
                .collect(Collectors.toMap(DocumentPermission::getDocumentId, p -> p, (a, b) -> a));

        List<Map<String, Object>> docs = docService.getAllAuthorizedDocuments(u).stream()
                .filter(d -> d.getOriginalName().toLowerCase(Locale.ROOT).contains(query)
                        || (d.getExtractedText() != null && d.getExtractedText().toLowerCase(Locale.ROOT).contains(query)))
                .limit(8)
                .map(d -> {
                    Map<String, Object> dto = docService.toDocumentDto(d, u, cache, myPerms);
                    String txt = d.getExtractedText() == null ? "" : d.getExtractedText();
                    int idx = txt.toLowerCase(Locale.ROOT).indexOf(query);
                    String snippet = idx >= 0
                            ? txt.substring(Math.max(0, idx - 60), Math.min(txt.length(), idx + 140)).replaceAll("\\s+", " ")
                            : txt.substring(0, Math.min(140, txt.length())).replaceAll("\\s+", " ");
                    dto.put("snippet", snippet);
                    return dto;
                }).toList();

        List<Map<String, Object>> convs = convRepo.findByUserIdOrderByIsPinnedDescPinnedAtDescUpdatedAtDesc(u.getId()).stream()
                .filter(c -> c.getTitle().toLowerCase(Locale.ROOT).contains(query))
                .limit(6)
                .map(c -> Map.<String, Object>of(
                        "id", c.getId(),
                        "title", c.getTitle(),
                        "isArchived", c.isArchived(),
                        "updatedAt", c.getUpdatedAt().toString()
                )).toList();

        List<Map<String, Object>> emps = userRepo.findByFullNameContainingIgnoreCaseOrEmailContainingIgnoreCase(query, query).stream()
                .filter(emp -> !emp.getId().equals(u.getId()))
                .limit(6)
                .map(emp -> Map.<String, Object>of(
                        "id", emp.getId(),
                        "fullName", emp.getFullName(),
                        "email", emp.getEmail(),
                        "department", emp.getDepartment() == null ? "General" : emp.getDepartment()
                )).toList();

        return Map.of("documents", docs, "conversations", convs, "employees", emps);
    }
}
