# Chatbot hỗ trợ học tập sử dụng Google Gemini API

Đồ án Thực tập Cơ sở ngành của Khoa Công nghệ thông tin, Trường Kỹ thuật và Công nghệ, Đại học Trà Vinh.

## Thông tin

- Sinh viên Nguyễn Hoài Khang, MSSV 110124021, lớp DA24TTC
- Giảng viên hướng dẫn ThS. Nguyễn Khắc Quốc
- Email 110124088@st.tvu.edu.vn
- Điện thoại 0347500795

## Tính năng

- Hỏi đáp, tóm tắt, giải thích và tạo câu hỏi trắc nghiệm bằng Gemini. Giao diện hiển thị câu trả lời theo từng phần khi nhận được từ API.
- Giao diện nhận tệp TXT, PDF, PNG, JPG/JPEG và WEBP tối đa 10 MB mỗi tệp. API hỗ trợ trích xuất văn bản từ DOCX, XLSX và PPTX khi gửi trực tiếp qua endpoint tải tệp.
- Lịch sử hiển thị được lưu trong `localStorage` của trình duyệt đang dùng. Lịch sử lưu theo địa chỉ trang và không đồng bộ giữa các trình duyệt. Ngữ cảnh Gemini nằm trong bộ nhớ backend và sẽ mất khi khởi động lại backend.

## Công nghệ và mã nguồn

Backend dùng Python, FastAPI và Google GenAI SDK. Frontend dùng HTML, CSS và JavaScript. Mã nguồn được chuyển từ dự án `Statistics-and-data-analysis`.

- [Mã backend](src/backend/)
- [Mã frontend](src/frontend/)
- [Tài liệu kỹ thuật](docs/)
- [Tài liệu đồ án](thesis/)

## Cài đặt và chạy

Cần Python 3.12 và một khóa API tạo trong Google AI Studio.

1. Tạo tệp `.env` trong `src/backend/`, thay giá trị bên dưới bằng khóa của bạn và giữ tệp này trong máy.

   ```dotenv
   GOOGLE_API_KEY=khoa_api_cua_ban
   ```

2. Mở terminal ở thư mục gốc của repo và chạy backend.

   **Windows PowerShell**

   ```powershell
   cd src/backend
   py -3.12 -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   .\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
   ```

   **Linux/macOS**

   ```bash
   cd src/backend
   python3.12 -m venv .venv
   .venv/bin/python -m pip install -r requirements.txt
   .venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 8000
   ```

3. Mở terminal thứ hai ở thư mục gốc của repo và chạy frontend.

   **Windows PowerShell**

   ```powershell
   py -3.12 -m http.server 5500 --bind 127.0.0.1 --directory src/frontend
   ```

   **Linux/macOS**

   ```bash
   python3.12 -m http.server 5500 --bind 127.0.0.1 --directory src/frontend
   ```

4. Mở [giao diện chatbot](http://127.0.0.1:5500/index.html) hoặc [Swagger UI của backend](http://127.0.0.1:8000/docs).

Để thử trên điện thoại cùng Wi‑Fi, chạy lại hai lệnh với `--host 0.0.0.0` cho backend và `--bind 0.0.0.0` cho frontend. Trên điện thoại, mở `http://<IP-máy-tính>:5500`. Mạng cần cho phép điện thoại kết nối tới cổng `5500` và `8000` của máy tính.

## Tiến độ

Thư mục [progress-report](progress-report/) dùng để lưu báo cáo tiến độ theo tuần.
