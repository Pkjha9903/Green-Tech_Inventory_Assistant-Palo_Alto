"""
Pydantic models for request/response validation.
=================================================
Centralises all data schemas used across the API so that
validation, serialisation, and documentation stay consistent.
"""

from pydantic import BaseModel, Field, validator
from typing import Optional, List
from datetime import datetime


# ── Item Models ───────────────────────────────────────────────────

class ItemBase(BaseModel):
    """Shared fields for inventory items."""
    name: str = Field(..., min_length=1, max_length=100, description="Item name")
    shelf_id: str = Field(..., min_length=1, max_length=20, description="Shelf identifier (e.g. A1)")
    quantity: int = Field(..., ge=0, description="Item quantity — cannot be negative")
    expiry_date: Optional[str] = Field(None, description="Expiry date in YYYY-MM-DD format")
    category: Optional[str] = Field(None, max_length=60, description="Broad category (e.g. Sugar, Coffee, Honey)")

    @validator("expiry_date")
    def validate_expiry_date(cls, v):
        if v is not None and v != "":
            try:
                datetime.strptime(v, "%Y-%m-%d")
            except ValueError:
                raise ValueError("expiry_date must be in YYYY-MM-DD format")
        return v if v != "" else None

    @validator("name")
    def validate_name(cls, v):
        if not v.strip():
            raise ValueError("Name cannot be empty or whitespace")
        return v.strip()

    @validator("shelf_id")
    def validate_shelf_id(cls, v):
        if not v.strip():
            raise ValueError("Shelf ID cannot be empty or whitespace")
        return v.strip().upper()

    @validator("category", pre=True, always=True)
    def clean_category(cls, v):
        if v and isinstance(v, str):
            v = v.strip().title()
            return v if v else None
        return None


class ItemCreate(ItemBase):
    """Schema for creating a new item (POST)."""
    pass


class ItemUpdate(BaseModel):
    """Schema for partial updates (PUT) — every field optional."""
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    shelf_id: Optional[str] = Field(None, min_length=1, max_length=20)
    quantity: Optional[int] = Field(None, ge=0)
    expiry_date: Optional[str] = None
    category: Optional[str] = Field(None, max_length=60)

    @validator("expiry_date")
    def validate_expiry_date(cls, v):
        if v is not None and v != "":
            try:
                datetime.strptime(v, "%Y-%m-%d")
            except ValueError:
                raise ValueError("expiry_date must be in YYYY-MM-DD format")
        return v


class QuantityUpdate(BaseModel):
    """Delta-based quantity change (+/− integer)."""
    change: int = Field(..., description="Positive to increase, negative to decrease")


class Item(ItemBase):
    """Full item schema including system-generated fields."""
    id: str
    created_at: str
    updated_at: str


# ── AI Models ─────────────────────────────────────────────────────

class AIParseRequest(BaseModel):
    """Payload for the AI text-parsing endpoint."""
    text: str = Field(..., min_length=1, description="Natural-language inventory text to parse")


class AIParseResult(BaseModel):
    """Structured output from the AI parser."""
    name: Optional[str] = None
    quantity: Optional[int] = None
    shelf_id: Optional[str] = None
    confidence: float = 0.0
    raw_text: str = ""
    needs_review: bool = True


# ── History Models ────────────────────────────────────────────────

class HistoryEntry(BaseModel):
    """Single stock-change audit record."""
    id: str
    item_id: str
    item_name: str
    action: str          # "add" | "update" | "delete"
    quantity_change: int
    previous_quantity: int
    new_quantity: int
    timestamp: str


# ── Image Detection Models ────────────────────────────────────────

class ImageDetectedItem(BaseModel):
    """A single item detected from an uploaded image."""
    name: str
    quantity: int = 1
    shelf_id: str = ""
    confidence: float = 0.0
    category: Optional[str] = None


class ImageAnalysisResult(BaseModel):
    """Full result from image analysis — a list of detected items."""
    items: List[ImageDetectedItem] = []
    total_detected: int = 0
    message: str = ""
    needs_review: bool = True


class BatchConfirmRequest(BaseModel):
    """
    Batch confirm payload for image-mode inventory updates.
    mode: "merge" (default) — adds detected quantities to existing stock.
          "replace" — sets stock to the detected quantity (for before/after shelf updates).
    """
    items: List[ImageDetectedItem] = []
    mode: str = Field("merge", description="'merge' to add quantities, 'replace' to set absolute counts")
