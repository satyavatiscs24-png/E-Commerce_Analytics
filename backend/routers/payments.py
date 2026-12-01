from fastapi import APIRouter, Depends
from backend.db import GlobalFilters, query_all
from backend.deps import get_filters

router = APIRouter(prefix="/api/payments", tags=["payments"])


@router.get("")
def get_payments(filters: GlobalFilters = Depends(get_filters)):
    where, params = filters.build_where()

    by_payment = query_all(f"""
        SELECT
            payment_method,
            COUNT(*) AS orders,
            ROUND(SUM(final_price), 2) AS revenue,
            ROUND(AVG(final_price), 2) AS aov,
            ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2) AS share_pct,
            ROUND(100.0 * SUM(CASE WHEN is_returned THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2) AS return_rate
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY revenue DESC
    """, params)

    by_device = query_all(f"""
        SELECT
            device,
            COUNT(*) AS orders,
            ROUND(SUM(final_price), 2) AS revenue,
            ROUND(AVG(final_price), 2) AS aov,
            ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2) AS share_pct,
            ROUND(100.0 * SUM(CASE WHEN is_returned THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2) AS return_rate
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY revenue DESC
    """, params)

    device_payment_matrix = query_all(f"""
        SELECT
            device,
            payment_method,
            COUNT(*) AS orders,
            ROUND(SUM(final_price), 2) AS revenue
        FROM orders
        WHERE {where}
        GROUP BY 1, 2
        ORDER BY 1, 2
    """, params)

    return {
        "by_payment": by_payment,
        "by_device": by_device,
        "device_payment_matrix": device_payment_matrix,
    }
