from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from .database import engine, Base
from .errors import DomainError, domain_error_handler, validation_error_handler
from fastapi.exceptions import RequestValidationError
from .api import router as documents_router

def init_db():
    Base.metadata.create_all(bind=engine)
    with engine.connect() as con: con.execute(text("select 1"))

app = FastAPI(title="Legal Sandbox API", version="1.0.0")

app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

app.add_exception_handler(DomainError, domain_error_handler)
app.add_exception_handler(RequestValidationError, validation_error_handler)

app.include_router(documents_router)

@app.get("/healthz", tags=["meta"]) 
def healthz(): return {"status":"ok"}

init_db()
