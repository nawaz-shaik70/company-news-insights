from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.briefings import router as briefings_router
from app.api.news import router as news_router
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(title=settings.app_name)
# CORS is limited to the configured frontend origins instead of being fully open.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(news_router)
app.include_router(briefings_router)


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}
