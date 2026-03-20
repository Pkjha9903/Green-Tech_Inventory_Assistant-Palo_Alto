import { Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export default function BarChart({ labels = [], quantities = [] }) {
  const data = {
    labels,
    datasets: [
      {
        label: "Quantity",
        data: quantities,
        backgroundColor: [
          "rgba(16,185,129,0.75)",
          "rgba(52,211,153,0.75)",
          "rgba(110,231,183,0.75)",
          "rgba(167,243,208,0.75)",
          "rgba(5,150,105,0.75)",
          "rgba(4,120,87,0.75)",
          "rgba(6,95,70,0.75)",
          "rgba(6,78,59,0.75)",
          "rgba(16,185,129,0.55)",
          "rgba(52,211,153,0.55)",
          "rgba(110,231,183,0.55)",
          "rgba(167,243,208,0.55)",
        ],
        borderColor: "rgba(16,185,129,1)",
        borderWidth: 1,
        borderRadius: 8,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      title: { display: true, text: "Quantity per Category", font: { size: 15, weight: "600" }, color: "#374151" },
    },
    scales: {
      y: { beginAtZero: true, grid: { color: "rgba(0,0,0,0.04)" } },
      x: { grid: { display: false }, ticks: { maxRotation: 45, minRotation: 30, font: { size: 11 } } },
    },
  };

  return (
    <div className="h-72">
      <Bar data={data} options={options} />
    </div>
  );
}
