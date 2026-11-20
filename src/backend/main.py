from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import chat

app = FastAPI(title="Gemini backend API", version="1.0.0")

# PHẢI thêm middleware TRƯỚC khi include router hoặc chạy app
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