from fastapi import APIRouter, Depends
from backend.db import GlobalFilters, query_one, query_all
from backend.deps import get_filters

router = APIRouter(prefix="/api/overview", tags=["overview"])


@router.get("")
def get_overview(filters: GlobalFilters = Depends(get_filters)):
    where, params = filters.build_where()

    kpis = query_one(f"""
        SELECT
            COUNT(*) AS total_orders,
            COALESCE(ROUND(SUM(final_price), 2), 0) AS total_revenue,
            COALESCE(ROUND(AVG(final_price), 2), 0) AS avg_order_value,
            COUNT(DISTINCT user_id) AS unique_customers,
            COUNT(DISTINCT product_id) AS unique_products,
            COALESCE(ROUND(AVG(rating), 2), 0) AS avg_rating,
            COALESCE(ROUND(100.0 * SUM(CASE WHEN is_returned THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2), 0) AS return_rate,
            COALESCE(ROUND(AVG(shipping_time_days), 2), 0) AS avg_shipping_days
        FROM orders
        WHERE {where}
    """, params)

    time_series = query_all(f"""
        SELECT
            strftime(purchase_date, '%Y-%m') AS period,
            ROUND(SUM(final_price), 2) AS revenue,
            COUNT(*) AS orders
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY 1
    """, params)

    by_category = query_all(f"""
        SELECT
            category,
            ROUND(SUM(final_price), 2) AS revenue,
            COUNT(*) AS orders,
            ROUND(AVG(final_price), 2) AS aov
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY revenue DESC
    """, params)

    by_delivery = query_all(f"""
        SELECT
            delivery_status AS status,
            COUNT(*) AS count,
            ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2) AS percentage
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY count DESC
    """, params)

    top_brands = query_all(f"""
        SELECT
            brand,
            ROUND(SUM(final_price), 2) AS revenue,
            COUNT(*) AS orders
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY revenue DESC
        LIMIT 10
    """, params)

    by_payment = query_all(f"""
        SELECT
            payment_method,
            COUNT(*) AS orders,
            ROUND(SUM(final_price), 2) AS revenue,
            ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2) AS percentage
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY orders DESC
    """, params)

    returns_comparison = query_all(f"""
        SELECT
            CASE WHEN is_returned THEN 'Returned' ELSE 'Not Returned' END AS status,
            COUNT(*) AS orders,
            ROUND(SUM(final_price), 2) AS revenue,
            ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2) AS percentage
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY orders DESC
    """, params)

    # Auto-generated insights from actual calculated results
    insights = []
    if kpis.get("total_orders", 0) > 0:
        if by_category:
            top_cat = by_category[0]
            insights.append(
                f"{top_cat['category']} is the highest-revenue category at ₹{top_cat['revenue']:,.2f} across {top_cat['orders']:,} orders."
            )
        if top_brands:
            tb = top_brands[0]
            insights.append(
                f"Top brand {tb['brand']} generated ₹{tb['revenue']:,.2f} ({tb['orders']:,} orders), while the average order value across the selection is ₹{kpis['avg_order_value']:,.2f}."
            )
        if by_payment:
            tp = by_payment[0]
            insights.append(
                f"{tp['payment_method']} is the most used payment method ({tp['percentage']}% of orders)."
            )
        insights.append(
            f"Overall return rate stands at {kpis['return_rate']}% with an average shipping time of {kpis['avg_shipping_days']} days and an average product rating of {kpis['avg_rating']} / 5.0."
        )

    return {
        "kpis": kpis,
        "time_series": time_series,
        "by_category": by_category,
        "by_delivery": by_delivery,
        "top_brands": top_brands,
        "by_payment": by_payment,
        "returns_comparison": returns_comparison,
        "insights": insights,
    }
