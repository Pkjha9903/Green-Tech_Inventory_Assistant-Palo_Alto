from __future__ import annotations
"""
AI Service — Natural-language text parser + Gemini vision for inventory.
========================================================================
Text Mode:  Regex-based NLP to extract (name, quantity, shelf) from free text.
Image Mode: Gemini 2.5 Flash API to detect items in shelf/inventory photos.

Contextual Awareness:
  Before analysing an image the AI receives the current inventory so it can
  match new detections to existing items instead of creating duplicates.

Consistency:
  A SHA-256 image hash cache ensures identical images always return the same
  detection results (eliminates count variance across repeated scans).
"""

import re
import os
import base64
import json
import time
import hashlib
import httpx
from models.inventory import AIParseResult, ImageAnalysisResult, ImageDetectedItem
from dotenv import load_dotenv

load_dotenv()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

# ── Model config ────────────────────────────────────────────────────
# Use the current stable Gemini Flash model
GEMINI_MODEL = "gemini-2.5-flash"
GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta"
MAX_RETRIES = 3
RETRY_DELAY = 2  # seconds

# ── Image result cache (SHA-256 → ImageAnalysisResult) ──────────────
_image_cache: dict[str, ImageAnalysisResult] = {}


# ── Primary patterns — ordered from most-specific to least ──────

_PATTERNS = [
    # "Add 5 coffee beans to shelf A1"
    re.compile(
        r"(?:add|put|place|stock|store|restock)\s+(\d+)\s+(.+?)\s+"
        r"(?:to|on|in|at)\s+(?:shelf\s+)?([A-Za-z]\d+)",
        re.IGNORECASE,
    ),
    # "5 coffee beans on shelf A1"
    re.compile(
        r"(\d+)\s+(.+?)\s+(?:to|on|in|at)\s+(?:shelf\s+)?([A-Za-z]\d+)",
        re.IGNORECASE,
    ),
    # "Coffee beans, 5 units, shelf A1"
    re.compile(
        r"(.+?),\s*(\d+)\s*(?:units?|pcs?|pieces?|items?|qty|packets?)?\s*,?\s*"
        r"(?:shelf\s+)?([A-Za-z]\d+)",
        re.IGNORECASE,
    ),
    # "Add 5 coffee beans A1" (no preposition)
    re.compile(
        r"(?:add|put|place|stock|store|restock)\s+(\d+)\s+(.+?)\s+([A-Za-z]\d+)\s*$",
        re.IGNORECASE,
    ),
]

# ── Fallback extractors for partial matches ─────────────────────
_QTY_RE = re.compile(r"(\d+)\s*(?:units?|pcs?|pieces?|items?|qty|packets?)?", re.I)
_SHELF_RE = re.compile(r"(?:shelf\s+)?([A-Za-z]\d+)", re.I)
_ACTION_RE = re.compile(r"^(?:add|put|place|stock|store|remove|update|restock)\s+", re.I)


def parse_text_input(text: str) -> AIParseResult:
    """
    Parse a natural-language inventory command into structured fields.
    Returns an AIParseResult with a *confidence* score (0-1).
    """
    text = text.strip()

    if not text:
        return AIParseResult(raw_text=text, confidence=0.0, needs_review=True)

    # ── Try each primary pattern ──────────────────────────────────
    for pattern in _PATTERNS:
        match = pattern.search(text)
        if match:
            groups = match.groups()

            if groups[0].isdigit():
                quantity = int(groups[0])
                name = groups[1].strip().title()
                shelf_id = groups[2].strip().upper()
            else:
                name = groups[0].strip().title()
                quantity = int(groups[1])
                shelf_id = groups[2].strip().upper()

            confidence = 0.92
            if len(name) < 2:
                confidence -= 0.2
            if quantity <= 0:
                confidence -= 0.3

            return AIParseResult(
                name=name,
                quantity=quantity,
                shelf_id=shelf_id,
                confidence=round(min(max(confidence, 0.0), 1.0), 2),
                raw_text=text,
                needs_review=confidence < 0.80,
            )

    # ── Fallback: extract whatever we can ─────────────────────────
    result = AIParseResult(raw_text=text, confidence=0.0, needs_review=True)

    qty_m = _QTY_RE.search(text)
    if qty_m:
        result.quantity = int(qty_m.group(1))
        result.confidence += 0.25

    shelf_m = _SHELF_RE.search(text)
    if shelf_m:
        result.shelf_id = shelf_m.group(1).upper()
        result.confidence += 0.20

    name_text = _ACTION_RE.sub("", text)
    name_text = re.sub(r"\d+\s*(?:units?|pcs?|pieces?|items?|qty|packets?)?", "", name_text)
    name_text = re.sub(r"(?:shelf\s+)?[A-Za-z]\d+", "", name_text)
    name_text = re.sub(r"\s+(?:to|on|in|at|from)\s+", " ", name_text)
    name_text = name_text.strip().strip(",").strip()

    if name_text and len(name_text) >= 2:
        result.name = name_text.title()
        result.confidence += 0.20

    result.confidence = round(min(result.confidence, 1.0), 2)
    return result


