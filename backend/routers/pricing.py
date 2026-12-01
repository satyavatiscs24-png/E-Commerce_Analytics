from fastapi import APIRouter, Depends
from backend.db import GlobalFilters, query_one, query_all
from backend.deps import get_filters

router = APIRouter(prefix="/api/pricing", tags=["pricing"])


@router.get("")
def get_pricing(filters: GlobalFilters = Depends(get_filters)):
    where, params = filters.build_where()

    summary = query_one(f"""
        SELECT
            ROUND(AVG(price), 2) AS avg_price,
            ROUND(AVG(final_price), 2) AS avg_final_price,
            ROUND(AVG(discount), 2) AS avg_discount_pct,
            ROUND(AVG(price - final_price), 2) AS avg_discount_amount,
            ROUND(SUM(price - final_price), 2) AS total_discount_given
        FROM orders
        WHERE {where}
    """, params)

    discount_dist = query_all(f"""
        SELECT
            bucket,
            orders,
            ROUND(revenue, 2) AS revenue,
            ROUND(avg_rating, 2) AS avg_rating,
            ROUND(avg_final_price, 2) AS avg_final_price
        FROM (
            SELECT
                CASE
                    WHEN discount < 15 THEN '5% - 15%'
                    WHEN discount < 25 THEN '15% - 25%'
                    WHEN discount < 35 THEN '25% - 35%'
                    WHEN discount < 45 THEN '35% - 45%'
                    WHEN discount < 55 THEN '45% - 55%'
                    ELSE '55% - 70%'
                END AS bucket,
                CASE
                    WHEN discount < 15 THEN 1
                    WHEN discount < 25 THEN 2
                    WHEN discount < 35 THEN 3
                    WHEN discount < 45 THEN 4
                    WHEN discount < 55 THEN 5
                    ELSE 6
                END AS sort_order,
                COUNT(*) AS orders,
                SUM(final_price) AS revenue,
                AVG(rating) AS avg_rating,
                AVG(final_price) AS avg_final_price
            FROM orders
            WHERE {where}
            GROUP BY 1, 2
        )
        ORDER BY sort_order
    """, params)

    by_category = query_all(f"""
        SELECT
            category,
            ROUND(AVG(price), 2) AS avg_price,
            ROUND(AVG(final_price), 2) AS avg_final_price,
            ROUND(AVG(discount), 2) AS avg_discount_pct
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY avg_price DESC
    """, params)

    # Reproducible sample of 250 points for scatter plot (price vs final_price, discount vs rating/final_price)
    scatter_sample = query_all(f"""
        SELECT
            ROUND(price, 2) AS price,
            ROUND(final_price, 2) AS final_price,
            ROUND(discount, 2) AS discount,
            ROUND(rating, 2) AS rating,
            category
        FROM orders
        WHERE {where}
        USING SAMPLE 250 ROWS (RESERVOIR, 42)
    """, params)

    return {
        "summary": summary,
        "discount_dist": discount_dist,
        "by_category": by_category,
        "scatter_sample": scatter_sample,
    }
