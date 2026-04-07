"use client";

import { useEffect, useState } from "react";
import SatisfactionChart from "@/components/SatisfactionChart";
import ServiceFeed from "@/components/ServiceFeed";
import { RefreshCcw, Search, Filter, X, CalendarRange, Phone, TrendingUp, ChevronDown, ChevronUp, Users, Eraser, User, Zap, Star, Clock, Lock, LogOut } from "lucide-react";

const USERS = [
    {
        id: "abv",
        name: "ABV",
        login: "ABV",
        password: "1234",
        sheetUrl: "https://docs.google.com/spreadsheets/d/1aVS5e02sINpxxpBTExq4w3fn5taMwc35asiv73mqwt0/edit?gid=182255734#gid=182255734"
    },
    {
        id: "admin",
        name: "Administrador",
        login: "admin",
        password: "admin",
        sheetUrl: "https://docs.google.com/spreadsheets/d/1BjPwrHBiGEs0xDYjDKfJen9ukTdyZx6lFjVmxc_DhfA/edit?gid=0#gid=0"
    }
];

const DEFAULT_SHEET_URL = "https://docs.google.com/spreadsheets/d/1BjPwrHBiGEs0xDYjDKfJen9ukTdyZx6lFjVmxc_DhfA/edit?gid=0#gid=0";
const SCORE_KEYS = ["Nota de Tempo de Resposta", "Nota de Cadência de Primeiro Contato"];

function normalizeText(value) {
    return String(value || "")
        .replace(/[_-]+/g, " ")
        .trim()
        .replace(/\s+/g, " ");
}

function getSdrLabel(value) {
    return normalizeText(value) || "Não informado";
}

function getSdrKey(value) {
    return getSdrLabel(value).toLocaleLowerCase("pt-BR");
}

function buildDateKey(year, month, day) {
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function toLocalDateKey(date) {
    return buildDateKey(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

function parseRowDateKey(value) {
    if (!value || typeof value !== "string") return null;
    const raw = value.trim();
    const localMatch = raw.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
    if (localMatch) return buildDateKey(Number(localMatch[3]), Number(localMatch[2]), Number(localMatch[1]));
    const isoDatePrefixMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s].*)/);
    if (isoDatePrefixMatch) return buildDateKey(Number(isoDatePrefixMatch[1]), Number(isoDatePrefixMatch[2]), Number(isoDatePrefixMatch[3]));
    const parsed = new Date(raw);
    return !Number.isNaN(parsed.getTime()) ? toLocalDateKey(parsed) : null;
}

function parseRowDate(value) {
    if (!value || typeof value !== "string") return null;
    const raw = value.trim();
    // Support DD/MM/YYYY with optional time HH:MM:SS
    const match = raw.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
    if (match) {
        const day = Number(match[1]);
        const month = Number(match[2]) - 1;
        const year = Number(match[3]);
        const hour = Number(match[4] || 0);
        const minute = Number(match[5] || 0);
        const second = Number(match[6] || 0);
        return new Date(year, month, day, hour, minute, second).getTime();
    }
    const isoParsed = new Date(raw);
    return !Number.isNaN(isoParsed.getTime()) ? isoParsed.getTime() : null;
}

function formatDateTime(value) {
    if (!value) return "—";
    const raw = String(value).trim();
    const match = raw.match(/^\[DateTime:\s*(.+)\]$/);
    const parsed = match && match[1] ? new Date(match[1]) : new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
        return parsed.toLocaleString("pt-BR", {
            day: "2-digit", month: "2-digit", year: "numeric",
            hour: "2-digit", minute: "2-digit"
        });
    }
    return raw;
}

function isMeetingScheduled(value) {
    const meeting = (value || "").toUpperCase();
    return meeting === "TRUE" || meeting === "SIM" || meeting === "YES";
}