# ─── Image Analysis ──────────────────────────────────────────────────

def _detect_mime_type(file_content: bytes) -> str:
    """Detect MIME type from file magic bytes."""
    if file_content[:4] == b'\x89PNG':
        return "image/png"
    elif file_content[:2] == b'\xff\xd8':
        return "image/jpeg"
    elif file_content[:4] == b'RIFF' and file_content[8:12] == b'WEBP':
        return "image/webp"
    elif file_content[:3] == b'GIF':
        return "image/gif"
    # Default to JPEG
    return "image/jpeg"


def _call_gemini_api(payload: dict, attempt: int = 0) -> dict:
    """
    Call Gemini API with retry logic for rate limits.
    Raises an exception with clear error message on failure.
    """
    url = f"{GEMINI_BASE}/models/{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}"

    try:
        with httpx.Client(timeout=60.0) as client:
            response = client.post(url, json=payload)

            # Handle rate limiting with retry
            if response.status_code == 429 and attempt < MAX_RETRIES:
                wait_time = RETRY_DELAY * (attempt + 1)
                print(f"[Gemini] Rate limited. Retrying in {wait_time}s (attempt {attempt + 1}/{MAX_RETRIES})...")
                time.sleep(wait_time)
                return _call_gemini_api(payload, attempt + 1)

            if response.status_code == 429:
                raise Exception(
                    "Gemini API rate limit reached after retries. "
                    "Please wait a minute and try again, or check your API key quota at "
                    "https://aistudio.google.com/apikey"
                )

            if response.status_code == 400:
                error_msg = response.text[:500]
                try:
                    error_data = response.json()
                    error_msg = error_data.get("error", {}).get("message", error_msg)
                except Exception:
                    pass
                # Detect invalid API key or model issues
                if "API_KEY_INVALID" in str(error_msg) or "API key not valid" in str(error_msg):
                    raise Exception(
                        "Invalid Gemini API key. Please update GEMINI_API_KEY in your .env file. "
                        "Get a free key from https://aistudio.google.com/apikey"
                    )
                if "not found" in str(error_msg).lower() and "model" in str(error_msg).lower():
                    raise Exception(
                        f"Gemini model '{GEMINI_MODEL}' not found. "
                        "The model may have been deprecated or renamed."
                    )
                raise Exception(f"Gemini API error (400): {error_msg}")

            if response.status_code == 403:
                error_msg = response.text[:500]
                try:
                    error_data = response.json()
                    error_msg = error_data.get("error", {}).get("message", error_msg)
                except Exception:
                    pass
                raise Exception(
                    f"Gemini API access denied (403): {error_msg}. "
                    "Verify your API key is valid and has the Generative Language API enabled."
                )

            if response.status_code != 200:
                error_msg = response.text[:500]
                try:
                    error_data = response.json()
                    error_msg = error_data.get("error", {}).get("message", error_msg)
                except Exception:
                    pass
                raise Exception(f"Gemini API error ({response.status_code}): {error_msg}")

            return response.json()

    except httpx.TimeoutException:
        if attempt < MAX_RETRIES:
            print(f"[Gemini] Timeout. Retrying in {RETRY_DELAY}s...")
            time.sleep(RETRY_DELAY)
            return _call_gemini_api(payload, attempt + 1)
        raise Exception("Gemini API request timed out after retries")

    except httpx.ConnectError:
        raise Exception("Cannot connect to Gemini API. Check your internet connection.")


