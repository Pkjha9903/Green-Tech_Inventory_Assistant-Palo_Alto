"""
Dashboard Routes — statistics, insights, and chart data.
"""

from fastapi import APIRouter

from services.insights_service import (
    get_dashboard_stats,
    get_low_stock_items,
    get_expiring_items,
    get_reorder_suggestions,
    get_chart_data,
)

router = APIRouter()


@router.get("/stats")
def dashboard_stats():
    """High-level KPI numbers (total items, quantity, alerts)."""
    return get_dashboard_stats()


@router.get("/insights")
def dashboard_insights():
    """Combined payload with low-stock, expiry, and reorder data."""
    return {
        "low_stock": get_low_stock_items(),
        "expiring_soon": get_expiring_items(),
        "reorder_suggestions": get_reorder_suggestions(),
    }


@router.get("/charts")
def dashboard_charts():
    """Pre-processed data for bar / pie / line chart rendering."""
    return get_chart_data()
