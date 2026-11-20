# Tài liệu API: Chatbot hỗ trợ học tập với Gemini

**Cập nhật:** 12/10/2026
**Phiên bản API:** 1.0.0 (FastAPI)
**Địa chỉ khi chạy máy cá nhân:** `http://127.0.0.1:8000`

Tài liệu này thay thế mục 3 "Đặc tả API" của `BACKEND_DOCS.md` (08/10/2026): hai endpoint không streaming đã được gỡ.

---

## 1. Thông tin chung

| Mục | Giá trị |
| --- | --- |
| Xác thực | Không có. API Key của Gemini nằm ở server (`.env`), client không bao giờ gửi hay thấy key |
| CORS | Cho phép mọi nguồn (`allow_origins=["*"]`); header `X-Session-Id` được phép đọc từ JavaScript |
| Mã hóa | UTF-8 |
| Tài liệu tương tác | `GET /docs` (Swagger), `GET /redoc` |
| Lưu phiên chat | Trong RAM của server: tắt hoặc khởi động lại server là mất hết phiên |

### Danh sách endpoint

| Phương thức | Đường dẫn | Mục đích | Dữ liệu gửi | Dữ liệu nhận |
| --- | --- | --- | --- | --- |
| `POST` | `/chat/stream` | Chat văn bản, trả lời dạng luồng | JSON | Luồng text |
| `POST` | `/chat-with-file/stream` | Chat kèm tài liệu, trả lời dạng luồng | `multipart/form-data` | Luồng text |
| `DELETE` | `/chat/{session_id}` | Xóa một phiên chat | Không có body | JSON |
| `GET` | `/` | Kiểm tra server còn sống | Không có | JSON |

### Endpoint nội bộ (không thuộc hợp đồng, sẽ bị xóa)

| Phương thức | Đường dẫn | Ghi chú |
| --- | --- | --- |
| `POST` | `/test_genai` | Gọi Gemini với câu hỏi cố định để thử kết nối. Frontend không dùng |

### Các giá trị của `task`

| Giá trị | Mục đích | Đầu ra mong đợi |
| --- | --- | --- |
| `chat` (mặc định) | Hỏi đáp thường | Câu trả lời tự do |
| `summarize` | Tóm tắt bài học | Một đoạn 2-3 câu và các ý chính dạng gạch đầu dòng |
| `explain` | Giải thích khái niệm | Định nghĩa ngắn, ví dụ đời thường, lỗi hiểu nhầm thường gặp |
| `quiz` | Tạo trắc nghiệm | Đúng 5 câu, 4 đáp án A-D, đáp án đúng, giải thích ngắn |

Giá trị ngoài danh sách bị từ chối với mã 422.

---

## 2. `POST /chat/stream`: chat văn bản

**Request:** `Content-Type: application/json`

| Trường | Kiểu | Bắt buộc | Mô tả |
| --- | --- | --- | --- |
| `message` | string | Có | Nội dung người dùng gửi |
| `task` | string | Không | Một trong các giá trị ở bảng trên, mặc định `chat` |
| `session_id` | string hoặc `null` | Không | `null` hoặc bỏ trống để bắt đầu phiên mới |

```json
{
  "message": "Con trỏ trong C là gì?",
  "task": "explain",
  "session_id": null
}
```

**Response 200**

| Thành phần | Giá trị |
| --- | --- |
| Header `Content-Type` | `text/plain; charset=utf-8` |
| Header `X-Session-Id` | `session_id` của phiên (mới hoặc đang tiếp tục) |
| Body | Luồng văn bản UTF-8 được gửi dần từng mảnh. **Không phải JSON**, không phải SSE |

Ví dụ nội dung nhận được: các mảnh nối lại thành `"Con trỏ là một biến lưu địa chỉ ô nhớ..."`.

---

## 3. `POST /chat-with-file/stream`: chat kèm tài liệu

**Request:** `Content-Type: multipart/form-data` (**không** phải JSON)

| Trường | Kiểu | Bắt buộc | Mô tả |
| --- | --- | --- | --- |
| `message` | string | Có | Yêu cầu của người dùng |
| `file` | file | Có | Tài liệu tải lên |
| `task` | string | Không | Giống `/chat/stream`, mặc định `chat` |
| `session_id` | string | Không | Giống `/chat/stream`. Không có thì **không gửi trường này**, đừng gửi chuỗi `"null"` |

**Định dạng file hỗ trợ**

