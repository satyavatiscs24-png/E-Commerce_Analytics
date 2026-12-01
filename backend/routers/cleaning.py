import csv
import io
import os
import secrets
from datetime import datetime
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, Header, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from backend.db import get_connection, query_all, query_one, _lock

router = APIRouter(prefix="/api/cleaning", tags=["cleaning"])


def _is_readonly() -> bool:
    return os.environ.get("STUDIO_READONLY", "false").strip().lower() in ("1", "true", "yes")


def _get_studio_key() -> str:
    return os.environ.get("STUDIO_API_KEY", "").strip()


def require_cleaning_write_access(
    x_studio_key: Optional[str] = Header(None, alias="X-Studio-Key"),
):
    if _is_readonly():
        raise HTTPException(
            status_code=403,
            detail="Cleaning Studio is in read-only demonstration mode (STUDIO_READONLY=true).",
        )
    expected = _get_studio_key()
    if expected:
        if not x_studio_key or not secrets.compare_digest(x_studio_key, expected):
            raise HTTPException(
                status_code=401,
                detail="Unauthorized: valid X-Studio-Key header required for Cleaning Studio edits.",
            )

_cleaning_initialized = False

ALL_COLUMNS = [
    "user_id", "product_id", "category", "subcategory", "brand",
    "price", "discount", "final_price", "rating", "review_count",
    "stock", "seller_id", "seller_rating", "purchase_date",
    "shipping_time_days", "location", "device", "payment_method",
    "is_returned", "delivery_status"
]

NUMERIC_COLS = {"price", "discount", "final_price", "rating", "review_count", "stock", "seller_rating", "shipping_time_days"}


def _ensure_working_table():
    global _cleaning_initialized
    con = get_connection()
    with _lock:
        if not _cleaning_initialized:
            tables = {r[0] for r in con.execute("SHOW TABLES").fetchall()}
            if "cleaning_working" not in tables:
                con.execute("CREATE TABLE cleaning_working AS SELECT * FROM raw_orders_indexed;")
            con.execute("""
                CREATE TABLE IF NOT EXISTS cleaning_log (
                    id INTEGER,
                    timestamp VARCHAR,
                    step VARCHAR,
                    operation VARCHAR,
                    rows_affected BIGINT,
                    details VARCHAR
                );
            """)
            _cleaning_initialized = True


def _get_log() -> List[Dict[str, Any]]:
    return query_all("SELECT id, timestamp, step, operation, rows_affected, details FROM cleaning_log ORDER BY id")


def _add_log(step: str, operation: str, rows_affected: int, details: str):
    con = get_connection()
    with _lock:
        next_id = con.execute("SELECT COALESCE(MAX(id), 0) + 1 FROM cleaning_log").fetchone()[0]
        con.execute(
            "INSERT INTO cleaning_log VALUES (?, ?, ?, ?, ?, ?)",
            [next_id, datetime.now().isoformat(timespec="seconds"), step, operation, rows_affected, details],
        )


def _get_dimensions(table_name: str) -> Dict[str, Any]:
    con = get_connection()
    with _lock:
        rows = con.execute(f"SELECT COUNT(*) FROM {table_name}").fetchone()[0]
        desc = con.execute(f"DESCRIBE {table_name}").fetchall()
    # Exclude internal row_id from user-facing column count
    cols = [d for d in desc if d[0] != "row_id"]
    return {
        "rows": rows,
        "columns": len(cols),
        "schema": [{"name": d[0], "type": d[1]} for d in cols],
    }


