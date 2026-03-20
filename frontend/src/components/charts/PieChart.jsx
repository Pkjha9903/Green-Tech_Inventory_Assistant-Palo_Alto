import { Pie } from "react-chartjs-2";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";

ChartJS.register(ArcElement, Tooltip, Legend);

const COLORS = [
  "rgba(16,185,129,0.8)",
  "rgba(52,211,153,0.8)",
  "rgba(110,231,183,0.8)",
  "rgba(5,150,105,0.8)",
  "rgba(4,120,87,0.8)",
  "rgba(6,95,70,0.8)",
  "rgba(167,243,208,0.8)",
  "rgba(209,250,229,0.8)",
];

export default function PieChart({ labels = [], values = [] }) {
  const data = {
    labels,
    datasets: [
      {
        data: values,
        backgroundColor: COLORS.slice(0, labels.length),
        borderColor: "#fff",
        borderWidth: 2,
        hoverOffset: 8,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: { display: true, text: "Distribution by Shelf", font: { size: 15, weight: "600" }, color: "#374151" },
      legend: { position: "bottom", labels: { padding: 16, usePointStyle: true, pointStyleWidth: 10 } },
    },
  };

  return (
    <div className="h-72">
      <Pie data={data} options={options} />
    </div>
  );
}
