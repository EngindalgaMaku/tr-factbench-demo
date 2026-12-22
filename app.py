"""A single shared CPU verifier. Requests and responses are never persisted."""
import asyncio
import json
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool

from inference import Verifier

STATIC = Path(__file__).resolve().parent / "static"
MAX_BODY = 32768
MAX_CHARS = {"context": 4000, "question": 500, "claim": 1000}


@asynccontextmanager
async def lifespan(app):
    app.state.model = Verifier()
    app.state.lock = asyncio.Lock()
    app.state.waiting = 0
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.update({
        "Content-Security-Policy": "default-src 'self'; object-src 'none'; base-uri 'none'; "
                                   "frame-ancestors 'none'; form-action 'none'",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "Cache-Control": "no-store" if request.url.path.startswith("/api/") else "no-cache",
    })
    return response


@app.get("/health")
def health():
    return {"ready": True}


def error(code, status=422):
    return JSONResponse({"error": code}, status_code=status)


@app.post("/api/verify")
async def verify(request: Request):
    if request.headers.get("content-type", "").split(";")[0].strip().lower() != "application/json":
        return error("invalid", 415)
    raw = bytearray()
    async for chunk in request.stream():
        if len(raw) + len(chunk) > MAX_BODY:
            return error("invalid", 413)
        raw.extend(chunk)
    try:
        data = json.loads(raw.decode("utf-8"))
        if not isinstance(data, dict) or data.keys() - MAX_CHARS.keys():
            return error("invalid")
        if set(data) != set(MAX_CHARS):
            return error("required")
        for key, limit in MAX_CHARS.items():
            value = data.get(key)
            if not isinstance(value, str) or len(value) > limit:
                return error("invalid")
            data[key] = value.strip()
            data[key].encode("utf-8")
            if not data[key]:
                return error("required")
    except (ValueError, RecursionError):
        return error("invalid", 400)
    state = request.app.state
    if state.waiting >= 5:
        return error("busy", 429)
    state.waiting += 1
    try:
        async with state.lock:
            if await request.is_disconnected():
                return error("cancelled", 499)
            result = await run_in_threadpool(state.model.predict, **data)
            return JSONResponse(result, status_code=422 if "error" in result else 200)
    finally:
        state.waiting -= 1


app.mount("/", StaticFiles(directory=STATIC, html=True), name="ui")