@router.get("/overview")
def get_cleaning_overview(sample_size: int = Query(10, ge=5, le=20)):
    _ensure_working_table()
    raw_dim = _get_dimensions("raw_orders_indexed")
    work_dim = _get_dimensions("cleaning_working")

    raw_sample = query_all(f"""
        SELECT row_id, {', '.join(ALL_COLUMNS[:-1])}, delivery_status, purchase_date::VARCHAR AS purchase_date
        FROM raw_orders_indexed
        ORDER BY row_id
        LIMIT ?
    """, [sample_size])

    # Check which columns exist in working table
    work_col_names = [c["name"] for c in work_dim["schema"]]
    select_work = []
    for c in work_col_names:
        if c == "purchase_date":
            select_work.append("purchase_date::VARCHAR AS purchase_date")
        else:
            select_work.append(c)

    work_sample = query_all(f"""
        SELECT row_id, {', '.join(select_work)}
        FROM cleaning_working
        ORDER BY row_id
        LIMIT ?
    """, [sample_size])

    # Missing count in raw vs working
    raw_missing_exprs = ", ".join([f"SUM(CASE WHEN {c} IS NULL THEN 1 ELSE 0 END) AS {c}" for c in ALL_COLUMNS])
    raw_missing = query_one(f"SELECT {raw_missing_exprs} FROM raw_orders_indexed")
    raw_total_missing = sum(raw_missing.values())

    work_missing_exprs = ", ".join([f"SUM(CASE WHEN {c} IS NULL THEN 1 ELSE 0 END) AS {c}" for c in ALL_COLUMNS if c in work_col_names])
    work_missing = query_one(f"SELECT {work_missing_exprs} FROM cleaning_working")
    work_total_missing = sum(work_missing.values())

    # Exact duplicate count
    raw_distinct = query_one(f"SELECT COUNT(*) AS cnt FROM (SELECT DISTINCT {', '.join(ALL_COLUMNS)} FROM raw_orders_indexed)")["cnt"]
    raw_dups = raw_dim["rows"] - raw_distinct

    work_distinct = query_one(f"SELECT COUNT(*) AS cnt FROM (SELECT DISTINCT {', '.join(ALL_COLUMNS)} FROM cleaning_working)")["cnt"]
    work_dups = work_dim["rows"] - work_distinct

    # Price-discount consistency (> ₹1.00 variance)
    raw_price_var = query_one("""
        SELECT COUNT(*) AS cnt FROM raw_orders_indexed
        WHERE ABS(final_price - price * (1 - discount / 100.0)) > 1.0
    """)["cnt"]
    work_price_var = query_one("""
        SELECT COUNT(*) AS cnt FROM cleaning_working
        WHERE ABS(final_price - price * (1 - discount / 100.0)) > 1.0
    """)["cnt"]

    return {
        "raw": {
            **raw_dim,
            "missing_values": raw_total_missing,
            "missing_by_col": raw_missing,
            "exact_duplicates": raw_dups,
            "price_variance_gt_1": raw_price_var,
            "sample": raw_sample,
        },
        "working": {
            **work_dim,
            "missing_values": work_total_missing,
            "missing_by_col": work_missing,
            "exact_duplicates": work_dups,
            "price_variance_gt_1": work_price_var,
            "sample": work_sample,
        },
        "log": _get_log(),
        "applied_steps": sorted(list({r["step"] for r in _get_log()})),
        "last_action_preview": None,
        "security": {
            "readonly": _is_readonly(),
            "auth_required": bool(_get_studio_key()),
        },
    }


class MissingActionReq(BaseModel):
    column: str
    strategy: str  # keep, drop_rows, fill_mean, fill_median, fill_mode


@router.post("/missing", dependencies=[Depends(require_cleaning_write_access)])
def handle_missing(req: MissingActionReq):
    _ensure_working_table()
    if req.column not in ALL_COLUMNS:
        return {"error": "Invalid column"}

    missing_cnt = query_one(f"SELECT COUNT(*) AS cnt FROM cleaning_working WHERE {req.column} IS NULL")["cnt"]
    before_sample = query_all(f"""
        SELECT row_id, user_id, product_id, category, brand, price, rating, shipping_time_days, {req.column}
        FROM cleaning_working
        ORDER BY CASE WHEN {req.column} IS NULL THEN 0 ELSE 1 END, row_id
        LIMIT 8
    """)

    affected = 0
    explanation = ""
    if req.strategy == "keep" or missing_cnt == 0:
        explanation = f"Column '{req.column}' has {missing_cnt} missing values in the working dataset. Kept unchanged."
    elif req.strategy == "drop_rows":
        con = get_connection()
        with _lock:
            con.execute(f"DELETE FROM cleaning_working WHERE {req.column} IS NULL")
        affected = missing_cnt
        explanation = f"Removed {affected} rows where '{req.column}' was NULL."
    elif req.strategy in ("fill_mean", "fill_median") and req.column in NUMERIC_COLS:
        fn = "AVG" if req.strategy == "fill_mean" else "MEDIAN"
        val = query_one(f"SELECT {fn}({req.column}) AS v FROM cleaning_working")["v"]
        con = get_connection()
        with _lock:
            con.execute(f"UPDATE cleaning_working SET {req.column} = ? WHERE {req.column} IS NULL", [val])
        affected = missing_cnt
        explanation = f"Filled {affected} missing '{req.column}' values with {fn.lower()} ({val})."
    elif req.strategy == "fill_mode":
        mode_row = query_one(f"SELECT {req.column} AS v FROM cleaning_working WHERE {req.column} IS NOT NULL GROUP BY 1 ORDER BY COUNT(*) DESC LIMIT 1")
        val = mode_row.get("v")
        con = get_connection()
        with _lock:
            con.execute(f"UPDATE cleaning_working SET {req.column} = ? WHERE {req.column} IS NULL", [val])
        affected = missing_cnt
        explanation = f"Filled {affected} missing '{req.column}' values with mode ('{val}')."

    _add_log("missing_values", f"{req.strategy} on {req.column}", affected, explanation)
    return {"affected": affected, "explanation": explanation, "before_sample": before_sample}


