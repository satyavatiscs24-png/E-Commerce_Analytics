from fastapi import APIRouter, Depends
from backend.db import GlobalFilters, query_one, query_all
from backend.deps import get_filters

router = APIRouter(prefix="/api/sellers", tags=["sellers"])


@router.get("")
def get_sellers(filters: GlobalFilters = Depends(get_filters)):
    where, params = filters.build_where()

    summary = query_one(f"""
        SELECT
            COUNT(DISTINCT seller_id) AS total_sellers,
            ROUND(AVG(seller_rating), 2) AS avg_seller_rating,
            ROUND(SUM(final_price) / NULLIF(COUNT(DISTINCT seller_id), 0), 2) AS avg_revenue_per_seller,
            ROUND(COUNT(*)::DOUBLE / NULLIF(COUNT(DISTINCT seller_id), 0), 1) AS avg_orders_per_seller
        FROM orders
        WHERE {where}
    """, params)

    top_by_revenue = query_all(f"""
        SELECT
            seller_id,
            COUNT(*) AS orders,
            ROUND(SUM(final_price), 2) AS revenue,
            ROUND(AVG(seller_rating), 2) AS seller_rating,
            ROUND(AVG(shipping_time_days), 2) AS avg_shipping_days,
            SUM(CASE WHEN is_returned THEN 1 ELSE 0 END) AS returned_orders,
            ROUND(100.0 * SUM(CASE WHEN is_returned THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2) AS return_rate
        FROM orders
        WHERE {where}
        GROUP BY seller_id
        ORDER BY revenue DESC
        LIMIT 15
    """, params)

    top_by_orders = query_all(f"""
        SELECT
            seller_id,
            COUNT(*) AS orders,
            ROUND(SUM(final_price), 2) AS revenue,
            ROUND(AVG(seller_rating), 2) AS seller_rating,
            ROUND(100.0 * SUM(CASE WHEN is_returned THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2) AS return_rate
        FROM orders
        WHERE {where}
        GROUP BY seller_id
        ORDER BY orders DESC
        LIMIT 15
    """, params)

    rating_dist = query_all(f"""
        SELECT
            CASE
                WHEN seller_rating < 3.0 THEN '2.5 - 2.9'
                WHEN seller_rating < 3.5 THEN '3.0 - 3.4'
                WHEN seller_rating < 4.0 THEN '3.5 - 3.9'
                WHEN seller_rating < 4.5 THEN '4.0 - 4.4'
                ELSE '4.5 - 5.0'
            END AS rating_bucket,
            COUNT(*) AS orders,
            ROUND(100.0 * SUM(CASE WHEN is_returned THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2) AS return_rate
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY 1
    """, params)

    return {
        "summary": summary,
        "top_by_revenue": top_by_revenue,
        "top_by_orders": top_by_orders,
        "rating_dist": rating_dist,
    }
