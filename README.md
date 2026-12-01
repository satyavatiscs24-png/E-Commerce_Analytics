# Amazon E-Commerce 1M Analytics & Data Cleaning Studio

A full-stack interactive Exploratory Data Analysis (EDA) platform and Data Cleaning Workbench built on **1,000,000 e-commerce order records** (`amazon_ecommerce_1M.csv`, 20 columns).

## Architecture

- **Frontend (`frontend/`)**: React 18, TypeScript, Vite 6, Tailwind CSS v4, Recharts, Lucide Icons
- **Backend (`backend/`)**: Python, FastAPI, Uvicorn, DuckDB 2.0.1, Pandas, NumPy
- **Database (`data/analytics.duckdb`)**: Embedded DuckDB OLAP database storing `orders`, `raw_orders_indexed`, `cleaning_working`, and `cleaning_log`

## Features (11 Interactive Modules)

1. **Overview Dashboard** — 8 dynamic KPIs, 7 charts, automated dataset insights
2. **Historical Sales Analysis** — Year/Month/Quarter/Day trends, YoY, MoM, CAGR applicability, Monthly Heatmap
3. **Product & Category Analysis** — Category/subcategory revenue, top products & brands, rating distribution, stock & return rates
4. **Customer Behaviour** — Unique/repeat/one-time customers, RFM segmentation, purchase frequency & spending distributions
5. **Pricing & Discount Analysis** — Discount ranges, list vs. final price scatter, discount vs. rating analysis
6. **Seller Performance** — Seller leaderboard, rating distribution, seller return rates
7. **Delivery & Returns Analysis** — Separate `delivery_status` and `is_returned` analysis, shipping time histogram
8. **Geographic Analysis** — City-level orders, revenue, AOV, shipping time, and return rates
9. **Payment & Device Analysis** — Payment channel & device breakdowns
10. **Data Explorer** — Backend-paginated, sortable, searchable 1M-row table with filtered CSV export
11. **Data Cleaning & Transformation Studio** — 9-step interactive pipeline (Raw preview, Missing values, Duplicate criteria & removal, Type conversion, Invalid value checks, IQR outlier analysis, Feature engineering & Min-Max scaling, Before/After comparison, Summary report & CSV/log exports)

---

## Local Setup & Execution

### Prerequisites
- Python `3.11+` (recommended `3.12+`)
- Node.js `20+`
- Place `amazon_ecommerce_1M.csv` inside `data/amazon_ecommerce_1M.csv`

### 1. Backend
```bash
pip install -r backend/requirements.txt
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

---

## Dataset & Persistent Storage Setup

`amazon_ecommerce_1M.csv` (133 MB) and `analytics.duckdb` (224 MB) exceed GitHub's 100 MB file limit and are excluded via `.gitignore`.

For production deployment on Render:
1. Attach a **2 GB Persistent Disk** mounted at `/var/data`.
2. Either:
   - Upload `amazon_ecommerce_1M.csv` (or prebuilt `analytics.duckdb`) directly to `/var/data` via Render Shell / SCP, **or**
   - Set `CSV_DOWNLOAD_URL` to a direct download link for `amazon_ecommerce_1M.csv`; the backend will automatically download it to `/var/data` on first startup and build `analytics.duckdb` (~5 seconds).

---

## Production Deployment

### Backend on Render
1. Create a **New Web Service** connected to this GitHub repository.
2. **Root Directory**: *(leave blank)*
3. **Build Command**: `pip install -r backend/requirements.txt`
4. **Start Command**: `uvicorn backend.main:app --host 0.0.0.0 --port $PORT --workers 1`
5. **Instance Type**: Standard (2 GB RAM, 1 vCPU recommended for 1M-row DuckDB)
6. **Persistent Disk**: 2 GB mounted at `/var/data`
7. **Environment Variables**:
   - `PYTHON_VERSION=3.12.8`
   - `DATA_DIR=/var/data`
   - `ALLOWED_ORIGINS=https://<your-vercel-app>.vercel.app`
   - `ALLOWED_ORIGIN_REGEX=https://.*\.vercel\.app`
   - `DUCKDB_THREADS=2`
   - `CSV_DOWNLOAD_URL=<optional direct URL to amazon_ecommerce_1M.csv>`

### Frontend on Vercel
1. Import this GitHub repository in Vercel.
2. **Root Directory**: `frontend`
3. **Framework Preset**: `Vite`
4. **Build Command**: `npm run build`
5. **Output Directory**: `dist`
6. **Environment Variable**:
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`
