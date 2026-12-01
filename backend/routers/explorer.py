import csv
import io
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from backend.db import GlobalFilters, query_one, query_all
from backend.deps import get_filters

router = APIRouter(prefix="/api/explorer", tags=["explorer"])

ALLOWED_SORT_COLS = {
    "user_id", "product_id", "category", "subcategory", "brand",
    "price", "discount", "final_price", "rating", "review_count",
    "stock", "seller_id", "seller_rating", "purchase_date",
    "shipping_time_days", "location", "device", "payment_method",
    "is_returned", "delivery_status"
}


@router.get("")
def get_records(
    filters: GlobalFilters = Depends(get_filters),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=5, le=100),
    sort_by: str = Query("purchase_date"),
    sort_dir: str = Query("desc"),
):
    where, params = filters.build_where()
    col = sort_by if sort_by in ALLOWED_SORT_COLS else "purchase_date"
    direction = "ASC" if sort_dir.lower() == "asc" else "DESC"
    offset = (page - 1) * page_size

    total = query_one(f"SELECT COUNT(*) AS cnt FROM orders WHERE {where}", params).get("cnt", 0)

    rows = query_all(f"""
        SELECT
            user_id, product_id, category, subcategory, brand,
            ROUND(price, 2) AS price,
            ROUND(discount, 2) AS discount,
            ROUND(final_price, 2) AS final_price,
            rating, review_count, stock, seller_id, seller_rating,
            purchase_date::VARCHAR AS purchase_date,
            shipping_time_days, location, device, payment_method,
            is_returned, delivery_status
        FROM orders
        WHERE {where}
        ORDER BY {col} {direction}
        LIMIT ? OFFSET ?
    """, params + [page_size, offset])

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total + page_size - 1) // page_size),
        "rows": rows,
    }


@router.get("/export")
def export_csv(
    filters: GlobalFilters = Depends(get_filters),
    limit: int = Query(50000, ge=1, le=200000),
):
    where, params = filters.build_where()
    rows = query_all(f"""
        SELECT
            user_id, product_id, category, subcategory, brand,
            price, discount, final_price, rating, review_count,
            stock, seller_id, seller_rating,
            purchase_date::VARCHAR AS purchase_date,
            shipping_time_days, location, device, payment_method,
            is_returned, delivery_status
        FROM orders
        WHERE {where}
        LIMIT ?
    """, params + [limit])

    output = io.StringIO()
    if rows:
        writer = csv.DictWriter(output, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=filtered_amazon_orders.csv"},
    )
