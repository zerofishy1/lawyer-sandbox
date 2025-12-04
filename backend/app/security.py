
import os
import datetime as dt
from uuid import uuid4
from jose import jwt
from passlib.context import CryptContext

from app.config import SECRET_KEY, ALGORITHM, ACCESS_TTL_MIN, REFRESH_TTL_DAYS

pwd_ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")

def hash_password(password: str) -> str:
    return pwd_ctx.hash(password)

def verify_password(password: str, hashed: str) -> bool:
    return pwd_ctx.verify(password, hashed)

def create_access_token(sub: str, role: str) -> str:
    now = dt.datetime.utcnow()
    payload = {
        "sub": sub,
        "role": role,
        "typ": "access",
        "iat": now,
        "exp": now + dt.timedelta(minutes=ACCESS_TTL_MIN),
        "jti": uuid4().hex,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)

def create_refresh_token(sub: str) -> tuple[str, str]:
    now = dt.datetime.utcnow()
    jti = uuid4().hex
    payload = {
        "sub": sub,
        "typ": "refresh",
        "iat": now,
        "exp": now + dt.timedelta(days=REFRESH_TTL_DAYS),
        "jti": jti,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM), jti

def decode_token(token: str) -> dict:
    return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])