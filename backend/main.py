import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.db import get_connection
from backend.routers import (
    meta,
    overview,
    historical,
    products,
    customers,
    pricing,
    sellers,
    delivery,
    geography,
    payments,
    explorer,
    cleaning,
)

app = FastAPI(
    title="Amazon E-Commerce 1M Analytics API",
    version="1.0.0",
    description="High-performance DuckDB + FastAPI analytics backend for amazon_ecommerce_1M.csv",
)

_raw_origins = os.environ.get(
    "ALLOWED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173",
)
allowed_origins = [o.strip().rstrip("/") for o in _raw_origins.split(",") if o.strip()]
allowed_origin_regex = os.environ.get("ALLOWED_ORIGIN_REGEX", r"https://.*\.vercel\.app").strip() or None

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=allowed_origin_regex,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup_event():
    get_connection()


@app.get("/api/health")
def health():
    return {"status": "ok"}


app.include_router(meta.router)
app.include_router(overview.router)
app.include_router(historical.router)
app.include_router(products.router)
app.include_router(customers.router)
app.include_router(pricing.router)
app.include_router(sellers.router)
app.include_router(delivery.router)
app.include_router(geography.router)
app.include_router(payments.router)
app.include_router(explorer.router)
app.include_router(cleaning.router)
