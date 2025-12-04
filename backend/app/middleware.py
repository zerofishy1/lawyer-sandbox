# app/middleware.py
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

PROTECTED_PREFIX = "/api/v1/"
WHITELIST = {"/docs", "/openapi.json", "/redoc", "/healthz", "/auth/login", "/auth/register", "/auth/refresh"}

class EnforceAuthMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
      path = request.url.path
      if any(path.startswith(p) for p in WHITELIST) or path == "/":
          return await call_next(request)
      if path.startswith(PROTECTED_PREFIX):
          auth = request.headers.get("authorization", "")
          if not auth.lower().startswith("bearer "):
              return JSONResponse({"detail": "Missing Authorization"}, status_code=401)
      return await call_next(request)