import { useState, useRef } from "react";
import {
  Sparkles,
  Send,
  Edit3,
  CheckCircle,
  AlertCircle,
  ArrowLeft,
  Info,
  Layers,
  Image as ImageIcon,
  Upload,
  RefreshCw,
  Plus,
  Trash2,
  Table as TableIcon,
  Tag,
  RotateCcw,
  ArrowRightLeft,
} from "lucide-react";
import { parseText, confirmAI, analyzeImage, confirmBatch } from "../api/api";
import { useToast } from "../context/ToastContext";

export default function AIAssistant() {
  const toast = useToast();
  const [mode, setMode] = useState("text");
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);

  const [textParsed, setTextParsed] = useState(null);
  const [imageDetected, setImageDetected] = useState([]);

  const [editForm, setEditForm] = useState({ name: "", quantity: "", shelf_id: "", expiry_date: "", category: "" });
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const fileInputRef = useRef(null);

  // ── Inventory update mode: "merge" (add to stock) or "replace" (set to current count) ──
  const [inventoryMode, setInventoryMode] = useState("merge");

  /* ── 1. Parse Text ────────────────────────────────────────── */
  const handleParseText = async () => {
    if (!text.trim()) return;
    setStatus("processing");
    setMessage("");
    try {
      const res = await parseText(text.trim());
      setTextParsed(res.parsed);
      setEditForm({
        name: res.parsed.name || "",
        quantity: res.parsed.quantity ?? "",
        shelf_id: res.parsed.shelf_id || "",
        expiry_date: "",
        category: "",
      });
      setMessage(res.message);
      setStatus("reviewing");
    } catch (err) {
      setStatus("error");
      setMessage(err.response?.data?.detail || "Failed to parse input.");
    }
  };

  /* ── 2. Handle Image Upload & Analyze ─────────────────────── */
  const handleFileChange = (e) => {
    const selected = e.target.files[0];
    if (selected && selected.type.startsWith("image/")) {
      setFile(selected);
      setPreview(URL.createObjectURL(selected));
      setMessage("");
    }
  };

  const handleAnalyzeImage = async () => {
    if (!file) return;
    setStatus("processing");
    setMessage("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await analyzeImage(formData);
      setImageDetected(res.items);
      setMessage(res.message);
      setStatus("reviewing");
      toast.success(`AI detected ${res.items.length} items`);
    } catch (err) {
      setStatus("error");
      const detail = err.response?.data?.detail;
      setMessage(typeof detail === "string" ? detail : (JSON.stringify(detail) || "Image analysis failed."));
      toast.error("Image analysis failed");
    }
  };

  /* ── 3. Confirm & Save (Single Item - Text Mode) ──────────── */
  const handleConfirmSingle = async () => {
    if (!editForm.name.trim() || !editForm.shelf_id.trim()) {
      setMessage("Please fill in at least the name and shelf ID.");
      return;
    }
    const qty = parseInt(editForm.quantity, 10);
    if (isNaN(qty) || qty < 0) {
      setMessage("Quantity must be a valid non-negative number.");
      return;
    }

    setStatus("saving");
    try {
      const res = await confirmAI({
        name: editForm.name.trim(),
        shelf_id: editForm.shelf_id.trim(),
        quantity: qty,
        expiry_date: editForm.expiry_date || null,
        category: editForm.category.trim() || null,
      });
      setStatus("saved");
      const msg = res.item.merged
        ? `Merged: +${qty} units to existing "${editForm.name}"`
        : `"${editForm.name}" added to inventory`;
      setMessage(`✅ ${msg}`);
      toast.success(msg);
      setText("");
      setTextParsed(null);
    } catch (err) {
      setStatus("error");
      setMessage(err.response?.data?.detail || "Failed to save item.");
      toast.error("Failed to save item");
    }
  };

  /* ── 4. Confirm & Save (Multiple Items - Image Mode with mode) ── */
  const handleConfirmBatch = async () => {
    setStatus("saving");
    try {
      const detected = imageDetected || [];
      const res = await confirmBatch(detected, inventoryMode);
      setStatus("saved");
      setMessage(res.message || `✅ Processed ${res.success_count} items`);
      toast.success(res.message || `Processed ${res.success_count} items`);
      setFile(null);
      setPreview(null);
      setImageDetected([]);
    } catch (err) {
      setStatus("error");
      setMessage(err.response?.data?.detail || "Failed during batch save.");
      toast.error("Batch save failed");
    }
  };

  /* ── Helpers ─────────────────────────────────────────────── */
  const reset = () => {
    setText("");
    setFile(null);
    setPreview(null);
    setTextParsed(null);
    setImageDetected([]);
    setEditForm({ name: "", quantity: "", shelf_id: "", expiry_date: "", category: "" });
    setStatus("idle");
    setMessage("");
  };

  const updateDetectedItem = (index, field, value) => {
    const updated = [...(imageDetected || [])];
    updated[index] = {
      ...updated[index],
      [field]: field === "quantity" ? (parseInt(value) || 0) : value
    };
    setImageDetected(updated);
  };

  const removeDetectedItem = (index) => {
    setImageDetected((imageDetected || []).filter((_, i) => i !== index));
  };

  const safeItems = imageDetected || [];

  // Group image items by category for visual preview
  const groupedByCategory = {};
  safeItems.forEach((item) => {
    const cat = item.category || "Other";
    if (!groupedByCategory[cat]) groupedByCategory[cat] = [];
    groupedByCategory[cat].push(item);
  });

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* ── Header & Mode Switch ──────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-emerald-600" />
            </div>
            Smart Assistant
          </h1>
          <p className="text-gray-500 mt-2 max-w-lg">
            Update your inventory using camera vision or natural language commands
          </p>
        </div>

        <div className="flex bg-gray-100 p-1 rounded-xl w-fit self-start">
          <button
            onClick={() => { setMode("text"); reset(); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              mode === "text" ? "bg-white text-emerald-700 shadow-sm" : "text-gray-500 hover:text-gray-700"
            }`}
          >
            <Layers className="w-4 h-4" /> Text Mode
          </button>
          <button
            onClick={() => { setMode("image"); reset(); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              mode === "image" ? "bg-white text-emerald-700 shadow-sm" : "text-gray-500 hover:text-gray-700"
            }`}
          >
            <ImageIcon className="w-4 h-4" /> Image Mode
          </button>
        </div>
      </div>

      {/* ── Main Work Area ────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-6">

        {/* TEXT MODE INPUT */}
        {mode === "text" && status === "idle" && (
          <div className="bg-white rounded-2xl p-8 border border-gray-100 shadow-sm animate-fade-in-up">
            <label className="block text-sm font-bold text-gray-700 mb-4 uppercase tracking-wider">
              Enter Natural Language Command
            </label>
            <div className="flex gap-4">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleParseText()}
                placeholder='"Add 5 coffee beans to shelf A1"'
                className="flex-1 px-5 py-4 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent transition text-base"
              />
              <button
                onClick={handleParseText}
                disabled={!text.trim()}
                className="px-8 py-4 rounded-xl bg-emerald-600 text-white font-bold shadow-md hover:bg-emerald-700 disabled:opacity-50 transition-all active:scale-95 flex items-center gap-2"
              >
                <Send className="w-5 h-5" /> Parse
              </button>
            </div>
            <div className="flex flex-wrap gap-2 mt-4 text-xs">
              <span className="text-gray-400 py-1">Try:</span>
              {["Add 10 paper cups to B1", "Sugar packets, 5 units, A2", "Restock 3 green tea bags on A1"].map(ex => (
                <button
                  key={ex}
                  onClick={() => setText(ex)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-100 hover:bg-emerald-100 transition"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* IMAGE MODE INPUT */}
        {mode === "image" && status === "idle" && (
          <div className="bg-white rounded-2xl p-8 border border-gray-100 shadow-sm animate-fade-in-up">
            <label className="block text-sm font-bold text-gray-700 mb-4 uppercase tracking-wider">
              Upload Shelf Photo
            </label>

            {/* ── Merge / Replace Mode Toggle ─────────────────── */}
            <div className="flex items-center gap-3 mb-6 p-4 rounded-xl bg-gray-50 border border-gray-100">
              <ArrowRightLeft className="w-5 h-5 text-gray-500 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-bold text-gray-700">Update Mode</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  {inventoryMode === "merge"
                    ? "Add scanned quantities to existing stock (new items)"
                    : "Replace existing counts with scanned values (shelf refresh)"}
                </p>
              </div>
              <div className="flex bg-white p-0.5 rounded-lg border border-gray-200">
                <button
                  onClick={() => setInventoryMode("merge")}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                    inventoryMode === "merge"
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-gray-500 hover:text-gray-700"
                  }`}
                >
                  <Plus className="w-3 h-3 inline mr-1" />Add Stock
                </button>
                <button
                  onClick={() => setInventoryMode("replace")}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                    inventoryMode === "replace"
                      ? "bg-amber-500 text-white shadow-sm"
                      : "text-gray-500 hover:text-gray-700"
                  }`}
                >
                  <RotateCcw className="w-3 h-3 inline mr-1" />Replace
                </button>
              </div>
            </div>

            <div
              onClick={() => fileInputRef.current.click()}
              className={`border-2 border-dashed rounded-2xl p-12 flex flex-col items-center justify-center transition-all cursor-pointer group ${
                file ? "border-emerald-400 bg-emerald-50" : "border-gray-200 bg-gray-50 hover:bg-white hover:border-emerald-200"
              }`}
            >
              <input type="file" hidden accept="image/*" ref={fileInputRef} onChange={handleFileChange} />

              {preview ? (
                <div className="text-center">
                  <img src={preview} alt="Upload" className="max-h-64 rounded-xl shadow-lg mb-4 border-2 border-white" />
                  <p className="font-bold text-emerald-700">Image Loaded</p>
                  <p className="text-sm text-emerald-500">Click to swap file</p>
                </div>
              ) : (
                <>
                  <div className="w-16 h-16 rounded-full bg-white shadow-lg flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                    <Upload className="w-7 h-7 text-emerald-500" />
                  </div>
                  <h3 className="text-lg font-bold text-gray-800">Upload Shelf Image</h3>
                  <p className="text-gray-500 mt-1 text-sm">The AI will identify items, count them, and categorize them</p>
                </>
              )}
            </div>

            {file && (
              <button
                onClick={handleAnalyzeImage}
                className="w-full mt-6 py-4 rounded-xl bg-emerald-600 text-white font-bold text-lg shadow-lg hover:bg-emerald-700 transition-all active:scale-[0.98] flex items-center justify-center gap-3"
              >
                <Sparkles className="w-5 h-5" />
                Analyze Entire Shelf
              </button>
            )}
          </div>
        )}

        {/* LOADING INDICATOR */}
        {status === "processing" && (
          <div className="py-20 flex flex-col items-center">
            <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mb-5 animate-pulse">
              <RefreshCw className="w-8 h-8 text-emerald-600 animate-spin" />
            </div>
            <h3 className="text-xl font-bold text-gray-800">Analyzing…</h3>
            <p className="text-gray-500 text-sm mt-1">
              {mode === "text" ? "Parsing language patterns" : "Gemini AI is scanning your image"}
            </p>
          </div>
        )}

        {/* REVIEW AREA: TEXT MODE */}
        {status === "reviewing" && mode === "text" && (
          <div className="bg-white rounded-2xl p-8 border border-gray-100 shadow-sm animate-fade-in-up space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                <Edit3 className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">Review & Confirm</h2>
                <p className="text-gray-500 text-sm">Edit the parsed data before saving</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 bg-gray-50 p-6 rounded-xl border border-gray-100">
              <div>
                <label className="text-xs font-bold text-gray-400 uppercase">Item Name</label>
                <input className="w-full bg-white px-4 py-3 rounded-xl border border-gray-200 mt-1.5 font-semibold text-sm focus:ring-2 focus:ring-emerald-400 focus:border-transparent focus:outline-none" value={editForm.name} onChange={e => setEditForm({ ...editForm, name: e.target.value })} />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-400 uppercase">Category</label>
                <input className="w-full bg-white px-4 py-3 rounded-xl border border-gray-200 mt-1.5 font-semibold text-sm focus:ring-2 focus:ring-emerald-400 focus:border-transparent focus:outline-none" value={editForm.category} onChange={e => setEditForm({ ...editForm, category: e.target.value })} placeholder="e.g. Coffee" />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-400 uppercase">Shelf ID</label>
                <input className="w-full bg-white px-4 py-3 rounded-xl border border-gray-200 mt-1.5 font-semibold text-sm focus:ring-2 focus:ring-emerald-400 focus:border-transparent focus:outline-none" value={editForm.shelf_id} onChange={e => setEditForm({ ...editForm, shelf_id: e.target.value })} />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-400 uppercase">Quantity</label>
                <input type="number" className="w-full bg-white px-4 py-3 rounded-xl border border-gray-200 mt-1.5 font-semibold text-sm focus:ring-2 focus:ring-emerald-400 focus:border-transparent focus:outline-none" value={editForm.quantity} onChange={e => setEditForm({ ...editForm, quantity: e.target.value })} />
              </div>
            </div>

            <div className="flex gap-4">
              <button onClick={handleConfirmSingle} className="flex-1 py-3.5 bg-emerald-600 text-white rounded-xl font-bold shadow-md hover:bg-emerald-700 transition flex items-center justify-center gap-2 active:scale-[0.98]">
                <CheckCircle className="w-5 h-5" /> Save to Inventory
              </button>
              <button onClick={reset} className="px-8 py-3.5 bg-gray-100 text-gray-600 rounded-xl font-bold hover:bg-gray-200 transition">
                Discard
              </button>
            </div>
          </div>
        )}

        {/* REVIEW AREA: IMAGE MODE (Multi-item with categories) */}
        {status === "reviewing" && mode === "image" && (
          <div className="bg-white rounded-2xl p-8 border border-gray-100 shadow-sm animate-fade-in-up space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                  <TableIcon className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Detected Items</h2>
                  <p className="text-gray-500 text-sm">
                    AI found {safeItems.length} items in {Object.keys(groupedByCategory).length} categories
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {/* Mode indicator badge */}
                <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border ${
                  inventoryMode === "replace"
                    ? "bg-amber-50 text-amber-700 border-amber-200"
                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                }`}>
                  {inventoryMode === "replace" ? (
                    <><RotateCcw className="w-3 h-3" /> Replace Mode</>
                  ) : (
                    <><Plus className="w-3 h-3" /> Add Mode</>
                  )}
                </span>
                {preview && <img src={preview} alt="Preview" className="w-14 h-14 rounded-xl object-cover border border-gray-200" />}
              </div>
            </div>

            {/* Replace mode info banner */}
            {inventoryMode === "replace" && (
              <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-amber-50 border border-amber-100 text-amber-800">
                <RotateCcw className="w-4 h-4 flex-shrink-0" />
                <p className="text-xs font-medium">
                  <strong>Replace Mode:</strong> Existing inventory counts will be <em>set to</em> the detected values — not added. This reflects the current shelf state.
                </p>
              </div>
            )}

            {/* Category chips summary */}
            <div className="flex flex-wrap gap-2">
              {Object.entries(groupedByCategory).map(([cat, catItems]) => (
                <span key={cat} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
                  <Tag className="w-3 h-3" />
                  {cat} ({catItems.length})
                </span>
              ))}
            </div>

            {/* Items table */}
            <div className="overflow-hidden border border-gray-100 rounded-xl">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 text-gray-500 font-bold uppercase text-[10px] tracking-widest">
                  <tr>
                    <th className="px-5 py-3">Item Name</th>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3">Shelf</th>
                    <th className="px-5 py-3">Qty</th>
                    <th className="px-5 py-3 text-center">Confidence</th>
                    <th className="px-5 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 bg-white">
                  {safeItems.map((item, idx) => (
                    <tr key={idx} className="hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-3">
                        <input
                          className="bg-transparent border-b border-transparent focus:border-emerald-400 focus:outline-none font-semibold text-gray-800 w-full"
                          value={item?.name || ""}
                          onChange={e => updateDetectedItem(idx, "name", e.target.value)}
                        />
                      </td>
                      <td className="px-5 py-3">
                        <input
                          className="bg-transparent border-b border-transparent focus:border-emerald-400 focus:outline-none text-sm text-gray-600 w-full"
                          value={item?.category || ""}
                          onChange={e => updateDetectedItem(idx, "category", e.target.value)}
                          placeholder="Category"
                        />
                      </td>
                      <td className="px-5 py-3">
                        <input
                          className="bg-transparent border-b border-transparent focus:border-emerald-400 focus:outline-none w-14"
                          value={item?.shelf_id || ""}
                          onChange={e => updateDetectedItem(idx, "shelf_id", e.target.value)}
                        />
                      </td>
                      <td className="px-5 py-3">
                        <input
                          type="number"
                          className="bg-transparent border-b border-transparent focus:border-emerald-400 focus:outline-none w-14 font-bold text-emerald-600"
                          value={item?.quantity || 0}
                          onChange={e => updateDetectedItem(idx, "quantity", e.target.value)}
                        />
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-12 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${(item?.confidence || 0) > 0.8 ? "bg-emerald-500" : "bg-amber-500"}`} style={{ width: `${((item?.confidence || 0) * 100)}%` }} />
                          </div>
                          <span className="text-[10px] font-bold text-gray-400">{((item?.confidence || 0) * 100).toFixed(0)}%</span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button onClick={() => removeDetectedItem(idx)} className="text-gray-300 hover:text-rose-500 transition">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-gray-50/50">
                    <td colSpan="6" className="px-5 py-3">
                      <button
                        onClick={() => setImageDetected([...safeItems, { name: "New Item", quantity: 1, shelf_id: "A1", confidence: 1.0, category: "" }])}
                        className="text-xs font-bold text-emerald-600 flex items-center gap-1 hover:text-emerald-800 transition"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Missing Item
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex gap-4">
              <button
                onClick={handleConfirmBatch}
                disabled={safeItems.length === 0}
                className={`flex-1 py-3.5 text-white rounded-xl font-bold shadow-md transition flex items-center justify-center gap-2 active:scale-[0.98] ${
                  inventoryMode === "replace"
                    ? "bg-amber-500 hover:bg-amber-600"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                <CheckCircle className="w-5 h-5" />
                {inventoryMode === "replace"
                  ? "Update Shelf Counts"
                  : "Add All to Inventory"}
              </button>
              <button onClick={reset} className="px-8 py-3.5 bg-gray-100 text-gray-600 rounded-xl font-bold hover:bg-gray-200 transition">
                Discard Scan
              </button>
            </div>
          </div>
        )}

        {/* STATUS MESSAGES */}
        {(status === "error" || message) && status !== "reviewing" && (
          <div className={`p-5 rounded-xl text-sm font-medium animate-fade-in-up flex items-center gap-4 ${
            status === "error" ? "bg-rose-50 border border-rose-100 text-rose-700" : "bg-emerald-50 border border-emerald-100 text-emerald-800"
          }`}>
            {status === "error" ? <AlertCircle className="w-5 h-5 flex-shrink-0" /> : <CheckCircle className="w-5 h-5 flex-shrink-0" />}
            <div className="flex-1">
              <p>{message}</p>
              {status === "saved" && <p className="text-xs font-normal mt-1 opacity-70">Changes persisted to inventory</p>}
            </div>
          </div>
        )}

        {/* POST-ERROR ACTION — allows user to retry */}
        {status === "error" && (
          <div className="flex justify-center gap-3 pt-2">
            <button
              onClick={reset}
              className="flex items-center gap-2 px-8 py-3.5 rounded-xl bg-white border border-rose-200 text-rose-600 font-bold shadow-sm hover:shadow-md hover:bg-rose-50 transition"
            >
              <ArrowLeft className="w-5 h-5" /> Try Again
            </button>
          </div>
        )}

        {/* POST-SAVE ACTION */}
        {status === "saved" && (
          <div className="flex justify-center pt-2">
            <button
              onClick={reset}
              className="flex items-center gap-2 px-8 py-3.5 rounded-xl bg-white border border-emerald-200 text-emerald-700 font-bold shadow-sm hover:shadow-md transition"
            >
              <ArrowLeft className="w-5 h-5" /> Process More Items
            </button>
          </div>
        )}
      </div>

      {/* ── Footer ────────────────────────────────────────────── */}
      <div className="bg-slate-50 rounded-xl p-5 border border-slate-100 flex items-center gap-4 animate-fade-in-up" style={{ animationDelay: "200ms" }}>
        <div className="w-10 h-10 rounded-xl bg-slate-200 flex items-center justify-center flex-shrink-0">
          <Info className="w-5 h-5 text-slate-600" />
        </div>
        <div>
          <h4 className="font-bold text-slate-700 text-sm">Smart Merge + Replace + Categorization</h4>
          <p className="text-xs text-slate-500 mt-0.5">
            <strong>Add Stock</strong> adds detected quantities to existing items. <strong>Replace</strong> sets quantities to match the current shelf state (for before/after updates). Distinct product names are kept even within the same category.
          </p>
        </div>
      </div>
    </div>
  );
}
