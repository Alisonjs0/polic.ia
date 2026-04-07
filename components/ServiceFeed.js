"use client";

import { ChevronRight, Calendar, User, Clock, CheckCircle2 } from "lucide-react";

function normalizeDisplay(value) {
    return String(value || "")
        .replace(/[_-]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function formatDate(value) {
    if (!value) return "—";
    const raw = String(value).trim();
    
    // Try to extract date from strings like "06/04/2026 11:30:00"
    const dateMatch = raw.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
    if (dateMatch) {
        const d = dateMatch[1].padStart(2, '0');
        const m = dateMatch[2].padStart(2, '0');
        const y = dateMatch[3];
        return `${d}/${m}/${y}`;
    }

    const parsed = new Date(raw);
    if (!isNaN(parsed.getTime())) {
        return parsed.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
    }
    return raw;
}

export default function ServiceFeed({ data, onOpenModal }) {
    if (!data || data.length === 0) {
        return (
            <div className="text-center py-24 glass-panel rounded-[2rem] border-dashed border-white/10">
                <p className="text-slate-500 font-medium">Nenhum atendimento registrado para este filtro hoje.</p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {data.map((row, idx) => {
                const relatorio = row["Relatorio"] || "";
                const preview = relatorio.split("\n")[0] || "Visualizar detalhes do atendimento...";
                const sdr = normalizeDisplay(row["SDR / Pré-venda"]);
                
                // Score extraction
                const matchTR = relatorio.match(/Nota de Tempo de Resposta:\s*([\d.]+)/i);
                const matchCPC = relatorio.match(/Nota de Cadência de Primeiro Contato:\s*([\d.]+)/i);
                const scores = [matchTR, matchCPC].map(m => m ? parseFloat(m[1]) : null).filter(v => v !== null);
                const avg = scores.length > 0 ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : null;
                
                const isScheduled = (row["Reunião Marcada?"] || "").toUpperCase() === "TRUE" || (row["Reunião Marcada?"] || "").toUpperCase() === "SIM";

                return (
                    <div 
                        key={idx}
                        onClick={() => onOpenModal && onOpenModal(row)}
                        className="group glass-panel p-6 rounded-[2rem] border border-white/5 hover:border-primary/40 transition-all cursor-pointer flex flex-col md:flex-row md:items-center gap-6 relative overflow-hidden"
                    >
                        {/* Background Accent */}
                        <div className={`absolute top-0 left-0 w-1 h-full ${parseFloat(avg) >= 7 ? "bg-emerald-500" : parseFloat(avg) >= 4 ? "bg-amber-500" : "bg-rose-500"}`} />
                        
                        <div className="flex items-center gap-6 flex-1 min-w-0">
                            {/* Score Indicator */}
                            <div className={`w-20 h-20 rounded-2xl flex flex-col items-center justify-center border shrink-0 transition-transform group-hover:scale-105 ${parseFloat(avg) >= 7 ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" : parseFloat(avg) >= 4 ? "bg-amber-500/10 border-amber-500/20 text-amber-400" : "bg-rose-500/10 border-rose-500/20 text-rose-400"}`}>
                                <span className="text-2xl font-black">{avg || "?"}</span>
                                <span className="text-[10px] font-black uppercase tracking-tighter opacity-70">Nota</span>
                            </div>

                            <div className="flex-1 min-w-0 space-y-2">
                                <div className="flex items-center gap-4 flex-wrap">
                                    <span className="text-sm font-black text-white uppercase tracking-widest bg-white/5 px-3 py-1 rounded border border-white/5">
                                        {sdr}
                                    </span>
                                    <span className="flex items-center gap-2 text-xs text-slate-500 font-bold uppercase tracking-wider">
                                        <Calendar size={14} className="text-primary" /> {formatDate(row["Data"])}
                                    </span>
                                    {isScheduled && (
                                        <span className="flex items-center gap-1 px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-[9px] font-black uppercase tracking-widest rounded-md border border-emerald-500/20">
                                            <CheckCircle2 size={10} /> Agendado
                                        </span>
                                    )}
                                </div>
                                <h4 className="text-base text-slate-300 font-medium italic line-clamp-2 group-hover:text-white transition-colors leading-relaxed">
                                    "{preview}"
                                </h4>
                            </div>
                        </div>

                        <div className="flex items-center justify-between md:justify-end gap-6 shrink-0 border-t md:border-t-0 border-white/5 pt-4 md:pt-0">
                            <div className="flex flex-col items-end">
                                <p className="text-[9px] font-black text-slate-500 uppercase tracking-[0.2em]">Status</p>
                                <p className="text-xs font-bold text-slate-300">Concluído</p>
                            </div>
                            <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-slate-500 group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                                <ChevronRight size={18} />
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
