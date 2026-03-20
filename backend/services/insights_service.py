"""
Insights Service — analytics, alerts, and chart data.
=====================================================
Computes dashboard statistics, low-stock / expiry alerts,
reorder suggestions, and pre-processed chart payloads.
"""

from datetime import datetime, timedelta
from typing import Dict, List

from services.inventory_service import _read_data

# ── Configurable thresholds ──────────────────────────────────────
LOW_STOCK_THRESHOLD = 5       # items with qty < this trigger an alert
EXPIRY_WARNING_DAYS = 14      # days before expiry to trigger a warning


# ── Dashboard Stats ──────────────────────────────────────────────

def get_dashboard_stats() -> Dict:
    """Top-level KPI numbers for the dashboard cards."""
    items = _read_data().get("items", [])
    now = datetime.now()
    warning_cutoff = now + timedelta(days=EXPIRY_WARNING_DAYS)

    expiring_soon = 0
    for item in items:
        if item.get("expiry_date"):
            try:
                if datetime.strptime(item["expiry_date"], "%Y-%m-%d") <= warning_cutoff:
                    expiring_soon += 1
            except ValueError:
                pass

    return {
        "total_items": len(items),
        "total_quantity": sum(i["quantity"] for i in items),
        "low_stock_count": sum(1 for i in items if i["quantity"] < LOW_STOCK_THRESHOLD),
        "expiring_soon": expiring_soon,
    }


# ── Alerts ────────────────────────────────────────────────────────

def get_low_stock_items() -> List[Dict]:
    """Items whose quantity is below the low-stock threshold."""
    items = _read_data().get("items", [])
    return sorted(
        [
            {**i, "alert": f"Low stock: only {i['quantity']} remaining"}
            for i in items
            if i["quantity"] < LOW_STOCK_THRESHOLD
        ],
        key=lambda x: x["quantity"],
    )


def get_expiring_items() -> List[Dict]:
    """Items expiring within EXPIRY_WARNING_DAYS (or already expired)."""
    items = _read_data().get("items", [])
    now = datetime.now()
    cutoff = now + timedelta(days=EXPIRY_WARNING_DAYS)

    result = []
    for item in items:
        if not item.get("expiry_date"):
            continue
        try:
            exp = datetime.strptime(item["expiry_date"], "%Y-%m-%d")
        except ValueError:
            continue
        if exp <= cutoff:
            days_left = (exp - now).days
            status = "expired" if days_left < 0 else f"expires in {days_left} days"
            result.append({**item, "days_until_expiry": days_left, "expiry_status": status})

    return sorted(result, key=lambda x: x["days_until_expiry"])


def get_reorder_suggestions() -> List[Dict]:
    """Suggest reorder quantities for low-stock items."""
    items = _read_data().get("items", [])
    suggestions = []
    for item in items:
        if item["quantity"] < LOW_STOCK_THRESHOLD:
            suggested = max(10, LOW_STOCK_THRESHOLD * 3) - item["quantity"]
            suggestions.append({
                "item_id": item["id"],
                "item_name": item["name"],
                "shelf_id": item["shelf_id"],
                "current_quantity": item["quantity"],
                "suggested_reorder_quantity": suggested,
                "message": (
                    f"Reorder {suggested} units of {item['name']} "
                    f"for shelf {item['shelf_id']}"
                ),
            })
    return suggestions


# ── Chart Data ────────────────────────────────────────────────────

def get_chart_data() -> Dict:
    """Pre-processed payloads for bar / pie / line charts."""
    data = _read_data()
    items = data.get("items", [])
    history = data.get("history", [])

    # Bar chart  — total quantity per CATEGORY
    cat_totals: Dict[str, int] = {}
    for i in items:
        cat = i.get("category") or "Uncategorized"
        cat_totals[cat] = cat_totals.get(cat, 0) + i["quantity"]
    # Sort by quantity descending for visual clarity
    sorted_cats = sorted(cat_totals.items(), key=lambda x: x[1], reverse=True)
    bar = {
        "labels": [c[0] for c in sorted_cats],
        "quantities": [c[1] for c in sorted_cats],
    }

    # Pie chart  — total quantity grouped by shelf
    shelf_totals: Dict[str, int] = {}
    for i in items:
        shelf_totals[i["shelf_id"]] = shelf_totals.get(i["shelf_id"], 0) + i["quantity"]
    pie = {"labels": list(shelf_totals.keys()), "values": list(shelf_totals.values())}

    # Line chart — cumulative stock-change by date
    daily: Dict[str, int] = {}
    for entry in sorted(history, key=lambda x: x["timestamp"]):
        date_key = entry["timestamp"][:10]
        daily[date_key] = daily.get(date_key, 0) + entry.get("quantity_change", 0)

    running, dates, values = 0, [], []
    for d in sorted(daily):
        running += daily[d]
        dates.append(d)
        values.append(running)

    line = {"labels": dates, "values": values}

    return {"bar": bar, "pie": pie, "line": line}
