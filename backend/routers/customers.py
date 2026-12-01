from fastapi import APIRouter, Depends
from backend.db import GlobalFilters, query_one, query_all
from backend.deps import get_filters

router = APIRouter(prefix="/api/customers", tags=["customers"])


@router.get("")
def get_customers(filters: GlobalFilters = Depends(get_filters)):
    where, params = filters.build_where()

    summary = query_one(f"""
        WITH cust AS (
            SELECT
                user_id,
                COUNT(*) AS order_count,
                SUM(final_price) AS total_spent
            FROM orders
            WHERE {where}
            GROUP BY user_id
        )
        SELECT
            COUNT(*) AS unique_customers,
            SUM(CASE WHEN order_count > 1 THEN 1 ELSE 0 END) AS repeat_customers,
            SUM(CASE WHEN order_count = 1 THEN 1 ELSE 0 END) AS one_time_customers,
            ROUND(AVG(order_count), 2) AS avg_orders_per_customer,
            ROUND(AVG(total_spent), 2) AS avg_customer_spending,
            ROUND(MAX(total_spent), 2) AS max_customer_spending
        FROM cust
    """, params)

    freq_dist = query_all(f"""
        WITH cust AS (
            SELECT user_id, COUNT(*) AS order_count
            FROM orders
            WHERE {where}
            GROUP BY user_id
        )
        SELECT
            CASE
                WHEN order_count = 1 THEN '1 Order'
                WHEN order_count = 2 THEN '2 Orders'
                WHEN order_count = 3 THEN '3 Orders'
                WHEN order_count = 4 THEN '4 Orders'
                ELSE '5+ Orders'
            END AS frequency_bucket,
            COUNT(*) AS customers
        FROM cust
        GROUP BY 1
        ORDER BY 1
    """, params)

    spending_dist = query_all(f"""
        WITH cust AS (
            SELECT user_id, SUM(final_price) AS total_spent
            FROM orders
            WHERE {where}
            GROUP BY user_id
        )
        SELECT
            bucket,
            customers
        FROM (
            SELECT
                CASE
                    WHEN total_spent < 2500 THEN '< ₹2.5k'
                    WHEN total_spent < 5000 THEN '₹2.5k - ₹5k'
                    WHEN total_spent < 10000 THEN '₹5k - ₹10k'
                    WHEN total_spent < 25000 THEN '₹10k - ₹25k'
                    WHEN total_spent < 50000 THEN '₹25k - ₹50k'
                    ELSE '₹50k+'
                END AS bucket,
                CASE
                    WHEN total_spent < 2500 THEN 1
                    WHEN total_spent < 5000 THEN 2
                    WHEN total_spent < 10000 THEN 3
                    WHEN total_spent < 25000 THEN 4
                    WHEN total_spent < 50000 THEN 5
                    ELSE 6
                END AS sort_order,
                COUNT(*) AS customers
            FROM cust
            GROUP BY 1, 2
        )
        ORDER BY sort_order
    """, params)

    top_customers = query_all(f"""
        SELECT
            user_id,
            COUNT(*) AS orders,
            ROUND(SUM(final_price), 2) AS total_spent,
            ROUND(AVG(final_price), 2) AS avg_order_value,
            MAX(purchase_date)::VARCHAR AS last_purchase,
            MIN(purchase_date)::VARCHAR AS first_purchase
        FROM orders
        WHERE {where}
        GROUP BY user_id
        ORDER BY total_spent DESC
        LIMIT 15
    """, params)

    # RFM Segmentation using NTILE(3) on Recency, Frequency, Monetary
    rfm_segments = query_all(f"""
        WITH max_d AS (
            SELECT MAX(purchase_date) AS ref_date FROM orders WHERE {where}
        ),
        cust AS (
            SELECT
                o.user_id,
                DATE_DIFF('day', MAX(o.purchase_date), (SELECT ref_date FROM max_d)) AS recency_days,
                COUNT(*) AS frequency,
                SUM(o.final_price) AS monetary
            FROM orders o
            WHERE {where}
            GROUP BY o.user_id
        ),
        scored AS (
            SELECT
                *,
                NTILE(3) OVER (ORDER BY recency_days DESC) AS r_score,
                CASE WHEN frequency >= 3 THEN 3 WHEN frequency = 2 THEN 2 ELSE 1 END AS f_score,
                NTILE(3) OVER (ORDER BY monetary ASC) AS m_score
            FROM cust
        ),
        labeled AS (
            SELECT
                *,
                CASE
                    WHEN r_score = 3 AND f_score >= 2 AND m_score = 3 THEN 'Champions'
                    WHEN f_score >= 2 AND m_score >= 2 THEN 'Loyal Customers'
                    WHEN r_score = 3 AND f_score = 1 THEN 'Recent Buyers'
                    WHEN r_score = 1 AND m_score >= 2 THEN 'At Risk High-Value'
                    WHEN r_score = 1 AND f_score = 1 THEN 'Hibernating / One-Time'
                    ELSE 'Potential Loyalists'
                END AS segment
            FROM scored
        )
        SELECT
            segment,
            COUNT(*) AS customers,
            ROUND(AVG(recency_days), 1) AS avg_recency_days,
            ROUND(AVG(frequency), 2) AS avg_frequency,
            ROUND(AVG(monetary), 2) AS avg_monetary,
            ROUND(SUM(monetary), 2) AS total_revenue
        FROM labeled
        GROUP BY segment
        ORDER BY total_revenue DESC
    """, params * 2)

    return {
        "summary": summary,
        "freq_dist": freq_dist,
        "spending_dist": spending_dist,
        "top_customers": top_customers,
        "rfm_segments": rfm_segments,
    }
