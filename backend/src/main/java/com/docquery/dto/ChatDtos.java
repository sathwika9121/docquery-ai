package com.docquery.dto;

import jakarta.validation.constraints.NotBlank;

public class ChatDtos {
    public record AskRequest(
            @NotBlank(message = "Question is required") String question,
            Long conversationId,
            String responseLanguage,
            boolean regenerate
    ) {}

    public record RenameConversationRequest(@NotBlank String title) {}

    public record FeedbackRequest(@NotBlank String feedback) {}
}
