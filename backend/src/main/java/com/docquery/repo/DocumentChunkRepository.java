package com.docquery.repo;

import com.docquery.model.DocumentChunk;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

public interface DocumentChunkRepository extends JpaRepository<DocumentChunk, Long> {
    List<DocumentChunk> findByDocumentIdIn(List<Long> documentIds);
    List<DocumentChunk> findByDocumentIdOrderByChunkIndexAsc(Long documentId);
    @Transactional
    void deleteByDocumentId(Long documentId);
}
