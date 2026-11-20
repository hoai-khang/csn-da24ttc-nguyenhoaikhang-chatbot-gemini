# Tài liệu Backend: Streaming phản hồi

**Cập nhật:** 12/10/2026
**Phạm vi tài liệu:** các hạng mục backend hoàn thành trong ngày, không tính giao diện. Tiếp nối `BACKEND_DOCS.md` (08/10/2026).

---

## 1. Tổng quan những gì đã hoàn thành

| # | Hạng mục | File liên quan | Trạng thái |
| --- | --- | --- | --- |
| 1 | Streaming chat văn bản: `POST /chat/stream` | `services/gemini_service.py`, `routers/chat.py` | Xong, đã kiểm thử |
| 2 | Streaming chat kèm file: `POST /chat-with-file/stream` | `services/gemini_service.py`, `routers/chat.py` | Đã viết xong, **chưa ghi nhận kết quả kiểm thử** |
| 3 | Trả `session_id` qua header `X-Session-Id`, cho phép trình duyệt đọc header này | `routers/chat.py`, `main.py` | Xong |
| 4 | Bắt lỗi Gemini **trước khi** stream bắt đầu để trả đúng mã 429/401/504/502 | `routers/chat.py` | Xong |
| 5 | Gỡ endpoint không streaming (`/chat`, `/chat-with-file`) và hàm `ask_gemini`, `ask_gemini_with_file` | `routers/chat.py`, `services/gemini_service.py` | Xong |
| 6 | Dọn import sai, bổ sung import `Worksheet` | `routers/chat.py`, `services/file_extractor.py` | Xong |
| 7 | Kiểm thử `/chat/stream` bằng script Python (`httpx`) | `test_chat.py` | Đạt |

**Chưa làm:** bắt lỗi file hỏng (trả 400), xóa `/test_genai`, xử lý lỗi xảy ra giữa chừng khi đang stream, giới hạn số lượt gọi, cập nhật README (mục 3.2 vẫn ghi "chưa streaming").

### Thay đổi so với tài liệu 08/10

- Mục 3.1 (`POST /chat`) và 3.2 (`POST /chat-with-file`) của tài liệu cũ **không còn đúng**: hai endpoint này đã bị gỡ. Xem `API_DOCS.md` để biết hợp đồng mới.
- Mục "Chưa làm: streaming" của tài liệu cũ đã hoàn thành.
- Các mục kiểm thử trong tài liệu cũ dùng `/chat` nên cần chạy lại trên endpoint stream nếu muốn đưa vào báo cáo.

---

## 2. Cấu trúc module (file thay đổi được đánh dấu)

```
backend/
├── main.py                      # [sửa] thêm expose_headers cho CORS
├── core/
│   └── config.py
├── schemas/
│   └── chat.py                  # giữ nguyên (ChatResponse hiện không endpoint nào dùng)
├── services/
│   ├── gemini_service.py        # [sửa] thay hàm ask_* bằng bản stream
│   ├── file_extractor.py        # [sửa] thêm import Worksheet
│   └── prompts.py
└── routers/
    └── chat.py                  # [sửa] endpoint stream, hàm build_stream_response
```

---

## 3. Chi tiết từng hạng mục

### 3.1. Cách streaming hoạt động

```mermaid
sequenceDiagram
    participant FE as Client
    participant BE as Backend
    participant G as Gemini

    FE->>BE: POST /chat/stream (JSON)
    BE->>G: chat.send_message_stream(prompt)
    G-->>BE: chunk đầu tiên
    BE-->>FE: 200 + header X-Session-Id
    BE-->>FE: chunk 1
    G-->>BE: chunk 2
    BE-->>FE: chunk 2
    G-->>BE: ...
    BE-->>FE: ... (kết thúc luồng)
```

1. SDK cung cấp sẵn `chat.send_message_stream(...)`, dùng giống `send_message` (vẫn tự nhớ lịch sử) nhưng trả về **iterator**: mỗi lần lặp ra một chunk có thuộc tính `.text`.
2. FastAPI dùng `StreamingResponse` để đẩy từng chunk xuống client.
3. Client đọc từng mảnh và nối vào giao diện.

### 3.2. Tầng service (`gemini_service.py`)

Hai hàm mới, cùng khuôn với hàm cũ nhưng trả về `(session_id, stream)` thay vì `(session_id, reply)`:

| Hàm | Dùng cho | Điểm khác biệt |
| --- | --- | --- |
| `ask_gemini_stream(message, task, session_id)` | Chat văn bản | Gọi `chat.send_message_stream(prompt)` |
| `ask_gemini_with_file_stream(message, file_bytes, mime_type, task, session_id)` | Chat kèm file | Giữ nguyên nhánh xử lý file (trích text hoặc upload Files API), rồi gọi `chat.send_message_stream(contents)` |

Hai hàm không còn `response.text` vì lúc này chưa có câu trả lời hoàn chỉnh, service chỉ trao "vòi nước" (`stream`) cho router. `get_or_create_chat` và `build_prompt` không đổi.

