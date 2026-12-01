from fastapi import APIRouter, Depends
from backend.db import GlobalFilters, query_all
from backend.deps import get_filters

router = APIRouter(prefix="/api/geography", tags=["geography"])


@router.get("")
def get_geography(filters: GlobalFilters = Depends(get_filters)):
    where, params = filters.build_where()

    by_location = query_all(f"""
        SELECT
            location,
            COUNT(*) AS orders,
            ROUND(SUM(final_price), 2) AS revenue,
            ROUND(AVG(final_price), 2) AS aov,
            ROUND(AVG(rating), 2) AS avg_rating,
            ROUND(AVG(shipping_time_days), 2) AS avg_shipping_days,
            ROUND(100.0 * SUM(CASE WHEN is_returned THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2) AS return_rate
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY revenue DESC
    """, params)

    popular_categories = query_all(f"""
        SELECT
            location,
            category,
            COUNT(*) AS orders,
            ROUND(SUM(final_price), 2) AS revenue
        FROM orders
        WHERE {where}
        GROUP BY 1, 2
        ORDER BY location, revenue DESC
    """, params)

    return {
        "by_location": by_location,
        "popular_categories": popular_categories,
        "mapping_note": "Locations represent 5 major Indian metropolitan hubs (Delhi, Bangalore, Chennai, Mumbai, Hyderabad). Ranked regional comparison charts are used rather than synthetic coordinates."
    }
