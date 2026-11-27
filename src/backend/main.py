from collections import deque
from threading import Lock
from time import monotonic
import os
from starlette.responses import JSONResponse
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import chat

app = FastAPI(title="Gemini backend API", version="1.0.0")

# PHẢI thêm middleware TRƯỚC khi include router hoặc chạy app


# Shared budget per backend process for calls that consume Gemini quota.
recent_calls = deque()
budget_lock = Lock()

@app.middleware("http")
async def limit_gemini_calls(request, call_next):
    if request.method == "POST" and request.url.path in {"/chat/stream", "/chat-with-file/stream", "/test_genai"}:
        with budget_lock:
            now = monotonic()
            while recent_calls and now - recent_calls[0] >= 60:
                recent_calls.popleft()
            if len(recent_calls) >= 60:
                return JSONResponse({"detail": "Máy chủ đang bận. Vui lòng thử lại sau."}, status_code=429)
            recent_calls.append(now)
    return await call_next(request)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Session-Id"],
)

app.include_router(chat.router)
@app.get("/")
def read_root():
    return {"message": "Welcome to the Gemini Chat API."}

if os.getenv("ENABLE_GENAI_TEST") == "1":
    @app.post("/test_genai")
    def test_genai():
        from google import genai
        import dotenv

        dotenv.load_dotenv()  # load các biến môi trường từ file .env

        client = genai.Client()  # tạo đối tượng client để kết nối với API của Google GenAI
        response = client.models.generate_content(  # gọi phương thức generate_content để tạo nội dung mới
            model="gemini-3.5-flash-lite",
            contents="Viết 1 đoạn code python in ra hello world"
        )

        return {"response": response.text}
