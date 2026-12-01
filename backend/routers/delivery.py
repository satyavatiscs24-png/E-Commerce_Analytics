from fastapi import APIRouter, Depends
from backend.db import GlobalFilters, query_one, query_all
from backend.deps import get_filters

router = APIRouter(prefix="/api/delivery", tags=["delivery"])


@router.get("")
def get_delivery(filters: GlobalFilters = Depends(get_filters)):
    where, params = filters.build_where()

    summary = query_one(f"""
        SELECT
            COUNT(*) AS total_orders,
            ROUND(AVG(shipping_time_days), 2) AS avg_shipping_days,
            SUM(CASE WHEN delivery_status = 'Delivered' THEN 1 ELSE 0 END) AS delivered_orders,
            SUM(CASE WHEN delivery_status = 'Delayed' THEN 1 ELSE 0 END) AS delayed_orders,
            SUM(CASE WHEN delivery_status = 'In Transit' THEN 1 ELSE 0 END) AS in_transit_orders,
            SUM(CASE WHEN delivery_status = 'Returned' THEN 1 ELSE 0 END) AS status_returned_orders,
            SUM(CASE WHEN is_returned THEN 1 ELSE 0 END) AS is_returned_orders,
            ROUND(100.0 * SUM(CASE WHEN is_returned THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2) AS return_rate
        FROM orders
        WHERE {where}
    """, params)

    status_dist = query_all(f"""
        SELECT
            delivery_status AS status,
            COUNT(*) AS orders,
            ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2) AS percentage
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY orders DESC
    """, params)

    shipping_hist = query_all(f"""
        SELECT
            shipping_time_days AS days,
            COUNT(*) AS orders,
            ROUND(100.0 * SUM(CASE WHEN is_returned THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2) AS return_rate
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY 1
    """, params)

    by_category = query_all(f"""
        SELECT
            category,
            ROUND(AVG(shipping_time_days), 2) AS avg_shipping_days,
            COUNT(*) AS orders,
            SUM(CASE WHEN is_returned THEN 1 ELSE 0 END) AS returned_orders,
            ROUND(100.0 * SUM(CASE WHEN is_returned THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2) AS return_rate,
            ROUND(100.0 * SUM(CASE WHEN delivery_status = 'Delayed' THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2) AS delay_rate
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY return_rate DESC
    """, params)

    by_location = query_all(f"""
        SELECT
            location,
            ROUND(AVG(shipping_time_days), 2) AS avg_shipping_days,
            COUNT(*) AS orders,
            ROUND(100.0 * SUM(CASE WHEN is_returned THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2) AS return_rate,
            ROUND(100.0 * SUM(CASE WHEN delivery_status = 'Delayed' THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2) AS delay_rate
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY return_rate DESC
    """, params)

    top_sellers_delivery = query_all(f"""
        SELECT
            seller_id,
            COUNT(*) AS orders,
            ROUND(AVG(shipping_time_days), 2) AS avg_shipping_days,
            ROUND(AVG(seller_rating), 2) AS seller_rating,
            ROUND(100.0 * SUM(CASE WHEN is_returned THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2) AS return_rate,
            ROUND(100.0 * SUM(CASE WHEN delivery_status = 'Delivered' THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2) AS on_time_delivered_rate
        FROM orders
        WHERE {where}
        GROUP BY seller_id
        HAVING COUNT(*) >= 50
        ORDER BY return_rate ASC, avg_shipping_days ASC
        LIMIT 12
    """, params)

    return {
        "summary": summary,
        "status_dist": status_dist,
        "shipping_hist": shipping_hist,
        "by_category": by_category,
        "by_location": by_location,
        "top_sellers_delivery": top_sellers_delivery,
    }