def _parse_gemini_json(raw_text: str) -> dict:
    """
    Robustly parse JSON from Gemini's response text.
    Handles markdown code blocks, extra whitespace, and other quirks.
    """
    # Strategy 1: Clean markdown code fences
    cleaned = raw_text.strip()
    if "```" in cleaned:
        # Extract content between code fences
        parts = cleaned.split("```")
        for part in parts:
            part = part.strip()
            if part.startswith("json"):
                part = part[4:].strip()
            if part.startswith("{"):
                try:
                    return json.loads(part)
                except json.JSONDecodeError:
                    continue

    # Strategy 2: Direct parse
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    # Strategy 3: Find JSON object in text
    start = cleaned.find("{")
    end = cleaned.rfind("}") + 1
    if start != -1 and end > start:
        try:
            return json.loads(cleaned[start:end])
        except json.JSONDecodeError:
            pass

    # Strategy 4: Find JSON array in text
    start = cleaned.find("[")
    end = cleaned.rfind("]") + 1
    if start != -1 and end > start:
        try:
            items = json.loads(cleaned[start:end])
            return {"items": items}
        except json.JSONDecodeError:
            pass

    # Strategy 5: If the response is a refusal or plain text, return empty items
    # This prevents crashes when Gemini says "I cannot identify items" etc.
    lower = raw_text.lower()
    if any(phrase in lower for phrase in [
        "cannot identify", "can't identify", "not an image",
        "no items", "unable to", "sorry", "i cannot", "i can't",
        "don't see", "do not see", "no products", "empty",
    ]):
        print(f"[Gemini] Model declined to identify items: {raw_text[:150]}")
        return {"items": []}

    raise ValueError(f"Could not parse JSON from Gemini response: {raw_text[:200]}...")


# ── Inventory Context Helpers ─────────────────────────────────────

def _get_inventory_context() -> str:
    """
    Build a text summary of the current inventory for inclusion in AI
    prompts.  This gives the AI contextual awareness so it can match
    detected items to existing entries instead of creating duplicates.
    """
    from services.inventory_service import _read_data
    items = _read_data().get("items", [])
    if not items:
        return ""

    # Build a concise summary grouped by category
    cats = {}
    for it in items:
        cat = it.get("category") or "Uncategorized"
        cats.setdefault(cat, []).append(it["name"])

    lines = ["\n\nEXISTING INVENTORY (you MUST reuse these exact names and categories when the item matches or is very similar):"]
    for cat, names in sorted(cats.items()):
        unique = sorted(set(names))
        lines.append(f'  Category "{cat}": {", ".join(unique)}')

    lines.append(
        "\nIf a detected item is the SAME product as an existing item above, "
        "use the EXACT same name and category from the list. "
        "Only create a new name if the product is clearly different from everything above."
    )
    return "\n".join(lines)


def _name_similarity(a: str, b: str) -> float:
    """
    Compute a simple character-level similarity ratio between two strings.
    Returns a value between 0.0 and 1.0.  Uses the longest common subsequence
    length divided by the max string length — good enough for product names.
    """
    a, b = a.lower().strip(), b.lower().strip()
    if a == b:
        return 1.0
    if not a or not b:
        return 0.0

    # Simple bigram overlap (Dice coefficient)
    def bigrams(s):
        return set(s[i:i+2] for i in range(len(s) - 1)) if len(s) > 1 else {s}

    bg_a, bg_b = bigrams(a), bigrams(b)
    if not bg_a or not bg_b:
        return 0.0
    overlap = len(bg_a & bg_b)
    return (2.0 * overlap) / (len(bg_a) + len(bg_b))