### 3.3. Tầng router (`routers/chat.py`)

Hàm dùng chung `build_stream_response(session_id, stream)` cho cả hai endpoint:

```python
first_chunk = next(stream, None)          # lấy chunk đầu ngay tại đây

def text_generator():
    if first_chunk is not None:
        yield first_chunk.text or ""      # .text có thể là None
        for chunk in stream:
            yield chunk.text or ""

return StreamingResponse(
    text_generator(),
    media_type="text/plain; charset=utf-8",
    headers={"X-Session-Id": session_id},
)
```

Các quyết định thiết kế:

| Quyết định | Lý do |
| --- | --- |
| Lấy chunk đầu tiên bằng `next(stream, None)` trong khối `try/except` | `send_message_stream` là generator, gọi nó chưa chạy gì, chỉ khi lặp mới thật sự gọi Gemini. Nếu lỗi (429, sai API key) xảy ra bên trong `text_generator` thì FastAPI đã gửi status 200, không đổi thành lỗi được nữa. Lấy chunk đầu trước thì lỗi nổ ra **trước** khi response bắt đầu và `convert_gemini_error` hoạt động bình thường |
| `next(stream, None)` thay vì `next(stream)` | Stream rỗng thì trả `None` thay vì ném `StopIteration` |
| `session_id` nằm trong header `X-Session-Id`, không nằm trong body | Body là luồng chữ liên tục, không có chỗ nhét JSON `{reply, session_id}`. Header được gửi trước body nên phù hợp |
| `def` thường, không dùng `async def` | FastAPI chạy hàm `def` trong threadpool, `StreamingResponse` cũng chạy generator đồng bộ trong threadpool nên server không bị nghẽn. Đơn giản nhất khi mới học. SDK có bản async (`client.aio.chats`) để học sau |
| Tách `build_stream_response` | Hai endpoint dùng chung đúng đoạn này, viết hai lần thì sau này sửa một chỗ dễ quên chỗ còn lại |
| Kiểu trả về `text/plain; charset=utf-8` | Luồng chữ thuần, client chỉ cần nối chuỗi |

### 3.4. CORS (`main.py`)

Trình duyệt mặc định **giấu** các header tùy chỉnh khỏi JavaScript. Phải khai báo:

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Session-Id"],
)
```

Thiếu dòng `expose_headers`, `response.headers.get("X-Session-Id")` ở frontend luôn trả `null`, phiên chat không bao giờ được giữ.

### 3.5. Gỡ endpoint không streaming

Lý do gỡ: frontend hiện tại chỉ là bản demo do cùng một người kiểm soát cả hai phía, giữ code dư không có lợi.

| Đã gỡ | Thay bằng |
| --- | --- |
| `POST /chat`, hàm `ask_gemini` | `POST /chat/stream`, `ask_gemini_stream` |
| `POST /chat-with-file`, hàm `ask_gemini_with_file` | `POST /chat-with-file/stream`, `ask_gemini_with_file_stream` |

Những thứ **giữ lại** (không được xóa nhầm): `convert_gemini_error`, `DELETE /chat/{session_id}`, `get_or_create_chat`, `ChatResponse` (chưa dùng nhưng sẽ cần khi muốn trả JSON).

Khi sau này cần câu trả lời trọn vẹn (lưu cơ sở dữ liệu, phân tích 5 câu quiz thành JSON), không viết lại hàm không-stream mà gom chunk ngay trong `text_generator`:

```python
full_text = ""
for chunk in stream:
    full_text += chunk.text or ""
    yield chunk.text or ""
# đến đây full_text là toàn bộ câu trả lời
```

Nguyên tắc rút ra: **thêm cái mới, chạy được rồi mới bỏ cái cũ**, và commit trước khi xóa.

---

## 4. Kết quả kiểm thử

| Trường hợp | Kết quả mong đợi | Kết quả |
| --- | --- | --- |
| `POST /chat/stream` bằng `test_chat.py` (`httpx.stream`) | Status 200, có `X-Session-Id`, chữ hiện dần trong terminal | Đạt |
| `POST /chat-with-file/stream` với `.docx` | Trả lời dựa trên nội dung file, chữ hiện dần | **Chưa ghi nhận** |
| Gửi lại với `session_id` nhận từ header | Gemini nhớ ngữ cảnh | **Chưa ghi nhận** |
| Gửi sai định dạng (ví dụ `-F` vào endpoint JSON) | 422 | Xảy ra ngoài ý muốn trong lúc test, xem mục 5.3 |

> Bổ sung kết quả ở các dòng "Chưa ghi nhận" sau khi chạy `test_stream.py` (file) và hai lượt chat liên tiếp trước khi đưa vào báo cáo.

Lưu ý khi kiểm thử: Swagger (`/docs`) chỉ hiện kết quả **sau khi** stream xong nên không thấy được hiệu ứng chữ hiện dần. Dùng script Python hoặc `curl.exe -N`.

---

## 5. Sự cố gặp phải và cách xử lý (ghi chú cho báo cáo)

### 5.1. `curl -N` báo lỗi trong PowerShell

- **Triệu chứng:** `Invoke-WebRequest : A parameter cannot be found that matches parameter name 'N'`.
- **Nguyên nhân:** trong PowerShell, `curl` chỉ là tên gọi tắt (alias) của `Invoke-WebRequest`, không phải chương trình curl thật. Ngoài ra ký tự nối dòng của bash là `\`, còn PowerShell dùng dấu backtick `` ` ``.
- **Cách xử lý:** gọi `curl.exe` (curl thật), viết lệnh trên một dòng, hoặc dùng script Python để tránh rắc rối về dấu nháy.
- **Tiếng Việt thành `t?t`:** do console Windows mã hóa khác UTF-8. Trình duyệt và script Python gửi UTF-8 chuẩn nên không gặp lại.

