# DOCQUERY AI — REST & SSE API Reference

All endpoints except `/api/auth/register`, `/api/auth/login`, `/api/auth/forgot-password`, and `/api/auth/reset-password` require `Authorization: Bearer <JWT_TOKEN>`.

## Authentication & Profile
- `POST /api/auth/register` — Register a new `EMPLOYEE` account.
- `POST /api/auth/login` — Authenticate and receive JWT token + user + preferences.
- `POST /api/auth/logout` — Record audit logout event.
- `POST /api/auth/forgot-password` — Generate password reset token.
- `POST /api/auth/reset-password` — Reset password using token.
- `GET /api/auth/me` — Fetch current employee profile & preferences.
- `PUT /api/auth/profile` — Update full name, department, job title, avatar URL.
- `PUT /api/auth/password` — Change password with current password verification.

## Documents
- `POST /api/documents/upload` — Multipart upload (`file`: PDF, DOCX, TXT), extracts text via Apache Tika, chunks, and stores vector embeddings.
- `POST /api/documents/{id}/replace` — Replace document file (requires `OWNER` or `EDIT` permission) and re-index vectors.
- `GET /api/documents?section={my|shared-with-me|shared-by-me|favorites|pinned|archived|recent}&q=&fileType=` — List authorized documents.
- `GET /api/documents/{id}` — View document metadata and extracted text preview.
- `GET /api/documents/{id}/download` — Download original file (requires `OWNER`, `DOWNLOAD`, or `EDIT`).
- `PATCH /api/documents/{id}/pin` — Toggle pin status.
- `PATCH /api/documents/{id}/favorite` — Toggle favorite status.
- `PATCH /api/documents/{id}/archive` — Archive document (preserves existing sharing permissions).
- `PATCH /api/documents/{id}/restore` — Restore archived document.
- `DELETE /api/documents/{id}` — Permanently delete document, file, permissions, and vector chunks.

## Employee-to-Employee Sharing
- `GET /api/sharing/employees?q=` — Search registered employees by name or email.
- `POST /api/sharing/documents/{documentId}` — Share document with one or more employees (`VIEW`, `DOWNLOAD`, `EDIT`).
- `GET /api/sharing/documents/{documentId}` — List current recipients and permission levels.
- `PUT /api/sharing/documents/{documentId}/recipients/{recipientId}` — Change recipient permission level.
- `DELETE /api/sharing/documents/{documentId}/recipients/{recipientId}` — Immediately revoke access.

## AI Chat & Semantic RAG
- `POST /api/chat/ask` — Ask a question across authorized documents in the selected response language.
- `POST /api/chat/stream` — SSE streaming endpoint emitting `token` chunks and final `done` payload with sources.
- `GET /api/chat/suggestions` — Suggested prompts generated from user's authorized documents.
- `GET /api/chat/conversations?filter={all|pinned|favorites|archived}&q=` — List conversations.
- `GET /api/chat/conversations/{id}` — Load full conversation message history and source citations.
- `PATCH /api/chat/conversations/{id}/rename` — Rename conversation.
- `PATCH /api/chat/conversations/{id}/pin` — Pin/unpin conversation.
- `PATCH /api/chat/conversations/{id}/favorite` — Favorite/unfavorite conversation.
- `PATCH /api/chat/conversations/{id}/archive` — Archive conversation.
- `PATCH /api/chat/conversations/{id}/restore` — Restore archived conversation.
- `DELETE /api/chat/conversations/{id}` — Delete conversation.
- `PATCH /api/chat/messages/{messageId}/feedback` — Submit `UP` or `DOWN` feedback.

## Dashboard, Search, Notifications & Settings
- `GET /api/dashboard?range={7d|30d|180d}` — Real-time metrics, processing counts, and 4 chart datasets.
- `GET /api/dashboard/search?q=` — Permission-filtered global search across documents, chats, and employees.
- `GET /api/notifications/stream?token=` — Real-time Server-Sent Events notification stream.
- `GET /api/notifications` — List notifications & unread count.
- `PATCH /api/notifications/{id}/read` — Mark single notification read.
- `PATCH /api/notifications/read-all` — Mark all notifications read.
- `GET /api/settings` & `PUT /api/settings` — Persist theme, app language, AI response language, voice language, and notification toggles.
