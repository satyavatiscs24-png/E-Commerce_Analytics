FROM python:3.12-slim

WORKDIR /app

# Install backend Python dependencies
COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir -r /app/backend/requirements.txt

# Copy backend source
COPY backend /app/backend

# Hugging Face Spaces runs containers as non-root user (UID 1000) and routes traffic to port 7860
RUN mkdir -p /app/data && chmod -R 777 /app/data

ENV PYTHONUNBUFFERED=1 \
    DATA_DIR=/app/data \
    DUCKDB_THREADS=2 \
    STUDIO_READONLY=true \
    ALLOWED_ORIGINS=https://e-commerce-analytics-six.vercel.app,http://localhost:5173

EXPOSE 7860

CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "7860", "--workers", "1"]