@router.get("/duplicates")
def inspect_duplicates(criteria: str = Query("exact_row")):
    _ensure_working_table()
    total = query_one("SELECT COUNT(*) AS cnt FROM cleaning_working")["cnt"]

    if criteria == "user_product_date":
        key_cols = ["user_id", "product_id", "purchase_date"]
        desc = "Records sharing identical (user_id, product_id, purchase_date)"
    elif criteria == "user_product":
        key_cols = ["user_id", "product_id"]
        desc = "Records where the same user purchased the same product multiple times"
    else:
        key_cols = ALL_COLUMNS
        desc = "Complete row duplicates across all 20 columns"

    key_expr = ", ".join(key_cols)
    unique_cnt = query_one(f"SELECT COUNT(*) AS cnt FROM (SELECT DISTINCT {key_expr} FROM cleaning_working)")["cnt"]
    dup_cnt = total - unique_cnt
    dup_pct = round((dup_cnt / total) * 100, 4) if total > 0 else 0

    sample = query_all(f"""
        WITH ranked AS (
            SELECT
                row_id, user_id, product_id, category, brand, final_price, purchase_date::VARCHAR AS purchase_date,
                ROW_NUMBER() OVER (PARTITION BY {key_expr} ORDER BY row_id) AS rn
            FROM cleaning_working
        )
        SELECT *, (rn > 1) AS is_duplicate
        FROM ranked
        ORDER BY CASE WHEN rn > 1 THEN 0 ELSE 1 END, user_id, product_id, row_id
        LIMIT 12
    """)

    return {
        "criteria": criteria,
        "description": desc,
        "total_rows": total,
        "unique_records": unique_cnt,
        "duplicate_rows": dup_cnt,
        "duplicate_pct": dup_pct,
        "sample": sample,
    }


class DuplicateRemoveReq(BaseModel):
    criteria: str = "exact_row"


@router.post("/duplicates/remove", dependencies=[Depends(require_cleaning_write_access)])
def remove_duplicates(req: DuplicateRemoveReq):
    _ensure_working_table()
    if req.criteria == "user_product_date":
        key_cols = ["user_id", "product_id", "purchase_date"]
    elif req.criteria == "user_product":
        key_cols = ["user_id", "product_id"]
    else:
        key_cols = ALL_COLUMNS

    key_expr = ", ".join(key_cols)
    before_cnt = query_one("SELECT COUNT(*) AS cnt FROM cleaning_working")["cnt"]
    con = get_connection()
    with _lock:
        con.execute(f"""
            CREATE OR REPLACE TABLE cleaning_working AS
            SELECT * EXCLUDE (rn) FROM (
                SELECT *, ROW_NUMBER() OVER (PARTITION BY {key_expr} ORDER BY row_id) AS rn
                FROM cleaning_working
            ) WHERE rn = 1
        """)
    after_cnt = query_one("SELECT COUNT(*) AS cnt FROM cleaning_working")["cnt"]
    removed = before_cnt - after_cnt
    details = f"Removed {removed:,} duplicate rows using criteria '{req.criteria}'. Remaining rows: {after_cnt:,}."
    _add_log("duplicate_removal", f"Remove duplicates ({req.criteria})", removed, details)
    return {"before": before_cnt, "after": after_cnt, "removed": removed, "details": details}


