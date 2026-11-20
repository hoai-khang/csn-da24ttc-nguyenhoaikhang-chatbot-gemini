# Tài liệu Backend: Chatbot hỗ trợ học tập với Gemini API

**Cập nhật:** 08/10/2026
**Phạm vi tài liệu:** các hạng mục backend đã hoàn thành và kiểm thử qua Swagger (`/docs`) trong ngày.

---

## 1. Tổng quan những gì đã hoàn thành

| # | Hạng mục | File liên quan | Trạng thái |
| --- | --- | --- | --- |
| 1 | Sửa lỗi code cũ (import vòng, sai tên hàm SDK, hardcode model) | `file_extractor.py`, `gemini_service.py` | Xong |
| 2 | Trích xuất text từ tài liệu `.txt`, `.docx`, `.xlsx`, `.pptx` | `services/file_extractor.py` | Xong |
| 3 | Chat kèm file (PDF/ảnh upload qua Files API, tài liệu văn bản trích text) | `services/gemini_service.py` | Xong |
| 4 | Xử lý lỗi Gemini theo loại (429, 401, timeout, lỗi khác) | `routers/chat.py` | Xong |
| 5 | Mẫu prompt: chat, tóm tắt, giải thích, trắc nghiệm | `services/prompts.py` | Xong |
| 6 | Lịch sử hội thoại theo phiên (session) | `services/gemini_service.py` | Xong |
| 7 | System prompt | `core/config.py` | Xong |
| 8 | Reset phiên chat | `routers/chat.py` | Xong |

**Chưa làm (theo đề cương):** streaming phản hồi, dọn dẹp `/test_genai`, sắp xếp lại thư mục theo README mục 4.

---

## 2. Cấu trúc module

```
backend/
├── main.py                      # Khởi tạo FastAPI, CORS, include router
├── core/
│   └── config.py                # GOOGLE_API_KEY, GEMINI_MODEL, SYSTEM_PROMPT
├── schemas/
│   └── chat.py                  # ChatRequest, ChatResponse, TaskType
├── services/
│   ├── gemini_service.py        # Gọi Gemini, quản lý phiên chat
│   ├── file_extractor.py        # Trích text từ file tài liệu
│   └── prompts.py               # Các mẫu prompt theo task
└── routers/
    └── chat.py                  # Các endpoint HTTP
```

Phân tách trách nhiệm:

- **routers**: nhận request HTTP, chuyển lỗi của Gemini thành mã HTTP phù hợp.
- **services**: xử lý nghiệp vụ, không biết gì về HTTP.
- **schemas**: định nghĩa và kiểm tra dữ liệu vào/ra (Pydantic).
- **core**: cấu hình tập trung.

---

## 3. Đặc tả API (hợp đồng cho frontend)

### 3.1. `POST /chat`: chat văn bản

**Request** (`application/json`)

| Trường | Kiểu | Bắt buộc | Mô tả |
| --- | --- | --- | --- |
| `message` | string | Có | Nội dung người dùng gửi |
| `task` | string | Không | `chat` (mặc định), `summarize`, `explain`, `quiz` |
| `session_id` | string hoặc null | Không | Bỏ trống để bắt đầu phiên mới |

```json
{
  "message": "Con trỏ trong C là gì?",
  "task": "explain",
  "session_id": null
}
```

**Response 200**

```json
{
  "reply": "Nội dung trả lời của Gemini...",
  "session_id": "a1f643bc-07cb-46fd-97e8-36144174021a"
}
```

### 3.2. `POST /chat-with-file`: chat kèm tài liệu

**Request** (`multipart/form-data`, **không** phải JSON)

| Trường | Kiểu | Bắt buộc | Mô tả |
| --- | --- | --- | --- |
| `message` | string | Có | Yêu cầu của người dùng |
| `file` | file | Có | Tài liệu tải lên |
| `task` | string | Không | Giống `/chat`, mặc định `chat` |
| `session_id` | string | Không | Giống `/chat` |

Định dạng file được hỗ trợ:

