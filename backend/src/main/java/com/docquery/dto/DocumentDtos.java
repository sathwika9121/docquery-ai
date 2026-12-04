package com.docquery.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import java.util.List;

public class DocumentDtos {
    public record ShareRequest(
            @NotEmpty(message = "Select at least one recipient") List<Long> recipientIds,
            @NotBlank(message = "Permission level is required") String permissionLevel,
            String message
    ) {}

    public record UpdatePermissionRequest(@NotBlank String permissionLevel) {}

    public record UpdateDocumentMetaRequest(String originalName) {}
}
