"""
AI Routes — text parsing, confirm-save, and batch-confirm endpoints.
====================================================================
POST /api/ai/parse          → parse natural-language text
POST /api/ai/confirm        → save user-verified single item to inventory
POST /api/ai/confirm-batch  → save multiple items (merge OR replace mode)
POST /api/ai/analyze-image  → upload image for AI shelf analysis
"""

from fastapi import APIRouter, HTTPException, File, UploadFile

from models.inventory import AIParseRequest, ItemCreate, ImageAnalysisResult, BatchConfirmRequest
from services.ai_service import parse_text_input, analyze_inventory_image
from services import inventory_service

router = APIRouter()


@router.post("/parse")
def parse_text(request: AIParseRequest):
    """
    Parse a free-text inventory command and return structured fields
    plus a confidence score.
    """
    try:
        result = parse_text_input(request.text)
        return {
            "parsed": {
                "name": result.name,
                "quantity": result.quantity,
                "shelf_id": result.shelf_id,
                "confidence": result.confidence,
                "needs_review": result.needs_review,
            },
            "raw_text": result.raw_text,
            "message": (
                "Parsed successfully — high confidence"
                if result.confidence >= 0.7
                else "Low confidence — please review and edit the results"
            ),
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Parse failed: {e}")


@router.post("/confirm")
def confirm_and_save(item: ItemCreate):
    """
    Accept the (possibly user-edited) parsed data and persist it
    as a new inventory item.  This is the human-in-the-loop step.
    """
    try:
        new_item = inventory_service.create_item(item)
        return {"message": "Item added to inventory", "item": new_item}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/confirm-batch")
def confirm_batch(payload: BatchConfirmRequest):
    """
    Save multiple detected items in one call.

    mode = "merge"   → existing quantity += detected quantity (default, additive)
    mode = "replace"  → existing quantity = detected quantity (for before/after shelf updates)

    In replace mode, if an item already exists in inventory, its quantity is
    overwritten with the new value.  New items are created normally.
    """
    mode = payload.mode.lower().strip()
    if mode not in ("merge", "replace"):
        raise HTTPException(status_code=400, detail="mode must be 'merge' or 'replace'")

    success_count = 0
    merged_count = 0
    replaced_count = 0
    results = []

    try:
        data = inventory_service._read_data()

        for det in payload.items:
            if not det.name or not det.shelf_id:
                continue

            if mode == "replace":
                # ── Replace mode: find existing item and set its quantity ──
                existing_idx = inventory_service.find_existing(
                    det.name, det.shelf_id, data
                )
                if existing_idx is None:
                    # Also try matching by name on any shelf
                    existing_idx = inventory_service.find_by_name_any_shelf(
                        det.name, data
                    )

                if existing_idx is not None:
                    # Existing item found → set quantity to the detected value
                    existing = data["items"][existing_idx]
                    result = inventory_service.set_item_quantity(
                        existing["id"], det.quantity
                    )
                    if result:
                        replaced_count += 1
                        success_count += 1
                        results.append({**result, "replaced": True})
                        # Re-read data since set_item_quantity wrote to disk
                        data = inventory_service._read_data()
                        continue

                # No existing item — create new
                item_data = ItemCreate(
                    name=det.name,
                    quantity=det.quantity,
                    shelf_id=det.shelf_id,
                    expiry_date=None,
                    category=det.category or None,
                )
                new_item = inventory_service.create_item(item_data)
                success_count += 1
                results.append(new_item)
                data = inventory_service._read_data()

            else:
                # ── Merge mode (default): additive ──────────────────────
                item_data = ItemCreate(
                    name=det.name,
                    quantity=det.quantity,
                    shelf_id=det.shelf_id,
                    expiry_date=None,
                    category=det.category or None,
                )
                new_item = inventory_service.create_item(item_data)
                success_count += 1
                if new_item.get("merged"):
                    merged_count += 1
                results.append(new_item)
                data = inventory_service._read_data()

        if mode == "replace":
            msg = f"Processed {success_count} items ({replaced_count} updated to current shelf counts)"
        else:
            msg = f"Processed {success_count} items ({merged_count} merged with existing)"

        return {
            "message": f"✅ {msg}",
            "success_count": success_count,
            "merged_count": merged_count,
            "replaced_count": replaced_count,
            "items": results,
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Batch save failed: {str(e)}",
        )


@router.post("/analyze-image", response_model=ImageAnalysisResult)
async def analyze_image(file: UploadFile = File(...)):
    """
    Upload an inventory/shelf image for AI analysis.
    Returns a list of detected items and counts for review.
    """
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")
    
    try:
        content = await file.read()
        result = analyze_inventory_image(content)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Image analysis failed: {str(e)}")
