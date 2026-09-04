# 🌿 Green-Tech Inventory Assistant

An **AI-powered inventory management system** built for small businesses such as cafés, NGOs. It enables efficient tracking of inventory, reduces wastage, and provides intelligent insights through automation and analytics.

---

## ⚡ Quick Start

### ● Prerequisites:

* Python 3.9+
* Node.js 18+

### ● Run Commands:

```bash
# Start Backend
cd backend
python main.py

# Start Frontend
cd frontend
npm install
npm run dev
```

### ● Test Commands:

```bash
cd backend
pytest tests/ -v
```

---


---

## ✨ Key Features

* 📦 Inventory Management – Add, update, delete, and track items
* 🤖 AI Assistant – Convert natural language into inventory actions
* 📊 Analytics Dashboard – Visual insights with charts and KPIs
* ⚠️ Smart Alerts – Detect low stock and anomalies
* 🔄 History Tracking – Monitor inventory changes over time
* Tested backend APIs using FastAPI’s Swagger interface
* Executed automated test cases using `pytest`
* The system currently uses **JSON-based local storage**

---

## 📌 Summary

This project demonstrates how **AI can enhance traditional inventory systems** by introducing automation, intelligent decision-making, and an improved user experience.

Despite being developed within a limited timeframe, the solution prioritizes **core functionality, scalability considerations, and clean architecture**, making it a strong foundation for future enhancements.


## 📁 Project Structure

```
Palo_Alto/
├── backend/
│   ├── main.py                    # FastAPI app entry-point
│   ├── requirements.txt           # Python dependencies
│   ├── .env.example               # Environment variable template
│   ├── data/
│   │   └── inventory.json         # JSON data store (sample data included)
│   ├── models/
│   │   └── inventory.py           # Pydantic schemas & validators
│   ├── services/
│   │   ├── inventory_service.py   # CRUD logic + history tracking
│   │   ├── ai_service.py          # NLP text-parsing engine
│   │   └── insights_service.py    # Dashboard stats, alerts, chart data
│   ├── routes/
│   │   ├── inventory_routes.py    # /api/inventory endpoints
│   │   ├── ai_routes.py           # /api/ai endpoints
│   │   └── dashboard_routes.py    # /api/dashboard endpoints
│   └── tests/
│       └── test_inventory.py      # 17 test cases (normal + edge)
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── index.html
│   └── src/
│       ├── main.jsx               # React entry
│       ├── App.jsx                # Router + layout
│       ├── index.css              # Tailwind + custom styles
│       ├── api/
│       │   └── api.js             # Axios API layer
│       ├── components/
│       │   ├── Navbar.jsx         # Navigation bar
│       │   ├── StatCard.jsx       # Dashboard KPI card
│       │   └── charts/
│       │       ├── BarChart.jsx   # Quantity per item
│       │       ├── PieChart.jsx   # Distribution by shelf
│       │       └── LineChart.jsx  # Stock changes over time
│       └── pages/
│           ├── Dashboard.jsx      # Dashboard with cards + charts + alerts
│           ├── Inventory.jsx      # Full CRUD table
│           ├── AddItem.jsx        # Manual item form
│           └── AIAssistant.jsx    # AI text-parse + review flow
└── README.md
```
