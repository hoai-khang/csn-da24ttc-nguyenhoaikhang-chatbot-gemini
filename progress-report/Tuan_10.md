# BÁO CÁO TIẾN ĐỘ ĐỒ ÁN – TUẦN 10

**Chủ đề:** Cải tiến giải thích sơ đồ, trắc nghiệm, giao diện iOS và kiểm thử lại  
**Thời gian:** 30/11 – 06/12/2026  
**Sinh viên:** Nguyễn Hoài Khang  
**MSSV:** 110124088  
**Lớp:** DA24TTC  
**GVHD:** ThS. Nguyễn Khắc Quốc  
**Đề tài:** Tìm hiểu Google Gemini API và xây dựng ứng dụng Chatbot hỗ trợ học tập  
**Ngày tổng hợp:** 27/12/2026

## 1. Mục tiêu trong tuần

- Khắc phục hai ca lỗi TC04, TC05 và lỗi bàn phím ảo trên điện thoại iPhone.
- Chạy đợt kiểm thử chính thức kèm bộ kiểm thử tự động `unittest`.

## 2. Nội dung công việc

- Thêm hàm `explain_image()` dùng JSON Schema (`ImageExplanation`, `DiagramArrow`) để trích đúng các mũi tên trên sơ đồ rồi backend tự ghép câu trả lời.
- Cập nhật `prompts.py` để mỗi câu trắc nghiệm phụ thuộc cú pháp chỉ xét một ngôn ngữ cụ thể (Java hoặc C++).
- Thêm hàm `fitDemoToKeyboard()` dùng `VisualViewport` cho khung chat thử ở `index.html` (commit `e6deba2`, ngày 05/12).
- Chạy kiểm thử lại 24 trường hợp ngày 05/12 cùng 6 phép thử ngoại tuyến trong `src/backend/test/`.

## 3. Kết quả đạt được

- Đạt 23/24 trường hợp PASS và 1 trường hợp đạt một phần (TC04 trích đúng hai mũi tên bám hình nhưng chưa giải thích nguyên lý mở rộng); TC05 hết lỗi trộn ngôn ngữ.
- Cả 6/6 hàm kiểm thử `unittest` chạy PASS; đã lưu log JSON và ảnh chụp làm minh chứng cho báo cáo.

## 4. Khó khăn và hạn chế

Mỗi ca gọi Gemini chỉ chạy một lượt nên chưa kiểm chứng được độ ổn định khi lặp nhiều lần; `fitDemoToKeyboard()` mới áp dụng ở trang chat thử (`index.html`).

## 5. Kế hoạch tiếp theo

- Tổng hợp kết quả kiểm thử, vẽ sơ đồ hệ thống và bắt đầu viết báo cáo đồ án.
