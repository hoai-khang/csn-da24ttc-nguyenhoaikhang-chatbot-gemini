# BÁO CÁO TIẾN ĐỘ ĐỒ ÁN – TUẦN 03

**Chủ đề:** Tìm hiểu API streaming và quản lý phiên  
**Thời gian:** 12/10 – 18/10/2026  
**Sinh viên:** Nguyễn Hoài Khang  
**MSSV:** 110124088  
**Lớp:** DA24TTC  
**GVHD:** ThS. Nguyễn Khắc Quốc  
**Đề tài:** Tìm hiểu Google Gemini API và xây dựng ứng dụng Chatbot hỗ trợ học tập  
**Ngày tổng hợp:** 26/11/2026

## 1. Mục tiêu trong tuần

- Xác định cơ chế nhận phản hồi từng phần từ backend.
- Làm rõ dữ liệu gửi nhận giữa frontend và backend.

## 2. Nội dung công việc

- Tài liệu ngày 12/10 mô tả hai endpoint `/chat/stream` và `/chat-with-file/stream`, cùng endpoint xóa phiên.
- Ghi nhận cách truyền mã phiên qua `X-Session-Id` và công khai header qua CORS để frontend đọc được.
- Tìm hiểu quy trình xử lý lỗi trước khi trả luồng và thay thế API phản hồi thông thường.

## 3. Kết quả đạt được

- Có đặc tả API streaming để làm căn cứ tích hợp giao diện.
- Tài liệu kỹ thuật ghi nhận thử nghiệm chat văn bản nhận HTTP 200, mã phiên và nội dung theo luồng.

## 4. Khó khăn và hạn chế

Chưa có kết quả kiểm thử đầy đủ cho chat kèm tệp và duy trì ngữ cảnh qua nhiều lượt.

## 5. Kế hoạch tiếp theo

- Thiết kế bố cục chatbot và luồng tương tác.
- Chuẩn bị đặc tả giao tiếp frontend–backend.