@router.get("/types")
def get_type_conversions():
    _ensure_working_table()
    sample = query_one("""
        SELECT
            user_id, product_id, price, discount, final_price,
            rating, review_count, stock, seller_rating,
            purchase_date::VARCHAR AS purchase_date,
            shipping_time_days, is_returned
        FROM raw_orders_indexed LIMIT 1
    """)
    conversions = [
        {"column": "purchase_date", "raw_type": "VARCHAR (CSV Text)", "target_type": "DATE", "sample_before": str(sample.get("purchase_date")), "sample_after": str(sample.get("purchase_date")), "unconvertible": 0, "reason": "Required for year/month/quarter extraction, time-series trends, and RFM recency."},
        {"column": "price", "raw_type": "VARCHAR (CSV Text)", "target_type": "DOUBLE", "sample_before": str(sample.get("price")), "sample_after": sample.get("price"), "unconvertible": 0, "reason": "Required for revenue aggregation, discount math, and IQR outlier detection."},
        {"column": "discount", "raw_type": "VARCHAR (CSV Text)", "target_type": "DOUBLE", "sample_before": str(sample.get("discount")), "sample_after": sample.get("discount"), "unconvertible": 0, "reason": "Required for percentage distribution and correlation with ratings/sales."},
        {"column": "final_price", "raw_type": "VARCHAR (CSV Text)", "target_type": "DOUBLE", "sample_before": str(sample.get("final_price")), "sample_after": sample.get("final_price"), "unconvertible": 0, "reason": "Primary revenue metric for KPIs, AOV, and customer spending."},
        {"column": "rating", "raw_type": "VARCHAR (CSV Text)", "target_type": "DOUBLE", "sample_before": str(sample.get("rating")), "sample_after": sample.get("rating"), "unconvertible": 0, "reason": "Required for average rating KPIs and product quality analysis."},
        {"column": "shipping_time_days", "raw_type": "VARCHAR (CSV Text)", "target_type": "BIGINT", "sample_before": str(sample.get("shipping_time_days")), "sample_after": sample.get("shipping_time_days"), "unconvertible": 0, "reason": "Required for delivery SLA histograms and seller delivery benchmarks."},
        {"column": "is_returned", "raw_type": "VARCHAR (CSV Text)", "target_type": "BOOLEAN", "sample_before": str(sample.get("is_returned")), "sample_after": sample.get("is_returned"), "unconvertible": 0, "reason": "Required for accurate return rate percentages and logistics filtering."},
    ]
    return {"conversions": conversions}


