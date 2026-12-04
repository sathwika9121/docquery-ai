package com.docquery.controller;

import com.docquery.dto.DocumentDtos.*;
import com.docquery.model.*;
import com.docquery.repo.*;
import com.docquery.service.*;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/sharing")
public class SharingController {
    private final UserRepository userRepo;
    private final DocumentRepository docRepo;
    private final DocumentPermissionRepository permRepo;
    private final CurrentUserService currentUser;
    private final NotificationService notificationService;
    private final AuditService auditService;

    public SharingController(UserRepository userRepo, DocumentRepository docRepo,
                             DocumentPermissionRepository permRepo, CurrentUserService currentUser,
                             NotificationService notificationService, AuditService auditService) {
        this.userRepo = userRepo;
        this.docRepo = docRepo;
        this.permRepo = permRepo;
        this.currentUser = currentUser;
        this.notificationService = notificationService;
        this.auditService = auditService;
    }

    @GetMapping("/employees")
    public List<Map<String, Object>> searchEmployees(@RequestParam(defaultValue = "") String q) {
        User me = currentUser.get();
        List<User> list = q.isBlank()
                ? userRepo.findAll()
                : userRepo.findByFullNameContainingIgnoreCaseOrEmailContainingIgnoreCase(q.trim(), q.trim());
        return list.stream()
                .filter(u -> !u.getId().equals(me.getId()))
                .limit(20)
                .map(u -> Map.<String, Object>of(
                        "id", u.getId(),
                        "fullName", u.getFullName(),
                        "email", u.getEmail(),
                        "department", u.getDepartment() == null ? "General" : u.getDepartment(),
                        "jobTitle", u.getJobTitle() == null ? "Employee" : u.getJobTitle()
                )).toList();
    }

    @PostMapping("/documents/{documentId}")
    public ResponseEntity<?> shareDocument(@PathVariable Long documentId, @Valid @RequestBody ShareRequest req) {
        User owner = currentUser.get();
        Document doc = docRepo.findById(documentId).orElseThrow(() -> new IllegalArgumentException("Document not found"));
        if (!doc.getOwnerId().equals(owner.getId())) {
            throw new SecurityException("Only the document owner can share this document");
        }
        PermissionLevel level = PermissionLevel.valueOf(req.permissionLevel().toUpperCase(Locale.ROOT));
        int sharedCount = 0;

        for (Long recipientId : req.recipientIds()) {
            if (recipientId.equals(owner.getId())) continue;
            User recipient = userRepo.findById(recipientId)
                    .orElseThrow(() -> new IllegalArgumentException("Recipient employee not found: " + recipientId));

            DocumentPermission perm = permRepo.findByDocumentIdAndRecipientId(documentId, recipientId)
                    .orElseGet(DocumentPermission::new);
            perm.setDocumentId(documentId);
            perm.setRecipientId(recipientId);
            perm.setSharedById(owner.getId());
            perm.setPermissionLevel(level);
            perm.setMessage(req.message());
            permRepo.save(perm);
            sharedCount++;

            String msgNote = (req.message() != null && !req.message().isBlank()) ? " — \"" + req.message() + "\"" : "";
            notificationService.send(recipientId, "SHARE_GRANTED", "Document Shared With You",
                    owner.getFullName() + " shared '" + doc.getOriginalName() + "' (" + level.name() + ")" + msgNote,
                    doc.getId());
            auditService.recordDocActivity(owner.getId(), doc.getId(), doc.getOriginalName(), "SHARED",
                    "Shared with " + recipient.getFullName() + " (" + level.name() + ")");
        }

        auditService.log(owner, "DOCUMENT_SHARE", "DOCUMENT", String.valueOf(documentId),
                "Shared with " + sharedCount + " employee(s) as " + level.name());
        return ResponseEntity.ok(Map.of("message", "Document shared with " + sharedCount + " employee(s)"));
    }

    @GetMapping("/documents/{documentId}")
    public List<Map<String, Object>> getDocumentRecipients(@PathVariable Long documentId) {
        User me = currentUser.get();
        Document doc = docRepo.findById(documentId).orElseThrow(() -> new IllegalArgumentException("Document not found"));
        if (!doc.getOwnerId().equals(me.getId())) {
            throw new SecurityException("Only the document owner can inspect sharing recipients");
        }
        return permRepo.findByDocumentId(documentId).stream().map(p -> {
            User rec = userRepo.findById(p.getRecipientId()).orElse(null);
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("permissionId", p.getId());
            m.put("recipientId", p.getRecipientId());
            m.put("recipientName", rec != null ? rec.getFullName() : "Employee");
            m.put("recipientEmail", rec != null ? rec.getEmail() : "");
            m.put("department", rec != null ? rec.getDepartment() : "");
            m.put("permissionLevel", p.getPermissionLevel().name());
            m.put("message", p.getMessage() == null ? "" : p.getMessage());
            m.put("sharedAt", p.getCreatedAt().toString());
            return m;
        }).toList();
    }

    @PutMapping("/documents/{documentId}/recipients/{recipientId}")
    public ResponseEntity<?> updatePermission(@PathVariable Long documentId,
                                              @PathVariable Long recipientId,
                                              @Valid @RequestBody UpdatePermissionRequest req) {
        User owner = currentUser.get();
        Document doc = docRepo.findById(documentId).orElseThrow(() -> new IllegalArgumentException("Document not found"));
        if (!doc.getOwnerId().equals(owner.getId())) {
            throw new SecurityException("Only the document owner can modify permissions");
        }
        DocumentPermission perm = permRepo.findByDocumentIdAndRecipientId(documentId, recipientId)
                .orElseThrow(() -> new IllegalArgumentException("Sharing record not found"));
        PermissionLevel newLevel = PermissionLevel.valueOf(req.permissionLevel().toUpperCase(Locale.ROOT));
        perm.setPermissionLevel(newLevel);
        permRepo.save(perm);

        notificationService.send(recipientId, "SHARE_UPDATED", "Document Permission Updated",
                owner.getFullName() + " updated your permission on '" + doc.getOriginalName() + "' to " + newLevel.name() + ".",
                doc.getId());
        auditService.log(owner, "PERMISSION_UPDATE", "DOCUMENT", String.valueOf(documentId),
                "Changed recipient " + recipientId + " to " + newLevel.name());
        return ResponseEntity.ok(Map.of("message", "Permission updated to " + newLevel.name()));
    }

    @DeleteMapping("/documents/{documentId}/recipients/{recipientId}")
    public ResponseEntity<?> revokePermission(@PathVariable Long documentId, @PathVariable Long recipientId) {
        User owner = currentUser.get();
        Document doc = docRepo.findById(documentId).orElseThrow(() -> new IllegalArgumentException("Document not found"));
        if (!doc.getOwnerId().equals(owner.getId())) {
            throw new SecurityException("Only the document owner can revoke access");
        }
        permRepo.deleteByDocumentIdAndRecipientId(documentId, recipientId);
        notificationService.send(recipientId, "SHARE_REVOKED", "Document Access Revoked",
                owner.getFullName() + " revoked your access to '" + doc.getOriginalName() + "'.",
                doc.getId());
        auditService.recordDocActivity(owner.getId(), doc.getId(), doc.getOriginalName(), "REVOKED",
                "Revoked access for employee ID " + recipientId);
        auditService.log(owner, "PERMISSION_REVOKE", "DOCUMENT", String.valueOf(documentId),
                "Revoked recipient " + recipientId);
        return ResponseEntity.ok(Map.of("message", "Access revoked immediately"));
    }
}
