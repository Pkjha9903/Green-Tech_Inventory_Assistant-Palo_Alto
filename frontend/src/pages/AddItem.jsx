import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { PackagePlus, ArrowLeft, Tag, MapPin, Hash, Calendar } from "lucide-react";
import { createItem } from "../api/api";
import { useToast } from "../context/ToastContext";

const CATEGORY_SUGGESTIONS = [
  "Coffee", "Tea", "Sugar", "Honey", "Spices", "Dairy",
  "Syrup", "Cups & Lids", "Napkins", "Cleaning", "Snacks", "Other",
];

export default function AddItem() {
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({
    name: "",
    shelf_id: "",
    quantity: "",
    expiry_date: "",
    category: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const update = (field, value) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.name.trim()) return setError("Item name is required.");
    if (!form.shelf_id.trim()) return setError("Shelf ID is required.");
    const qty = parseInt(form.quantity, 10);
    if (isNaN(qty) || qty < 0)
      return setError("Quantity must be zero or a positive number.");

    setSubmitting(true);
    try {
      const res = await createItem({
        name: form.name.trim(),
        shelf_id: form.shelf_id.trim(),
        quantity: qty,
        expiry_date: form.expiry_date || null,
        category: form.category.trim() || null,
      });
      const msg = res.merged
        ? `Merged: +${qty} units to existing "${form.name}"`
        : `"${form.name}" added to inventory`;
      toast.success(msg);
      setForm({ name: "", shelf_id: "", quantity: "", expiry_date: "", category: "" });
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to add item. Please check your inputs.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* ── Header ──────────────────────────────────────────────── */}
      <div>
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-emerald-600 transition mb-4"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
            <PackagePlus className="w-6 h-6 text-emerald-600" />
          </div>
          Add New Item
        </h1>
        <p className="text-gray-500 mt-2">
          Fill in the details to add a new item to your inventory
        </p>
      </div>

      {/* ── Error ───────────────────────────────────────────────── */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium animate-fade-in-up">
          {error}
        </div>
      )}

      {/* ── Form ────────────────────────────────────────────────── */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl p-8 border border-gray-100 shadow-sm space-y-6 animate-fade-in-up"
      >
        {/* Name */}
        <div>
          <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-2">
            <Tag className="w-4 h-4 text-emerald-500" />
            Item Name <span className="text-rose-400">*</span>
          </label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => update("name", e.target.value)}
            placeholder="e.g. Peet's Dark Roast Coffee"
            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent transition text-sm"
          />
        </div>

        {/* Category */}
        <div>
          <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-2">
            <Tag className="w-4 h-4 text-teal-500" />
            Category <span className="text-gray-400 font-normal">(groups similar items)</span>
          </label>
          <input
            type="text"
            value={form.category}
            onChange={(e) => update("category", e.target.value)}
            placeholder="e.g. Coffee"
            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent transition text-sm"
          />
          <div className="flex flex-wrap gap-2 mt-3">
            {CATEGORY_SUGGESTIONS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => update("category", cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition border ${
                  form.category === cat
                    ? "bg-emerald-100 text-emerald-700 border-emerald-300"
                    : "bg-gray-50 text-gray-500 border-gray-200 hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Shelf + Quantity row */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-2">
              <MapPin className="w-4 h-4 text-emerald-500" />
              Shelf ID <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              value={form.shelf_id}
              onChange={(e) => update("shelf_id", e.target.value)}
              placeholder="e.g. A1"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent transition text-sm"
            />
          </div>
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-2">
              <Hash className="w-4 h-4 text-emerald-500" />
              Quantity <span className="text-rose-400">*</span>
            </label>
            <input
              type="number"
              min="0"
              value={form.quantity}
              onChange={(e) => update("quantity", e.target.value)}
              placeholder="e.g. 10"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent transition text-sm"
            />
          </div>
        </div>

        {/* Expiry */}
        <div>
          <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-2">
            <Calendar className="w-4 h-4 text-emerald-500" />
            Expiry Date <span className="text-gray-400 font-normal">(optional)</span>
          </label>
          <input
            type="date"
            value={form.expiry_date}
            onChange={(e) => update("expiry_date", e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent transition text-sm"
          />
        </div>

        {/* Divider */}
        <div className="border-t border-gray-100 pt-6">
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-emerald-600 text-white font-bold shadow-md hover:bg-emerald-700 hover:shadow-lg disabled:opacity-50 transition-all active:scale-[0.98]"
          >
            {submitting ? (
              <span className="flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin" /> Adding…
              </span>
            ) : (
              "Add to Inventory"
            )}
          </button>
        </div>
      </form>

      {/* ── Tips ─────────────────────────────────────────────────── */}
      <div className="bg-slate-50 rounded-xl p-5 border border-slate-100 text-sm text-slate-600 space-y-2">
        <h4 className="font-bold text-slate-700">💡 Tips</h4>
        <ul className="space-y-1 ml-2">
          <li>• Adding an item with the same name + shelf will <strong>merge quantities</strong></li>
          <li>• Use categories to group similar items (e.g., "Coffee" for all coffee brands)</li>
          <li>• Items with less than 5 stock will show as <strong>low stock</strong> alerts</li>
        </ul>
      </div>
    </div>
  );
}

function RefreshCw(props) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M21 2v6h-6"/>
      <path d="M3 12a9 9 0 0 1 15-6.7L21 8"/>
      <path d="M3 22v-6h6"/>
      <path d="M21 12a9 9 0 0 1-15 6.7L3 16"/>
    </svg>
  );
}
