import os
import threading
import urllib.request
import duckdb
from dataclasses import dataclass
from typing import Optional, List, Tuple, Dict, Any

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.environ.get("DATA_DIR", os.path.join(BASE_DIR, "data"))
CSV_PATH = os.environ.get("CSV_PATH", os.path.join(DATA_DIR, "amazon_ecommerce_1M.csv"))
DB_PATH = os.environ.get("DB_PATH", os.path.join(DATA_DIR, "analytics.duckdb"))
CSV_DOWNLOAD_URL = os.environ.get("CSV_DOWNLOAD_URL", "").strip()
DUCKDB_THREADS = int(os.environ.get("DUCKDB_THREADS", "4"))

_lock = threading.Lock()
_con: Optional[duckdb.DuckDBPyConnection] = None


def _ensure_csv_if_needed():
    if not os.path.exists(CSV_PATH) and CSV_DOWNLOAD_URL:
        os.makedirs(os.path.dirname(CSV_PATH), exist_ok=True)
        tmp_path = f"{CSV_PATH}.tmp"
        req = urllib.request.Request(
            CSV_DOWNLOAD_URL,
            headers={"User-Agent": "Amazon-Ecommerce-Analytics/1.0"},
        )
        with urllib.request.urlopen(req, timeout=180) as resp, open(tmp_path, "wb") as out:
            while True:
                chunk = resp.read(1024 * 1024)
                if not chunk:
                    break
                out.write(chunk)
        os.replace(tmp_path, CSV_PATH)


def get_connection() -> duckdb.DuckDBPyConnection:
    global _con
    with _lock:
        if _con is None:
            os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
            _con = duckdb.connect(DB_PATH)
            _con.execute(f"SET threads TO {DUCKDB_THREADS};")
            tables = {r[0] for r in _con.execute("SHOW TABLES").fetchall()}
            if "orders" not in tables:
                _ensure_csv_if_needed()
                if not os.path.exists(CSV_PATH):
                    raise FileNotFoundError(
                        f"Neither DuckDB 'orders' table nor CSV dataset found at {CSV_PATH}. "
                        "Upload amazon_ecommerce_1M.csv or analytics.duckdb to DATA_DIR, or set CSV_DOWNLOAD_URL."
                    )
                csv_sql = CSV_PATH.replace("'", "''")
                _con.execute(f"""
                    CREATE TABLE orders AS
                    SELECT
                        user_id::VARCHAR AS user_id,
                        product_id::VARCHAR AS product_id,
                        category::VARCHAR AS category,
                        subcategory::VARCHAR AS subcategory,
                        brand::VARCHAR AS brand,
                        price::DOUBLE AS price,
                        discount::DOUBLE AS discount,
                        final_price::DOUBLE AS final_price,
                        rating::DOUBLE AS rating,
                        review_count::BIGINT AS review_count,
                        stock::BIGINT AS stock,
                        seller_id::VARCHAR AS seller_id,
                        seller_rating::DOUBLE AS seller_rating,
                        purchase_date::DATE AS purchase_date,
                        shipping_time_days::BIGINT AS shipping_time_days,
                        location::VARCHAR AS location,
                        device::VARCHAR AS device,
                        payment_method::VARCHAR AS payment_method,
                        is_returned::BOOLEAN AS is_returned,
                        delivery_status::VARCHAR AS delivery_status
                    FROM read_csv_auto('{csv_sql}', sample_size=20000);
                """)
            if "raw_sample_ids" not in tables:
                # Reproducible 20-row sample with row_id for Cleaning Studio
                _con.execute("""
                    CREATE TABLE IF NOT EXISTS raw_orders_indexed AS
                    SELECT row_number() OVER () AS row_id, *
                    FROM orders;
                """)
        return _con


def query_all(sql: str, params: List[Any] = None) -> List[Dict[str, Any]]:
    con = get_connection()
    with _lock:
        cur = con.execute(sql, params or [])
        cols = [d[0] for d in cur.description]
        rows = cur.fetchall()
    return [dict(zip(cols, r)) for r in rows]


def query_one(sql: str, params: List[Any] = None) -> Dict[str, Any]:
    rows = query_all(sql, params)
    return rows[0] if rows else {}


@dataclass
class GlobalFilters:
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    category: Optional[str] = None
    brand: Optional[str] = None
    location: Optional[str] = None
    payment_method: Optional[str] = None
    delivery_status: Optional[str] = None
    search: Optional[str] = None

    def build_where(self, table_alias: str = "") -> Tuple[str, List[Any]]:
        p = f"{table_alias}." if table_alias else ""
        clauses = []
        params: List[Any] = []
        if self.start_date:
            clauses.append(f"{p}purchase_date >= CAST(? AS DATE)")
            params.append(self.start_date)
        if self.end_date:
            clauses.append(f"{p}purchase_date <= CAST(? AS DATE)")
            params.append(self.end_date)
        if self.category:
            clauses.append(f"{p}category = ?")
            params.append(self.category)
        if self.brand:
            clauses.append(f"{p}brand = ?")
            params.append(self.brand)
        if self.location:
            clauses.append(f"{p}location = ?")
            params.append(self.location)
        if self.payment_method:
            clauses.append(f"{p}payment_method = ?")
            params.append(self.payment_method)
        if self.delivery_status:
            clauses.append(f"{p}delivery_status = ?")
            params.append(self.delivery_status)
        if self.search:
            s = f"%{self.search.strip()}%"
            clauses.append(
                f"({p}user_id ILIKE ? OR {p}product_id ILIKE ? OR {p}seller_id ILIKE ? "
                f"OR {p}brand ILIKE ? OR {p}category ILIKE ? OR {p}subcategory ILIKE ? OR {p}location ILIKE ?)"
            )
            params.extend([s, s, s, s, s, s, s])
        if not clauses:
            return "1=1", []
        return " AND ".join(clauses), params
