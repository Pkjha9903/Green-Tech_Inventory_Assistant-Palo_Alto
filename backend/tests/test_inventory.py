"""
Test Suite for Green-Tech Inventory Assistant
=============================================
Covers normal CRUD operations AND edge-case / error scenarios.
Uses a temporary test JSON file so the real data is never touched.
"""

import sys
import os
import json
import pytest
from fastapi.testclient import TestClient

# Ensure the backend package is importable
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from main import app

client = TestClient(app)

TEST_DATA_FILE = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "data",
    "test_inventory.json",
)


@pytest.fixture(autouse=True)
def _test_data():
    """
    Before every test: swap the service's DATA_FILE to a temporary file
    with a known state.  After the test: clean up and restore.
    """
    from services import inventory_service

    original = inventory_service.DATA_FILE
    inventory_service.DATA_FILE = TEST_DATA_FILE

    seed = {
        "items": [
            {
                "id": "test-001",
                "name": "Test Coffee",
                "shelf_id": "A1",
                "quantity": 10,
                "expiry_date": "2026-12-31",
                "created_at": "2026-03-18T10:00:00",
                "updated_at": "2026-03-18T10:00:00",
            },
            {
                "id": "test-002",
                "name": "Test Sugar",
                "shelf_id": "B1",
                "quantity": 3,
                "expiry_date": "2026-04-01",
                "created_at": "2026-03-18T10:00:00",
                "updated_at": "2026-03-18T10:00:00",
            },
        ],
        "history": [],
    }
    os.makedirs(os.path.dirname(TEST_DATA_FILE), exist_ok=True)
    with open(TEST_DATA_FILE, "w") as f:
        json.dump(seed, f, indent=2)

    yield

    if os.path.exists(TEST_DATA_FILE):
        os.remove(TEST_DATA_FILE)
    inventory_service.DATA_FILE = original


# ═══════════════════════════════════════════════════════════════════
# Normal-case tests
# ═══════════════════════════════════════════════════════════════════


class TestNormalOperations:
    """Happy-path tests for core features."""

    def test_add_and_retrieve_item(self):
        """POST a new item, then GET it back."""
        payload = {
            "name": "Organic Honey",
            "shelf_id": "C1",
            "quantity": 15,
            "expiry_date": "2027-06-15",
        }
        res = client.post("/api/inventory/", json=payload)
        assert res.status_code == 201

        item = res.json()["item"]
        assert item["name"] == "Organic Honey"
        assert item["quantity"] == 15
        assert item["shelf_id"] == "C1"

        res2 = client.get(f"/api/inventory/{item['id']}")
        assert res2.status_code == 200
        assert res2.json()["name"] == "Organic Honey"

    def test_list_all_items(self):
        res = client.get("/api/inventory/")
        assert res.status_code == 200
        assert res.json()["count"] >= 2

    def test_filter_by_shelf(self):
        res = client.get("/api/inventory/?shelf_id=A1")
        assert res.status_code == 200
        for item in res.json()["items"]:
            assert item["shelf_id"] == "A1"

    def test_search_by_name(self):
        res = client.get("/api/inventory/?search=coffee")
        assert res.status_code == 200
        assert any("coffee" in i["name"].lower() for i in res.json()["items"])

    def test_update_quantity_increase(self):
        res = client.patch("/api/inventory/test-001/quantity", json={"change": 5})
        assert res.status_code == 200
        assert res.json()["item"]["quantity"] == 15

    def test_update_item_fields(self):
        res = client.put("/api/inventory/test-001", json={"name": "Premium Coffee"})
        assert res.status_code == 200
        assert res.json()["item"]["name"] == "Premium Coffee"

    def test_delete_item(self):
        res = client.delete("/api/inventory/test-002")
        assert res.status_code == 200
        assert client.get("/api/inventory/test-002").status_code == 404

    def test_dashboard_stats(self):
        res = client.get("/api/dashboard/stats")
        assert res.status_code == 200
        for key in ("total_items", "total_quantity", "low_stock_count", "expiring_soon"):
            assert key in res.json()

    def test_ai_parse_well_formed(self):
        res = client.post("/api/ai/parse", json={"text": "Add 5 coffee beans to shelf A1"})
        assert res.status_code == 200
        p = res.json()["parsed"]
        assert p["quantity"] == 5
        assert p["shelf_id"] == "A1"
        assert p["name"] is not None


# ═══════════════════════════════════════════════════════════════════
# Edge-case / error-handling tests
# ═══════════════════════════════════════════════════════════════════


class TestEdgeCases:
    """Boundary conditions, invalid input, and error paths."""

    def test_negative_quantity_prevention(self):
        """Stock must never go below zero."""
        res = client.patch("/api/inventory/test-001/quantity", json={"change": -100})
        assert res.status_code == 400
        assert "Cannot reduce quantity below 0" in res.json()["detail"]

    def test_create_with_negative_quantity(self):
        res = client.post(
            "/api/inventory/",
            json={"name": "Bad", "shelf_id": "A1", "quantity": -5, "expiry_date": "2026-12-31"},
        )
        assert res.status_code == 422

    def test_create_with_empty_name(self):
        res = client.post(
            "/api/inventory/",
            json={"name": "", "shelf_id": "A1", "quantity": 5},
        )
        assert res.status_code == 422

    def test_create_with_invalid_expiry(self):
        res = client.post(
            "/api/inventory/",
            json={"name": "X", "shelf_id": "A1", "quantity": 1, "expiry_date": "not-a-date"},
        )
        assert res.status_code == 422

    def test_get_nonexistent_item(self):
        assert client.get("/api/inventory/no-such-id").status_code == 404

    def test_ai_parse_empty_input(self):
        res = client.post("/api/ai/parse", json={"text": ""})
        assert res.status_code == 422

    def test_ai_parse_gibberish_low_confidence(self):
        res = client.post("/api/ai/parse", json={"text": "xyzzy foobar baz"})
        assert res.status_code == 200
        assert res.json()["parsed"]["needs_review"] is True
        assert res.json()["parsed"]["confidence"] < 0.8

    def test_whitespace_only_name(self):
        res = client.post(
            "/api/inventory/",
            json={"name": "   ", "shelf_id": "A1", "quantity": 5},
        )
        assert res.status_code == 422
