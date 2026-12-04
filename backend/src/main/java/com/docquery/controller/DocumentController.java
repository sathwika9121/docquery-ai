package com.docquery.controller;

import com.docquery.dto.DocumentDtos.*;
import com.docquery.model.*;
import com.docquery.repo.*;
import com.docquery.service.*;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/documents")
public class DocumentController {
    private final DocumentService docService;
    private final DocumentRepository docRepo;
    private final DocumentPermissionRepository permRepo;
    private final CurrentUserService currentUser;
    private final AuditService auditService;

    public DocumentController(DocumentService docService, DocumentRepository docRepo,
                              DocumentPermissionRepository permRepo, CurrentUserService currentUser,
                              AuditService auditService) {
        this.docService = docService;
        this.docRepo = docRepo;
        this.permRepo = permRepo;
        this.currentUser = currentUser;
        this.auditService = auditService;
    }

    @PostMapping("/upload")
    public ResponseEntity<?> upload(@RequestParam("file") MultipartFile file) throws Exception {
        User u = currentUser.get();
        Document doc = docService.upload(file, u);
        Map<Long, User> cache = new HashMap<>();
        cache.put(u.getId(), u);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(docService.toDocumentDto(doc, u, cache, Map.of()));
    }

    @PostMapping("/{id}/replace")
    public ResponseEntity<?> replace(@PathVariable Long id, @RequestParam("file") MultipartFile file) throws Exception {
        User u = currentUser.get();
        Document doc = docService.replaceFile(id, file, u);
        Map<Long, User> cache = new HashMap<>();
        Map<Long, DocumentPermission> myPerms = permRepo.findByRecipientId(u.getId()).stream()
                .collect(Collectors.toMap(DocumentPermission::getDocumentId, p -> p, (a, b) -> a));
        return ResponseEntity.ok(docService.toDocumentDto(doc, u, cache, myPerms));
    }

