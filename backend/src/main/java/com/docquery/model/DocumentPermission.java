package com.docquery.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "document_permissions", uniqueConstraints = @UniqueConstraint(columnNames = {"document_id", "recipient_id"}))
public class DocumentPermission {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "document_id", nullable = false)
    private Long documentId;

    @Column(name = "recipient_id", nullable = false)
    private Long recipientId;

    @Column(name = "shared_by_id", nullable = false)
    private Long sharedById;

    @Enumerated(EnumType.STRING)
    @Column(name = "permission_level", nullable = false, length = 24)
    private PermissionLevel permissionLevel = PermissionLevel.VIEW;

    @Column(length = 500)
    private String message;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    public void onUpdate() { this.updatedAt = Instant.now(); }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getDocumentId() { return documentId; }
    public void setDocumentId(Long documentId) { this.documentId = documentId; }
    public Long getRecipientId() { return recipientId; }
    public void setRecipientId(Long recipientId) { this.recipientId = recipientId; }
    public Long getSharedById() { return sharedById; }
    public void setSharedById(Long sharedById) { this.sharedById = sharedById; }
    public PermissionLevel getPermissionLevel() { return permissionLevel; }
    public void setPermissionLevel(PermissionLevel permissionLevel) { this.permissionLevel = permissionLevel; }
    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
