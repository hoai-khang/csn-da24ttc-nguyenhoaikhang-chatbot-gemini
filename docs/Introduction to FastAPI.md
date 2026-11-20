# Introduction
## FastAPI là gì
FastAPI là người đưa thư hai chiều — nhận yêu cầu từ người dùng, đóng vai khách hàng đi hỏi AI, rồi mang câu trả lời về; còn việc "hiện" câu trả lời lên màn hình là việc của giao diện, không phải của FastAPI.

## Khi bạn "gọi API AI", bản chất là:

Backend của bạn (FastAPI) đóng vai trò CLIENT
        │
        │ gửi HTTP request có kèm prompt
        ▼
   Server của Gemini/DeepSeek
        │
        │ xử lý bằng model AI
        ▼
   Trả về HTTP response chứa văn bản

## Tại sao chọn fastAPI
Vì gọi AI thường mất vài giây, nếu xử lý theo kiểu "chờ xong mới làm việc khác" (đồng bộ), server của bạn sẽ bị đơ với người dùng khác trong lúc chờ AI trả lời. Đây là lý do FastAPI dùng async/await — cho phép server "tạm gác" request đang chờ AI sang một bên, đi xử lý request khác, rồi quay lại khi AI trả lời xong. Bạn chưa cần hiểu cách viết, chỉ cần hiểu tại sao nó tồn tại: để một server có thể phục vụ nhiều người cùng lúc mà không bị nghẽn vì AI chậm.

## Khởi chạy dự án 
.\venv\Scripts\Activate.ps1