@router.get("/invalid")
def get_invalid_values(price_tolerance: float = Query(1.0, ge=0.01, le=10.0)):
    _ensure_working_table()
    checks = query_one(f"""
        SELECT
            SUM(CASE WHEN price <= 0 THEN 1 ELSE 0 END) AS nonpos_price,
            SUM(CASE WHEN final_price <= 0 THEN 1 ELSE 0 END) AS nonpos_final_price,
            SUM(CASE WHEN discount < 0 OR discount > 100 THEN 1 ELSE 0 END) AS bad_discount,
            SUM(CASE WHEN rating < 1 OR rating > 5 THEN 1 ELSE 0 END) AS bad_rating,
            SUM(CASE WHEN review_count < 0 THEN 1 ELSE 0 END) AS neg_review_count,
            SUM(CASE WHEN stock < 0 THEN 1 ELSE 0 END) AS neg_stock,
            SUM(CASE WHEN shipping_time_days < 0 THEN 1 ELSE 0 END) AS neg_shipping,
            SUM(CASE WHEN seller_rating < 1 OR seller_rating > 5 THEN 1 ELSE 0 END) AS bad_seller_rating,
            SUM(CASE WHEN purchase_date IS NULL THEN 1 ELSE 0 END) AS bad_date,
            SUM(CASE WHEN ABS(final_price - price * (1 - discount / 100.0)) > ? THEN 1 ELSE 0 END) AS price_formula_mismatch
        FROM cleaning_working
    """, [price_tolerance])

    suspicious_sample = query_all(f"""
        SELECT
            row_id, product_id, category,
            ROUND(price, 2) AS price,
            ROUND(discount, 2) AS discount,
            ROUND(final_price, 2) AS final_price,
            ROUND(price * (1 - discount / 100.0), 2) AS expected_final_price,
            ROUND(final_price - price * (1 - discount / 100.0), 2) AS variance
        FROM cleaning_working
        WHERE ABS(final_price - price * (1 - discount / 100.0)) > ?
        ORDER BY ABS(final_price - price * (1 - discount / 100.0)) DESC
        LIMIT 10
    """, [price_tolerance])

    return {
        "tolerance": price_tolerance,
        "checks": [
            {"rule": "price <= 0", "column": "price", "count": checks["nonpos_price"], "severity": "Error", "note": "Prices must be positive."},
            {"rule": "final_price <= 0", "column": "final_price", "count": checks["nonpos_final_price"], "severity": "Error", "note": "Final price must be positive."},
            {"rule": "discount < 0 or > 100", "column": "discount", "count": checks["bad_discount"], "severity": "Error", "note": "Discount percentage must be 0–100%."},
            {"rule": "rating outside [1, 5]", "column": "rating", "count": checks["bad_rating"], "severity": "Error", "note": "Amazon product ratings are on a 1–5 star scale."},
            {"rule": "review_count < 0", "column": "review_count", "count": checks["neg_review_count"], "severity": "Error", "note": "Review counts cannot be negative."},
            {"rule": "stock < 0", "column": "stock", "count": checks["neg_stock"], "severity": "Error", "note": "Inventory stock cannot be negative."},
            {"rule": "shipping_time_days < 0", "column": "shipping_time_days", "count": checks["neg_shipping"], "severity": "Error", "note": "Shipping days cannot be negative."},
            {"rule": "seller_rating outside [1, 5]", "column": "seller_rating", "count": checks["bad_seller_rating"], "severity": "Error", "note": "Seller ratings are on a 1–5 scale."},
            {"rule": f"|final_price - price*(1-discount/100)| > ₹{price_tolerance}", "column": "final_price", "count": checks["price_formula_mismatch"], "severity": "Warning", "note": "Minor rounding variance from 2-decimal discount rounding."},
        ],
        "suspicious_sample": suspicious_sample,
    }


class InvalidActionReq(BaseModel):
    action: str = "recalculate_final_price"  # keep | recalculate_final_price
    tolerance: float = 1.0


@router.post("/invalid/handle", dependencies=[Depends(require_cleaning_write_access)])
def handle_invalid(req: InvalidActionReq):
    _ensure_working_table()
    cnt = query_one("""
        SELECT COUNT(*) AS cnt FROM cleaning_working
        WHERE ABS(final_price - price * (1 - discount / 100.0)) > ?
    """, [req.tolerance])["cnt"]

    if req.action == "recalculate_final_price" and cnt > 0:
        con = get_connection()
        with _lock:
            con.execute("""
                UPDATE cleaning_working
                SET final_price = ROUND(price * (1 - discount / 100.0), 2)
                WHERE ABS(final_price - price * (1 - discount / 100.0)) > ?
            """, [req.tolerance])
        details = f"Standardized final_price = ROUND(price * (1 - discount/100), 2) for {cnt:,} rows exceeding ₹{req.tolerance} variance."
        _add_log("invalid_values", "Recalculate final_price", cnt, details)
        return {"affected": cnt, "details": details}

    _add_log("invalid_values", "Keep rounding variances", 0, f"Retained {cnt:,} rows with minor rounding variance as-is.")
    return {"affected": 0, "details": "Retained values unchanged."}


