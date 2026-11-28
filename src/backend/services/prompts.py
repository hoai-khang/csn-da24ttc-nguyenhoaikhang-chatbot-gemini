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
        "Nếu có tài liệu hoặc hình ảnh, hãy giải thích dựa trên các chi tiết quan sát được "
        "và phân biệt rõ chúng với suy luận, kiến thức bổ sung hoặc ví dụ minh họa.\n"
        "Nêu điều kiện áp dụng khi cần. Tránh khẳng định tuyệt đối thiếu căn cứ "
        "và nói rõ điều gì chưa thể kết luận nếu dữ liệu không đủ.\n"
        "Khái niệm hoặc câu hỏi cần giải thích: {message}"
    ),

    "quiz": (
        "Bạn là giảng viên ra đề.\n"
        "Dựa vào chủ đề hoặc tài liệu được cung cấp, hãy tạo câu hỏi trắc nghiệm bằng tiếng Việt. "
        "Tuân theo số câu, số phương án và định dạng người dùng yêu cầu.\n"
        "Nếu người dùng không quy định, mặc định tạo 5 câu, mỗi câu có 4 phương án A, B, C, D "
        "và một đáp án đúng.\n"
        "Nếu người dùng yêu cầu để đáp án ở cuối hoặc không chỉ định vị trí, "
        "hãy trình bày toàn bộ câu hỏi và phương án trước, rồi tách một phần đáp án "
        "và giải thích ngắn ở cuối. Không tiết lộ đáp án trong phần câu hỏi.\n"
        "Trước khi trả lời, đối chiếu số thứ tự, đáp án và lời giải với từng câu hỏi.\n"
        "Yêu cầu thêm của người dùng: {message}"
    ),
}


def build_prompt(task: str, message: str) -> str:
    """Ghép mẫu prompt của task với yêu cầu người dùng."""
    template = PROMPT_TEMPLATES[task] # Lấy mẫu prompt theo task
    return template.format(message=message) # Ghép message vào mẫu prompt