export default function Home() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [lastUpdated, setLastUpdated] = useState(null);
    const [sheetUrl, setSheetUrl] = useState("");
    const [sheetInputValue, setSheetInputValue] = useState("");
    const [sheetModalOpen, setSheetModalOpen] = useState(false);

    // Auth State
    const [user, setUser] = useState(null);
    const [authChecking, setAuthChecking] = useState(true);

    // Filter State
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedSdrKey, setSelectedSdrKey] = useState("all");
    const [filtersOpen, setFiltersOpen] = useState(false);

    useEffect(() => {
        const savedUser = localStorage.getItem("policia_user");
        if (savedUser) {
            const userData = JSON.parse(savedUser);
            setUser(userData);
            setSheetUrl(userData.sheetUrl);
            setSheetInputValue(userData.sheetUrl);
        }
        setAuthChecking(false);
    }, []);

    const handleLogin = (login, password) => {
        const found = USERS.find(u => u.login === login && u.password === password);
        if (found) {
            localStorage.setItem("policia_user", JSON.stringify(found));
            setUser(found);
            setSheetUrl(found.sheetUrl);
            setSheetInputValue(found.sheetUrl);
            return true;
        }
        return false;
    };

    const handleLogout = () => {
        localStorage.removeItem("policia_user");
        setUser(null);
        setSheetUrl("");
        setData([]);
    };

    const fetchData = async (url) => {
        const targetUrl = url || sheetUrl;
        if (!targetUrl) return;
        setLoading(true);
        try {
            const res = await fetch(`/api/sheets?url=${encodeURIComponent(targetUrl)}`);
            const jsonData = await res.json();
            if (!jsonData.error) {
                let parsedData = (Array.isArray(jsonData.data) ? jsonData.data : []).map((row, index) => {
                    const relatorio = row["Relatorio"] || "";
                    const matchTR = relatorio.match(/Nota de Tempo de Resposta:\s*([\d.]+)/i);
                    const matchCPC = relatorio.match(/Nota de Cadência de Primeiro Contato:\s*([\d.]+)/i);
                    return {
                        ...row,
                        "SDR / Pré-venda": row["Cliente"],
                        "Data": row["Data da ultima atualização"],
                        "Nota de Tempo de Resposta": matchTR ? parseFloat(matchTR[1]) : null,
                        "Nota de Cadência de Primeiro Contato": matchCPC ? parseFloat(matchCPC[1]) : null,
                        "originalIndex": index
                    };
                });
                setData(parsedData);
                setLastUpdated(new Date());
            }
        } catch (error) {
            console.error("Failed to fetch data", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!sheetUrl || !user) return;
        fetchData(sheetUrl);
        const interval = setInterval(() => fetchData(sheetUrl), 30000);
        return () => clearInterval(interval);
    }, [sheetUrl, user]);

    const filteredData = data.filter(item => {
        const relatorio = (item["Relatorio"] || "").toLowerCase();
        const sdrKey = getSdrKey(item["SDR / Pré-venda"]);
        const rowDateKey = parseRowDateKey(item["Data"]);
        const todayDateKey = toLocalDateKey(new Date());

        const matchesSearch = relatorio.includes(searchTerm.toLowerCase()) || sdrKey.includes(searchTerm.toLowerCase());

        // If specific SDR selected, show all their records
        if (selectedSdrKey !== "all") {
            return matchesSearch && (sdrKey === selectedSdrKey);
        }

        // If Geral View, we will handle grouping after this basic search filter
        return matchesSearch;
    }).sort((a, b) => {
        // Use the spreadsheet index as primary tie-breaker (bottom-to-top)
        const indexDiff = (b.originalIndex || 0) - (a.originalIndex || 0);
        if (indexDiff !== 0) return indexDiff;

        // Fallback to date sort if indices are missing or equal
        const dateA = parseRowDate(a["Data"]);
        const dateB = parseRowDate(b["Data"]);
        if (dateA === null) return 1;
        if (dateB === null) return -1;
        return dateB - dateA;
    });

    const displayData = selectedSdrKey === "all"
        ? Object.values(filteredData.reduce((acc, item) => {
            const key = getSdrKey(item["SDR / Pré-venda"]);
            if (!acc[key]) acc[key] = item;
            return acc;
        }, {}))
        : filteredData;

    const sdrs = Object.values(data.reduce((acc, item) => {
        const label = getSdrLabel(item["SDR / Pré-venda"]);
        const key = getSdrKey(item["SDR / Pré-venda"]);
        if (!acc[key]) acc[key] = { key, label };
        return acc;
    }, {})).sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));

    const totalCalls = displayData.length;
    let scoreSum = 0; let scoreCount = 0;
    displayData.forEach((row) => {
        SCORE_KEYS.forEach((key) => {
            const value = parseFloat(row[key]);
            if (!Number.isNaN(value)) { scoreSum += value; scoreCount += 1; }
        });
    });
    const avgScore = scoreCount > 0 ? (scoreSum / scoreCount).toFixed(1) : "0.0";

    const [modalOpen, setModalOpen] = useState(false);
    const [modalRow, setModalRow] = useState(null);
    const openModal = (row) => { setModalRow(row); setModalOpen(true); };

    function handleLoadSheet() {
        if (!sheetInputValue.trim()) return;
        setSheetUrl(sheetInputValue.trim());
        fetchData(sheetInputValue.trim());
        setSheetModalOpen(false);
    }

    if (authChecking) return null;

    if (!user) {
        return <LoginForm onLogin={handleLogin} />;
    }

    return (
        <div className="min-h-screen bg-[#020617] text-slate-200">
            {/* Nav Header */}
            <nav className="fixed top-0 left-0 right-0 z-50 bg-black/40 backdrop-blur-3xl border-b border-white/5 py-5">
                <div className="max-w-[1700px] mx-auto px-8 flex items-center justify-between">
                    <div className="flex items-center gap-12">
                        <div className="flex flex-col">
                            <h1 className="text-2xl font-black text-white tracking-widest uppercase mb-0.5">Polic.IA</h1>
                            <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em]">AEG MEDIA</p>
                        </div>
                        <div className="hidden lg:flex items-center gap-3 bg-white/5 px-4 py-2 rounded-xl border border-white/5">
                            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            <span className="text-[10px] font-black text-white uppercase tracking-widest">{user.name}</span>
                        </div>
                    </div>

                    <div className="flex items-center gap-6">
                        <div className="flex items-center gap-3">
                            <button onClick={() => setSheetModalOpen(true)} className="p-3.5 bg-white/5 hover:bg-white/10 rounded-2xl border border-white/10 transition-all text-slate-300" title="Configurações de Dados">
                                <CalendarRange size={20} />
                            </button>
                            <button onClick={() => fetchData(sheetUrl)} disabled={loading} className="p-3.5 bg-primary/10 hover:bg-primary/20 text-primary rounded-2xl border border-primary/30 transition-all shadow-lg hover:shadow-primary/10">
                                <RefreshCcw size={20} className={loading ? "animate-spin" : ""} />
                            </button>
                            <button onClick={handleLogout} className="p-3.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 rounded-2xl border border-rose-500/20 transition-all ml-4" title="Sair do Sistema">
                                <LogOut size={20} />
                            </button>
                        </div>
                    </div>
                </div>
            </nav>

            <main className="max-w-[1700px] mx-auto px-8 pt-32 pb-16 space-y-12 reveal-rise">

                {/* Hero Dashboard Section */}
                <section className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                    <div className="lg:col-span-2 flex flex-col justify-center space-y-4">
                        <div className="flex items-center gap-3">
                            <span className="w-8 h-[2px] bg-primary"></span>
                            <p className="text-primary font-black text-xs uppercase tracking-[0.4em]">Visão Geral de Atividades</p>
                        </div>
                        <h2 className="text-5xl lg:text-7xl font-black text-white leading-tight">
                            Status do <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-cyan-400">Atendimento</span>
                        </h2>
                        <div className="flex items-center gap-4 text-xs font-bold text-slate-500 bg-white/5 w-fit px-4 py-2 rounded-xl border border-white/5 uppercase tracking-widest">
                            <CalendarRange size={14} className="text-primary" /> {new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })}
                        </div>
                    </div>

                    <div className="group glass-panel p-8 rounded-[2.5rem] border border-white/5 flex flex-col justify-between hover:border-primary/30 transition-all duration-500 relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 blur-3xl group-hover:bg-primary/20 transition-all" />
                        <p className="text-slate-500 text-sm font-black uppercase tracking-widest relative z-10">Relatórios Gerados</p>
                        <div className="flex items-end justify-between mt-8 relative z-10">
                            <span className="text-7xl font-black text-white">{totalCalls}</span>
                            <div className="p-4 rounded-2xl bg-primary/10 text-primary border border-primary/20 group-hover:scale-110 transition-transform"><Phone size={32} /></div>
                        </div>
                    </div>

                    <div className="group glass-panel p-8 rounded-[2.5rem] border border-white/5 flex flex-col justify-between hover:border-emerald-500/30 transition-all duration-500 relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full -mr-16 -mt-16 blur-3xl group-hover:bg-emerald-500/20 transition-all" />
                        <p className="text-slate-500 text-sm font-black uppercase tracking-widest relative z-10">Qualidade Geral</p>
                        <div className="flex items-end justify-between mt-8 relative z-10">
                            <span className="text-7xl font-black text-white">{avgScore}</span>
                            <div className="p-4 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 group-hover:scale-110 transition-transform"><Star size={32} /></div>
                        </div>
                    </div>
                </section>

                {/* SDR Selection Grid Horizontal */}
                <section className="space-y-6">
                    <div className="flex items-center justify-between">
                        <h3 className="text-xs font-black text-slate-500 uppercase tracking-[0.3em] flex items-center gap-3">
                            <Users size={16} className="text-primary" /> Seleção de Atendente
                        </h3>
                        {selectedSdrKey !== "all" && (
                            <button onClick={() => setSelectedSdrKey("all")} className="text-[10px] font-black text-primary hover:text-white uppercase tracking-widest transition-all flex items-center gap-2 group">
                                <Eraser size={14} className="group-hover:rotate-12 transition-transform" /> Mostrar Todos
                            </button>
                        )}
                    </div>
                    <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar">
                        <button
                            onClick={() => setSelectedSdrKey("all")}
                            className={`flex-shrink-0 px-8 py-6 rounded-[2rem] border transition-all duration-300 flex flex-col items-center gap-3 min-w-[160px] ${selectedSdrKey === "all" ? "bg-primary border-primary shadow-2xl shadow-primary/30 scale-105" : "bg-card/40 border-white/5 hover:bg-white/10"}`}
                        >
                            <div className={`p-4 rounded-2xl ${selectedSdrKey === "all" ? "bg-white/20 text-white" : "bg-primary/10 text-primary"}`}>
                                <Users size={28} />
                            </div>
                            <div className="text-center">
                                <span className={`block text-[13px] font-black uppercase tracking-widest ${selectedSdrKey === "all" ? "text-white" : "text-slate-400"}`}>Geral</span>
                                <span className={`text-xs font-bold ${selectedSdrKey === "all" ? "text-white/70" : "text-slate-600"}`}>Equipe</span>
                            </div>
                        </button>
                        {sdrs.map((sdr) => {
                            const isActive = selectedSdrKey === sdr.key;
                            const todayCount = data.filter(item => getSdrKey(item["SDR / Pré-venda"]) === sdr.key && parseRowDateKey(item["Data"]) === toLocalDateKey(new Date())).length;
                            return (
                                <button
                                    key={sdr.key}
                                    onClick={() => setSelectedSdrKey(sdr.key)}
                                    className={`flex-shrink-0 px-8 py-6 rounded-[2rem] border transition-all duration-300 flex flex-col items-center gap-3 min-w-[160px] ${isActive ? "bg-primary border-primary shadow-2xl shadow-primary/30 scale-105" : "bg-card/40 border-white/5 hover:bg-white/10"}`}
                                >
                                    <div className={`p-4 rounded-2xl transition-all ${isActive ? "bg-white/20 text-white" : "bg-white/5 text-slate-500 group-hover:text-primary"}`}>
                                        <User size={28} />
                                    </div>
                                    <div className="text-center w-full">
                                        <span className={`block text-[13px] font-black uppercase tracking-widest truncate ${isActive ? "text-white" : "text-slate-100"}`} title={sdr.label}>
                                            {sdr.label.split(" ")[0]}
                                        </span>
                                        <span className={`text-xs font-bold ${isActive ? "text-white/70" : "text-slate-600"}`}>
                                            {todayCount} hoje
                                        </span>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </section>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 pt-8">
                    {/* Main Content: Reports Feed */}
                    <div className="lg:col-span-8 space-y-8">
                        <div className="flex items-center justify-between border-b border-white/5 pb-6">
                            <div className="flex items-end gap-4">
                                <h3 className="text-3xl font-black text-white uppercase tracking-tighter">Relatórios Diários</h3>
                                <div className="px-3 py-1 bg-white/5 border border-white/10 rounded-lg text-[10px] font-black text-slate-500 uppercase tracking-widest">
                                    {displayData.length} unidades
                                </div>
                            </div>
                            <div className="group relative w-72">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-primary transition-colors" />
                                <input
                                    type="text"
                                    placeholder="Pesquisar relatório..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full bg-white/5 border border-white/10 rounded-2xl py-3.5 pl-12 pr-6 text-xs text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:bg-white/10 transition-all"
                                />
                            </div>
                        </div>

                        {loading ? (
                            <div className="flex flex-col items-center justify-center py-32 gap-6 glass-panel rounded-[3rem]">
                                <div className="relative">
                                    <RefreshCcw size={48} className="animate-spin text-primary opacity-50" />
                                    <div className="absolute inset-0 animate-ping bg-primary/20 rounded-full"></div>
                                </div>
                                <p className="text-slate-500 font-black uppercase tracking-[0.4em] text-[10px]">Sincronizando Sistema</p>
                            </div>
                        ) : (
                            <ServiceFeed data={displayData} onOpenModal={openModal} />
                        )}
                    </div>

                    {/* Right Info Section */}
                    <div className="lg:col-span-4 space-y-10">
                        {/* Quality Analysis Card */}
                        <section className="glass-panel p-10 rounded-[3rem] border border-white/5 space-y-10 relative overflow-hidden group">
                            <div className="absolute top-0 right-0 w-48 h-48 bg-primary/5 rounded-full -mr-24 -mt-24 blur-3xl opacity-50 group-hover:opacity-100 transition-opacity" />

                            <div className="flex items-center justify-between relative z-10">
                                <div className="space-y-1">
                                    <h3 className="text-sm font-black text-white uppercase tracking-widest">Saúde do Atendimento</h3>
                                    <p className="text-[10px] font-medium text-slate-500 italic">Métricas de satisfação integradas</p>
                                </div>
                                <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-2xl border border-emerald-500/20"><TrendingUp size={20} /></div>
                            </div>

                            <div className="flex justify-center relative z-10 transform hover:scale-105 transition-transform duration-500">
                                <SatisfactionChart data={displayData} />
                            </div>

                            <div className="space-y-6 pt-6 relative z-10">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Insights do Sistema</span>
                                    <span className="w-12 h-[2px] bg-slate-800"></span>
                                </div>
                                <div className="space-y-4">
                                    <div className="flex items-start gap-4 p-5 bg-white/5 rounded-3xl border border-white/5 hover:border-primary/20 transition-all group/insight">
                                        <div className="p-2 bg-primary/10 text-primary rounded-xl shrink-0 group-hover/insight:scale-110 transition-transform"><Zap size={14} /></div>
                                        <p className="text-xs text-slate-400 leading-relaxed font-medium">A <span className="text-white">Velocidade de Resposta</span> aumentou significativamente nos últimos 30 min.</p>
                                    </div>
                                    <div className="flex items-start gap-4 p-5 bg-white/5 rounded-3xl border border-white/5 hover:border-primary/20 transition-all group/insight">
                                        <div className="p-2 bg-primary/10 text-primary rounded-xl shrink-0 group-hover/insight:scale-110 transition-transform"><Users size={14} /></div>
                                        <p className="text-xs text-slate-400 leading-relaxed font-medium">A distribuição de <span className="text-white">Scores Altos</span> está consistente em toda a equipe.</p>
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* Performance Footer Widget */}
                        <div className="p-10 bg-primary/10 border border-primary/20 rounded-[3rem] relative overflow-hidden group shadow-2xl shadow-primary/5">
                            <div className="absolute -right-12 -bottom-12 w-48 h-48 bg-primary/20 rounded-full blur-3xl group-hover:bg-primary/40 transition-all duration-700"></div>
                            <h4 className="text-[10px] font-black text-primary uppercase tracking-[0.4em] mb-4 relative z-10">Meta Diária de Qualidade</h4>
                            <div className="flex items-baseline gap-2 relative z-10">
                                <span className="text-5xl font-black text-white">92%</span>
                                <span className="text-primary text-[10px] font-black uppercase">+4.2%</span>
                            </div>
                            <div className="w-full h-2 bg-primary/20 rounded-full mt-6 relative z-10 overflow-hidden">
                                <div className="h-full bg-primary rounded-full w-[92%] shadow-[0_0_20px_rgba(6,182,212,0.6)]"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            {/* Modals */}
            {sheetModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/90 backdrop-blur-3xl overflow-y-auto">
                    <div className="glass-panel border-white/10 rounded-[3rem] max-w-xl w-full shadow-2xl relative reveal-rise">
                        <div className="flex justify-between items-center p-10 border-b border-white/5">
                            <div>
                                <h3 className="text-2xl font-black text-white uppercase tracking-widest mb-1">Configuração de Dados</h3>
                                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Integração com Google Sheets</p>
                            </div>
                            <button onClick={() => setSheetModalOpen(false)} className="text-slate-400 hover:text-white transition-all p-3 bg-white/5 rounded-2xl border border-white/10"> <X size={20} /> </button>
                        </div>
                        <div className="p-10 space-y-8">
                            <div className="space-y-3">
                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest pl-2">URL da Planilha</label>
                                <div className="relative">
                                    <div className="absolute left-5 top-1/2 -translate-y-1/2 text-primary opacity-50"><CalendarRange size={18} /></div>
                                    <input
                                        type="text"
                                        placeholder="Cola o link aqui..."
                                        value={sheetInputValue}
                                        onChange={(e) => setSheetInputValue(e.target.value)}
                                        onKeyDown={(e) => e.key === "Enter" && handleLoadSheet()}
                                        className="w-full px-14 py-5 bg-white/5 border border-white/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-primary/20 text-sm text-white placeholder-slate-600 transition-all"
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="p-10 border-t border-white/5 flex gap-4 bg-white/5 rounded-b-[3rem]">
                            <button onClick={() => setSheetModalOpen(false)} className="flex-1 py-5 bg-white/5 hover:bg-white/10 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border border-white/10">Cancelar</button>
                            <button onClick={handleLoadSheet} className="flex-1 py-5 bg-primary text-primary-foreground hover:shadow-2xl hover:shadow-primary/30 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all scale-105 active:scale-100">Sincronizar</button>
                        </div>
                    </div>
                </div>
            )}

            {modalOpen && modalRow && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/90 backdrop-blur-3xl">
                    <div className="glass-panel border-white/10 rounded-[4rem] max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl relative reveal-rise overflow-hidden">
                        <div className="flex justify-between items-start p-10 border-b border-white/5 shrink-0 relative z-10">
                            <div>
                                <h3 className="text-3xl font-black text-white uppercase tracking-tight mb-2">{normalizeText(modalRow["SDR / Pré-venda"] || "")}</h3>
                                <div className="flex items-center gap-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
                                    <span className="flex items-center gap-2 bg-white/5 px-3 py-1.5 rounded-lg border border-white/5"><User size={14} className="text-primary" /> {normalizeText(modalRow["Cliente"] || "")}</span>
                                    <span className="flex items-center gap-2 bg-white/5 px-3 py-1.5 rounded-lg border border-white/5"><Clock size={14} className="text-primary" /> {formatDateTime(modalRow["Data"])}</span>
                                </div>
                            </div>
                            <button onClick={() => setModalOpen(false)} className="p-3 bg-white/5 text-slate-400 hover:text-white rounded-2xl border border-white/10 transition-all shrink-0"> <X size={24} /> </button>
                        </div>

                        <div className="p-10 overflow-y-auto space-y-10 custom-scrollbar relative z-10">
                            <div className="grid grid-cols-2 gap-6">
                                <div className="bg-white/5 p-8 rounded-[2rem] border border-white/5 flex flex-col items-center justify-center space-y-1 group hover:border-primary/30 transition-all">
                                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Tempo de Resposta</p>
                                    <p className="text-4xl font-black text-primary group-hover:scale-110 transition-transform">{modalRow["Nota de Tempo de Resposta"] || "—"}</p>
                                </div>
                                <div className="bg-white/5 p-8 rounded-[2rem] border border-white/5 flex flex-col items-center justify-center space-y-1 group hover:border-primary/30 transition-all">
                                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Cadência Contato</p>
                                    <p className="text-4xl font-black text-primary group-hover:scale-110 transition-transform">{modalRow["Nota de Cadência de Primeiro Contato"] || "—"}</p>
                                </div>
                            </div>
                            <div className="space-y-4">
                                <h4 className="text-sm font-black text-primary uppercase tracking-[0.4em] pl-3 border-l-4 border-primary">Relatório IA de Atendimento</h4>
                                <div className="text-base text-slate-300 bg-card/60 backdrop-blur-md rounded-[2.5rem] p-10 whitespace-pre-wrap leading-relaxed shadow-inner border border-white/5 relative overflow-hidden group">
                                    <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full -mr-12 -mt-12 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity" />
                                    {modalRow["Relatorio"] || "Sem resumo analítico disponível."}
                                </div>
                            </div>
                        </div>

                        <div className="p-10 border-t border-white/5 flex justify-end bg-white/5 rounded-b-[4rem] shrink-0 relative z-10">
                            <button onClick={() => setModalOpen(false)} className="px-14 py-5 bg-primary text-primary-foreground text-[10px] font-black uppercase tracking-[0.4em] rounded-2xl transition-all hover:shadow-2xl hover:shadow-primary/30 active:scale-95">Finalizar Leitura</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function LoginForm({ onLogin }) {
    const [login, setLogin] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(false);
        // Add a small delay for "premium" feel
        setTimeout(() => {
            const success = onLogin(login, password);
            if (!success) {
                setError(true);
                setLoading(false);
            }
        }, 800);
    };

    return (
        <div className="min-h-screen bg-[#020617] flex items-center justify-center p-8 relative overflow-hidden bg-grid">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/10 rounded-full blur-[160px] animate-pulse" />

            <div className="w-full max-w-md space-y-10 relative z-10 reveal-rise">
                <div className="text-center space-y-4">
                    <div className="inline-flex p-5 rounded-3xl bg-primary/10 text-primary border border-primary/20 mb-4">
                        <Lock size={40} />
                    </div>
                    <h1 className="text-4xl font-black text-white tracking-tighter uppercase">Polic.IA <span className="text-primary">Smart</span></h1>
                    <p className="text-slate-500 font-bold uppercase tracking-[0.4em] text-[10px]">Acesso Restrito ao Dashboard</p>
                </div>

                <form onSubmit={handleSubmit} className="glass-panel p-10 rounded-[3rem] border border-white/10 space-y-8 shadow-2xl">
                    <div className="space-y-6">
                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest pl-2">Login da Operação</label>
                            <div className="relative group">
                                <User className="absolute left-6 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-primary transition-colors" />
                                <input
                                    type="text"
                                    required
                                    value={login}
                                    onChange={(e) => setLogin(e.target.value)}
                                    placeholder="Digite seu login"
                                    className="w-full bg-white/5 border border-white/10 rounded-2xl py-6 pl-14 pr-6 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:bg-white/10 transition-all font-bold"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest pl-2">Senha de Acesso</label>
                            <div className="relative group">
                                <Lock className="absolute left-6 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-primary transition-colors" />
                                <input
                                    type="password"
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Digite sua senha"
                                    className="w-full bg-white/5 border border-white/10 rounded-2xl py-6 pl-14 pr-6 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:bg-white/10 transition-all font-bold"
                                />
                            </div>
                        </div>
                    </div>

                    {error && (
                        <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-rose-500 text-xs font-bold text-center animate-shake">
                            Login ou senha incorretos para esta operação.
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-primary hover:bg-cyan-400 text-primary-foreground font-black uppercase tracking-[0.2em] py-6 rounded-2xl text-[11px] transition-all shadow-xl shadow-primary/20 hover:scale-[1.02] flex items-center justify-center gap-3 disabled:opacity-50"
                    >
                        {loading ? (
                            <RefreshCcw size={20} className="animate-spin" />
                        ) : (
                            <>Entrar no Sistema <Zap size={18} /></>
                        )}
                    </button>
                </form>

                <div className="text-center">
                    <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">Polic.IA Intelligence System &copy; 2026</p>
                </div>
            </div>
        </div>
    );
}
