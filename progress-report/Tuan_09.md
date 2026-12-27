# BÁO CÁO TIẾN ĐỘ ĐỒ ÁN – TUẦN 09

**Chủ đề:** Mở rộng định dạng tệp, bổ sung kiểm thử và chạy thử đợt đầu  
**Thời gian:** 23/11 – 29/11/2026  
**Sinh viên:** Nguyễn Hoài Khang  
**MSSV:** 110124088  
**Lớp:** DA24TTC  
**GVHD:** ThS. Nguyễn Khắc Quốc  
**Đề tài:** Tìm hiểu Google Gemini API và xây dựng ứng dụng Chatbot hỗ trợ học tập  
**Ngày tổng hợp:** 27/12/2026

## 1. Mục tiêu trong tuần

- Mở rộng định dạng tệp Office trên frontend, siết kiểm tra tệp và phiên ở backend.
- Chạy kiểm thử đợt đầu các chức năng học tập, giao diện và API.

## 2. Nội dung công việc

- Cập nhật system prompt, tắt mặc định `/test_genai` (23/11) và thêm hỗ trợ tải tệp DOCX, XLSX, PPTX trên frontend (26/11).
- Bổ sung kiểm tra cấu trúc ZIP Office, giới hạn phiên chat trong RAM (256 phiên, TTL 3.600 giây) và các bài kiểm thử ngoại tuyến (27/11).
- Chạy bộ kiểm thử 24 trường hợp đợt đầu (27–28/11); thấy TC04 (giải thích sơ đồ) và TC05 (trắc nghiệm) chưa đạt nên chỉnh prompt lần đầu (28/11) rồi thử lại.

## 3. Kết quả đạt được

- Ứng dụng hỗ trợ 9 phần mở rộng tệp (TXT, DOCX, XLSX, PPTX, PDF, PNG, JPG, JPEG, WEBP) với giới hạn 10 MiB.
- Đợt kiểm thử đầu đạt 22/24 trường hợp PASS; xác định rõ lỗi suy diễn ngoài hình ở TC04 và trộn cú pháp Java/C++ ở TC05.

## 4. Khó khăn và hạn chế

Chỉnh prompt văn bản tự do lần đầu vẫn chưa sửa dứt điểm TC04 và TC05; ô chat thử trên iPhone bị lệch bố cục khi mở bàn phím ảo.

## 5. Kế hoạch tiếp theo

- Đổi cách xử lý ảnh sơ đồ sang đầu ra JSON có cấu trúc và thêm ràng buộc ngôn ngữ cho câu trắc nghiệm.
- Chỉnh giao diện bàn phím ảo iOS rồi chạy kiểm thử lại.