### 5.2. `ModuleNotFoundError: No module named 'app'`

- **Nguyên nhân:** lệnh chạy là `uvicorn app:app` (hoặc `app.main:app`). Phần trước dấu `:` là tên module Python mà uvicorn import; dự án có file `main.py` nên phải là `main:app`.
- **Cách xử lý:** đứng trong `backend/` và chạy `python -m uvicorn main:app --reload --port 8000`. Nếu chạy bằng nút trong IDE, kiểm tra cấu hình Run có ghi `app:app` hay không.

### 5.3. Lỗi 422 `model_attributes_type` kèm `UnicodeDecodeError`

- **Triệu chứng:** `'type': 'model_attributes_type'`, `'msg': 'Input should be a valid dictionary or object to extract fields from'`; ngay sau đó là `UnicodeDecodeError: 'utf-8' codec can't decode byte 0xf4`.
- **Nguyên nhân gốc:** lệnh curl dùng `-F` (multipart form) để gọi `/chat/stream`, endpoint này nhận JSON (`ChatRequest`). FastAPI từ chối vì body không phải JSON object.
- **Nguyên nhân phụ:** chữ `ô` trong "tôi" bị PowerShell mã hóa theo Windows-1252 (byte `\xf4`), không phải UTF-8. Khi FastAPI cố đưa nội dung lỗi vào thông báo 422 thì việc giải mã bị sập, nên client thấy 500 thay vì 422.
- **Cách xử lý:** gửi đúng định dạng cho từng endpoint:

| Endpoint | Nhận | Cách gọi |
| --- | --- | --- |
| `/chat/stream` | JSON | `-H "Content-Type: application/json" --data-binary "@body.json"` hoặc `httpx.stream(..., json=payload)` |
| `/chat-with-file/stream` | Form + file | `-F ...` hoặc `httpx.stream(..., data=..., files=...)` |

---

## 6. Giới hạn hiện tại

Các giới hạn ở mục 7 của tài liệu 08/10 (phiên trong RAM, không tự hết hạn, nhiều worker, bảng `.docx` bị đưa xuống cuối...) **vẫn còn**. Bổ sung từ phần streaming:

- **Lỗi giữa chừng:** nếu Gemini lỗi sau khi đã gửi được vài chữ thì status 200 đã gửi đi, backend không đổi được nữa; client chỉ thấy luồng bị cắt.
- **Lịch sử có thể không được lưu:** SDK chỉ ghi câu trả lời vào lịch sử khi stream chạy hết. Người dùng đóng tab giữa chừng thì lượt đó có thể không được ghi nhớ.
- **File hỏng:** `.docx` hoặc `.xlsx` lỗi làm `extract_text` ném lỗi chung, FastAPI trả 500 thay vì 400 "File không hợp lệ".
- **Phụ thuộc MIME type:** việc chọn nhánh trích text hay upload dựa vào `file.content_type` do client gửi. Nếu client gửi `application/octet-stream` cho file `.docx`, file bị đưa sang Files API thay vì trích text.
- **Chưa giới hạn số lượt gọi:** không có xác thực hay rate limit, ai gọi được backend cũng tiêu hạn mức Gemini. `POST /test_genai` vẫn còn và cũng gọi Gemini không cần xác thực.
- **Mỗi luồng stream giữ một thread** của threadpool cho đến khi kết thúc.

---

## 7. Việc cần làm tiếp

1. **Kiểm thử:** chạy `test_stream.py` cho `/chat-with-file/stream` và hai lượt chat liên tiếp để xác nhận `session_id` hoạt động, rồi cập nhật mục 4.
2. **Bắt lỗi file hỏng:** bọc `extract_text` trong `try/except`, trả 400 "File không hợp lệ".
3. **Dọn dẹp:** xóa `/test_genai` trong `main.py`.
4. **Cập nhật README:** mục 3.1 và 3.2 (đã có streaming, đã gỡ `/chat`), mục 3.2 "Streaming Response" chuyển sang đã hoàn thành.
5. **Khi lên mạng thật:** thu hẹp `allow_origins`, thêm giới hạn số lượt gọi.
6. **Tùy chọn:** học `async/await` và `client.aio.chats` nếu cần chịu nhiều người dùng cùng lúc.