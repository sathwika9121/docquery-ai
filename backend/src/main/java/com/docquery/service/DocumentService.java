package com.docquery.service;

import com.docquery.model.*;
import com.docquery.repo.*;
import org.apache.tika.Tika;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.*;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class DocumentService {
    private final DocumentRepository docRepo;
    private final DocumentPermissionRepository permRepo;
    private final UserRepository userRepo;
    private final EmbeddingRagService ragService;
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final Tika tika = new Tika();

    @Value("${app.upload-dir:./uploads}")
    private String uploadDir;

    public DocumentService(DocumentRepository docRepo,
                           DocumentPermissionRepository permRepo,
                           UserRepository userRepo,
                           EmbeddingRagService ragService,
                           NotificationService notificationService,
                           AuditService auditService) {
        this.docRepo = docRepo;
        this.permRepo = permRepo;
        this.userRepo = userRepo;
        this.ragService = ragService;
        this.notificationService = notificationService;
        this.auditService = auditService;
    }

    @Transactional
    public Document upload(MultipartFile file, User owner) throws Exception {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Uploaded file cannot be empty");
        }
        String originalName = Paths.get(Objects.requireNonNull(file.getOriginalFilename())).getFileName().toString();
        String lower = originalName.toLowerCase(Locale.ROOT);
        String ext;
        if (lower.endsWith(".pdf")) ext = "PDF";
        else if (lower.endsWith(".docx")) ext = "DOCX";
        else if (lower.endsWith(".txt")) ext = "TXT";
        else throw new IllegalArgumentException("Only PDF, DOCX, and TXT files are supported");

        Path dir = Paths.get(uploadDir).toAbsolutePath().normalize();
        Files.createDirectories(dir);
        String safeName = originalName.replaceAll("[^a-zA-Z0-9._-]", "_");
        String storedName = UUID.randomUUID() + "_" + safeName;
        Path target = dir.resolve(storedName).normalize();
        if (!target.startsWith(dir)) {
            throw new IllegalArgumentException("Invalid file path");
        }

        file.transferTo(target);

        Document doc = new Document();
        doc.setOriginalName(originalName);
        doc.setStoredName(storedName);
        doc.setContentType(file.getContentType() != null ? file.getContentType() : "application/octet-stream");
        doc.setFileExtension(ext);
        doc.setSizeBytes(file.getSize());
        doc.setOwnerId(owner.getId());
        doc.setStatus("PROCESSING");
        doc = docRepo.save(doc);

        try {
            String extracted = tika.parseToString(target.toFile());
            doc.setExtractedText(extracted == null ? "" : extracted.trim());
            ragService.indexDocument(doc);
            doc.setStatus("PROCESSED");
            doc = docRepo.save(doc);

            auditService.recordDocActivity(owner.getId(), doc.getId(), doc.getOriginalName(), "UPLOADED",
                    "Uploaded and indexed into " + doc.getChunkCount() + " semantic chunks");
            auditService.log(owner, "DOCUMENT_UPLOAD", "DOCUMENT", String.valueOf(doc.getId()), originalName);
            notificationService.send(owner.getId(), "DOC_PROCESSED", "Document Ready",
                    "'" + originalName + "' was processed (" + doc.getChunkCount() + " chunks indexed).", doc.getId());
            return doc;
        } catch (Exception e) {
            doc.setStatus("FAILED");
            docRepo.save(doc);
            notificationService.send(owner.getId(), "DOC_FAILED", "Processing Failed",
                    "Failed to process '" + originalName + "': " + e.getMessage(), doc.getId());
            throw e;
        }
    }

    @Transactional
    public Document replaceFile(Long docId, MultipartFile file, User actor) throws Exception {
        Document doc = docRepo.findById(docId).orElseThrow(() -> new IllegalArgumentException("Document not found"));
        if (!canEdit(doc, actor)) {
            throw new SecurityException("You do not have EDIT permission for this document");
        }
        String originalName = Paths.get(Objects.requireNonNull(file.getOriginalFilename())).getFileName().toString();
        String lower = originalName.toLowerCase(Locale.ROOT);
        if (!(lower.endsWith(".pdf") || lower.endsWith(".docx") || lower.endsWith(".txt"))) {
            throw new IllegalArgumentException("Only PDF, DOCX, and TXT files are supported");
        }
        Path dir = Paths.get(uploadDir).toAbsolutePath().normalize();
        Files.createDirectories(dir);
        try { Files.deleteIfExists(dir.resolve(doc.getStoredName())); } catch (Exception ignored) {}

        String storedName = UUID.randomUUID() + "_" + originalName.replaceAll("[^a-zA-Z0-9._-]", "_");
        Path target = dir.resolve(storedName).normalize();
        file.transferTo(target);

        String extracted = tika.parseToString(target.toFile());
        doc.setOriginalName(originalName);
        doc.setStoredName(storedName);
        doc.setSizeBytes(file.getSize());
        doc.setExtractedText(extracted == null ? "" : extracted.trim());
        doc.setStatus("PROCESSED");
        ragService.indexDocument(doc);
        doc = docRepo.save(doc);

        auditService.recordDocActivity(actor.getId(), doc.getId(), doc.getOriginalName(), "UPDATED", "Document content replaced and re-indexed");
        for (DocumentPermission p : permRepo.findByDocumentId(doc.getId())) {
            notificationService.send(p.getRecipientId(), "DOC_UPDATED", "Shared Document Updated",
                    actor.getFullName() + " updated '" + doc.getOriginalName() + "'.", doc.getId());
        }
        return doc;
    }

    public List<Document> getAllAuthorizedDocuments(User user) {
        List<Document> owned = docRepo.findByOwnerIdOrderByIsPinnedDescUpdatedAtDesc(user.getId());
        List<DocumentPermission> sharedPerms = permRepo.findByRecipientId(user.getId());
        Set<Long> sharedIds = sharedPerms.stream().map(DocumentPermission::getDocumentId).collect(Collectors.toSet());
        List<Document> sharedDocs = sharedIds.isEmpty() ? List.of() : docRepo.findByIdInOrderByIsPinnedDescUpdatedAtDesc(new ArrayList<>(sharedIds));

        Map<Long, Document> combined = new LinkedHashMap<>();
        for (Document d : owned) combined.put(d.getId(), d);
        for (Document d : sharedDocs) combined.putIfAbsent(d.getId(), d);
        return new ArrayList<>(combined.values());
    }

    public Optional<PermissionLevel> getEffectivePermission(Document doc, User user) {
        if (doc.getOwnerId().equals(user.getId())) {
            return Optional.of(PermissionLevel.EDIT);
        }
        return permRepo.findByDocumentIdAndRecipientId(doc.getId(), user.getId())
                .map(DocumentPermission::getPermissionLevel);
    }

    public boolean canView(Document doc, User user) {
        return getEffectivePermission(doc, user).isPresent();
    }

    public boolean canDownload(Document doc, User user) {
        return getEffectivePermission(doc, user)
                .map(p -> p == PermissionLevel.DOWNLOAD || p == PermissionLevel.EDIT)
                .orElse(false);
    }

    public boolean canEdit(Document doc, User user) {
        return getEffectivePermission(doc, user)
                .map(p -> p == PermissionLevel.EDIT)
                .orElse(false);
    }

    public Resource loadFileAsResource(Document doc) throws Exception {
        Path path = Paths.get(uploadDir).toAbsolutePath().normalize().resolve(doc.getStoredName()).normalize();
        Resource resource = new UrlResource(path.toUri());
        if (!resource.exists()) {
            throw new IllegalArgumentException("Stored file not found on server");
        }
        return resource;
    }

    @Transactional
    public void deleteDocument(Long docId, User actor) {
        Document doc = docRepo.findById(docId).orElseThrow(() -> new IllegalArgumentException("Document not found"));
        if (!doc.getOwnerId().equals(actor.getId())) {
            throw new SecurityException("Only the document owner can permanently delete this document");
        }
        ragService.removeDocumentVectors(docId);
        permRepo.deleteByDocumentId(docId);
        try {
            Path path = Paths.get(uploadDir).toAbsolutePath().normalize().resolve(doc.getStoredName()).normalize();
            Files.deleteIfExists(path);
        } catch (Exception ignored) {}
        String name = doc.getOriginalName();
        docRepo.delete(doc);
        auditService.recordDocActivity(actor.getId(), docId, name, "DELETED", "Permanently deleted document and embeddings");
        auditService.log(actor, "DOCUMENT_DELETE", "DOCUMENT", String.valueOf(docId), name);
    }

    public Map<String, Object> toDocumentDto(Document d, User currentUser, Map<Long, User> userCache, Map<Long, DocumentPermission> myPermMap) {
        User owner = userCache.computeIfAbsent(d.getOwnerId(), id -> userRepo.findById(id).orElse(null));
        boolean isOwner = d.getOwnerId().equals(currentUser.getId());
        String permLevel = isOwner ? "OWNER" : myPermMap.containsKey(d.getId()) ? myPermMap.get(d.getId()).getPermissionLevel().name() : "VIEW";
        List<DocumentPermission> shares = isOwner ? permRepo.findByDocumentId(d.getId()) : List.of();

        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", d.getId());
        map.put("originalName", d.getOriginalName());
        map.put("fileExtension", d.getFileExtension());
        map.put("contentType", d.getContentType());
        map.put("sizeBytes", d.getSizeBytes());
        map.put("status", d.getStatus());
        map.put("chunkCount", d.getChunkCount());
        map.put("ownerId", d.getOwnerId());
        map.put("ownerName", owner != null ? owner.getFullName() : "Employee");
        map.put("ownerEmail", owner != null ? owner.getEmail() : "");
        map.put("isOwner", isOwner);
        map.put("permissionLevel", permLevel);
        map.put("sharedCount", shares.size());
        map.put("isPinned", d.isPinned());
        map.put("isArchived", d.isArchived());
        map.put("isFavorite", d.isFavorite());
        map.put("archivedAt", d.getArchivedAt() != null ? d.getArchivedAt().toString() : null);
        map.put("lastAccessedAt", d.getLastAccessedAt().toString());
        map.put("createdAt", d.getCreatedAt().toString());
        map.put("updatedAt", d.getUpdatedAt().toString());
        return map;
    }
}
