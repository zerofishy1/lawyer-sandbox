# app/auth.py
from typing import Optional
import datetime as dt

from fastapi import APIRouter, Depends, HTTPException, status, Response, Cookie
from sqlalchemy.orm import Session
from sqlalchemy import select

from app.deps import get_db, get_current_user
from app.models import User
from app.schemas import UserCreate, UserOut, Token, AuthResponse
from app.security import (
    hash_password,
    verify_password,
    create_access_token,
    create_refresh_token,
    decode_token,
)
from app.crud import create_refresh_session, revoke_refresh, is_refresh_active
from app.config import SECURE_COOKIES, REFRESH_TTL_DAYS

router = APIRouter(prefix="/auth", tags=["auth"])

COOKIE_NAME = "refresh_token"
COOKIE_PATH = "/auth/refresh"

def set_refresh_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        secure=SECURE_COOKIES,
        samesite="strict",
        path=COOKIE_PATH,
        max_age=REFRESH_TTL_DAYS * 24 * 3600,
    )

def clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(key=COOKIE_NAME, path=COOKIE_PATH)


@router.post("/register", response_model=UserOut, status_code=201)
def register(payload: UserCreate, db: Session = Depends(get_db)):
    exists = db.execute(select(User).where(User.username == payload.username)).scalar_one_or_none()
    if exists:
        raise HTTPException(status_code=409, detail="Username already taken")
    user = User(username=payload.username, hashed_password=hash_password(payload.password))
    db.add(user); db.flush()
    return user


@router.post("/login", response_model=AuthResponse)
def login(payload: UserCreate, response: Response, db: Session = Depends(get_db)):
    user = db.execute(select(User).where(User.username == payload.username)).scalar_one_or_none()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    access = create_access_token(str(user.id), user.role)
    refresh, jti = create_refresh_token(str(user.id))

    expires = dt.datetime.utcnow() + dt.timedelta(days=REFRESH_TTL_DAYS)
    create_refresh_session(db, jti=jti, user_id=user.id, expires_at=expires)
    set_refresh_cookie(response, refresh)

    return {"access": {"access_token": access, "token_type": "bearer"}, "user": user}


@router.post("/refresh", response_model=Token)
def refresh(response: Response, refresh_token: Optional[str] = Cookie(default=None, alias=COOKIE_NAME), db: Session = Depends(get_db)):
    if not refresh_token:
        raise HTTPException(status_code=401, detail="Missing refresh cookie")
    try:
        payload = decode_token(refresh_token)
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid refresh token")
    if payload.get("typ") != "refresh":
        raise HTTPException(status_code=401, detail="Wrong token type")

    jti = payload.get("jti")
    uid = int(payload.get("sub", "0"))
    if not jti or not is_refresh_active(db, jti=jti):
        raise HTTPException(status_code=401, detail="Refresh revoked or expired")

    user = db.get(User, uid)
    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    # rotate
    revoke_refresh(db, jti=jti)
    access = create_access_token(str(user.id), user.role)
    new_refresh, new_jti = create_refresh_token(str(user.id))
    expires = dt.datetime.utcnow() + dt.timedelta(days=REFRESH_TTL_DAYS)
    create_refresh_session(db, jti=new_jti, user_id=user.id, expires_at=expires)
    set_refresh_cookie(response, new_refresh)

    return {"access_token": access, "token_type": "bearer"}


@router.post("/logout", status_code=204)
def logout(response: Response, refresh_token: Optional[str] = Cookie(default=None, alias=COOKIE_NAME), db: Session = Depends(get_db)):
    if refresh_token:
        try:
            payload = decode_token(refresh_token)
            if payload.get("typ") == "refresh":
                revoke_refresh(db, jti=payload.get("jti", ""))
        except Exception:
            pass
    clear_refresh_cookie(response)
    return


@router.get("/me", response_model=UserOut)
def me(current: User = Depends(get_current_user)):
    return current