| Loại file | MIME type | Cách xử lý |
| --- | --- | --- |
| `.txt` | `text/plain` | Giải mã UTF-8, ghép vào prompt |
| `.docx` | `application/vnd.openxmlformats-officedocument.wordprocessingml.document` | Trích đoạn văn và bảng, ghép vào prompt |
| `.xlsx` | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` | Trích từng sheet, ghép vào prompt |
| `.pptx` | `application/vnd.openxmlformats-officedocument.presentationml.presentation` | Trích text từng slide, ghép vào prompt |
| PDF, ảnh | `application/pdf`, `image/*` | Upload lên Gemini Files API, Gemini đọc trực tiếp |

Cách xử lý được chọn theo **MIME type do client gửi** (`file.content_type`), không dựa vào đuôi file. Trình duyệt thường tự gán đúng MIME cho các loại trên; với `curl` phải ghi rõ `;type=...`.

**Response 200:** giống `/chat/stream` (luồng text, header `X-Session-Id`).

**Lưu ý cho frontend**

- Dùng `FormData` + `fetch`, **không** tự đặt header `Content-Type`: trình duyệt tự thêm kèm `boundary`.
- Tên trường phải đúng là `message`, `file`, `task`, `session_id`, sai tên sẽ nhận 422.
- Với file văn bản, toàn bộ nội dung được lưu vào lịch sử phiên và gửi lại ở các lượt sau, file dài sẽ tốn nhiều token. File PDF/ảnh chỉ được Google lưu tạm, hết hạn thì lượt sau có thể lỗi.

---

## 4. `DELETE /chat/{session_id}`: xóa phiên chat

| Tham số đường dẫn | Mô tả |
| --- | --- |
| `session_id` | Id lấy từ header `X-Session-Id` |

| Mã | Ý nghĩa | Body |
| --- | --- | --- |
| 200 | Đã xóa | `{"message": "Đã xóa phiên chat."}` |
| 404 | Không tìm thấy phiên | `{"detail": "Không tìm thấy phiên chat."}` |

---

## 5. Quản lý phiên (`session_id`)

Gemini API không tự nhớ giữa các request. Backend giữ mỗi phiên là một đối tượng chat trong RAM, SDK tự gửi kèm lịch sử.

| Client gửi | Backend làm | Client nhận |
| --- | --- | --- |
| Không gửi hoặc `null` | Tạo phiên mới, sinh UUID | `X-Session-Id` mới |
| `session_id` đang tồn tại | Tiếp tục phiên, Gemini nhớ các lượt trước | Cùng `X-Session-Id` |
| `session_id` không tồn tại (tự đặt, đã xóa, server vừa khởi động lại) | **Âm thầm tạo phiên mới** | `X-Session-Id` **mới** |

Quy tắc cho frontend: luôn lưu và gửi lại `session_id` lấy từ **header của response**, không tự đặt. Sau mỗi response nên ghi đè giá trị đã lưu bằng giá trị header mới, vì phiên có thể đã bị thay.

---

## 6. Mã lỗi

Các mã lỗi dưới đây xảy ra **trước khi** luồng bắt đầu (backend lấy chunk đầu tiên từ Gemini trước khi gửi response). Body có dạng `{"detail": "..."}`.

| Mã | Khi nào | `detail` |
| --- | --- | --- |
| 401 | API Key sai hoặc không có quyền (Gemini trả 401/403) | API Key không hợp lệ hoặc không có quyền. |
| 404 | Chỉ `DELETE`: không có phiên | Không tìm thấy phiên chat. |
| 422 | Request sai định dạng (JSON hỏng, thiếu trường, `task` ngoài danh sách, gửi sai kiểu dữ liệu cho endpoint) | **Danh sách** lỗi do FastAPI tự sinh, xem bên dưới |
| 429 | Vượt giới hạn yêu cầu của Gemini | Đã vượt giới hạn yêu cầu, vui lòng thử lại sau. |
| 500 | Lỗi không được bắt, ví dụ file `.docx`/`.xlsx` hỏng không đọc được | Lỗi máy chủ (chưa có thông báo riêng) |
| 502 | Lỗi khác từ phía Gemini | Lỗi từ Gemini: ... |
| 504 | Gemini phản hồi quá lâu (408/504) | Gemini phản hồi quá lâu (timeout). |

**Chú ý với 422:** `detail` là một **mảng**, không phải chuỗi:

```json
{
  "detail": [
    {
      "type": "missing",
      "loc": ["body", "message"],
      "msg": "Field required",
      "input": {}
    }
  ]
}
```

Frontend nên kiểm tra `typeof error.detail === "string"` trước khi hiển thị. Cách đọc nhanh: `json_invalid` là sai cú pháp JSON, `missing` là thiếu trường bắt buộc, `literal_error` là `task` ngoài danh sách, `model_attributes_type` là gửi sai kiểu body (ví dụ gửi form cho endpoint JSON). Trường `loc` chỉ vị trí lỗi.

**Lỗi xảy ra giữa chừng khi đang stream:** nếu Gemini lỗi sau khi đã gửi được vài chữ thì status 200 đã gửi đi, không thể đổi thành mã lỗi. Client sẽ thấy luồng bị cắt hoặc `reader.read()` ném lỗi, nên cần `try/catch` quanh vòng đọc.

---

## 7. Ví dụ gọi API

### 7.1. JavaScript (trình duyệt)

```javascript
const API_URL = "http://127.0.0.1:8000";
let sessionId = null;

async function readStream(response, onText) {
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(typeof error.detail === "string" ? error.detail : "Có lỗi xảy ra.");
  }

  sessionId = response.headers.get("X-Session-Id");     // lưu cho lượt sau

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    // { stream: true }: không vỡ chữ tiếng Việt khi một ký tự bị cắt giữa 2 mảnh
    onText(decoder.decode(value, { stream: true }));
  }
}

// Chat văn bản
async function sendStream(message, task, onText) {
  const response = await fetch(`${API_URL}/chat/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, task, session_id: sessionId }),
  });
  await readStream(response, onText);
}

// Chat kèm file
async function sendStreamWithFile(message, task, file, onText) {
  const formData = new FormData();
  formData.append("message", message);
  formData.append("task", task);
  formData.append("file", file);
  if (sessionId) formData.append("session_id", sessionId);

  // KHÔNG tự đặt Content-Type
  const response = await fetch(`${API_URL}/chat-with-file/stream`, {
    method: "POST",
    body: formData,
  });
  await readStream(response, onText);
}

// Dùng: nối từng mảnh vào bong bóng chat
// await sendStream("Giải thích đệ quy", "explain", (text) => { bubble.textContent += text; });
```

### 7.2. Python (`httpx`)

```python
import sys
import httpx

sys.stdout.reconfigure(encoding="utf-8")   # để console Windows in được tiếng Việt

# Chat văn bản
payload = {"message": "Giải thích đệ quy", "task": "explain", "session_id": None}
with httpx.stream("POST", "http://127.0.0.1:8000/chat/stream", json=payload, timeout=60) as r:
    print("Status:", r.status_code, "| Session:", r.headers.get("x-session-id"))
    for text in r.iter_text():
        print(text, end="", flush=True)

# Chat kèm file
DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
with open("bai_hoc.docx", "rb") as f:
    with httpx.stream(
        "POST",
        "http://127.0.0.1:8000/chat-with-file/stream",
        data={"message": "Tóm tắt giúp mình", "task": "summarize"},
        files={"file": ("bai_hoc.docx", f, DOCX)},
        timeout=60,
    ) as r:
        for text in r.iter_text():
            print(text, end="", flush=True)
```

### 7.3. `curl.exe` (Windows PowerShell)

Gõ `curl.exe`, không gõ `curl` (trong PowerShell `curl` là alias của `Invoke-WebRequest`). Viết trên một dòng.

```powershell
# Chat văn bản: lưu JSON vào body.json (UTF-8) rồi gửi file, tránh dính dấu nháy
curl.exe -N -X POST http://127.0.0.1:8000/chat/stream -H "Content-Type: application/json" --data-binary "@body.json"

# Chat kèm file
curl.exe -N -X POST http://127.0.0.1:8000/chat-with-file/stream -F "message=Tom tat giup minh" -F "task=summarize" -F "file=@bai_hoc.docx;type=application/vnd.openxmlformats-officedocument.wordprocessingml.document"
```

Cờ `-N` tắt bộ đệm của curl để thấy chữ hiện dần. Tiếng Việt có dấu gõ thẳng trên dòng lệnh PowerShell có thể bị hỏng mã hóa, nên dùng file JSON hoặc script Python.

---

## 8. Giới hạn đã biết

- Phiên lưu trong RAM, không tự hết hạn, không dùng chung giữa nhiều worker; `uvicorn --reload` xóa phiên mỗi khi lưu file code.
- Câu trả lời chỉ được ghi vào lịch sử khi stream chạy hết.
- Không có xác thực và giới hạn số lượt gọi.
- Prompt đã ghép mẫu (theo `task`) được lưu trong lịch sử, không phải câu gốc của người dùng.
- Bảng trong `.docx` bị đưa xuống cuối văn bản trích.

---

## 9. Lịch sử thay đổi

| Ngày | Thay đổi |
| --- | --- |
| 12/10/2026 | **Thêm** `POST /chat/stream`, `POST /chat-with-file/stream`; header `X-Session-Id`. **Gỡ** `POST /chat`, `POST /chat-with-file` (client cũ gọi vào sẽ nhận 404/405) |
| 08/10/2026 | Bản đầu: `/chat`, `/chat-with-file`, `DELETE /chat/{session_id}`, bảng mã lỗi |