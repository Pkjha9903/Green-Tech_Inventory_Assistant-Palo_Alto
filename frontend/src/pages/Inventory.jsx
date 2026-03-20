import { useEffect, useState, useCallback, useMemo } from "react";
import {
  Search,
  Filter,
  Trash2,
  Plus,
  Minus,
  Edit3,
  X,
  Check,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Package,
  Calendar,
  MapPin,
} from "lucide-react";
import { getItems, getShelves, updateQuantity, deleteItem, updateItem } from "../api/api";
import { useToast } from "../context/ToastContext";

export default function Inventory() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [shelves, setShelves] = useState([]);
  const [search, setSearch] = useState("");
  const [shelfFilter, setShelfFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [expandedCats, setExpandedCats] = useState(new Set());

  /* ── Data fetching ─────────────────────────────────────────── */
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (shelfFilter) params.shelf_id = shelfFilter;
      if (search) params.search = search;
      const [itemsRes, shelvesRes] = await Promise.all([
        getItems(params),
        getShelves(),
      ]);
      setItems(itemsRes.items);
      setShelves(shelvesRes.shelves);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [search, shelfFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  /* ── Group items by category ───────────────────────────────── */
  const grouped = useMemo(() => {
    const map = {};
    (items || []).forEach((item) => {
      const cat = item.category || "Uncategorized";
      if (!map[cat]) map[cat] = { items: [], totalQty: 0 };
      map[cat].items.push(item);
      map[cat].totalQty += item.quantity;
    });
    return Object.entries(map)
      .sort(([a], [b]) => {
        if (a === "Uncategorized") return 1;
        if (b === "Uncategorized") return -1;
        return a.localeCompare(b);
      })
      .map(([category, data]) => ({
        category,
        items: data.items.sort((a, b) => a.name.localeCompare(b.name)),
        totalQty: data.totalQty,
        count: data.items.length,
      }));
  }, [items]);

  /* ── Expand/Collapse ─────────────────────────────────────── */
  const toggleCat = (cat) => {
    setExpandedCats((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const expandAll = () => setExpandedCats(new Set(grouped.map((g) => g.category)));
  const collapseAll = () => setExpandedCats(new Set());

  /* ── Helpers ────────────────────────────────────────────────── */
  const handleQty = async (id, delta) => {
    // Optimistic update — mutate local state immediately so page doesn't scroll
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, quantity: Math.max(0, item.quantity + delta) }
          : item
      )
    );
    try {
      await updateQuantity(id, delta);
      toast.success(`Quantity ${delta > 0 ? "increased" : "decreased"}`);
    } catch (err) {
      // Revert on failure
      setItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, quantity: Math.max(0, item.quantity - delta) }
            : item
        )
      );
      toast.error(err.response?.data?.detail || "Failed to update quantity");
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete "${name}"?`)) return;

    // ✅ Store previous state for rollback
    const prevItems = items;

    // ✅ Optimistically remove item from UI
    setItems((prev) => prev.filter((item) => item.id !== id));

    try {
      await deleteItem(id);
      toast.success(`"${name}" deleted`);
    } catch (err) {
      // ❌ Revert if API fails
      setItems(prevItems);
      toast.error(err.response?.data?.detail || "Failed to delete");
    }
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setEditForm({
      name: item.name,
      shelf_id: item.shelf_id,
      quantity: item.quantity,
      expiry_date: item.expiry_date || "",
      category: item.category || "",
    });
  };

  const saveEdit = async () => {
    try {
      await updateItem(editingId, editForm);
      toast.success("Item updated");
      setEditingId(null);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to update");
    }
  };

  const isExpired = (date) => {
    if (!date) return false;
    return new Date(date) < new Date();
  };

  const isExpiringSoon = (date) => {
    if (!date) return false;
    const d = new Date(date);
    const now = new Date();
    const diff = (d - now) / (1000 * 60 * 60 * 24);
    return diff > 0 && diff <= 14;
  };

  const expiryBadge = (date) => {
    if (!date) return <span className="text-gray-300 text-xs">—</span>;
    if (isExpired(date)) return <span className="text-xs font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-lg">Expired</span>;
    if (isExpiringSoon(date)) return <span className="text-xs font-semibold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-lg">{date}</span>;
    return <span className="text-xs text-gray-500">{date}</span>;
  };

  /* ── Render ─────────────────────────────────────────────────── */
  return (
    <div className="space-y-6">
      {/* ── Header ──────────────────────────────────────────────── */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Inventory</h1>
        <p className="text-gray-500 mt-1">Manage items across all shelves and categories</p>
      </div>

      {/* ── Search & Filter Bar ─────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search items or categories…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent transition text-sm"
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <select
            value={shelfFilter}
            onChange={(e) => setShelfFilter(e.target.value)}
            className="pl-10 pr-8 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400 text-sm appearance-none cursor-pointer"
          >
            <option value="">All Shelves</option>
            {shelves.map((s) => (
              <option key={s} value={s}>Shelf {s}</option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <button
            onClick={expandAll}
            className="px-4 py-2.5 rounded-xl bg-emerald-50 text-emerald-700 text-sm font-medium hover:bg-emerald-100 transition"
          >
            Expand All
          </button>
          <button
            onClick={collapseAll}
            className="px-4 py-2.5 rounded-xl bg-gray-100 text-gray-600 text-sm font-medium hover:bg-gray-200 transition"
          >
            Collapse
          </button>
          <button
            onClick={fetchData}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 text-sm font-medium transition"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ── Summary Stats ──────────────────────────────────────── */}
      <div className="flex gap-4 text-sm">
        <div className="bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-2 text-emerald-700 font-semibold">
          {grouped.length} Categories
        </div>
        <div className="bg-slate-50 border border-slate-100 rounded-xl px-4 py-2 text-slate-700 font-semibold">
          {items.length} Items
        </div>
        <div className="bg-teal-50 border border-teal-100 rounded-xl px-4 py-2 text-teal-700 font-semibold">
          {items.reduce((s, i) => s + i.quantity, 0)} Total Qty
        </div>
      </div>

      {/* ── Category Groups ─────────────────────────────────────── */}
      {loading ? (
        <div className="flex justify-center py-20">
          <RefreshCw className="w-7 h-7 text-emerald-500 animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-gray-100 shadow-sm">
          <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-400 text-lg font-medium">No items found</p>
          <p className="text-gray-300 text-sm mt-1">Try adjusting your search or filters</p>
        </div>
      ) : (
        <div className="space-y-3">
          {grouped.map((group) => {
            const isOpen = expandedCats.has(group.category);
            return (
              <div key={group.category} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden animate-fade-in-up">
                {/* Category Header — Clickable */}
                <button
                  onClick={() => toggleCat(group.category)}
                  className="w-full flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    {isOpen ? (
                      <ChevronDown className="w-5 h-5 text-emerald-500" />
                    ) : (
                      <ChevronRight className="w-5 h-5 text-gray-400" />
                    )}
                    <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
                      <Package className="w-4 h-4 text-emerald-600" />
                    </div>
                    <div className="text-left">
                      <h3 className="text-sm font-bold text-gray-800">{group.category}</h3>
                      <p className="text-xs text-gray-400">{group.count} item{group.count !== 1 ? "s" : ""}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-lg">
                      {group.totalQty} units
                    </span>
                  </div>
                </button>

                {/* Expanded Sub-items */}
                {isOpen && (
                  <div className="border-t border-gray-100">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-50/80 text-xs text-gray-500 font-semibold uppercase tracking-wider">
                          <th className="text-left px-6 py-2.5">Item Name</th>
                          <th className="text-left px-4 py-2.5">Shelf</th>
                          <th className="text-center px-4 py-2.5">Qty</th>
                          <th className="text-left px-4 py-2.5">Expiry</th>
                          <th className="text-center px-4 py-2.5">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {group.items.map((item) => (
                          <tr key={item.id} className="hover:bg-emerald-50/30 transition-colors">
                            {editingId === item.id ? (
                              /* ── Inline Edit Row ── */
                              <>
                                <td className="px-6 py-3">
                                  <input
                                    value={editForm.name}
                                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                                    className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-400 focus:border-transparent"
                                  />
                                </td>
                                <td className="px-4 py-3">
                                  <input
                                    value={editForm.shelf_id}
                                    onChange={(e) => setEditForm({ ...editForm, shelf_id: e.target.value })}
                                    className="w-16 px-2.5 py-1.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-400 focus:border-transparent"
                                  />
                                </td>
                                <td className="px-4 py-3 text-center">
                                  <input
                                    type="number"
                                    min={0}
                                    value={editForm.quantity}
                                    onChange={(e) => setEditForm({ ...editForm, quantity: parseInt(e.target.value) || 0 })}
                                    className="w-20 mx-auto px-2.5 py-1.5 border border-gray-200 rounded-lg text-sm text-center focus:ring-2 focus:ring-emerald-400 focus:border-transparent"
                                  />
                                </td>
                                <td className="px-4 py-3">
                                  <input
                                    type="date"
                                    value={editForm.expiry_date}
                                    onChange={(e) => setEditForm({ ...editForm, expiry_date: e.target.value })}
                                    className="px-2.5 py-1.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-400 focus:border-transparent"
                                  />
                                </td>
                                <td className="px-4 py-3">
                                  <div className="flex items-center justify-center gap-2">
                                    <button onClick={saveEdit} className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700 hover:bg-emerald-200 transition">
                                      <Check className="w-4 h-4" />
                                    </button>
                                    <button onClick={() => setEditingId(null)} className="p-1.5 rounded-lg bg-gray-100 text-gray-500 hover:bg-gray-200 transition">
                                      <X className="w-4 h-4" />
                                    </button>
                                  </div>
                                </td>
                              </>
                            ) : (
                              /* ── Normal Row ── */
                              <>
                                <td className="px-6 py-3">
                                  <span className="font-medium text-gray-800">{item.name}</span>
                                </td>
                                <td className="px-4 py-3">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700">
                                    <MapPin className="w-3 h-3" />
                                    {item.shelf_id}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-center">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      onClick={() => handleQty(item.id, -1)}
                                      className="p-1 rounded-md bg-gray-100 text-gray-500 hover:bg-rose-100 hover:text-rose-600 transition"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className={`w-10 text-center font-bold ${item.quantity < 5 ? "text-amber-600" : "text-gray-800"}`}>
                                      {item.quantity}
                                    </span>
                                    <button
                                      onClick={() => handleQty(item.id, 1)}
                                      className="p-1 rounded-md bg-gray-100 text-gray-500 hover:bg-emerald-100 hover:text-emerald-600 transition"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  {expiryBadge(item.expiry_date)}
                                </td>
                                <td className="px-4 py-3">
                                  <div className="flex items-center justify-center gap-1.5">
                                    <button onClick={() => startEdit(item)} className="p-1.5 rounded-lg text-gray-400 hover:bg-emerald-100 hover:text-emerald-600 transition">
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button onClick={() => handleDelete(item.id, item.name)} className="p-1.5 rounded-lg text-gray-400 hover:bg-rose-100 hover:text-rose-600 transition">
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
