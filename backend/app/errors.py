from fastapi import Request
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError

class DomainError(Exception):
    def __init__(self, code: str, message: str): self.code=code; self.message=message

def domain_error_handler(request: Request, exc: DomainError):
    return JSONResponse(status_code=400, content={"code": exc.code, "message": exc.message})

def validation_error_handler(request: Request, exc: RequestValidationError):
    errors = [{"loc":e.get("loc"),"msg":e.get("msg"),"type":e.get("type")} for e in exc.errors()]
    return JSONResponse(status_code=422, content={"code":"validation_error","errors":errors})