| Loại file | MIME type | Cách xử lý |
| --- | --- | --- |
| `.txt` | `text/plain` | Giải mã UTF-8, ghép vào prompt |
| `.docx` | `application/vnd.openxmlformats-officedocument.wordprocessingml.document` | Trích đoạn văn và bảng, ghép vào prompt |
| `.xlsx` | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` | Trích từng sheet, ghép vào prompt |
| `.pptx` | `application/vnd.openxmlformats-officedocument.presentationml.presentation` | Trích text từng slide, ghép vào prompt |
| PDF, ảnh | `application/pdf`, `image/*` | Upload lên Gemini Files API, Gemini đọc trực tiếp |

**Response 200:** giống `/chat`.

**Lưu ý cho frontend:** khi dùng `FormData` + `fetch`, **không** tự đặt header `Content-Type`; trình duyệt tự thêm kèm `boundary`. Tên trường phải đúng là `message`, `file`, `task`, `session_id`, nếu không sẽ nhận lỗi 422.

### 3.3. `DELETE /chat/{session_id}`: xóa phiên chat

| Mã | Ý nghĩa |
| --- | --- |
| 200 | `{"message": "Đã xóa phiên chat."}` |
| 404 | Không tìm thấy phiên chat |

### 3.4. Bảng mã lỗi

| Mã | Khi nào | `detail` |
| --- | --- | --- |
| 401 | API Key sai hoặc không có quyền (Gemini trả 401/403) | API Key không hợp lệ hoặc không có quyền. |
| 422 | Request sai định dạng (JSON hỏng, thiếu trường, `task` ngoài danh sách) | Do FastAPI tự sinh, xem mục 6.1 |
| 429 | Vượt giới hạn yêu cầu của Gemini | Đã vượt giới hạn yêu cầu, vui lòng thử lại sau. |
| 502 | Lỗi khác từ phía Gemini | Lỗi từ Gemini: ... |
| 504 | Gemini phản hồi quá lâu (408/504) | Gemini phản hồi quá lâu (timeout). |

Frontend chỉ cần đọc `response.status` và trường `detail` của body để hiển thị đúng thông báo.

---

## 4. Chi tiết từng hạng mục

### 4.1. Sửa lỗi code cũ

| Lỗi | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| `file_extractor.py` tự import chính nó | Import vòng (circular import) | Xóa dòng import, các hàm đã nằm trong file |
| Dict `EXTRACTORS` báo `NameError` | Dict đặt trước khi các hàm được định nghĩa; Python chạy từ trên xuống | Đặt dict ở cuối file |
| `client.file.upload` | Sai tên thuộc tính | Đổi thành `client.files.upload` |
| `content=` trong `generate_content` | Sai tên tham số | Đổi thành `contents=` |
| `raise NotImplementedError` đứng trước `return` | Code phía sau không bao giờ chạy | Xóa, viết logic thật |
| Hardcode tên model | Khó đổi model | Dùng biến `GEMINI_MODEL` trong `config.py` |
| `Form(...)`/`UploadFile` báo thiếu thư viện | Thiếu `python-multipart` | `pip install python-multipart` |

### 4.2. Trích xuất text từ tài liệu (`file_extractor.py`)

Thiết kế dùng **dict ánh xạ** `MIME type -> hàm xử lý`, thay vì chuỗi `if/elif` dài:

```python
EXTRACTORS = {
    "text/plain": extract_text_from_txt,
    "application/...wordprocessingml.document": extract_text_from_docx,
    "application/...spreadsheetml.sheet": extract_text_from_xlsx,
    "application/...presentationml.presentation": extract_text_from_pptx,
}
```

Thêm loại file mới chỉ cần viết một hàm và thêm một dòng vào dict.

Điểm cần nhớ:

- `io.BytesIO(file_bytes)` biến dữ liệu bytes trong RAM thành "file giả" để các thư viện (`python-docx`, `openpyxl`, `python-pptx`) đọc được.
- `.txt` dùng `decode("utf-8-sig", errors="replace")`: `utf-8-sig` tự bỏ ký tự BOM (hay xuất hiện khi lưu bằng Notepad), `errors="replace"` tránh làm sập request khi gặp byte lỗi.
- `.docx`: đọc cả đoạn văn (`document.paragraphs`) và bảng (`document.tables`). **Hạn chế:** nội dung bảng bị đưa xuống cuối, không đúng vị trí gốc.
- `.xlsx`: dùng `data_only=True` để lấy giá trị đã tính của công thức, thay vì chuỗi công thức.

### 4.3. Điều hướng xử lý file (`ask_gemini_with_file`)

```text
Nhận file + MIME type
        |
        v
needs_text_extraction(mime_type)?
   |                          |
  Có                        Không (PDF, ảnh)
   |                          |
extract_text -> chuỗi         client.files.upload -> list
contents = prompt + text      contents = [file_đã_upload, prompt]
   |                          |
   +----------+---------------+
              v
     chat.send_message(contents)
```

- Nhánh text: `contents` là một **chuỗi `str`**, không cần upload.
- Nhánh file: `contents` là một **`list`** gồm file và câu hỏi.
- Cả hai nhánh dùng chung một lần gọi gửi tin nhắn (nguyên tắc DRY).

### 4.4. Mẫu prompt (`prompts.py`)

| `task` | Mục đích | Đầu ra mong đợi |
| --- | --- | --- |
| `chat` | Hỏi đáp thường | Giữ nguyên câu hỏi |
| `summarize` | Tóm tắt bài học | 1 đoạn tóm tắt 2-3 câu + các ý chính dạng gạch đầu dòng |
| `explain` | Giải thích khái niệm khó | Định nghĩa, ví dụ đời thường, lỗi hiểu nhầm thường gặp |
| `quiz` | Tạo trắc nghiệm | Đúng 5 câu, 4 đáp án A-D, đáp án đúng, giải thích ngắn |

Cách hoạt động:

- Mỗi mẫu là một chuỗi có chỗ `{message}`; hàm `build_prompt(task, message)` dùng `str.format` để điền yêu cầu của người dùng vào.
- `str.format` chỉ đọc dấu `{}` trong **mẫu**, không đọc trong `message`, nên người dùng gõ code có dấu `{ }` vẫn an toàn. Ngược lại, không viết dấu `{ }` nào khác trong mẫu.
- `task` được kiểm tra bằng `Literal["chat", "summarize", "explain", "quiz"]` trong schema, giá trị ngoài danh sách bị từ chối với 422.

### 4.5. Quản lý phiên chat (session)

Gemini API không tự nhớ giữa các request. SDK cung cấp `client.chats.create()`, trả về đối tượng `chat` tự lưu lịch sử và gửi kèm mỗi lần gọi `chat.send_message()`.

Backend giữ các đối tượng `chat` trong một dict ở RAM:

```python
chat_sessions: dict[str, Chat] = {}
```

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant BE as Backend
    participant G as Gemini

    FE->>BE: POST /chat (không có session_id)
    BE->>BE: Tạo chat mới + sinh UUID
    BE->>G: send_message
    G-->>BE: reply
    BE-->>FE: { reply, session_id: "abc..." }

    FE->>BE: POST /chat (session_id: "abc...")
    BE->>BE: Tìm chat theo session_id
    BE->>G: send_message (SDK gửi kèm lịch sử)
    G-->>BE: reply
    BE-->>FE: { reply, session_id: "abc..." }
```

Quy tắc:

- Không gửi `session_id` (hoặc `null`): tạo phiên mới.
- Gửi `session_id` đang tồn tại: tiếp tục phiên đó, Gemini nhớ các lượt trước.
- Gửi `session_id` không tồn tại (tự đặt, đã bị xóa, server vừa khởi động lại): **tạo phiên mới và trả về id mới** trong response. Frontend phải luôn dùng `session_id` lấy từ response, không tự đặt.

### 4.6. System prompt

Định nghĩa trong `core/config.py` (`SYSTEM_PROMPT`) và truyền cho phiên chat qua `types.GenerateContentConfig(system_instruction=...)`. Đây là cách SDK gán vai trò cho mô hình, tách riêng khỏi tin nhắn người dùng. Hiện tại vai trò là trợ lý học tập cho sinh viên Công nghệ thông tin, luôn trả lời bằng tiếng Việt.

### 4.7. Xử lý lỗi Gemini

Dùng lớp lỗi có sẵn `google.genai.errors.APIError` (có thuộc tính `.code` và `.message`), không tự tạo lớp lỗi riêng. Hàm `convert_gemini_error` đổi lỗi này thành `HTTPException` theo bảng ở mục 3.4. Các endpoint bọc lời gọi trong `try/except errors.APIError`.

---

## 5. Kết quả kiểm thử (qua Swagger)

| Trường hợp | Kết quả mong đợi | Kết quả |
| --- | --- | --- |
| `/chat` với `task = explain` | Có đủ định nghĩa, ví dụ, hiểu nhầm | Đạt |
| `/chat-with-file` với `.txt`, `task = quiz` | Đúng 5 câu, mỗi câu 4 đáp án | Đạt |
| `/chat-with-file` với PDF và DOCX | Trả lời dựa trên nội dung file | Đạt |
| `task` không hợp lệ (ví dụ `"abc"`) | 422 | Đạt |
| Gửi tin "Tôi tên là X", rồi hỏi lại bằng `session_id` do server trả về | Gemini nhớ tên | Đạt |
| Hỏi lại **không** gửi `session_id` | Gemini không nhớ (phiên mới) | Đạt |
| `DELETE /chat/{session_id}` rồi chat lại | Phiên cũ bị xóa, ngữ cảnh mất | Đạt |

---

## 6. Sự cố gặp phải và cách xử lý (ghi chú cho báo cáo)

### 6.1. Lỗi 422 khi test trên Swagger

- **Triệu chứng:** `"type": "json_invalid"`, `"error": "Expecting ',' delimiter"`.
- **Nguyên nhân:** body JSON thiếu dấu phẩy giữa hai trường. Request bị FastAPI từ chối trước khi vào code xử lý.
- **Cách đọc lỗi 422:** `json_invalid` là sai cú pháp JSON; `missing` là thiếu trường bắt buộc; `literal_error` là giá trị ngoài danh sách cho phép. Trường `loc` chỉ vị trí lỗi.

### 6.2. Bot "không nhớ tên" dù đã có session

- **Nguyên nhân:** khi test, `session_id` được tự gõ là `"1"` ở cả hai request. Chuỗi này không tồn tại trong `chat_sessions` nên mỗi lần backend tạo một phiên mới.
- **Cách xử lý:** dùng đúng `session_id` (UUID) do backend trả về trong response của lượt đầu tiên.

### 6.3. `No module named 'google'` và cảnh báo Pylance

- **Nguyên nhân:** lệnh chạy chỉ định đường dẫn Python của MSYS2 thay vì Python của `venv`; Pylance cũng đang dùng interpreter khác.
- **Cách xử lý:** chạy bằng `python -m uvicorn main:app --reload --port 8000` trong terminal có `(venv)`, và chọn interpreter `backend\venv\Scripts\python.exe` trong VS Code (`Python: Select Interpreter`). Cài thư viện bằng `python -m pip install ...` để chắc chắn vào đúng môi trường.

### 6.4. `NameError` ở dòng `def convert_gemini_error(...)`

- **Nguyên nhân:** chú thích kiểu (`errors.APIError`, `HTTPException`) được Python đọc ngay khi chạy dòng `def`, nên thiếu import ở đầu file sẽ gây lỗi lúc khởi động.
- **Cách xử lý:** bảo đảm `routers/chat.py` có `from fastapi import ..., HTTPException` và `from google.genai import errors`.

---

## 7. Giới hạn hiện tại

- **Phiên chat lưu trong RAM:** tắt server là mất. `uvicorn --reload` cũng xóa phiên mỗi khi lưu file code, nên khi test thấy bot "quên" thì kiểm tra nguyên nhân này trước. Phù hợp với phạm vi "quản lý lịch sử trong phiên làm việc, chưa dùng cơ sở dữ liệu" của đề cương.
- **Phiên không tự hết hạn:** dict lớn dần theo thời gian.
- **Nội dung file nằm trong lịch sử:** với file văn bản, toàn bộ nội dung được gửi lại ở các lượt sau trong cùng phiên, file dài sẽ tốn nhiều token. File PDF/ảnh upload qua Files API chỉ được Google lưu tạm, hết hạn thì lượt sau có thể lỗi.
- **Prompt đã ghép mẫu được lưu trong lịch sử**, không phải câu gốc của người dùng.
- **Chạy nhiều worker:** mỗi worker có dict riêng, phiên không dùng chung được.
- **Chưa streaming:** `/chat` trả toàn bộ phản hồi một lần.
- **Bảng trong `.docx`** bị đưa xuống cuối văn bản trích.

---

## 8. Việc cần làm tiếp

1. **Streaming:** dùng `chat.send_message_stream()` của SDK và `StreamingResponse` của FastAPI.
2. **Dọn dẹp:** xóa endpoint `/test_genai` trong `main.py`; sắp xếp thư mục đúng mục 4 README.
3. **Cập nhật README cho khớp đề cương:**
   - README mục 3.2 ghi "không streaming" nhưng đề cương yêu cầu streaming.
   - Đề cương chỉ nêu tài liệu `.txt`, code hiện hỗ trợ rộng hơn (phần vượt phạm vi, nên ghi rõ là mở rộng).
   - Đề cương ghi "chưa triển khai cơ sở dữ liệu" nhưng bảng kế hoạch tuần 2 có nhắc "cơ sở dữ liệu"; cần thống nhất.
4. **Tùy chọn:** trả 404 khi `session_id` có gửi lên nhưng không tồn tại, để lỗi lộ ra rõ hơn thay vì âm thầm tạo phiên mới.