def _fuzzy_match_existing(detected_name: str, detected_category: str | None) -> tuple:
    """
    Try to match a detected item name against existing inventory.
    Returns (matched_name, matched_category) or the originals if no match.

    IMPORTANT: This function intentionally avoids substring-based matching
    to prevent merging distinct products.  For example, "Sugar A" and
    "Sugar B" must remain separate items even though both contain "Sugar".
    Only matches names that are ≥ 85% similar (handles typos, plural forms,
    and minor capitalization differences).
    """
    from services.inventory_service import _read_data
    items = _read_data().get("items", [])

    detected_lower = detected_name.lower().strip()

    # Pass 1: exact match (case-insensitive)
    for it in items:
        if it["name"].lower().strip() == detected_lower:
            return it["name"], it.get("category") or detected_category

    # Pass 2: high-similarity match (≥85%) — handles typos and minor
    # variations like "Coffee Beans" vs "Coffee Bean" but keeps
    # "Sugar A" and "Sugar B" as distinct items.
    best_score = 0.0
    best_match = None
    for it in items:
        score = _name_similarity(detected_name, it["name"])
        if score >= 0.85 and score > best_score:
            best_score = score
            best_match = it

    if best_match is not None:
        return best_match["name"], best_match.get("category") or detected_category

    # Pass 3: category matching — inherit category from items in same category
    if detected_category:
        for it in items:
            if (it.get("category") or "").lower() == detected_category.lower():
                # Same category found — keep detected name but use existing category casing
                return detected_name, it["category"]

    return detected_name, detected_category


# ── Image Analysis ────────────────────────────────────────────────

