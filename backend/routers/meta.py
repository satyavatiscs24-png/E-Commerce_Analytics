from fastapi import APIRouter
from backend.db import query_one, query_all

router = APIRouter(prefix="/api/meta", tags=["meta"])


@router.get("/info")
def get_meta_info():
    summary = query_one("""
        SELECT
            COUNT(*) AS total_rows,
            MIN(purchase_date)::VARCHAR AS min_date,
            MAX(purchase_date)::VARCHAR AS max_date,
            COUNT(DISTINCT user_id) AS unique_users,
            COUNT(DISTINCT product_id) AS unique_products,
            COUNT(DISTINCT seller_id) AS unique_sellers
        FROM orders
    """)
    categories = [r["v"] for r in query_all("SELECT DISTINCT category AS v FROM orders ORDER BY 1")]
    brands = [r["v"] for r in query_all("SELECT DISTINCT brand AS v FROM orders ORDER BY 1")]
    locations = [r["v"] for r in query_all("SELECT DISTINCT location AS v FROM orders ORDER BY 1")]
    payment_methods = [r["v"] for r in query_all("SELECT DISTINCT payment_method AS v FROM orders ORDER BY 1")]
    delivery_statuses = [r["v"] for r in query_all("SELECT DISTINCT delivery_status AS v FROM orders ORDER BY 1")]
    devices = [r["v"] for r in query_all("SELECT DISTINCT device AS v FROM orders ORDER BY 1")]
    return {
        "dataset_name": "amazon_ecommerce_1M.csv",
        "total_columns": 20,
        **summary,
        "filters": {
            "categories": categories,
            "brands": brands,
            "locations": locations,
            "payment_methods": payment_methods,
            "delivery_statuses": delivery_statuses,
            "devices": devices,
        },
    }
