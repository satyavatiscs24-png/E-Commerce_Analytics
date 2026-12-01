from typing import Optional
from fastapi import Query
from backend.db import GlobalFilters


def get_filters(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    brand: Optional[str] = Query(None),
    location: Optional[str] = Query(None),
    payment_method: Optional[str] = Query(None),
    delivery_status: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
) -> GlobalFilters:
    return GlobalFilters(
        start_date=start_date or None,
        end_date=end_date or None,
        category=category or None,
        brand=brand or None,
        location=location or None,
        payment_method=payment_method or None,
        delivery_status=delivery_status or None,
        search=search or None,
    )
