# Kế hoạch Onboarding & Code Review (FastAPI + Gemini)
**Dành cho:** Lập trình viên mới
**Người hướng dẫn:** Senior Backend Engineer
**Thời gian dự kiến:** 1 - 2 Tuần

## 🚀 Mục tiêu
Giúp nhân sự mới làm quen với cấu trúc dự án FastAPI hiện tại, nắm bắt luồng dữ liệu khi tích hợp Google Gemini AI, đồng thời hoàn thành hai module đang dang dở: 
- Trích xuất dữ liệu tài liệu (Word, Excel, PPT) trên memory với `io.BytesIO`.
- Phân luồng logic upload file lên Gemini.

---

## 📅 Lộ trình Onboarding (Theo ngày)

### Ngày 1-2: Làm quen kiến trúc tổng thể & Luồng dữ liệu
- **Nhiệm vụ 1:** Đọc hiểu file `main.py`
  - Tìm hiểu cách FastAPI khởi tạo ứng dụng, `CORSMiddleware` hoạt động như thế nào.
  - Xem cách các router được gắn vào ứng dụng.
- **Nhiệm vụ 2:** Đọc hiểu `chat.py` & `config.py`
  - Nắm cấu trúc Pydantic models (`ChatRequest`, `ChatResponse`) để biết API nhận và trả về dữ liệu gì.
  - Cách dự án nạp biến môi trường (`GOOGLE_API_KEY`) từ file `.env` qua `config.py`.
- **Thực hành:** 
  - Khởi chạy server FastAPI ở local (`uvicorn main:app --reload`).
  - Gửi thử request Postman/Swagger UI để test endpoint `/chat`.

### Ngày 3-4: Xử lý bộ nhớ (In-memory file processing)
- **Kiến thức cần nạp:** 
  - Tìm hiểu về `io.BytesIO` trong Python (Cách lưu trữ và đọc file ngay trên RAM mà không cần lưu xuống ổ cứng).
  - Đọc Documentations của các thư viện xử lý Office:
    - `python-docx` (đọc Word)
    - `openpyxl` (đọc Excel)
    - `python-pptx` (đọc PowerPoint)
- **Code Reading:** Xem cấu trúc file `file_extractor.py`, hiểu vai trò của dictionary `EXTRACTORS` và luồng điều hướng (routing) tuỳ theo định dạng file.

---

## 🛠️ Kế hoạch Thực thi Tasks (Thực hành Code)

### Giai đoạn 1 (Ngày 5-8): Hoàn thiện `file_extractor.py`
- **Mô tả:** Triển khai các hàm trích xuất text từ file văn phòng.
- **Yêu cầu:** 
  - Đọc nội dung file byte thông qua `io.BytesIO`.
  - Thay thế các khối `TODO` bằng logic trích xuất:
    - `extract_docx`: Lấy toàn bộ paragraph từ Word.
    - `extract_xlsx`: Lấy nội dung từ các sheet Excel (lưu ý giới hạn số lượng cell để tránh tràn RAM).
    - `extract_pptx`: Lấy văn bản từ các slide PowerPoint.
  - Trả về dạng string để ghép vào chuỗi prompt.

### Giai đoạn 2 (Ngày 9-12): Phân luồng logic trong `gemini_service.py`
- **Mô tả:** Cập nhật hàm `ask_gemini_with_file` để xử lý song song 2 luồng dữ liệu.
- **Yêu cầu:**
  - **Luồng 1 (Dữ liệu Text-based):** Nếu file thuộc diện cần trích xuất (có trong `EXTRACTORS`), lấy text trả về và ghép trực tiếp vào câu prompt (VD: `"Nội dung file: <text>. Yêu cầu của người dùng: <prompt>"`).
  - **Luồng 2 (Dữ liệu thô / Hình ảnh, PDF native):** Nếu file không trích xuất được bằng text, sử dụng `client.file.upload` của thư viện Google GenAI để đẩy thẳng file lên Gemini, sau đó gửi prompt kèm URI của file.

---

## 🔍 Tiêu chí Review Code (Checklist dành cho Mentor)

Khi review code cho nhân sự mới, Mentor cần chú ý các điểm sau:

### 1. Style & Best Practices
- [ ] **Type Hints:** Đảm bảo tất cả hàm mới đều có type hint rõ ràng (VD: `def extract_docx(file_bytes: bytes) -> str:`).
- [ ] **Naming Convention:** Tên biến/hàm phải tuân thủ PEP-8 và mang ý nghĩa rõ ràng (tránh đặt tên như `f`, `data1`).

### 2. Xử lý bộ nhớ (Memory Management)
- [ ] **Sử dụng BytesIO:** Kiểm tra xem bạn ấy có bọc file bytes vào `io.BytesIO` đúng cách trước khi truyền cho thư viện đọc file hay không. (Ví dụ: `doc = Document(io.BytesIO(file_bytes))`).
- [ ] **Rò rỉ bộ nhớ (Memory Leaks):** Dù `BytesIO` tự giải phóng, nhưng cần nhắc nhở việc dọn dẹp các object lớn nếu có.

### 3. Xử lý Ngoại lệ (Exception Handling)
- [ ] **File Corrupted:** Try-except khi thư viện không đọc được file (VD: File excel hỏng). Phải trả về thông báo lỗi thân thiện thay vì làm sập (crash) server (HttpException 400).
- [ ] **API Rate Limit / Quota:** Try-except cho các request đẩy lên Gemini. Bắt lỗi `GoogleAPIError` hoặc `ResourceExhausted`.

### 4. Logic Construct Payload
- [ ] Luồng ghép text: Đảm bảo text được ghép gọn gàng, có phân tách rõ ràng giữa phần dữ liệu và câu hỏi của user để tránh việc AI bị nhầm lẫn context (prompt injection).
- [ ] Luồng upload trực tiếp: Xử lý xoá file trên hệ thống Gemini sau khi chat xong (nếu cần thiết) để tiết kiệm dung lượng.

---
### 💡 Hướng dẫn Đưa ra Feedback (Dành cho Mentor)
* **Nếu sai cách truyền `io.BytesIO`:** Đừng chỉ fix code. Hãy giải thích rằng thư viện như `python-docx` yêu cầu một object giống như file (`file-like object`) chứ không phải dữ liệu nhị phân (bytes) thô. `BytesIO` chính là chiếc cầu nối (wrapper) đó.
* **Nếu sai cấu trúc Payload Gemini:** Hãy gợi ý bạn ấy bật chế độ `logging` hoặc `print` payload ra terminal trước khi gửi. Khuyến khích đọc kỹ docs của Google GenAI về định dạng của trường `contents` (nhất là khi kết hợp chữ và file/hình).
