# Reference
Request Files: https://fastapi.tiangolo.com/tutorial/request-files/
→ Phần UploadFile, File(), cách nhận nhiều file, kết hợp với Form().

FastAPI — Async / Sync

Concurrency and async/await: https://fastapi.tiangolo.com/async/
→ Giải thích rõ khi nào dùng def, khi nào dùng async def, threadpool hoạt động ra sao.

Google GenAI SDK (Gemini) — Files API

Docs SDK Python: https://googleapis.github.io/python-genai/
Files API (upload, xử lý PDF/ảnh/tài liệu): https://ai.google.dev/gemini-api/docs/files
→ Phần upload file, giới hạn dung lượng, mime type hỗ trợ.

Đọc và hiểu của AI với tài liệu 
https://ai.google.dev/gemini-api/docs/document-processing

io.BytesIO(file_bytes) là cách biến bytes thành một object "giống file" (file-like object) để các thư viện như python-docx mở được — hầu hết thư viện đọc file Office đều thiết kế để nhận file path hoặc file-like object, không nhận bytes thô.
Đọc thử docs chính thức của từng thư viện nếu bí, đừng đoán API:
python-docx: https://python-docx.readthedocs.io/
openpyxl: https://openpyxl.readthedocs.io/
python-pptx: https://python-pptx.readthedocs.io/
