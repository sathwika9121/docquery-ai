package com.docquery.repo;

import com.docquery.model.DocumentActivity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface DocumentActivityRepository extends JpaRepository<DocumentActivity, Long> {
    List<DocumentActivity> findTop30ByUserIdOrderByCreatedAtDesc(Long userId);
}
