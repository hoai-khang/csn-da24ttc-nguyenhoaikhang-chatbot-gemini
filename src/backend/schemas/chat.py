from typing import Literal
from pydantic import BaseModel, Field

TaskType = Literal["chat", "summarize", "explain", "quiz"]

class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=32000)
    task: TaskType = "chat"
    session_id: str | None = None   # None nghĩa là "bắt đầu phiên mới"

class ChatResponse(BaseModel):
    reply: str
    session_id: str                 # frontend lưu lại để gửi ở lượt sau