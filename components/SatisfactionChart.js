"use client";

import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import { Doughnut } from "react-chartjs-2";

ChartJS.register(ArcElement, Tooltip, Legend);

export default function SatisfactionChart({ data }) {
    if (data.length === 0) {
        return <div className="text-center text-gray-500 py-8">Sem dados para exibir</div>;
    }

    let bom = 0;
    let regular = 0;
    let ruim = 0;

    data.forEach(row => {
        const vals = ["Nota de Tempo de Resposta", "Nota de Cadência de Primeiro Contato"]
            .map(k => parseFloat(row[k]))
            .filter(v => !isNaN(v));
        
        if (vals.length > 0) {
            const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
            if (avg >= 7) bom++;
            else if (avg >= 4) regular++;
            else ruim++;
        }
    });

    const chartData = {
        labels: ["Bom ", "Regular ", "Ruim "],
        datasets: [
            {
                data: [bom, regular, ruim],
                backgroundColor: ["#06b6d4", "#f59e0b", "#f43f5e"],
                borderColor: ["rgba(255, 255, 255, 0.05)"],
                borderWidth: 2,
                hoverOffset: 12,
            },
        ],
    };

    const options = {
        responsive: true,
        plugins: {
            legend: {
                position: "bottom",
                labels: {
                    color: "#94a3b8",
                    font: { family: "'Space Grotesk', sans-serif", weight: 'bold', size: 10 },
                    padding: 20,
                    usePointStyle: true,
                    pointStyle: 'circle'
                },
            },
            tooltip: {
                callbacks: {
                    label: (ctx) => {
                        const total = bom + regular + ruim;
                        const pct = total > 0 ? Math.round((ctx.raw / total) * 100) : 0;
                        return ` ${ctx.label}: ${ctx.raw} (${pct}%)`;
                    },
                },
            },
        },
        cutout: "70%",
    };

    return (
        <div className="w-full max-w-[300px] h-[300px] flex items-center justify-center">
            <Doughnut data={chartData} options={options} />
        </div>
    );
}
