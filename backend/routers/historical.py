from fastapi import APIRouter, Depends
from backend.db import GlobalFilters, query_all
from backend.deps import get_filters

router = APIRouter(prefix="/api/historical", tags=["historical"])


@router.get("")
def get_historical(filters: GlobalFilters = Depends(get_filters)):
    where, params = filters.build_where()

    yearly = query_all(f"""
        SELECT
            EXTRACT(YEAR FROM purchase_date)::INT AS year,
            ROUND(SUM(final_price), 2) AS revenue,
            COUNT(*) AS orders,
            ROUND(AVG(final_price), 2) AS aov
        FROM orders
        WHERE {where}
        GROUP BY 1
        ORDER BY 1
    """, params)

    # Calculate YoY growth on actual dataset
    for i, row in enumerate(yearly):
        if i == 0 or yearly[i - 1]["revenue"] == 0:
            row["yoy_revenue_growth"] = None
            row["yoy_orders_growth"] = None
        else:
            prev_rev = yearly[i - 1]["revenue"]
            prev_ord = yearly[i - 1]["orders"]
            row["yoy_revenue_growth"] = round(((row["revenue"] - prev_rev) / prev_rev) * 100, 2)
            row["yoy_orders_growth"] = round(((row["orders"] - prev_ord) / prev_ord) * 100, 2)

    monthly = query_all(f"""
        SELECT
            strftime(purchase_date, '%Y-%m') AS month_key,
            EXTRACT(YEAR FROM purchase_date)::INT AS year,
            EXTRACT(MONTH FROM purchase_date)::INT AS month,
            ROUND(SUM(final_price), 2) AS revenue,
            COUNT(*) AS orders
        FROM orders
        WHERE {where}
        GROUP BY 1, 2, 3
        ORDER BY 1
    """, params)

    # MoM growth
    for i, row in enumerate(monthly):
        if i == 0 or monthly[i - 1]["revenue"] == 0:
            row["mom_revenue_growth"] = None
            row["mom_orders_growth"] = None
        else:
            prev_rev = monthly[i - 1]["revenue"]
            prev_ord = monthly[i - 1]["orders"]
            row["mom_revenue_growth"] = round(((row["revenue"] - prev_rev) / prev_rev) * 100, 2)
            row["mom_orders_growth"] = round(((row["orders"] - prev_ord) / prev_ord) * 100, 2)

    quarterly = query_all(f"""
        SELECT
            EXTRACT(YEAR FROM purchase_date)::INT || '-Q' || EXTRACT(QUARTER FROM purchase_date)::INT AS quarter,
            EXTRACT(YEAR FROM purchase_date)::INT AS year,
            EXTRACT(QUARTER FROM purchase_date)::INT AS q_num,
            ROUND(SUM(final_price), 2) AS revenue,
            COUNT(*) AS orders
        FROM orders
        WHERE {where}
        GROUP BY 1, 2, 3
        ORDER BY 2, 3
    """, params)

    daily_dow = query_all(f"""
        SELECT
            EXTRACT(ISODOW FROM purchase_date)::INT AS dow_num,
            strftime(purchase_date, '%a') AS day_name,
            COUNT(*) AS orders,
            ROUND(SUM(final_price), 2) AS revenue,
            ROUND(AVG(final_price), 2) AS aov
        FROM orders
        WHERE {where}
        GROUP BY 1, 2
        ORDER BY 1
    """, params)

    # CAGR note: only mathematically appropriate across full comparable years.
    # Let's check full calendar years in dataset (e.g. 2024 is partial Mar-Dec, 2026 is partial Jan-Mar)
    cagr_info = {
        "applicable": False,
        "cagr_percent": None,
        "note": "Dataset spans partial boundary years (2024-03-31 to 2026-03-31), so only 2025 is a full 12-month calendar year. Multi-year full-year CAGR is not computed to avoid misleading partial-year comparisons."
    }
    if len(yearly) >= 2:
        # Check if user filtered or if we can compute month-normalized or full-year
        full_years = query_all(f"""
            SELECT
                EXTRACT(YEAR FROM purchase_date)::INT AS year,
                COUNT(DISTINCT strftime(purchase_date, '%Y-%m')) AS months_present,
                ROUND(SUM(final_price), 2) AS revenue
            FROM orders
            WHERE {where}
            GROUP BY 1
            HAVING COUNT(DISTINCT strftime(purchase_date, '%Y-%m')) = 12
            ORDER BY 1
        """, params)
        if len(full_years) >= 2:
            n = len(full_years) - 1
            start_rev = full_years[0]["revenue"]
            end_rev = full_years[-1]["revenue"]
            if start_rev > 0:
                cagr = ((end_rev / start_rev) ** (1 / n) - 1) * 100
                cagr_info = {
                    "applicable": True,
                    "cagr_percent": round(cagr, 2),
                    "start_year": full_years[0]["year"],
                    "end_year": full_years[-1]["year"],
                    "note": f"Computed across {len(full_years)} full 12-month years ({full_years[0]['year']}–{full_years[-1]['year']}) in this dataset (distinct from overall Amazon corporate financials)."
                }

    return {
        "yearly": yearly,
        "monthly": monthly,
        "quarterly": quarterly,
        "daily_dow": daily_dow,
        "cagr": cagr_info,
        "dataset_scope_note": "All trends and growth rates reflect the 1M-record sample dataset (2024-03-31 to 2026-03-31) and do not represent Amazon's overall corporate financial performance."
    }
