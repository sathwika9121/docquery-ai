# DOCQUERY AI — Intelligent Company Knowledge & Document Sharing Platform

A complete, dynamic, full-stack SaaS application built with **React + Vite + Tailwind CSS** on the frontend, **Java 17 + Spring Boot 3.4 + Spring Security + JWT + SSE** on the backend, **MySQL 8** for relational & vector chunk storage, **Apache Tika** for PDF/DOCX/TXT extraction, **Semantic RAG** for document Q&A, **13-language internationalization (`i18next`)**, and **Web Speech API** voice input/output.

## Architecture Highlights
- **Single Unified Role (`EMPLOYEE`)**: No Admin or Manager roles exist. Access control is enforced strictly at the document level via ownership and explicit employee-to-employee permissions (`VIEW`, `DOWNLOAD`, `EDIT`).
- **Genuine Semantic RAG Pipeline**:
  1. Upload (`PDF`, `DOCX`, `TXT`) -> File validation -> Apache Tika text extraction -> Overlapping semantic chunking (`850` chars, `150` overlap) -> Dense vector embeddings (`text-embedding-3-small` when `OPENAI_API_KEY` is provided, or built-in 256-dim dense semantic hashing fallback) -> Stored in `document_chunks`.
  2. Query -> Embed employee question -> Cosine similarity search strictly filtered to documents owned by or shared with the authenticated employee -> Grounded answer generation with source citations and excerpts.
- **13 Supported Languages**: English, Telugu, Hindi, Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati, Urdu, Spanish, French, and German (both UI localization and AI response language).
- **Real-Time Notifications**: Server-Sent Events (`/api/notifications/stream`) push instant toast & bell alerts when documents are shared, permissions change, access is revoked, or document indexing finishes.

## Quick Start on Windows
1. Extract this ZIP file.
2. Copy `.env.example` to `.env` (optional: add your `OPENAI_API_KEY`).
3. Double-click **`start-windows.bat`** (or run the commands below manually).

### Manual Startup Commands
**Terminal 1 — MySQL Database:**
```powershell
docker compose up -d
```
*(Or ensure local MySQL 8 is running on `localhost:3306` with `root` / `root`.)*

**Terminal 2 — Spring Boot Backend:**
```powershell
cd backend
mvn spring-boot:run
```

**Terminal 3 — React + Vite Frontend:**
```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in Chrome or Edge.
