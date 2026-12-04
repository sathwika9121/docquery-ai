package com.docquery.repo;

import com.docquery.model.DocumentPermission;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.Optional;

public interface DocumentPermissionRepository extends JpaRepository<DocumentPermission, Long> {
    List<DocumentPermission> findByRecipientId(Long recipientId);
    List<DocumentPermission> findBySharedById(Long sharedById);
    List<DocumentPermission> findByDocumentId(Long documentId);
    Optional<DocumentPermission> findByDocumentIdAndRecipientId(Long documentId, Long recipientId);
    @Transactional
    void deleteByDocumentIdAndRecipientId(Long documentId, Long recipientId);
    @Transactional
    void deleteByDocumentId(Long documentId);
}
