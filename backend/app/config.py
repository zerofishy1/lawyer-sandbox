import os
# ... load_dotenv() если используешь

AI_PROVIDER = os.getenv("AI_PROVIDER", "heuristic")
EMB_MODEL   = os.getenv("EMB_MODEL", "intfloat/multilingual-e5-base")
NLI_MODEL   = os.getenv("NLI_MODEL", "MoritzLaurer/mDeBERTa-v3-base-mnli-xnli")

try:
    AI_MAX_BLOCKS = int(os.getenv("AI_MAX_BLOCKS", "300"))
except ValueError:
    AI_MAX_BLOCKS = 300
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
OPENAI_MODEL   = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
AI_MAX_BLOCKS  = int(os.getenv("AI_MAX_BLOCKS", "300"))

SECRET_KEY = "CHANGE_ME__DEV_ONLY"
ALGORITHM = "HS256"
ACCESS_TTL_MIN = 15
REFRESH_TTL_DAYS = 7
ALLOWED_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]
SECURE_COOKIES = False  # True в проде (HTTPS)

MINIO_ENDPOINT   = os.getenv("MINIO_ENDPOINT", "localhost:9000")
MINIO_ACCESS_KEY = os.getenv("MINIO_ACCESS_KEY", "admin")
MINIO_SECRET_KEY = os.getenv("MINIO_SECRET_KEY", "adminadmin")
MINIO_BUCKET     = os.getenv("MINIO_BUCKET", "legal-sandbox")
MINIO_SECURE     = bool(int(os.getenv("MINIO_SECURE", "0")))  # 0=http, 1=https