@router.get("/outliers")
def get_outliers(column: str = Query("final_price")):
    _ensure_working_table()
    if column not in NUMERIC_COLS:
        column = "final_price"

    stats = query_one(f"""
        WITH s AS (
            SELECT
                MIN({column}) AS min_val,
                QUANTILE_CONT({column}, 0.25) AS q1,
                QUANTILE_CONT({column}, 0.50) AS median,
                QUANTILE_CONT({column}, 0.75) AS q3,
                MAX({column}) AS max_val,
                AVG({column}) AS mean_val
            FROM cleaning_working
        )
        SELECT
            ROUND(min_val, 2) AS min_val,
            ROUND(q1, 2) AS q1,
            ROUND(median, 2) AS median,
            ROUND(q3, 2) AS q3,
            ROUND(max_val, 2) AS max_val,
            ROUND(mean_val, 2) AS mean_val,
            ROUND(q3 - q1, 2) AS iqr,
            ROUND(q1 - 1.5 * (q3 - q1), 2) AS lower_bound,
            ROUND(q3 + 1.5 * (q3 - q1), 2) AS upper_bound
        FROM s
    """)

    lb = stats["lower_bound"]
    ub = stats["upper_bound"]
    outlier_cnt = query_one(f"""
        SELECT COUNT(*) AS cnt FROM cleaning_working
        WHERE {column} < ? OR {column} > ?
    """, [lb, ub])["cnt"]

    outlier_sample = query_all(f"""
        SELECT row_id, product_id, category, brand, price, discount, final_price, rating, review_count, {column} AS target_value
        FROM cleaning_working
        WHERE {column} < ? OR {column} > ?
        ORDER BY {column} DESC
        LIMIT 10
    """, [lb, ub])

    # 10-bin histogram before vs after excluding IQR outliers
    hist_before = query_all(f"""
        WITH bounds AS (SELECT MIN({column}) AS mn, MAX({column}) AS mx FROM cleaning_working)
        SELECT
            LEAST(9, FLOOR(10.0 * ({column} - mn) / NULLIF(mx - mn, 0)))::INT AS bin,
            ROUND(mn + LEAST(9, FLOOR(10.0 * ({column} - mn) / NULLIF(mx - mn, 0))) * (mx - mn) / 10.0, 1) AS bin_start,
            COUNT(*) AS count_before,
            SUM(CASE WHEN {column} >= ? AND {column} <= ? THEN 1 ELSE 0 END) AS count_after
        FROM cleaning_working, bounds
        GROUP BY 1, 2
        ORDER BY 1
    """, [lb, ub])

    return {
        "column": column,
        "stats": stats,
        "outlier_count": outlier_cnt,
        "outlier_sample": outlier_sample,
        "histogram": hist_before,
    }


class OutlierActionReq(BaseModel):
    column: str = "final_price"
    action: str = "keep"  # keep | exclude


@router.post("/outliers/handle", dependencies=[Depends(require_cleaning_write_access)])
def handle_outliers(req: OutlierActionReq):
    _ensure_working_table()
    if req.column not in NUMERIC_COLS:
        return {"error": "Invalid numeric column"}

    stats = query_one(f"""
        SELECT
            QUANTILE_CONT({req.column}, 0.25) AS q1,
            QUANTILE_CONT({req.column}, 0.75) AS q3
        FROM cleaning_working
    """)
    iqr = stats["q3"] - stats["q1"]
    lb = stats["q1"] - 1.5 * iqr
    ub = stats["q3"] + 1.5 * iqr

    cnt = query_one(f"SELECT COUNT(*) AS cnt FROM cleaning_working WHERE {req.column} < ? OR {req.column} > ?", [lb, ub])["cnt"]

    if req.action == "exclude" and cnt > 0:
        con = get_connection()
        with _lock:
            con.execute(f"DELETE FROM cleaning_working WHERE {req.column} < ? OR {req.column} > ?", [lb, ub])
        details = f"Excluded {cnt:,} IQR outliers in '{req.column}' outside [{lb:.2f}, {ub:.2f}]."
        _add_log("outlier_analysis", f"Exclude {req.column} IQR outliers", cnt, details)
        return {"affected": cnt, "details": details}

    _add_log("outlier_analysis", f"Retain {req.column} outliers", 0, f"Inspected {cnt:,} IQR outliers in '{req.column}' and retained them (valid high-value electronics/reviews).")
    return {"affected": 0, "details": f"Retained all {cnt:,} outliers in working dataset."}


