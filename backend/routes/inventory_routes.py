"""
Inventory Routes — CRUD endpoints for /api/inventory.
"""

from fastapi import APIRouter, HTTPException, Query
from typing import Optional

from models.inventory import ItemCreate, ItemUpdate, QuantityUpdate
from services import inventory_service

router = APIRouter()


@router.get("/")
def list_items(
    shelf_id: Optional[str] = Query(None, description="Filter by shelf ID"),
    search: Optional[str] = Query(None, description="Search by item name"),
):
    """List all inventory items, with optional shelf / name filters."""
    items = inventory_service.get_all_items(shelf_id=shelf_id, search=search)
    return {"items": items, "count": len(items)}


@router.get("/shelves")
def list_shelves():
    """Return every unique shelf ID currently in use."""
    return {"shelves": inventory_service.get_all_shelves()}


@router.get("/history")
def get_history(limit: int = Query(20, ge=1, le=100)):
    """Return the most recent activity log entries."""
    history = inventory_service.get_history(limit=limit)
    return {"history": history, "count": len(history)}


@router.get("/{item_id}")
def get_item(item_id: str):
    """Fetch a single item by its ID."""
    item = inventory_service.get_item_by_id(item_id)
    if not item:
        raise HTTPException(status_code=404, detail=f"Item '{item_id}' not found")
    return item


@router.post("/", status_code=201)
def create_item(item: ItemCreate):
    """Add a new item to the inventory."""
    try:
        new_item = inventory_service.create_item(item)
        return {"message": "Item created successfully", "item": new_item}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.put("/{item_id}")
def update_item(item_id: str, item: ItemUpdate):
    """Update any field(s) of an existing item."""
    updated = inventory_service.update_item(item_id, item)
    if not updated:
        raise HTTPException(status_code=404, detail=f"Item '{item_id}' not found")
    return {"message": "Item updated successfully", "item": updated}


@router.patch("/{item_id}/quantity")
def update_quantity(item_id: str, body: QuantityUpdate):
    """Increase or decrease an item's quantity by a delta amount."""
    try:
        updated = inventory_service.update_quantity(item_id, body.change)
        if not updated:
            raise HTTPException(status_code=404, detail=f"Item '{item_id}' not found")
        return {"message": "Quantity updated successfully", "item": updated}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/{item_id}")
def delete_item(item_id: str):
    """Remove an item from the inventory permanently."""
    if not inventory_service.delete_item(item_id):
        raise HTTPException(status_code=404, detail=f"Item '{item_id}' not found")
    return {"message": "Item deleted successfully"}
