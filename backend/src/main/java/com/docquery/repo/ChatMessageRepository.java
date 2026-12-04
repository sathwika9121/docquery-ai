package com.docquery.repo;

import com.docquery.model.ChatMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {
    List<ChatMessage> findByConversationIdOrderByCreatedAtAsc(Long conversationId);
    List<ChatMessage> findByUserIdOrderByCreatedAtDesc(Long userId);
    long countByUserId(Long userId);
}