@router.get("/transformations")
def get_transformations_preview():
    _ensure_working_table()
    # Min-max bounds for price
    bounds = query_one("SELECT MIN(price) AS mn, MAX(price) AS mx FROM cleaning_working")
    mn = bounds["mn"] or 0
    mx = bounds["mx"] or 1
    rng = (mx - mn) if (mx - mn) > 0 else 1

    sample = query_all(f"""
        SELECT
            row_id,
            purchase_date::VARCHAR AS purchase_date,
            EXTRACT(YEAR FROM purchase_date)::INT AS purchase_year,
            EXTRACT(MONTH FROM purchase_date)::INT AS purchase_month,
            'Q' || EXTRACT(QUARTER FROM purchase_date)::INT AS purchase_quarter,
            strftime(purchase_date, '%A') AS purchase_day,
            ROUND(price, 2) AS price,
            ROUND(final_price, 2) AS final_price,
            ROUND(price - final_price, 2) AS discount_amount,
            shipping_time_days,
            CASE
                WHEN shipping_time_days <= 2 THEN 'Fast (1-2d)'
                WHEN shipping_time_days <= 4 THEN 'Standard (3-4d)'
                ELSE 'Slow (5-6d)'
            END AS shipping_tier,
            device,
            CASE device WHEN 'Mobile App' THEN 0 WHEN 'Tablet' THEN 1 ELSE 2 END AS device_encoded,
            ROUND((price - {mn}) / {rng}, 4) AS price_minmax_scaled
        FROM cleaning_working
        ORDER BY row_id
        LIMIT 8
    """)

    return {
        "price_min": round(mn, 2),
        "price_max": round(mx, 2),
        "sample": sample,
    }


@router.post("/transformations/apply", dependencies=[Depends(require_cleaning_write_access)])
def apply_transformations():
    _ensure_working_table()
    work_dim = _get_dimensions("cleaning_working")
    existing = {c["name"] for c in work_dim["schema"]}
    bounds = query_one("SELECT MIN(price) AS mn, MAX(price) AS mx FROM cleaning_working")
    mn = bounds["mn"] or 0
    mx = bounds["mx"] or 1
    rng = (mx - mn) if (mx - mn) > 0 else 1

    con = get_connection()
    added = []
    with _lock:
        if "purchase_year" not in existing:
            con.execute("""
                CREATE OR REPLACE TABLE cleaning_working AS
                SELECT *,
                    EXTRACT(YEAR FROM purchase_date)::INT AS purchase_year,
                    EXTRACT(MONTH FROM purchase_date)::INT AS purchase_month,
                    EXTRACT(QUARTER FROM purchase_date)::INT AS purchase_quarter,
                    strftime(purchase_date, '%A') AS purchase_day,
                    ROUND(price - final_price, 2) AS discount_amount,
                    CASE
                        WHEN shipping_time_days <= 2 THEN 'Fast (1-2d)'
                        WHEN shipping_time_days <= 4 THEN 'Standard (3-4d)'
                        ELSE 'Slow (5-6d)'
                    END AS shipping_tier,
                    CASE device WHEN 'Mobile App' THEN 0 WHEN 'Tablet' THEN 1 ELSE 2 END AS device_encoded,
                    ROUND((price - ?) / ?, 4) AS price_minmax_scaled
                FROM cleaning_working
            """, [mn, rng])
            added = ["purchase_year", "purchase_month", "purchase_quarter", "purchase_day", "discount_amount", "shipping_tier", "device_encoded", "price_minmax_scaled"]

    total_rows = query_one("SELECT COUNT(*) AS cnt FROM cleaning_working")["cnt"]
    details = f"Added {len(added)} engineered features across {total_rows:,} rows." if added else "Engineered features already present in working dataset."
    _add_log("feature_engineering", "Apply Date, Feature, Encoding & Min-Max Scaling", total_rows if added else 0, details)
    return {"added_columns": added, "details": details}


@router.post("/reset", dependencies=[Depends(require_cleaning_write_access)])
def reset_cleaning():
    global _cleaning_initialized
    con = get_connection()
    with _lock:
        con.execute("DROP TABLE IF EXISTS cleaning_working;")
        con.execute("CREATE TABLE cleaning_working AS SELECT * FROM raw_orders_indexed;")
        con.execute("DELETE FROM cleaning_log;")
        _cleaning_initialized = True
    return {"status": "reset", "message": "Working dataset restored to original raw 1M records."}


@router.get("/export/csv")
def export_cleaned_csv(limit: int = Query(50000, ge=1, le=200000)):
    _ensure_working_table()
    rows = query_all(f"SELECT * EXCLUDE (row_id) FROM cleaning_working LIMIT ?", [limit])
    output = io.StringIO()
    if rows:
        writer = csv.DictWriter(output, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=cleaned_amazon_ecommerce.csv"},
    )


@router.get("/export/log")
def export_cleaning_log():
    _ensure_working_table()
    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=["id", "timestamp", "step", "operation", "rows_affected", "details"])
    writer.writeheader()
    writer.writerows(_get_log())
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=cleaning_operation_log.csv"},
    )
