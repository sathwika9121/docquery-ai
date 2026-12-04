# Real-World End-to-End Testing & Validation Guide (DOCQUERY AI)

## 1. Registration & Input Validation Checks
- **Alphabets-Only Name**: Attempt to enter numbers or symbols in Full Name (e.g., `John123` or `John@Doe`). Confirm digits are stripped/blocked and validation rejects invalid names, while `John Doe` succeeds.
- **Email Format**: Test invalid formats such as `john.doe` or `john@company` and verify error feedback before submission; test `john.doe@company.com`.
- **Country Code (Numeric) & Phone Number Format**: Enter `1` or `+1` in Country (No.) and `5550192834` in Phone Number; verify letters are rejected and numeric values submit cleanly.
- **Password Length**: Verify passwords shorter than 8 characters show a validation error.

## 2. Document Upload, Semantic RAG & AI Q&A
- Register Employee 1 (`John Doe`, `john.doe@company.com`).
- Open **My Documents**, upload `Company_HR_and_IT_Policy_2026.txt` (or a `.pdf` / `.docx` file).
- Confirm the document card displays `PROCESSED` and chunk count > 0.
- Open **AI Assistant**, ask a question (e.g., *"How many days of paid annual leave do employees get?"*), and verify the streamed answer and source excerpts appear.

## 3. Employee-to-Employee Document Sharing & Permission Enforcement
- Open an Incognito/private window and register Employee 2 (`Jane Smith`, `jane.smith@company.com`).
- In John Doe's **My Documents** view, click **Share** on the uploaded document card.
- Search for `Jane Smith` or `jane.smith@company.com`, select her, choose `VIEW`, and click **Share**.
- Verify Jane Smith sees the document under **Shared With Me**, can query it in **AI Assistant**, and cannot download it until John upgrades her permission to `DOWNLOAD`.
- Click **Revoke** in John's Share modal and confirm Jane immediately loses access.

## 4. Multilingual, Voice, Pin/Archive & Theme Persistence
- Switch the top-bar Application Language (e.g., Telugu, Hindi, Spanish, French, German) and AI Answer language in **AI Assistant**.
- Test microphone voice input and text-to-speech playback controls.
- Pin, favorite, and archive documents/conversations; toggle Light, Dark, and System themes and refresh the page to confirm database persistence.
