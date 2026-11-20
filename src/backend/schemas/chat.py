from typing import Literal
from pydantic import BaseModel

TaskType = Literal["chat", "summarize", "explain", "quiz"]

class ChatRequest(BaseModel):
    message: str
    task: TaskType = "chat"
    session_id: str | None = None   # None nghĩa là "bắt đầu phiên mới"

class ChatResponse(BaseModel):
    reply: str
    session_id: str                 # frontend lưu lại để gửi ở lượt sau