    @GetMapping
    public List<Map<String, Object>> list(@RequestParam(required = false) String section,
                                          @RequestParam(required = false) String q,
                                          @RequestParam(required = false) String fileType) {
        User u = currentUser.get();
        List<Document> all = docService.getAllAuthorizedDocuments(u);
        Map<Long, DocumentPermission> myPerms = permRepo.findByRecipientId(u.getId()).stream()
                .collect(Collectors.toMap(DocumentPermission::getDocumentId, p -> p, (a, b) -> a));
        Set<Long> sharedByMeDocIds = permRepo.findBySharedById(u.getId()).stream()
                .map(DocumentPermission::getDocumentId).collect(Collectors.toSet());

        List<Document> filtered = all.stream().filter(d -> {
            if ("archived".equalsIgnoreCase(section)) return d.isArchived();
            if ("favorites".equalsIgnoreCase(section)) return d.isFavorite() && !d.isArchived();
            if ("pinned".equalsIgnoreCase(section)) return d.isPinned() && !d.isArchived();
            if ("my".equalsIgnoreCase(section)) return d.getOwnerId().equals(u.getId()) && !d.isArchived();
            if ("shared-with-me".equalsIgnoreCase(section)) return !d.getOwnerId().equals(u.getId()) && !d.isArchived();
            if ("shared-by-me".equalsIgnoreCase(section)) return d.getOwnerId().equals(u.getId()) && sharedByMeDocIds.contains(d.getId()) && !d.isArchived();
            if ("recent".equalsIgnoreCase(section)) return !d.isArchived();
            return !d.isArchived();
        }).filter(d -> {
            if (fileType != null && !fileType.isBlank() && !"ALL".equalsIgnoreCase(fileType)) {
                return d.getFileExtension().equalsIgnoreCase(fileType);
            }
            return true;
        }).filter(d -> {
            if (q != null && !q.isBlank()) {
                String low = q.toLowerCase(Locale.ROOT);
                return d.getOriginalName().toLowerCase(Locale.ROOT).contains(low)
                        || (d.getExtractedText() != null && d.getExtractedText().toLowerCase(Locale.ROOT).contains(low));
            }
            return true;
        }).collect(Collectors.toList());

        if ("recent".equalsIgnoreCase(section)) {
            filtered.sort(Comparator.comparing(Document::getLastAccessedAt).reversed());
        }

        Map<Long, User> cache = new HashMap<>();
        return filtered.stream().map(d -> docService.toDocumentDto(d, u, cache, myPerms)).toList();
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> view(@PathVariable Long id) {
        User u = currentUser.get();
        Document doc = docRepo.findById(id).orElseThrow(() -> new IllegalArgumentException("Document not found"));
        if (!docService.canView(doc, u)) {
            throw new SecurityException("You are not authorized to view this document");
        }
        doc.setLastAccessedAt(Instant.now());
        docRepo.save(doc);

        Map<Long, User> cache = new HashMap<>();
        Map<Long, DocumentPermission> myPerms = permRepo.findByRecipientId(u.getId()).stream()
                .collect(Collectors.toMap(DocumentPermission::getDocumentId, p -> p, (a, b) -> a));
        Map<String, Object> dto = docService.toDocumentDto(doc, u, cache, myPerms);
        String text = doc.getExtractedText() == null ? "" : doc.getExtractedText();
        dto.put("textPreview", text.substring(0, Math.min(8000, text.length())));
        dto.put("totalCharacters", text.length());
        return ResponseEntity.ok(dto);
    }

    @PatchMapping("/{id}/metadata")
    public ResponseEntity<?> updateMetadata(@PathVariable Long id, @RequestBody UpdateDocumentMetaRequest req) {
        User u = currentUser.get();
        Document doc = docRepo.findById(id).orElseThrow(() -> new IllegalArgumentException("Document not found"));
        if (!docService.canEdit(doc, u)) {
            throw new SecurityException("EDIT permission is required to modify document metadata");
        }
        if (req.originalName() != null && !req.originalName().isBlank()) {
            doc.setOriginalName(req.originalName().trim());
        }
        docRepo.save(doc);
        auditService.recordDocActivity(u.getId(), doc.getId(), doc.getOriginalName(), "RENAMED", "Updated document title");
        return ResponseEntity.ok(Map.of("message", "Document updated"));
    }

    @GetMapping("/{id}/download")
    public ResponseEntity<Resource> download(@PathVariable Long id) throws Exception {
        User u = currentUser.get();
        Document doc = docRepo.findById(id).orElseThrow(() -> new IllegalArgumentException("Document not found"));
        if (!docService.canDownload(doc, u)) {
            throw new SecurityException("DOWNLOAD permission is required to download this document");
        }
        Resource resource = docService.loadFileAsResource(doc);
        auditService.recordDocActivity(u.getId(), doc.getId(), doc.getOriginalName(), "DOWNLOADED", "Downloaded file");
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(doc.getContentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + doc.getOriginalName() + "\"")
                .body(resource);
    }

    @PatchMapping("/{id}/pin")
    public ResponseEntity<?> togglePin(@PathVariable Long id) {
        User u = currentUser.get();
        Document doc = docRepo.findById(id).orElseThrow(() -> new IllegalArgumentException("Document not found"));
        if (!doc.getOwnerId().equals(u.getId())) throw new SecurityException("Only owner can pin/unpin document");
        doc.setPinned(!doc.isPinned());
        docRepo.save(doc);
        return ResponseEntity.ok(Map.of("isPinned", doc.isPinned()));
    }

    @PatchMapping("/{id}/favorite")
    public ResponseEntity<?> toggleFavorite(@PathVariable Long id) {
        User u = currentUser.get();
        Document doc = docRepo.findById(id).orElseThrow(() -> new IllegalArgumentException("Document not found"));
        if (!doc.getOwnerId().equals(u.getId())) throw new SecurityException("Only owner can favorite document");
        doc.setFavorite(!doc.isFavorite());
        docRepo.save(doc);
        return ResponseEntity.ok(Map.of("isFavorite", doc.isFavorite()));
    }

    @PatchMapping("/{id}/archive")
    public ResponseEntity<?> archive(@PathVariable Long id) {
        User u = currentUser.get();
        Document doc = docRepo.findById(id).orElseThrow(() -> new IllegalArgumentException("Document not found"));
        if (!doc.getOwnerId().equals(u.getId())) throw new SecurityException("Only owner can archive document");
        doc.setArchived(true);
        doc.setArchivedAt(Instant.now());
        docRepo.save(doc);
        auditService.recordDocActivity(u.getId(), doc.getId(), doc.getOriginalName(), "ARCHIVED", "Archived document (existing permissions preserved)");
        return ResponseEntity.ok(Map.of("isArchived", true));
    }

    @PatchMapping("/{id}/restore")
    public ResponseEntity<?> restore(@PathVariable Long id) {
        User u = currentUser.get();
        Document doc = docRepo.findById(id).orElseThrow(() -> new IllegalArgumentException("Document not found"));
        if (!doc.getOwnerId().equals(u.getId())) throw new SecurityException("Only owner can restore document");
        doc.setArchived(false);
        doc.setArchivedAt(null);
        docRepo.save(doc);
        auditService.recordDocActivity(u.getId(), doc.getId(), doc.getOriginalName(), "RESTORED", "Restored document from archive");
        return ResponseEntity.ok(Map.of("isArchived", false));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {
        docService.deleteDocument(id, currentUser.get());
        return ResponseEntity.ok(Map.of("message", "Document permanently deleted"));
    }

    @PostMapping("/paste-text")
    public ResponseEntity<?> uploadPastedText(@RequestBody Map<String, String> body) throws Exception {
        User u = currentUser.get();
        String title = body.getOrDefault("title", "Pasted_Note.txt").trim();
        if (title.isBlank()) title = "Pasted_Note.txt";
        if (!title.toLowerCase(Locale.ROOT).endsWith(".txt")) {
            title = title + ".txt";
        }
        String text = body.getOrDefault("content", "").trim();
        if (text.isEmpty()) {
            throw new IllegalArgumentException("Pasted text cannot be empty");
        }
        byte[] bytes = text.getBytes(java.nio.charset.StandardCharsets.UTF_8);
        String finalTitle = title;
        MultipartFile textFile = new MultipartFile() {
            @Override public String getName() { return "file"; }
            @Override public String getOriginalFilename() { return finalTitle; }
            @Override public String getContentType() { return "text/plain"; }
            @Override public boolean isEmpty() { return bytes.length == 0; }
            @Override public long getSize() { return bytes.length; }
            @Override public byte[] getBytes() { return bytes; }
            @Override public java.io.InputStream getInputStream() { return new java.io.ByteArrayInputStream(bytes); }
            @Override public void transferTo(java.io.File dest) throws java.io.IOException {
                java.nio.file.Files.write(dest.toPath(), bytes);
            }
        };
        Document doc = docService.upload(textFile, u);
        Map<Long, User> cache = new HashMap<>();
        cache.put(u.getId(), u);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(docService.toDocumentDto(doc, u, cache, Map.of()));
    }

}
