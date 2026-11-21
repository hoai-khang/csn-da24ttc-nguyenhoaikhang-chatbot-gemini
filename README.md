# Chatbot hỗ trợ học tập sử dụng Google Gemini API

**[Mở bản demo](https://csn-da24ttc-nguyenhoaikhang-chatbot.vercel.app/)**

Ứng dụng giúp sinh viên Công nghệ thông tin ôn bài bằng tiếng Việt. Sinh viên có thể hỏi tiếp về một khái niệm đang học, gửi tài liệu để tóm tắt hoặc tạo câu hỏi trắc nghiệm để tự kiểm tra kiến thức.

Đây là đồ án Thực tập Cơ sở ngành tại Khoa Công nghệ thông tin, Trường Kỹ thuật và Công nghệ, Đại học Trà Vinh.

| Thông tin | Chi tiết |
| --- | --- |
| Sinh viên thực hiện | Nguyễn Hoài Khang |
| MSSV | 110124088 |
| Lớp | DA24TTC |
| Giảng viên hướng dẫn | ThS. Nguyễn Khắc Quốc |
| Email sinh viên | 110124088@st.tvu.edu.vn |
| Điện thoại | 0347500795 |

## Dùng thử

Mở bản demo để vào trang giới thiệu. Bạn có thể hỏi ngay tại ô **Trò chuyện thử với Gemini** hoặc chọn **Bắt đầu trò chuyện** để mở giao diện đầy đủ.

| Chế độ | Cách dùng |
| --- | --- |
| Hỏi đáp | Nhập “Stack là gì?”, sau đó hỏi tiếp “Cho mình một ví dụ bằng Python” trong cùng đoạn chat. |
| Tóm tắt | Dán nội dung bài học hoặc đính kèm tài liệu, rồi yêu cầu rút ra các ý chính. |
| Giải thích | Nhập một khái niệm như “đệ quy” để nhận định nghĩa và ví dụ minh họa. |
| Trắc nghiệm | Nhập một chủ đề như “lệnh Linux cơ bản”. Câu hỏi, các phương án A–D, đáp án và lời giải hiển thị dưới dạng văn bản để người học tự đối chiếu. |

Trong giao diện trò chuyện, dùng **kẹp giấy** để gửi một tệp TXT, PDF, PNG, JPG/JPEG hoặc WEBP, tối đa 10 MB. Câu trả lời hiển thị dần khi Gemini phản hồi. Nếu gọi trực tiếp API tải tệp, backend còn hỗ trợ trích xuất văn bản từ DOCX, XLSX và PPTX.

Chọn **Đoạn chat mới** để chuyển chủ đề. Trong mục **Gần đây**, mở nút **⋯** cạnh tên đoạn chat để đổi tên hoặc xóa. Trên điện thoại, chọn **Lịch sử** để mở danh sách này. Trình duyệt lưu nội dung đã hiển thị bằng `localStorage`. Backend giữ ngữ cảnh hội thoại trong bộ nhớ, nên sau khi máy chủ khởi động lại, lịch sử vẫn có thể đọc trên trình duyệt nhưng Gemini có thể mất ngữ cảnh của các lượt trước.

## Mã nguồn

Đồ án kế thừa mã nguồn từ dự án `Statistics-and-data-analysis`. Phiên bản này có trang giới thiệu với ô chat thử, giao diện quản lý lịch sử trò chuyện và bố cục thích ứng khi dùng bàn phím điện thoại.

| Thư mục | Nội dung |
| --- | --- |
| [src/frontend](src/frontend/) | Giao diện HTML, CSS và JavaScript. `index.html` là trang giới thiệu, `gioithieu.html` là trang trò chuyện. |
| [src/backend](src/backend/) | API viết bằng Python và FastAPI. Backend nhận tin nhắn, xử lý tệp và gọi Gemini qua Google GenAI SDK. |
| [docs](docs/) | Tài liệu kỹ thuật và mô tả API. |
| [progress-report](progress-report/) | Thư mục dành cho báo cáo tiến độ theo tuần. |
| [thesis](thesis/) | Thư mục dành cho báo cáo đồ án, bài trình bày và tài liệu tham khảo. |

## Chạy trên máy cá nhân

Chuẩn bị Python 3.12 và một khóa Gemini API từ [Google AI Studio](https://aistudio.google.com/apikey).

**1. Cấu hình khóa API.** Tạo tệp `src/backend/.env` với nội dung sau và thay giá trị mẫu bằng khóa của bạn. Giữ khóa ở backend và loại tệp `.env` khỏi các commit Git.

```dotenv
GOOGLE_API_KEY=khoa_api_cua_ban
```

**2. Khởi động backend.** Mở terminal tại thư mục gốc của dự án và chạy các lệnh dành cho hệ điều hành của bạn.

Windows PowerShell

```powershell
cd src/backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

macOS hoặc Linux

```bash
cd src/backend
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

**3. Khởi động frontend.** Giữ terminal backend đang chạy. Mở terminal thứ hai tại thư mục gốc của dự án.

Windows PowerShell

```powershell
py -3.12 -m http.server 5500 --bind 127.0.0.1 --directory src/frontend
```

macOS hoặc Linux

```bash
python3.12 -m http.server 5500 --bind 127.0.0.1 --directory src/frontend
```

**4. Thử gửi một câu hỏi.** Mở trang giới thiệu trên cổng 5500, chọn **Bắt đầu trò chuyện** và gửi “Stack là gì?”. Nếu giao diện báo lỗi kết nối, mở Swagger UI trên cổng 8000 để kiểm tra backend. [Trang giới thiệu trên máy](http://127.0.0.1:5500/) · [Swagger UI trên máy](http://127.0.0.1:8000/docs)

Để thử từ điện thoại cùng Wi-Fi, đổi `--host` của backend và `--bind` của frontend thành `0.0.0.0`. Mở `http://<IP-của-máy-tính>:5500` trên điện thoại. Máy tính cần cho phép kết nối từ mạng nội bộ đến hai cổng 5500 và 8000.

## Triển khai bản demo

- **Vercel** phục vụ frontend tĩnh từ `src/frontend`. Chọn preset `Other`, để trống Build Command và đặt Output Directory là `.`.
- **Render** chạy backend từ `src/backend`. Build Command là `python -m pip install -r requirements.txt`. Start Command là `python -m uvicorn main:app --host 0.0.0.0 --port $PORT`. Khai báo `GOOGLE_API_KEY` trong phần Environment của Web Service.

Khi mở bản demo qua HTTPS, cả ô chat thử và trang trò chuyện đều gửi yêu cầu đến backend trên Render. Nếu triển khai bằng tên miền backend mới, cập nhật địa chỉ ở cả `src/frontend/index.html` và `src/frontend/script.js`. [Tài liệu API của bản demo](https://csn-da24ttc-nguyenhoaikhang-chatbot.onrender.com/docs)
