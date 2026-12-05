import io
import uuid
from types import SimpleNamespace
from threading import Lock
from time import monotonic

from google import genai
from google.genai import types
from google.genai.chats import Chat
from pydantic import BaseModel, ValidationError

from core.config import GOOGLE_API_KEY, GEMINI_MODEL, SYSTEM_PROMPT
from services.file_extractor import needs_text_extraction, extract_text
from services.prompts import build_prompt

client = genai.Client(api_key=GOOGLE_API_KEY)

# Kho các phiên chat: { "session_id": đối tượng Chat }
# Nằm trong RAM, tắt server là mất hết.
chat_sessions: dict[str, Chat] = {} 


session_times = {}
session_lock = Lock()

def remove_session(session_id):
    with session_lock:
        session_times.pop(session_id, None)
        return chat_sessions.pop(session_id, None)

def get_or_create_chat(session_id):
    with session_lock:
        now = monotonic()
        for key in list(session_times):
            if now - session_times[key] >= 3600:
                session_times.pop(key)
                chat_sessions.pop(key, None)
        if session_id not in chat_sessions and len(session_times) >= 256:
            oldest = min(session_times, key=session_times.get)
            session_times.pop(oldest)
            chat_sessions.pop(oldest, None)
        key, chat = _get_or_create_chat(session_id)
        session_times[key] = now
        return key, chat

def _get_or_create_chat(session_id: str | None) -> tuple[str, Chat]:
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



class DiagramArrow(BaseModel):
    source: str
    target: str
    label: str | None


class ImageExplanation(BaseModel):
    is_diagram: bool
    arrows: list[DiagramArrow]
    observations: list[str]


def explain_image(chat, uploaded_file, message):
    instruction = (
        "Trả lời câu hỏi bằng dữ liệu nhìn thấy trong ảnh. Với sơ đồ, trích các "
        "mũi tên liên quan: source và target là nhãn tại hai đầu, label là chữ "
        "trên mũi tên hoặc null. Bỏ mũi tên nếu chưa xác định được đầu đi hoặc "
        "đầu đến. Đặt is_diagram=true và để observations rỗng. "
        "Với ảnh khác, đặt is_diagram=false, để arrows rỗng và ghi các nhận xét "
        "ngắn bằng tiếng Việt, bám sát ảnh và câu hỏi. "
        f"\nCâu hỏi: {message}"
    )
    response = chat.send_message(
        [uploaded_file, instruction],
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_PROMPT,
            response_mime_type="application/json",
            response_schema=ImageExplanation,
            automatic_continuation=False,
        ),
    )
    try:
        explanation = ImageExplanation.model_validate_json(response.text or "")
    except ValidationError:
        return "Mình chưa đọc được các chi tiết trong ảnh. Bạn có thể gửi ảnh rõ hơn."

    if explanation.is_diagram:
        lines = []
        for arrow in explanation.arrows:
            source = arrow.source.strip()
            target = arrow.target.strip()
            label = (arrow.label or "").strip()
            if source and target:
                name = f" “{label}”" if label else ""
                lines.append(f"- Mũi tên{name} đi từ “{source}” đến “{target}”.")
        if lines:
            return "Sơ đồ thể hiện các mối liên hệ sau:\n\n" + "\n".join(lines)
        return "Mình chưa xác định được chiều hoặc nhãn ở hai đầu mũi tên trong sơ đồ."

    observations = [text.strip() for text in explanation.observations if text.strip()]
    return "\n\n".join(observations) or "Mình chưa đọc rõ chi tiết cần giải thích trong ảnh."


def ask_gemini_with_file_stream(
    message: str,
    file_bytes: bytes,
    mime_type: str,
    task: str = "chat",
    session_id: str | None = None,
):
    """Chat kèm file, trả về (session_id, stream)."""
    session_id, chat = get_or_create_chat(session_id)
    prompt = build_prompt(task, message, has_attachment=True)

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
        if task == "explain" and mime_type.startswith("image/"):
            explanation = explain_image(chat, uploaded_file, message)
            return session_id, iter((SimpleNamespace(text=explanation),))
        contents = [uploaded_file, prompt]

    stream = chat.send_message_stream(contents)
    return session_id, stream


