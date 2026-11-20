import io
import uuid

from google import genai
from google.genai import types
from google.genai.chats import Chat

from core.config import GOOGLE_API_KEY, GEMINI_MODEL, SYSTEM_PROMPT
from services.file_extractor import needs_text_extraction, extract_text
from services.prompts import build_prompt

client = genai.Client(api_key=GOOGLE_API_KEY)

# Kho các phiên chat: { "session_id": đối tượng Chat }
# Nằm trong RAM, tắt server là mất hết.
chat_sessions: dict[str, Chat] = {} 


def get_or_create_chat(session_id: str | None) -> tuple[str, Chat]:
    """Trả về (session_id, chat). Chưa có thì tạo phiên mới."""
    if session_id is None or session_id not in chat_sessions:
        session_id = str(uuid.uuid4())   # uuid4 sinh chuỗi ngẫu nhiên, không trùng
        chat_sessions[session_id] = client.chats.create(
            model=GEMINI_MODEL,
            config=types.GenerateContentConfig(system_instruction=SYSTEM_PROMPT),
        )
    return session_id, chat_sessions[session_id]


def ask_gemini_stream(message: str, task: str = "chat", session_id: str | None = None):
    """Chat thường, trả về (session_id, stream)."""
    session_id, chat = get_or_create_chat(session_id)
    prompt = build_prompt(task, message)

    # send_message_stream trả về iterator: mỗi lần lặp ra 1 chunk có .text
    stream = chat.send_message_stream(prompt)
    return session_id, stream


def ask_gemini_with_file_stream(
    message: str,
    file_bytes: bytes,
    mime_type: str,
    task: str = "chat",
    session_id: str | None = None,
):
    """Chat kèm file, trả về (session_id, stream)."""
    session_id, chat = get_or_create_chat(session_id)
    prompt = build_prompt(task, message)

    if needs_text_extraction(mime_type):
        # txt, docx, xlsx, pptx: tự trích text rồi nối vào prompt
        file_text = extract_text(file_bytes, mime_type)
        contents = prompt + "\n\nNội dung tài liệu:\n" + file_text
    else:
        # Các loại khác (pdf, ảnh...): upload cho Gemini tự đọc
        uploaded_file = client.files.upload(
            file=io.BytesIO(file_bytes),
            config=types.UploadFileConfig(mime_type=mime_type),
        )
        contents = [uploaded_file, prompt]

    stream = chat.send_message_stream(contents)
    return session_id, stream


