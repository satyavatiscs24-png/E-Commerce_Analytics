from fastapi import APIRouter, Depends
from backend.db import GlobalFilters, query_all
from backend.deps import get_filters

router = APIRouter(prefix="/api/products", tags=["products"])


@router.get("")
def get_products(filters: GlobalFilters = Depends(get_filters)):
    where, params = filters.build_where()

    by_category = query_all(f"""
        SELECT
            category,
            COUNT(*) AS orders,
            ROUND(SUM(final_price), 2) AS revenue,
            ROUND(AVG(price), 2) AS avg_price,
            ROUND(AVG(final_price), 2) AS avg_final_price,
            ROUND(AVG(rating), 2) AS avg_rating,
            ROUND(AVG(stock), 1) AS avg_stock,
            SUM(stock) AS total_stock,
            ROUND(100.0 * SUM(CASE WHEN is_returned THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2) AS return_rate
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY revenue DESC
    """, params)

    by_subcategory = query_all(f"""
        SELECT
            category,
            subcategory,
            COUNT(*) AS orders,
            ROUND(SUM(final_price), 2) AS revenue,
            ROUND(AVG(final_price), 2) AS avg_final_price,
            ROUND(AVG(rating), 2) AS avg_rating,
            ROUND(100.0 * SUM(CASE WHEN is_returned THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2) AS return_rate
        FROM orders
        WHERE {where}
        GROUP BY 1, 2
        ORDER BY revenue DESC
    """, params)

    top_products = query_all(f"""
        SELECT
            product_id,
            ANY_VALUE(category) AS category,
            ANY_VALUE(subcategory) AS subcategory,
            ANY_VALUE(brand) AS brand,
            COUNT(*) AS orders,
            ROUND(SUM(final_price), 2) AS revenue,
            ROUND(AVG(final_price), 2) AS avg_price,
            ROUND(AVG(rating), 2) AS avg_rating
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY revenue DESC
        LIMIT 10
    """, params)

    top_brands = query_all(f"""
        SELECT
            brand,
            COUNT(*) AS orders,
            ROUND(SUM(final_price), 2) AS revenue,
            ROUND(AVG(final_price), 2) AS avg_price,
            ROUND(AVG(rating), 2) AS avg_rating,
            ROUND(100.0 * SUM(CASE WHEN is_returned THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2) AS return_rate
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY revenue DESC
        LIMIT 10
    """, params)

    rating_dist = query_all(f"""
        SELECT
            CASE
                WHEN rating < 2.0 THEN '1.5 - 1.9'
                WHEN rating < 2.5 THEN '2.0 - 2.4'
                WHEN rating < 3.0 THEN '2.5 - 2.9'
                WHEN rating < 3.5 THEN '3.0 - 3.4'
                WHEN rating < 4.0 THEN '3.5 - 3.9'
                WHEN rating < 4.5 THEN '4.0 - 4.4'
                ELSE '4.5 - 5.0'
            END AS rating_bucket,
            COUNT(*) AS count
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY 1
    """, params)

    return {
        "by_category": by_category,
        "by_subcategory": by_subcategory,
        "top_products": top_products,
        "top_brands": top_brands,
        "rating_dist": rating_dist,
    }
