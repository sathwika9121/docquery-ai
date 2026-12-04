package com.docquery.repo;

import com.docquery.model.Document;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface DocumentRepository extends JpaRepository<Document, Long> {
    List<Document> findByOwnerIdOrderByIsPinnedDescUpdatedAtDesc(Long ownerId);
    List<Document> findByIdInOrderByIsPinnedDescUpdatedAtDesc(List<Long> ids);
}
