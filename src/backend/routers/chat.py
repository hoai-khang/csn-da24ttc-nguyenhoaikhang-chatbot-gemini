from zipfile import BadZipFile, ZipFile
from io import BytesIO
from services.file_extractor import EXTRACTORS
from fastapi import APIRouter, Form, UploadFile, File, HTTPException
from fastapi.responses import StreamingResponse
from google.genai import errors

from schemas.chat import ChatRequest, TaskType
from services.gemini_service import (
    ask_gemini_stream,
    ask_gemini_with_file_stream,
    remove_session,
)

router = APIRouter()

def convert_gemini_error(error: errors.APIError) -> HTTPException:
    """Đổi lỗi của Gemini thành HTTPException mà FastAPI hiểu được."""
    if error.code == 429:
        return HTTPException(status_code=429, detail="Đã vượt giới hạn yêu cầu, vui lòng thử lại sau.")
    if error.code in (401, 403):
        return HTTPException(status_code=401, detail="API Key không hợp lệ hoặc không có quyền.")
    if error.code == 408 or error.code == 504:
        return HTTPException(status_code=504, detail="Gemini phản hồi quá lâu (timeout).")
    # Các lỗi còn lại: lỗi phía Gemini
    return HTTPException(status_code=502, detail=f"Lỗi từ Gemini: {error.message}")

def text_generator(first_chunk, stream):
        """Generator trả về text từ stream của Gemini, chunk.text có thể là None nên dùng ""."""
        if first_chunk is not None:
            yield first_chunk.text or ""      # chunk.text có thể là None nên dùng "or"
            for chunk in stream:              # lấy tiếp các chunk còn lại
                yield chunk.text or ""
                
def build_stream_response(session_id: str, stream) -> StreamingResponse:
    """Biến stream của Gemini thành StreamingResponse (dùng chung cho 2 endpoint)."""
    # Lấy chunk ĐẦU TIÊN ngay tại đây: nếu Gemini lỗi (429, sai key...) thì lỗi nổ ra
    # TRƯỚC khi response bắt đầu, nên vẫn trả được status lỗi đúng.
    # next(stream, None): stream rỗng thì trả None thay vì báo lỗi StopIteration.
    first_chunk = next(stream, None)

    return StreamingResponse(
        text_generator(first_chunk, stream),
        media_type="text/plain; charset=utf-8",
        headers={"X-Session-Id": session_id},  # session_id đi qua header
    )


@router.post("/chat/stream")
def chat_stream(request: ChatRequest):
    try:
        session_id, stream = ask_gemini_stream(request.message, request.task, request.session_id)
        return build_stream_response(session_id, stream)
    except errors.APIError as e:
        raise convert_gemini_error(e)


@router.post("/chat-with-file/stream")
def chat_with_file_stream(
    message: str = Form(..., min_length=1, max_length=32000),                 # Form: dữ liệu gửi từ form (multipart)
    task: TaskType = Form("chat"),
    session_id: str | None = Form(None),
    file: UploadFile = File(...),             # file người dùng tải lên
):
    limit = 10 * 1024 * 1024
    if file.content_type not in {*EXTRACTORS, "application/pdf", "image/png", "image/jpeg", "image/webp"}:
        raise HTTPException(415, "Định dạng tệp chưa được hỗ trợ.")
    file_bytes = file.file.read(limit + 1)
    if len(file_bytes) > limit:
        raise HTTPException(413, "Tệp vượt quá 10 MB.")
    if not file_bytes:
        raise HTTPException(422, "Tệp trống.")
    if file.content_type in EXTRACTORS and file.content_type != "text/plain":
        try:
            with ZipFile(BytesIO(file_bytes)) as archive:
                if sum(entry.file_size for entry in archive.infolist()) > 50 * 1024 * 1024:
                    raise HTTPException(413, "Tài liệu sau giải nén quá lớn.")
        except BadZipFile:
            raise HTTPException(422, "Tài liệu Office bị hỏng.")
    try:
        session_id, stream = ask_gemini_with_file_stream(
            message, file_bytes, file.content_type, task, session_id
        )
        return build_stream_response(session_id, stream)
    except errors.APIError as e:
        raise convert_gemini_error(e)


@router.delete("/chat/{session_id}")
def reset_session(session_id: str):
    # dict.pop(key, None): xóa key và trả về giá trị, không có key thì trả None (không lỗi)
    if remove_session(session_id) is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy phiên chat.")
    return {"message": "Đã xóa phiên chat."}