import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Title,
  Tooltip,
  Legend,
} from "chart.js";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Title, Tooltip, Legend);

export default function LineChart({ labels = [], values = [] }) {
  const data = {
    labels,
    datasets: [
      {
        label: "Cumulative Stock",
        data: values,
        fill: true,
        backgroundColor: "rgba(16,185,129,0.12)",
        borderColor: "rgba(16,185,129,1)",
        borderWidth: 2.5,
        tension: 0.4,
        pointBackgroundColor: "rgba(16,185,129,1)",
        pointBorderColor: "#fff",
        pointBorderWidth: 2,
        pointRadius: 4,
        pointHoverRadius: 6,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: { display: true, text: "Stock Changes Over Time", font: { size: 15, weight: "600" }, color: "#374151" },
      legend: { display: false },
    },
    scales: {
      y: { beginAtZero: true, grid: { color: "rgba(0,0,0,0.04)" } },
      x: { grid: { display: false }, ticks: { font: { size: 11 } } },
    },
  };

  return (
    <div className="h-72">
      <Line data={data} options={options} />
    </div>
  );
}
