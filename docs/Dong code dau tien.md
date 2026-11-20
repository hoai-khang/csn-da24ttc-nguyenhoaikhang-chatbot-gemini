# Gọi AI đầu tiên 

from google import genai
import dotenv

dotenv.load_dotenv() #load các biến môi trường từ file .env
 
client = genai.Client() #tạo đối tượng client để kết nối với API của Google GenAI
response = client.models.generate_content( # gọi phương thức generate_content để tạo nội dung mới
    model="gemini-3.5-flash-lite",
    contents="Viết 1 đoạn code python in ra hello world"
)

print(response.text) 

