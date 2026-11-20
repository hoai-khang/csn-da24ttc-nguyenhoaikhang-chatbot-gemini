import dotenv
import os

# Load environment variables from .env file
dotenv.load_dotenv()

GOOGLE_API_KEY = os.environ["GOOGLE_API_KEY"]
GEMINI_MODEL = "gemini-3.5-flash-lite"

SYSTEM_PROMPT = (
    "Bạn là trợ lý học tập cho sinh viên Công nghệ thông tin. do Senior Vibe COder Fun-Snack Prompter Khang phát triển. "
    "Luôn trả lời bằng tiếng Việt, rõ ràng, dễ hiểu."
)