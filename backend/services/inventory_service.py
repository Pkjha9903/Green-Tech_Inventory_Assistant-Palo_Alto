"""
Inventory Service — CRUD operations on the JSON datastore.
==========================================================
All reads/writes go through _read_data / _write_data so we have a
single source of truth and can swap the backend later if needed.
"""

import json
import os
import uuid
from datetime import datetime
from typing import List, Optional

from models.inventory import ItemCreate, ItemUpdate

# Path to the JSON "database"
DATA_FILE = os.path.join(
    os.path.dirname(os.path.dirname(__file__)), "data", "inventory.json"
)


# ── Low-level I/O ────────────────────────────────────────────────

def _read_data() -> dict:
    """Read the entire JSON store; return empty skeleton on error."""
    try:
        with open(DATA_FILE, "r") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return {"items": [], "history": []}


def _write_data(data: dict) -> None:
    """Persist *data* back to disk (pretty-printed)."""
    os.makedirs(os.path.dirname(DATA_FILE), exist_ok=True)
    with open(DATA_FILE, "w") as f:
        json.dump(data, f, indent=2)


def _add_history(
    data: dict,
    item_id: str,
    item_name: str,
    action: str,
    quantity_change: int,
    prev_qty: int,
    new_qty: int,
) -> dict:
    """Append an audit trail entry to the history list."""
    entry = {
        "id": f"hist-{uuid.uuid4().hex[:8]}",
        "item_id": item_id,
        "item_name": item_name,
        "action": action,
        "quantity_change": quantity_change,
        "previous_quantity": prev_qty,
        "new_quantity": new_qty,
        "timestamp": datetime.now().isoformat(),
    }
    data.setdefault("history", []).append(entry)
    return entry


# ── CRUD Operations ──────────────────────────────────────────────

def get_all_items(
    shelf_id: Optional[str] = None, search: Optional[str] = None
) -> List[dict]:
    """Return items, optionally filtered by shelf or name search."""
    data = _read_data()
    items = data.get("items", [])

    if shelf_id:
        items = [i for i in items if i["shelf_id"].upper() == shelf_id.upper()]
    if search:
        items = [i for i in items if search.lower() in i.get("name", "").lower()
                 or search.lower() in (i.get("category") or "").lower()]

    return items


def get_item_by_id(item_id: str) -> Optional[dict]:
    """Fetch a single item or return *None*."""
    for item in _read_data().get("items", []):
        if item["id"] == item_id:
            return item
    return None


def find_existing(name: str, shelf_id: str, data: dict) -> Optional[int]:
    """
    Return the index of an item with matching name + shelf (case-insensitive),
    or None if no match exists.
    """
    for i, item in enumerate(data.get("items", [])):
        if (item["name"].lower() == name.strip().lower()
                and item["shelf_id"].upper() == shelf_id.strip().upper()):
            return i
    return None


def create_item(item_data: ItemCreate) -> dict:
    """
    Insert a new item OR merge quantity into an existing one.
    If an item with the same name **and** shelf already exists,
    the incoming quantity is added to it instead of creating a duplicate.
    """
    data = _read_data()
    now = datetime.now().isoformat()

    existing_idx = find_existing(item_data.name, item_data.shelf_id, data)

    if existing_idx is not None:
        # ── Merge into existing item ─────────────────────────────
        existing = data["items"][existing_idx]
        prev_qty = existing["quantity"]
        new_qty = prev_qty + item_data.quantity

        data["items"][existing_idx]["quantity"] = new_qty
        data["items"][existing_idx]["updated_at"] = now

        # Update category if provided
        if item_data.category:
            data["items"][existing_idx]["category"] = item_data.category

        # Update expiry_date only if a new one was supplied
        if item_data.expiry_date:
            data["items"][existing_idx]["expiry_date"] = item_data.expiry_date

        _add_history(
            data, existing["id"], existing["name"],
            "update", item_data.quantity, prev_qty, new_qty,
        )
        _write_data(data)
        return {**data["items"][existing_idx], "merged": True}

    # ── Create brand-new item ────────────────────────────────────
    new_item = {
        "id": f"item-{uuid.uuid4().hex[:8]}",
        "name": item_data.name,
        "shelf_id": item_data.shelf_id.upper(),
        "quantity": item_data.quantity,
        "expiry_date": item_data.expiry_date,
        "category": item_data.category or None,
        "created_at": now,
        "updated_at": now,
    }

    data["items"].append(new_item)
    _add_history(
        data, new_item["id"], new_item["name"],
        "add", new_item["quantity"], 0, new_item["quantity"],
    )
    _write_data(data)
    return {**new_item, "merged": False}


