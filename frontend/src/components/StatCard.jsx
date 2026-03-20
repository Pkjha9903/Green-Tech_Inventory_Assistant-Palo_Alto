/**
 * StatCard — a single KPI tile for the dashboard.
 * Professional design with no purple/pink — uses brand green, slate, amber, and teal.
 */
export default function StatCard({ icon: Icon, label, value, color = "brand", delay = 0 }) {
  const palette = {
    brand: { grad: "from-emerald-500 to-emerald-700", icon: "bg-emerald-100 text-emerald-600", text: "text-emerald-700" },
    teal:  { grad: "from-teal-500 to-teal-700",       icon: "bg-teal-100 text-teal-600",       text: "text-teal-700" },
    amber: { grad: "from-amber-400 to-amber-600",     icon: "bg-amber-100 text-amber-600",     text: "text-amber-700" },
    rose:  { grad: "from-rose-400 to-rose-600",       icon: "bg-rose-100 text-rose-600",       text: "text-rose-700" },
    slate: { grad: "from-slate-500 to-slate-700",     icon: "bg-slate-100 text-slate-600",     text: "text-slate-700" },
  };

  const p = palette[color] || palette.brand;

  return (
    <div
      className="bg-white rounded-2xl p-5 flex items-center gap-4 animate-fade-in-up border border-gray-100 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className={`w-12 h-12 rounded-xl ${p.icon} flex items-center justify-center`}>
        <Icon className="w-6 h-6" />
      </div>
      <div>
        <p className="text-sm text-gray-500 font-medium">{label}</p>
        <p className={`text-2xl font-bold ${p.text}`}>{value}</p>
      </div>
    </div>
  );
}
