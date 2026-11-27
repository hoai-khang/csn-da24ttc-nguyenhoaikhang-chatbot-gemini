# services/file_extractor.py
import io
from docx.text.paragraph import Paragraph
from docx import Document
from openpyxl import load_workbook
from pptx import Presentation
from openpyxl.worksheet.worksheet import Worksheet
# Ánh xạ content_type -> hàm xử lý tương ứng
# Dùng dict thay vì if/elif dài dòng — thêm loại file mới chỉ cần thêm 1 dòng


#Hàm trích text từ bảng trong file docx, trả về danh sách các dòng chủ yếu cho các bài nghiên cứu
def extract_text_from_table(table) -> list[str]:
    """Trích text từ một bảng, trả về danh sách các dòng."""
    lines = []

    for row in table.rows:
        seen = set()          # để loại ô bị lặp do gộp ô
        row_texts = []
        unique_cells = []

        for cell in row.cells:
            # Ô gộp xuất hiện nhiều lần trong row.cells nhưng cùng một phần tử gốc _tc,
            # nên dùng id(cell._tc) để chỉ lấy mỗi ô một lần.
            if id(cell._tc) in seen:
                continue
            seen.add(id(cell._tc))
            unique_cells.append(cell)
            row_texts.append(cell.text.strip())

        lines.append(" | ".join(row_texts))

        # cell.text KHÔNG bao gồm bảng lồng bên trong, nên phải duyệt riêng
        for cell in unique_cells:
            for nested_table in cell.tables:
                lines.extend(extract_text_from_table(nested_table))  # gọi lại chính nó (đệ quy)

    return lines

#Hàm trích xuất text từ file docx, trả về một chuỗi text
def extract_text_from_docx(file_bytes: bytes) -> str:
    document = Document(io.BytesIO(file_bytes))
    lines = []

    for block in document.iter_inner_content():
        if isinstance(block, Paragraph):
            lines.append(block.text)
        else:
            lines.extend(extract_text_from_table(block))

    return "\n".join(lines)
    

"""
Trước khi sữa bất kì thứ gì của hàm này
Đạo hữu hãy nương tay, với logic chính chỉ để trích text từ file xlsx
Nếu nó chạy rồi thì đừng sữa tránh gây hoạ
"""
def _cell_to_text(cell_value) -> str:
    """Chuyển giá trị ô thành chuỗi, ô rỗng -> chuỗi rỗng."""
    if cell_value is None:
        return ""
    return str(cell_value)


def _row_to_text(row: tuple) -> str:
    """Ghép các ô trong một hàng bằng tab."""
    return "\t".join(_cell_to_text(cell) for cell in row)


def _sheet_to_text(sheet: Worksheet) -> list[str]:
    """Chuyển một sheet thành danh sách các dòng text."""
    lines = [f"Sheet: {sheet.title}"]
    for row in sheet.iter_rows(values_only=True):
        lines.append(_row_to_text(row))
    return lines


def extract_text_from_xlsx(file_bytes: bytes) -> str:
    file_obj = io.BytesIO(file_bytes)
    # data_only=True: lấy giá trị đã tính của công thức thay vì công thức gốc
    workbook = load_workbook(file_obj, data_only=True)

    all_lines: list[str] = []
    for sheet_name in workbook.sheetnames:
        sheet = workbook[sheet_name]
        all_lines.extend(_sheet_to_text(sheet)) #extend: thêm các phần tử của iterable vào danh sách, khác với append là thêm cả iterable như một phần tử duy nhất

    return "\n".join(all_lines)

#Trích file pptx, trả về một chuỗi text
def extract_text_from_pptx(file_bytes: bytes) -> str:
    file_obj = io.BytesIO(file_bytes)
    prs = Presentation(file_obj)
    extracted_text = []

    for slide_number, slide in enumerate(prs.slides, start=1):
        extracted_text.append(f"Slide {slide_number}:")
        for shape in slide.shapes:
            if shape.has_table:
                for row in shape.table.rows:
                    extracted_text.append(" | ".join(cell.text for cell in row.cells))
            elif shape.has_text_frame:
                extracted_text.append(shape.text_frame.text)

    return "\n".join(extracted_text)

#Trích file txt, trả về một chuỗi text
def extract_text_from_txt(file_bytes: bytes) -> str:
    # File gửi lên là bytes (dữ liệu thô). Muốn thành chữ phải "giải mã" (decode).
    # "utf-8-sig" giống "utf-8" nhưng tự bỏ ký tự BOM ở đầu file,
    # BOM hay xuất hiện khi lưu .txt bằng Notepad trên Windows.
    # errors="replace": gặp byte lỗi thì thay bằng ký tự "?" thay vì làm sập request.
    return file_bytes.decode("utf-8-sig", errors="replace")

EXTRACTORS = {
    "text/plain": extract_text_from_txt,
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": extract_text_from_docx,
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": extract_text_from_xlsx,
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": extract_text_from_pptx,
}

def needs_text_extraction(content_type: str) -> bool:
    """File này có cần tự trích text trước khi gửi Gemini không?"""
    return content_type in EXTRACTORS

def extract_text(file_bytes: bytes, content_type: str) -> str:
    """Gọi đúng hàm extractor tương ứng với content_type."""
    extractor_func = EXTRACTORS[content_type]
    return extractor_func(file_bytes)