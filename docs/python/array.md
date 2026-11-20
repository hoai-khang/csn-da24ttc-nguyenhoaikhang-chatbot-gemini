1. tuple — Bộ giá trị bất biến
# Đặc điểm:
## Có thứ tự (ordered), đánh index từ 0.
## Bất biến (immutable) — tạo xong không sửa được.
## Cho phép phần tử trùng nhau.
## Có thể chứa nhiều kiểu dữ liệu khác nhau.

Cú pháp:

python
point = (3, 5)
rgb = (255, 128, 0)
person = ("An", 25, "Hà Nội")
empty = ()
single = (42,)   # chú ý dấu phẩy, nếu không sẽ là int
Truy cập & thao tác:

python
point[0]        # 3
point[-1]       # 5
point[1:]       # (5,)
len(person)     # 3

Khi nào dùng?
Dữ liệu cố định, không đổi (toạ độ, hằng số, record).
Làm key của dict (vì hashable).
Trả về nhiều giá trị từ hàm: return x, y.
Nhanh và ít tốn bộ nhớ hơn list.

2. dict — Ánh xạ key → value
# Đặc điểm:

## Lưu theo cặp key: value.
## Có thứ tự (từ Python 3.7+, giữ thứ tự chèn).
## Key phải hashable (int, str, tuple…), không được trùng.
## Value không giới hạn kiểu.
## Mutable — thêm/xoá/sửa được.

Cú pháp:

student = {"name": "An", "age": 25, "city": "Hà Nội"}
empty = {}
from_pairs = dict([("a", 1), ("b", 2)])
Truy cập & thao tác:

student["name"]           # "An"
student.get("email")      # None (không lỗi)
student.get("email", "")  # "" (giá trị mặc định)

student["email"] = "a@x.com"   # thêm/sửa
del student["age"]             # xoá
student.pop("city")            # xoá và trả về value

"name" in student         # True (kiểm tra key)
len(student)              # số cặp key-value

Khi nào dùng?
Cần tra cứu nhanh theo key (O(1)).
Đếm tần suất, map ID → object, cấu hình, JSON-like data.
Thay thế switch/case bằng dict dispatch.

3. set — Tập hợp không trùng lặp
Đặc điểm:

Không có thứ tự (unordered) — không index được.

Không chứa phần tử trùng — tự động loại bỏ.

Mutable (thêm/xoá được), nhưng phần tử phải hashable.

Có bản bất biến là frozenset.

Cú pháp:

s = {1, 2, 3}
empty = set()          # ⚠️ {} là dict rỗng, KHÔNG phải set
from_list = set([1, 1, 2, 3])   # {1, 2, 3}
Thao tác:
s.add(4)               # thêm
s.remove(1)            # xoá, lỗi nếu không có
s.discard(99)          # xoá, không lỗi nếu không có
2 in s                 # True — kiểm tra cực nhanh O(1)