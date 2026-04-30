import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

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

PUBLIC_APP_URL = os.getenv("PUBLIC_APP_URL", "http://127.0.0.1:5173").rstrip("/")

NEWS_API_BASE_URL = os.getenv("NEWS_API_BASE_URL", "https://newsapi.org/v2/everything")
NEWS_API_KEY = os.getenv("NEWS_API_KEY", "")
NEWS_API_QUERY = os.getenv(
    "NEWS_API_QUERY",
    '"legal tech" OR contracts OR compliance OR "document automation"',
)

try:
    NEWS_API_PAGE_SIZE = int(os.getenv("NEWS_API_PAGE_SIZE", "4"))
except ValueError:
    NEWS_API_PAGE_SIZE = 4

try:
    NEWS_API_TIMEOUT_SECONDS = float(os.getenv("NEWS_API_TIMEOUT_SECONDS", "4.0"))
except ValueError:
    NEWS_API_TIMEOUT_SECONDS = 4.0

try:
    NEWS_API_RETRIES = int(os.getenv("NEWS_API_RETRIES", "2"))
except ValueError:
    NEWS_API_RETRIES = 2

try:
    NEWS_API_RATE_LIMIT_PER_MINUTE = int(os.getenv("NEWS_API_RATE_LIMIT_PER_MINUTE", "20"))
except ValueError:
    NEWS_API_RATE_LIMIT_PER_MINUTE = 20

try:
    NEWS_CACHE_TTL_SECONDS = int(os.getenv("NEWS_CACHE_TTL_SECONDS", "600"))
except ValueError:
    NEWS_CACHE_TTL_SECONDS = 600
