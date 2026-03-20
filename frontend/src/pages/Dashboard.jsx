import { useEffect, useState } from "react";
import {
  Package,
  Layers,
  AlertTriangle,
  Clock,
  RefreshCw,
  Activity,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import StatCard from "../components/StatCard";
import BarChart from "../components/charts/BarChart";
import PieChart from "../components/charts/PieChart";
import LineChart from "../components/charts/LineChart";
import { getStats, getCharts, getInsights, getHistory } from "../api/api";

const ITEMS_PER_PAGE = 5;

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [charts, setCharts] = useState(null);
  const [insights, setInsights] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  // ── Pagination & Filter state ─────────────────────────────────────────
  const [alertPage, setAlertPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const [alertFilter, setAlertFilter] = useState("alerts"); // "alerts" | "reorder"
  const [historyFilter, setHistoryFilter] = useState("all"); // "all" | "add" | "update" | "delete"

  const handleAlertFilterChange = (filter) => {
    setAlertFilter(filter);
    setAlertPage(1);
  };

  const handleHistoryFilterChange = (filter) => {
    setHistoryFilter(filter);
    setHistoryPage(1);
  };

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [s, c, i, h] = await Promise.all([
        getStats(),
        getCharts(),
        getInsights(),
        getHistory(50),
      ]);
      setStats(s);
      setCharts(c);
      setInsights(i);
      setHistory(h.history || []);
    } catch (err) {
      console.error("Dashboard fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-8 h-8 text-emerald-500 animate-spin" />
          <span className="text-sm text-gray-400 font-medium">Loading dashboard…</span>
        </div>
      </div>
    );
  }

  // ── Combine all alerts into one list ──────────────────────────
  const allAlerts = [];
  (insights?.low_stock || []).forEach((item) =>
    allAlerts.push({ ...item, type: "low_stock" })
  );
  (insights?.expiring_soon || []).forEach((item) =>
    allAlerts.push({ ...item, type: "expiring" })
  );

  // ── Pagination helpers ─────────────────────────────────────────
  const filteredHistory = historyFilter === "all" ? history : history.filter(h => h.action === historyFilter);

  const alertTotalPages = alertFilter === "alerts"
    ? Math.max(1, Math.ceil(allAlerts.length / ITEMS_PER_PAGE))
    : Math.max(1, Math.ceil((insights?.reorder_suggestions?.length || 0) / ITEMS_PER_PAGE));
  const historyTotalPages = Math.max(1, Math.ceil(filteredHistory.length / ITEMS_PER_PAGE));

  const pagedAlerts = alertFilter === "alerts"
    ? allAlerts.slice((alertPage - 1) * ITEMS_PER_PAGE, alertPage * ITEMS_PER_PAGE)
    : (insights?.reorder_suggestions || []).slice((alertPage - 1) * ITEMS_PER_PAGE, alertPage * ITEMS_PER_PAGE);

  const pagedHistory = filteredHistory.slice(
    (historyPage - 1) * ITEMS_PER_PAGE,
    historyPage * ITEMS_PER_PAGE
  );

  const actionIcon = (action) => {
    if (action === "add") return <Plus className="w-3.5 h-3.5 text-emerald-600" />;
    if (action === "delete") return <Trash2 className="w-3.5 h-3.5 text-rose-500" />;
    return <TrendingUp className="w-3.5 h-3.5 text-amber-500" />;
  };

  const actionBg = (action) => {
    if (action === "add") return "bg-emerald-50 border-emerald-100";
    if (action === "delete") return "bg-rose-50 border-rose-100";
    return "bg-amber-50 border-amber-100";
  };

  const formatTime = (ts) => {
    const d = new Date(ts);
    const now = new Date();
    const diff = Math.floor((now - d) / 1000);
    if (diff < 60) return "Just now";
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  // ── Compact Pagination Controls ────────────────────────────────
  const CompactPagination = ({ currentPage, totalPages, onPageChange, accentColor = "emerald" }) => {
    if (totalPages <= 1) return null;

    const accents = {
      emerald: {
        btn: "hover:bg-emerald-50 hover:text-emerald-700",
        disabled: "text-gray-200 cursor-not-allowed",
        text: "text-emerald-700",
      },
      amber: {
        btn: "hover:bg-amber-50 hover:text-amber-700",
        disabled: "text-gray-200 cursor-not-allowed",
        text: "text-amber-700",
      },
    };
    const c = accents[accentColor] || accents.emerald;

    return (
      <div className="flex items-center justify-between mt-auto pt-3 border-t border-gray-100">
        <button
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage === 1}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            currentPage === 1 ? c.disabled : `text-gray-500 ${c.btn}`
          }`}
        >
          <ChevronLeft className="w-3.5 h-3.5" /> Prev
        </button>
        <span className={`text-xs font-bold ${c.text}`}>
          {currentPage} <span className="text-gray-300 font-normal">/ {totalPages}</span>
        </span>
        <button
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage === totalPages}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            currentPage === totalPages ? c.disabled : `text-gray-500 ${c.btn}`
          }`}
        >
          Next <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  };

  // Fixed card height for perfect balance
  const CARD_HEIGHT = "500px";

  return (
    <div className="space-y-8">
      {/* ── Page Title ──────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-500 mt-1">Real-time overview of your inventory</p>
        </div>
        <button
          onClick={fetchAll}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold shadow-sm hover:bg-emerald-700 hover:shadow-md transition-all active:scale-95"
        >
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {/* ── KPI Cards ──────────────────────────────────────────── */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={Package} label="Total Items" value={stats.total_items} color="brand" delay={0} />
          <StatCard icon={Layers} label="Total Quantity" value={stats.total_quantity} color="teal" delay={80} />
          <StatCard icon={AlertTriangle} label="Low Stock" value={stats.low_stock_count} color="amber" delay={160} />
          <StatCard icon={Clock} label="Expiring Soon" value={stats.expiring_soon} color="rose" delay={240} />
        </div>
      )}

      {/* ── Charts ─────────────────────────────────────────────── */}
      {charts && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm animate-fade-in-up" style={{ animationDelay: "200ms" }}>
            <BarChart labels={charts.bar.labels} quantities={charts.bar.quantities} />
          </div>
          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm animate-fade-in-up" style={{ animationDelay: "280ms" }}>
            <PieChart labels={charts.pie.labels} values={charts.pie.values} />
          </div>
          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm lg:col-span-2 animate-fade-in-up" style={{ animationDelay: "360ms" }}>
            <LineChart labels={charts.line.labels} values={charts.line.values} />
          </div>
        </div>
      )}

      {/* ── Alerts & Activity (Perfectly Balanced Layout) ────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Smart Alerts */}
        <div
          className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm animate-fade-in-up flex flex-col"
          style={{ animationDelay: "420ms", height: CARD_HEIGHT }}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" /> Smart Alerts
            </h2>
            <div className="flex bg-gray-100 p-1 rounded-lg">
              <button
                onClick={() => handleAlertFilterChange("alerts")}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                  alertFilter === "alerts" ? "bg-amber-500 text-white shadow-sm" : "text-gray-500 hover:text-gray-700"
                }`}
              >
                Alerts
              </button>
              <button
                onClick={() => handleAlertFilterChange("reorder")}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                  alertFilter === "reorder" ? "bg-amber-500 text-white shadow-sm" : "text-gray-500 hover:text-gray-700"
                }`}
              >
                Reorder
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto pr-1" style={{ minHeight: 0 }}>
            {alertFilter === "alerts" ? (
              allAlerts.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-3 text-center">
                  <span className="text-3xl">🎉</span>
                  <p className="text-emerald-700 text-sm font-medium">All clear — inventory looks healthy!</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {pagedAlerts.map((item) => (
                    <div
                      key={item.id + item.type}
                      className={`flex items-center justify-between rounded-xl px-4 py-2.5 border ${
                        item.type === "low_stock"
                          ? "bg-amber-50 border-amber-100"
                          : "bg-rose-50 border-rose-100"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className={`font-semibold text-sm truncate ${
                          item.type === "low_stock" ? "text-amber-800" : "text-rose-800"
                        }`}>
                          {item.name}
                        </p>
                        <p className={`text-xs ${
                          item.type === "low_stock" ? "text-amber-600" : "text-rose-600"
                        }`}>
                          {item.type === "low_stock" ? `Low stock: only ${item.quantity} remaining` : item.expiry_status}
                        </p>
                      </div>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-lg flex-shrink-0 ml-2 ${
                        item.type === "low_stock"
                          ? "bg-amber-200/60 text-amber-800"
                          : "bg-rose-200/60 text-rose-800"
                      }`}>
                        {item.type === "low_stock" ? item.shelf_id : item.expiry_date}
                      </span>
                    </div>
                  ))}
                </div>
              )
            ) : (
              (insights?.reorder_suggestions?.length || 0) === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-3 text-center">
                  <span className="text-3xl">📦</span>
                  <p className="text-emerald-700 text-sm font-medium">No items need reordering.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {pagedAlerts.map((s) => (
                    <div key={s.item_id} className="flex items-center justify-between rounded-xl px-4 py-2.5 border bg-white border-gray-100 shadow-sm">
                      <div className="min-w-0 pr-3">
                        <p className="text-sm font-semibold text-gray-800 truncate">{s.name}</p>
                        <p className="text-xs text-gray-500 mt-0.5 truncate flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 text-amber-500 flex-shrink-0" />
                          {s.message}
                        </p>
                      </div>
                      <button className="flex-shrink-0 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold px-3 py-1.5 rounded-lg transition-colors border border-emerald-100">
                        Reorder
                      </button>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>

          <CompactPagination
            currentPage={alertPage}
            totalPages={alertTotalPages}
            onPageChange={setAlertPage}
            accentColor="amber"
          />
        </div>

        {/* Recent Activity */}
        <div
          className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm animate-fade-in-up flex flex-col"
          style={{ animationDelay: "500ms", height: CARD_HEIGHT }}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
              <Activity className="w-5 h-5 text-emerald-500" /> Recent Activity
            </h2>
            <div className="flex bg-gray-100 p-1 rounded-lg">
              {['all', 'add', 'update', 'delete'].map(filter => (
                <button
                  key={filter}
                  onClick={() => handleHistoryFilterChange(filter)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors capitalize ${
                    historyFilter === filter ? "bg-emerald-500 text-white shadow-sm" : "text-gray-500 hover:text-gray-700"
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto pr-1" style={{ minHeight: 0 }}>
            {filteredHistory.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full gap-3 text-center">
                <Activity className="w-8 h-8 text-gray-200" />
                <p className="text-gray-400 text-sm">No activity recorded yet.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {pagedHistory.map((h) => (
                  <div
                    key={h.id}
                    className={`flex items-center gap-3 px-4 py-2.5 rounded-xl border transition-colors ${actionBg(h.action)}`}
                  >
                    <div className="w-7 h-7 rounded-lg bg-white flex items-center justify-center shadow-sm flex-shrink-0">
                      {actionIcon(h.action)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-800 truncate">{h.item_name}</p>
                      <p className="text-xs text-gray-500">
                        {h.action === "add" && `Added ${h.quantity_change} units`}
                        {h.action === "update" && (
                          <span className="flex items-center gap-1">
                            {h.quantity_change >= 0 ? (
                              <><ArrowUpRight className="w-3 h-3 text-emerald-500 inline" /> +{h.quantity_change}</>
                            ) : (
                              <><ArrowDownRight className="w-3 h-3 text-rose-500 inline" /> {h.quantity_change}</>
                            )}
                            <span className="text-gray-400 ml-1">{h.previous_quantity} → {h.new_quantity}</span>
                          </span>
                        )}
                        {h.action === "delete" && "Removed from inventory"}
                      </p>
                    </div>
                    <span className="text-[11px] font-medium text-gray-400 whitespace-nowrap">
                      {formatTime(h.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <CompactPagination
            currentPage={historyPage}
            totalPages={historyTotalPages}
            onPageChange={setHistoryPage}
            accentColor="emerald"
          />
        </div>
      </div>
    </div>
  );
}
