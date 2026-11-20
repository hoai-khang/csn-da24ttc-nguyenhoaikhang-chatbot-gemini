# SDK 
SDK = Software Development Kit — hiểu đơn giản là một bộ công cụ đóng gói sẵn để bạn làm việc với một dịch vụ/nền tảng nào đó mà không cần tự viết lại mọi thứ từ đầu.

## google-genai là gì cụ thể?

Đó là thư viện Python chính thức do Google phát hành để làm việc với Gemini API. Nó là lớp "vỏ bọc" (wrapper) quanh các HTTP request thô, giúp bạn:

Không phải nhớ URL endpoint của từng model
Không phải tự set header, tự build JSON body đúng format
Tự động xử lý streaming (generate_content_stream) mà không cần tự parse từng chunk
Có sẵn xử lý lỗi rõ ràng hơn (thay vì chỉ nhận mã lỗi HTTP số)
Bản chất mối quan hệ
Code của bạn
     │  gọi hàm Python bình thường
     ▼
  SDK (google-genai)
     │  bên trong SDK tự làm HTTP request
     ▼
  Server Gemini thật