def analyze_inventory_image(file_content: bytes) -> ImageAnalysisResult:
    """
    Calls Gemini 2.5 Flash API to detect items in an inventory image.
    Returns structured data with item names, quantities, shelf IDs, and confidence.
    Includes existing inventory context so the AI reuses existing names/categories.

    Uses an in-memory SHA-256 cache so that scanning the same image twice
    always returns the exact same results.
    """

    # ── Check cache first (consistent counts for same image) ────
    image_hash = hashlib.sha256(file_content).hexdigest()
    if image_hash in _image_cache:
        print(f"[Gemini] Cache hit for image hash {image_hash[:12]}… — returning consistent results")
        return _image_cache[image_hash]

    # ── Validate API key ────────────────────────────────────────
    if not GEMINI_API_KEY:
        raise Exception(
            "GEMINI_API_KEY is not set. Please add it to your .env file. "
            "Get a free key from https://aistudio.google.com/apikey"
        )

    if GEMINI_API_KEY == "offline_nlp_mode":
        raise Exception("API is in offline mode. Set a real GEMINI_API_KEY in .env")

    # ── Prepare image ───────────────────────────────────────────
    image_b64 = base64.b64encode(file_content).decode("utf-8")
    mime_type = _detect_mime_type(file_content)

    print(f"[Gemini] Analyzing image ({len(file_content)} bytes, {mime_type}) with {GEMINI_MODEL}...")

    # ── Build inventory context ─────────────────────────────────
    inventory_context = _get_inventory_context()

    # ── Craft the prompt ────────────────────────────────────────
    prompt = f"""You are an expert inventory analyst. Carefully examine this image of a storage shelf or inventory area.

Your task: Identify EVERY distinct product/item visible in the image.

For EACH item, provide:
1. **name**: The specific product name (e.g., "Raw Clover Honey", "Granulated Sugar", "Peet's Coffee"). Be as specific as the labels allow. Read any visible text/labels on the products.
2. **quantity**: Count how many individual units/packages/containers of that EXACT item you can see. Count carefully — count each visible unit one by one. Do NOT estimate or round. The count must be precise and repeatable.
3. **shelf_id**: Look for shelf labels/markers in the image (like "A1", "A2", "B1", etc.). Assign each item to its correct shelf. If no labels are visible, use "A1" as default.
4. **confidence**: Your confidence in this detection (0.0 to 1.0). Use 0.9+ if the label is clearly readable, 0.7-0.89 if partially visible, below 0.7 if you're guessing.
5. **category**: The broad product category this item belongs to. Examples: "Honey", "Sugar", "Coffee", "Tea", "Spices", "Cups", "Napkins", "Milk", "Syrup". Multiple specific items can share the same category (e.g., "Raw Clover Honey" and "Organic Manuka Honey" both have category "Honey").

IMPORTANT RULES:
- Group items by their SPECIFIC product name, not generic category
- Count each individual unit/package/bottle/bag separately — be precise
- Read text on labels carefully to get accurate product names
- If you see shelf labels (A1, A2, B1, etc.), USE THEM for shelf_id
- Differentiate between similar products (e.g., "Raw Clover Honey" vs "Organic Manuka Honey") — they must each keep their own specific name
- Always assign a meaningful category to each item
- Items with different names under the same category should remain SEPARATE entries with their own distinct names. For example, if there are 3 jars of "Raw Clover Honey" and 2 jars of "Wildflower Honey", report them as TWO separate items (both with category "Honey"), NOT merged into one.
- CRITICAL: If an item matches or is very similar to an existing inventory item, use the EXACT same name and category as the existing item. Do NOT create a new name for something that already exists.
- CRITICAL: Your counts MUST be deterministic. Count visible units precisely. If you count 5 items, report 5 — never 4 or 6 due to rounding or estimation.
{inventory_context}

Return ONLY a valid JSON object in this exact format, no other text:
{{"items": [{{"name": "Product Name", "quantity": 3, "shelf_id": "A1", "confidence": 0.95, "category": "Category Name"}}]}}"""

    payload = {
        "contents": [{
            "parts": [
                {"text": prompt},
                {
                    "inline_data": {
                        "mime_type": mime_type,
                        "data": image_b64
                    }
                }
            ]
        }],
        "generationConfig": {
            "temperature": 0.0,
            "maxOutputTokens": 4096,
            "responseMimeType": "application/json",
        }
    }

    # ── Call Gemini API (with retry on parse failure) ────────────
    raw_text = _call_and_extract_text(payload)

    # ── Parse JSON from response ────────────────────────────────
    try:
        structured = _parse_gemini_json(raw_text)
    except (ValueError, json.JSONDecodeError) as parse_err:
        print(f"[Gemini] JSON parse failed on first attempt: {parse_err}")
        print(f"[Gemini] Retrying with simplified prompt...")
        # Retry once with a simpler prompt (no inventory context)
        simple_prompt = """Analyze this image and list every product/item you can see.
For each item provide: name, quantity (count of units), shelf_id (use A1 if unknown), confidence (0-1), category.
Return ONLY valid JSON: {"items": [{"name": "...", "quantity": 1, "shelf_id": "A1", "confidence": 0.9, "category": "..."}]}"""
        payload["contents"][0]["parts"][0] = {"text": simple_prompt}
        raw_text = _call_and_extract_text(payload)
        structured = _parse_gemini_json(raw_text)

    # ── Build result items + post-process with fuzzy matching ──
    detected_items = []
    for item in structured.get("items", []):
        name = str(item.get("name", "Unknown Item")).strip()
        quantity = int(item.get("quantity", 1))
        shelf_id = str(item.get("shelf_id", "A1")).strip().upper()
        confidence = float(item.get("confidence", 0.8))
        category = str(item.get("category", "")).strip().title() or None

        # Clamp confidence to valid range
        confidence = max(0.0, min(1.0, confidence))

        # Skip items with empty names
        if not name or name.lower() == "unknown item":
            continue

        # Post-process: try to match against existing inventory
        matched_name, matched_cat = _fuzzy_match_existing(name.title(), category)

        detected_items.append(ImageDetectedItem(
            name=matched_name,
            quantity=max(1, quantity),
            shelf_id=shelf_id if shelf_id else "A1",
            confidence=round(confidence, 2),
            category=matched_cat
        ))

    if not detected_items:
        raise Exception("Gemini could not detect any items in the image. Try a clearer photo with visible product labels.")

    item_summary = ", ".join([f"{i.name} (x{i.quantity})" for i in detected_items[:5]])
    if len(detected_items) > 5:
        item_summary += f"... and {len(detected_items) - 5} more"

    print(f"[Gemini] Successfully detected {len(detected_items)} items: {item_summary}")

    result = ImageAnalysisResult(
        items=detected_items,
        total_detected=len(detected_items),
        message=f"✅ Gemini AI detected {len(detected_items)} items: {item_summary}",
        needs_review=True
    )

    # ── Cache the result so repeated scans return identical data ──
    _image_cache[image_hash] = result

    return result


def _call_and_extract_text(payload: dict) -> str:
    """Call Gemini API and extract the text from the response. Shared by main + retry flows."""
    data = _call_gemini_api(payload)

    candidates = data.get("candidates", [])
    if not candidates:
        block_reason = data.get("promptFeedback", {}).get("blockReason", "unknown")
        raise Exception(f"Gemini returned no results. Block reason: {block_reason}")

    raw_text = candidates[0].get("content", {}).get("parts", [{}])[0].get("text", "")
    if not raw_text.strip():
        raise Exception("Gemini returned empty response text")

    print(f"[Gemini] Raw response: {raw_text[:200]}...")
    return raw_text