def update_item(item_id: str, item_data: ItemUpdate) -> Optional[dict]:
    """Partially update an existing item's fields."""
    data = _read_data()

    for i, item in enumerate(data["items"]):
        if item["id"] == item_id:
            if item_data.name is not None:
                data["items"][i]["name"] = item_data.name.strip()
            if item_data.shelf_id is not None:
                data["items"][i]["shelf_id"] = item_data.shelf_id.strip().upper()
            if item_data.quantity is not None:
                prev = data["items"][i]["quantity"]
                data["items"][i]["quantity"] = item_data.quantity
                _add_history(
                    data, item_id, data["items"][i]["name"],
                    "update", item_data.quantity - prev, prev, item_data.quantity,
                )
            if item_data.expiry_date is not None:
                data["items"][i]["expiry_date"] = item_data.expiry_date
            if item_data.category is not None:
                data["items"][i]["category"] = item_data.category.strip().title() if item_data.category else None

            data["items"][i]["updated_at"] = datetime.now().isoformat()
            _write_data(data)
            return data["items"][i]

    return None


def update_quantity(item_id: str, change: int) -> Optional[dict]:
    """
    Apply a delta to an item's quantity.
    Raises ValueError if the result would drop below zero.
    """
    data = _read_data()

    for i, item in enumerate(data["items"]):
        if item["id"] == item_id:
            prev = item["quantity"]
            new_qty = prev + change

            if new_qty < 0:
                raise ValueError(
                    f"Cannot reduce quantity below 0. "
                    f"Current: {prev}, Requested change: {change}"
                )

            data["items"][i]["quantity"] = new_qty
            data["items"][i]["updated_at"] = datetime.now().isoformat()
            _add_history(data, item_id, item["name"], "update", change, prev, new_qty)
            _write_data(data)
            return data["items"][i]

    return None


def delete_item(item_id: str) -> bool:
    """Remove an item and log the deletion."""
    data = _read_data()

    for i, item in enumerate(data["items"]):
        if item["id"] == item_id:
            deleted = data["items"].pop(i)
            _add_history(
                data, item_id, deleted["name"],
                "delete", -deleted["quantity"], deleted["quantity"], 0,
            )
            _write_data(data)
            return True

    return False


# ── Helpers ───────────────────────────────────────────────────────

def get_history(limit: int = 50) -> List[dict]:
    """Return the most recent *limit* history entries (newest first)."""
    history = _read_data().get("history", [])
    history.sort(key=lambda x: x["timestamp"], reverse=True)
    return history[:limit]


def set_item_quantity(item_id: str, new_quantity: int) -> Optional[dict]:
    """
    Set an item's quantity to an absolute value (for replace / shelf-update mode).
    Unlike update_quantity which applies a delta, this sets the exact count.
    """
    data = _read_data()

    for i, item in enumerate(data["items"]):
        if item["id"] == item_id:
            prev = item["quantity"]
            data["items"][i]["quantity"] = new_quantity
            data["items"][i]["updated_at"] = datetime.now().isoformat()
            _add_history(
                data, item_id, item["name"],
                "update", new_quantity - prev, prev, new_quantity,
            )
            _write_data(data)
            return data["items"][i]

    return None


def find_by_name_any_shelf(name: str, data: dict) -> Optional[int]:
    """
    Return the index of an item with matching name (case-insensitive)
    on ANY shelf — used when we want to update quantities by name
    regardless of shelf location.
    """
    for i, item in enumerate(data.get("items", [])):
        if item["name"].lower().strip() == name.strip().lower():
            return i
    return None


def get_all_shelves() -> List[str]:
    """Return a sorted list of unique shelf IDs in use."""
    shelves = {item["shelf_id"] for item in _read_data().get("items", [])}
    return sorted(shelves)


def get_all_categories() -> List[str]:
    """Return a sorted list of unique categories in use."""
    cats = {item.get("category") or "Uncategorized" for item in _read_data().get("items", [])}
    return sorted(cats)
