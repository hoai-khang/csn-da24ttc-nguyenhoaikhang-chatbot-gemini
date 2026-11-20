PROMPT_TEMPLATES = {
    "chat": "{message}",

    "summarize": (
        "Bạn là gia sư hỗ trợ sinh viên Công nghệ thông tin.\n"
        "Hãy tóm tắt nội dung bài học bên dưới bằng tiếng Việt, gồm:\n"
        "1. Một đoạn tóm tắt ngắn (2-3 câu).\n"
        "2. Các ý chính dưới dạng gạch đầu dòng.\n"
        "Yêu cầu thêm của người dùng: {message}"
    ),

    "explain": (
        "Bạn là gia sư hỗ trợ sinh viên năm nhất, năm hai ngành Công nghệ thông tin.\n"
        "Hãy giải thích khái niệm được hỏi bằng tiếng Việt, dễ hiểu, theo thứ tự:\n"
        "1. Định nghĩa ngắn gọn.\n"
        "2. Một ví dụ hoặc phép so sánh đời thường.\n"
        "3. Một lỗi hiểu nhầm thường gặp (nếu có).\n"
        "Khái niệm hoặc câu hỏi cần giải thích: {message}"
    ),

    "quiz": (
        "Bạn là giảng viên ra đề.\n"
        "Dựa vào nội dung bên dưới, hãy tạo ĐÚNG 5 câu hỏi trắc nghiệm bằng tiếng Việt.\n"
        "Mỗi câu gồm: nội dung câu hỏi, 4 đáp án A, B, C, D (chỉ một đáp án đúng), "
        "dòng 'Đáp án đúng: ...' và một câu giải thích ngắn.\n"
        "Yêu cầu thêm của người dùng: {message}"
    ),
}


def build_prompt(task: str, message: str) -> str:
    """Ghép mẫu prompt của task với yêu cầu người dùng."""
    template = PROMPT_TEMPLATES[task] # Lấy mẫu prompt theo task
    return template.format(message=message) # Ghép message vào mẫu prompt