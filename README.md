# 🌿 Green-Tech Inventory Assistant

🎥 Demo Video:
👉 https://youtu.be/PLoh21rRUaU

An **AI-powered inventory management system** built for small businesses such as cafés, NGOs. It enables efficient tracking of inventory, reduces wastage, and provides intelligent insights through automation and analytics.

---

### 👤 Candidate Name:

**Prateek Kumar Jha**

### 📌 Scenario Chosen:

**AI Inventory Enhancements**

### ⏱️ Estimated Time Spent:

**Approximately 5 hours**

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

## 🤖 AI Disclosure

### ● Did you use an AI assistant (Copilot, ChatGPT, etc.)?

**Yes**

### ● How did you verify the suggestions?

* Manually validated all UI interactions and workflows
* Tested backend APIs using FastAPI’s Swagger interface
* Executed automated test cases using `pytest`
* Cross-checked business logic to ensure correctness and usability

### ● Give one example of a suggestion you rejected or changed:

* Initially, the system relied only on LLMs (like Gemini) to parse inputs. However, this was not fully reliable because AI outputs can vary slightly each time.
To fix this, I added **simple matching algorithms** alongside AI to make the results more consistent and predictable, while still keeping the flexibility of AI.

* In image mode, AI predictions only suggested adding stock. But we realized stock can also run out or be replaced. For example, if an image originally showed five items, and later only two, we needed the system to recognize that. So we added logic to handle “replace” or reduce stock actions, making inventory updates more accurate and practical.

---

## ⚖️ Tradeoffs & Prioritization

### ● What did you cut to stay within the 4–6 hour limit?

* Skipped integration with a production-grade database (e.g., PostgreSQL)
* Limited advanced AI capabilities (kept NLP parsing lightweight and rule-based)
* Deferred comprehensive end-to-end testing (e.g., Cypress)

### ● What would you build next if you had more time?

* Replace JSON storage with a scalable database (PostgreSQL or MongoDB)
* Enhance AI assistant with contextual understanding and smarter recommendations
* Implement full authentication and authorization (RBAC)
* Add real-time updates using WebSockets
* Improve analytics with predictive insights (demand forecasting)

### ● Known limitations:

* The system currently uses **JSON-based local storage**, which is not suitable for concurrent or large-scale environments
* Limited AI capabilities (primarily rule-based parsing rather than advanced ML models)
* Authentication is basic and not production-hardened
* Lacks robust error handling for edge cases in high-frequency operations

---

## ✨ Key Features

* 📦 Inventory Management – Add, update, delete, and track items
* 🤖 AI Assistant – Convert natural language into inventory actions
* 📊 Analytics Dashboard – Visual insights with charts and KPIs
* ⚠️ Smart Alerts – Detect low stock and anomalies
* 🔄 History Tracking – Monitor inventory changes over time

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
