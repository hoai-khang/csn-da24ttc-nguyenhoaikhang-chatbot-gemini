import sys
import httpx

sys.stdout.reconfigure(encoding="utf-8")   # để console in được tiếng Việt

URL = "http://127.0.0.1:8000/chat/stream"

# json=... : httpx tự đổi dict thành JSON UTF-8 và tự thêm header Content-Type
payload = {
    "message": "Viết cho tôi 1 api đăng nhập bằng c++",
    "task": "chat",
    "session_id": None,
}

with httpx.stream("POST", URL, json=payload, timeout=60) as response:
    print("Status:", response.status_code)
    print("Session:", response.headers.get("x-session-id"))
    print("---")
    for text in response.iter_text():
        print(text, end="", flush=True)