import React, { useState, useEffect } from "react";
import {
  Shield, ShieldAlert, Activity, Upload, Zap, LogOut, Search,
  BarChart3, Lock, Eye, AlertTriangle, Cpu, Radio, Sparkles, X,
  SlidersHorizontal, FileSpreadsheet, ChevronRight, Wifi, Ban,
  Trash2, Plus, CheckCircle2, Flame
} from "lucide-react";
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from "recharts";

const API_BASE = "http://127.0.0.1:8000/api";
const PIE_COLORS = ["#10b981", "#f43f5e", "#f59e0b", "#a855f7"];

const SEV_BADGE = {
  Critical: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  High: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  Medium: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  Low: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
};

const HERO_GLOW = {
  Critical: "from-rose-600/25 via-rose-950/20 to-[#09090b]",
  High: "from-amber-600/25 via-amber-950/20 to-[#09090b]",
  Medium: "from-yellow-500/20 via-zinc-900/40 to-[#09090b]",
  Low: "from-emerald-600/20 via-teal-950/20 to-[#09090b]",
};

export default function App() {
  const [user, setUser] = useState(null);
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("admin123");
  const [loginError, setLoginError] = useState("");

  const [activeTab, setActiveTab] = useState("overview");
  const [stats, setStats] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [filterType, setFilterType] = useState("All");
  const [filterSeverity, setFilterSeverity] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);

  // Live Laptop Network Monitor state
  const [liveMonitorOn, setLiveMonitorOn] = useState(false);

  // Firewall Manual Block state
  const [newBlockIp, setNewBlockIp] = useState("");
  const [newBlockReason, setNewBlockReason] = useState("Suspicious external traffic");

  // Interactive "What-If" AI Sandbox state
  const [sandbox, setSandbox] = useState({
    protocol: 6,
    dst_port: 443,
    duration: 10.0,
    packet_count: 50,
    byte_count: 35000,
    failed_logins: 0,
  });
  const [sandboxResult, setSandboxResult] = useState(null);

  const fetchData = async () => {
    try {
      const [dashRes, metRes] = await Promise.all([
        fetch(`${API_BASE}/dashboard`),
        fetch(`${API_BASE}/metrics`),
      ]);
      setStats(await dashRes.json());
      setMetrics(await metRes.json());
    } catch (err) {
      console.error("Failed to fetch data:", err);
    }
  };

  useEffect(() => {
    if (user) fetchData();
  }, [user]);

  // Live Laptop Traffic Auto-Stream Effect
  useEffect(() => {
    if (!user || !liveMonitorOn) return;
    let active = true;
    const scanOnce = async () => {
      try {
        await fetch(`${API_BASE}/live-capture`, { method: "POST" });
        if (active) await fetchData();
      } catch (e) {
        console.error(e);
      }
    };
    scanOnce();
    const timer = setInterval(scanOnce, 2500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user, liveMonitorOn]);

  // Live What-If Sandbox Prediction Effect
  useEffect(() => {
    if (!user || activeTab !== "sandbox") return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE}/sandbox-predict`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(sandbox),
        });
        setSandboxResult(await res.json());
      } catch (e) {
        console.error(e);
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [user, activeTab, sandbox]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    try {
      const res = await fetch(`${API_BASE}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) throw new Error("Invalid username or password");
      const data = await res.json();
      setUser(data.user);
    } catch (err) {
      setLoginError(err.message);
    }
  };

  const handleSimulate = async (type) => {
    setLoading(true);
    try {
      await fetch(`${API_BASE}/simulate/${type}`, { method: "POST" });
      await fetchData();
    } finally {
      setLoading(false);
    }
  };

  const handleSingleLiveCapture = async () => {
    setLoading(true);
    try {
      await fetch(`${API_BASE}/live-capture`, { method: "POST" });
      await fetchData();
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      await fetch(`${API_BASE}/upload-csv`, { method: "POST", body: formData });
      await fetchData();
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  };

  const handleStatusChange = async (id, status) => {
    await fetch(`${API_BASE}/alerts/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (selectedAlert && selectedAlert.id === id) {
      setSelectedAlert({ ...selectedAlert, status });
    }
    fetchData();
  };

  const handleBlockIp = async (ip, reason = "Blocked by Analyst from Alert Modal") => {
    if (!ip) return;
    await fetch(`${API_BASE}/firewall/block`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ip, reason }),
    });
    await fetchData();
  };

  const handleUnblockIp = async (ip) => {
    await fetch(`${API_BASE}/firewall/unblock/${encodeURIComponent(ip)}`, { method: "DELETE" });
    await fetchData();
  };

  const handleToggleAutoBlock = async () => {
    const next = !(stats?.auto_block_enabled ?? true);
    await fetch(`${API_BASE}/firewall/auto-block`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: next }),
    });
    await fetchData();
  };

  const handleLogSandboxToAlerts = async () => {
    setLoading(true);
    try {
      await fetch(`${API_BASE}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...sandbox, src_ip: "10.0.0.99" }),
      });
      await fetchData();
      setActiveTab("threats");
    } finally {
      setLoading(false);
    }
  };

  // ==================== LOGIN SCREEN ====================
  if (!user) {
    return (
      <div className="min-h-screen bg-[#09090b] relative flex items-center justify-center p-6 overflow-hidden">
        <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[700px] h-[420px] rounded-full bg-gradient-to-b from-white/[0.08] via-emerald-500/[0.05] to-transparent blur-3xl" />
        <div className="relative w-full max-w-md bg-zinc-950/80 backdrop-blur-2xl border border-white/10 rounded-3xl p-8 shadow-2xl animate-fade-up">
          <div className="flex items-center gap-3.5 mb-8">
            <div className="w-11 h-11 rounded-2xl bg-white text-black flex items-center justify-center shadow-lg shadow-white/10">
              <Shield className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">Sentinel AI</h1>
              <p className="text-xs text-zinc-400">Dual-AI Network Intrusion Detection</p>
            </div>
          </div>

          <div className="mb-6">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-medium text-zinc-300 uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              SOC Analyst Portal
            </span>
            <h2 className="text-2xl font-extrabold tracking-tight text-white mt-3">Welcome back</h2>
            <p className="text-sm text-zinc-400 mt-1">Sign in to monitor live Dual-AI threat intelligence.</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="text-xs font-medium text-zinc-400 block mb-1.5">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-white/40 transition"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-zinc-400 block mb-1.5">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-white/40 transition"
              />
            </div>
            {loginError && (
              <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3.5 py-2.5">
                {loginError}
              </div>
            )}
            <button
              type="submit"
              className="w-full mt-2 bg-white hover:bg-zinc-200 text-black font-semibold py-3 rounded-full transition flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" /> Sign In to Sentinel AI
            </button>
            <p className="text-center text-xs text-zinc-500 pt-1">
              Credentials: <span className="font-mono text-zinc-400">admin</span> / <span className="font-mono text-zinc-400">admin123</span>
            </p>
          </form>
        </div>
      </div>
    );
  }

  // ==================== DERIVED DATA ====================
  const alerts = stats?.recent_alerts || [];
  const latestAlert = alerts[0] || null;
  const heroSev = latestAlert?.severity || "Low";

  const filteredAlerts = alerts.filter((a) => {
    const matchType = filterType === "All" || a.prediction === filterType;
    const matchSev = filterSeverity === "All" || a.severity === filterSeverity;
    const q = searchQuery.trim().toLowerCase();
    const matchSearch =
      !q ||
      a.src_ip.toLowerCase().includes(q) ||
      a.prediction.toLowerCase().includes(q) ||
      String(a.dst_port).includes(q) ||
      a.protocol.toLowerCase().includes(q) ||
      (a.source_type || "").toLowerCase().includes(q);
    return matchType && matchSev && matchSearch;
  });

  const featureChartData = metrics
    ? Object.entries(metrics.feature_importance)
        .map(([name, value]) => ({ name, value: +(value * 100).toFixed(1) }))
        .sort((a, b) => b.value - a.value)
    : [];

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 pb-16">
      {/* ==================== FLOATING NAVBAR ==================== */}
      {/* ==================== TOP HEADER ==================== */}
      <header className="sticky top-0 z-30 bg-[#09090b]/80 backdrop-blur-xl border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-6 lg:pl-24 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center shadow">
              <Shield className="w-4 h-4 stroke-[2.5]" />
            </div>
            <span className="font-bold text-base tracking-tight text-white">Sentinel AI</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setLiveMonitorOn((v) => !v)}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-semibold transition ${
                liveMonitorOn
                  ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                  : "bg-white/[0.04] border-white/[0.08] text-zinc-300 hover:bg-white/10"
              }`}
              title="Toggle Live Laptop Network Interface Monitoring"
            >
              <Wifi className={`w-3.5 h-3.5 ${liveMonitorOn ? "text-emerald-400 animate-pulse" : "text-zinc-400"}`} />
              <span className="hidden sm:inline">{liveMonitorOn ? "Live NIC: ON" : "Live NIC: OFF"}</span>
            </button>
            <button
              onClick={() => setUser(null)}
              className="w-9 h-9 rounded-full bg-white/[0.04] hover:bg-white/10 border border-white/[0.08] flex items-center justify-center text-zinc-400 hover:text-white transition"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>
      {/* ==================== LEFT-CENTER VERTICAL DOCK ==================== */}
      <aside className="fixed left-4 top-1/2 -translate-y-1/2 z-40 flex flex-col items-center gap-2 bg-[#111114]/90 backdrop-blur-xl border border-white/10 p-2 rounded-full shadow-2xl">
        {[
          { id: "overview", label: "Overview", icon: Activity },
          { id: "threats", label: "Threat Feed", icon: ShieldAlert },
          { id: "sandbox", label: "AI Sandbox", icon: SlidersHorizontal },
          { id: "firewall", label: "Firewall", icon: Ban, badge: stats?.blocked_count ?? 0 },
          { id: "evaluation", label: "Model AI", icon: BarChart3 },
        ].map(({ id, label, icon: Icon, badge }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`group relative w-11 h-11 rounded-full flex items-center justify-center transition-all ${
                active
                  ? "bg-white text-black shadow-lg shadow-white/15 scale-105"
                  : "text-zinc-400 hover:text-white hover:bg-white/10"
              }`}
            >
              <Icon className="w-4 h-4" />

              {/* Blocked IP Count Badge */}
              {badge > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {badge}
                </span>
              )}

              {/* Hover Tooltip Pill */}
              <span className="pointer-events-none absolute left-14 px-3 py-1.5 rounded-full bg-zinc-900 border border-white/15 text-xs font-semibold text-white whitespace-nowrap opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all shadow-xl">
                {label}
              </span>
            </button>
          );
        })}
      </aside>

      <main className="max-w-7xl mx-auto px-6 pl-24 pt-6 space-y-8 animate-fade-up">
        {/* ==================== TAB 1: OVERVIEW ==================== */}
        {activeTab === "overview" && (
          <>
            {/* CINEMATIC HERO SPOTLIGHT */}
            <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#111114] p-8 md:p-10 shadow-2xl">
              <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${HERO_GLOW[heroSev]} opacity-90`} />
              <div
                className="pointer-events-none absolute inset-0 opacity-[0.04]"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
                  backgroundSize: "36px 36px",
                }}
              />

              <div className="relative z-10 max-w-4xl space-y-5">
                <div className="inline-flex flex-wrap items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/50 border border-white/10 backdrop-blur-md text-[11px] font-semibold tracking-wider uppercase text-zinc-300">
                  <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                  <span>Dual-AI Threat Spotlight</span>
                  <span className="text-zinc-600">•</span>
                  <span>Random Forest + Isolation Forest</span>
                  <span className="text-zinc-600">•</span>
                  <span className="text-amber-400">★ {metrics?.accuracy ?? 100}% Accuracy</span>
                </div>

                <div>
                  <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.08]">
                    {latestAlert
                      ? latestAlert.prediction === "Normal" && latestAlert.is_zero_day
                        ? "Zero-Day Anomaly"
                        : latestAlert.prediction === "Normal"
                        ? "Network Nominal"
                        : `${latestAlert.prediction} Detected`
                      : "Dual-AI Intrusion Shield"}
                  </h1>

                  <div className="flex flex-wrap items-center gap-2 mt-4">
                    {latestAlert ? (
                      <>
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${SEV_BADGE[latestAlert.severity]}`}>
                          {latestAlert.severity} Severity
                        </span>
                        <span className="px-3 py-1 rounded-full text-xs font-mono bg-white/[0.06] border border-white/10 text-zinc-200">
                          {latestAlert.src_ip}
                        </span>
                        <span className="px-3 py-1 rounded-full text-xs font-mono bg-white/[0.06] border border-white/10 text-zinc-300">
                          {latestAlert.protocol} : {latestAlert.dst_port}
                        </span>
                        <span className="px-3 py-1 rounded-full text-xs bg-white/[0.06] border border-white/10 text-cyan-300 font-medium">
                          {latestAlert.source_type || "Simulator"}
                        </span>
                        <span className="text-xs text-zinc-400 ml-1">
                          {latestAlert.timestamp}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="px-3 py-1 rounded-full text-xs bg-white/[0.06] border border-white/10 text-zinc-200">Live Laptop NIC Monitor</span>
                        <span className="px-3 py-1 rounded-full text-xs bg-white/[0.06] border border-white/10 text-zinc-200">Zero-Day Anomaly AI</span>
                        <span className="px-3 py-1 rounded-full text-xs bg-white/[0.06] border border-white/10 text-zinc-200">Auto-Firewall SOAR</span>
                      </>
                    )}
                  </div>
                </div>

                <p className="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-2xl">
                  {latestAlert
                    ? latestAlert.explanation
                    : "Real-time Dual-AI network security monitoring. Combines a supervised Random Forest classifier with an unsupervised Isolation Forest zero-day detector, live laptop NIC capture, and automated IP blocking."}
                </p>

                {/* Telemetry Badges */}
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/50 border border-white/10 text-xs">
                    <span className="px-1.5 py-0.5 rounded bg-amber-400 text-black font-extrabold text-[10px]">FLOWS</span>
                    <span className="font-bold text-white">{stats?.total_analyzed ?? 0}</span>
                  </div>
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/50 border border-white/10 text-xs">
                    <span className="w-2 h-2 rounded-full bg-rose-500" />
                    <span className="text-zinc-300">Malicious</span>
                    <span className="font-bold text-white">{stats?.malicious_count ?? 0}</span>
                  </div>
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/50 border border-white/10 text-xs">
                    <Flame className="w-3.5 h-3.5 text-purple-400" />
                    <span className="text-zinc-300">Zero-Day Flags</span>
                    <span className="font-bold text-white">{stats?.zero_day_count ?? 0}</span>
                  </div>
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/50 border border-white/10 text-xs">
                    <Ban className="w-3.5 h-3.5 text-rose-400" />
                    <span className="text-zinc-300">Blocked IPs</span>
                    <span className="font-bold text-white">{stats?.blocked_count ?? 0}</span>
                  </div>
                  {latestAlert && (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/50 border border-white/10 text-xs">
                      <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                      <span className="text-zinc-300">Anomaly Risk</span>
                      <span className="font-bold text-white">{latestAlert.anomaly_score ?? 0}%</span>
                    </div>
                  )}
                </div>

                {/* Action Pills */}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    disabled={loading}
                    onClick={handleSingleLiveCapture}
                    className="px-6 py-2.5 rounded-full bg-white hover:bg-zinc-200 text-black text-sm font-bold transition flex items-center gap-2 shadow-lg shadow-white/10"
                  >
                    <Wifi className="w-4 h-4" /> {loading ? "Scanning..." : "Scan Live Laptop Traffic"}
                  </button>

                  <button
                    onClick={() => setActiveTab("sandbox")}
                    className="px-5 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 backdrop-blur-md text-white text-sm font-semibold transition flex items-center gap-2"
                  >
                    <SlidersHorizontal className="w-4 h-4" /> Open What-If AI Sandbox
                  </button>

                  <label className="cursor-pointer px-5 py-2.5 rounded-full bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-zinc-200 text-sm font-semibold transition flex items-center gap-2">
                    <Upload className="w-4 h-4" /> Upload CSV
                    <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
              </div>
            </section>

            {/* SIMULATOR DOCK */}
            <section className="rounded-2xl bg-[#111114] border border-white/[0.08] p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400 flex items-center gap-2">
                  <Zap className="w-3.5 h-3.5 text-amber-400" /> Quick Attack Simulator
                </p>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Test supervised classification, Isolation Forest anomaly scoring, and auto-blocking on demand.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button disabled={loading} onClick={() => handleSimulate("normal")} className="px-4 py-2 rounded-full text-xs font-semibold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/25 transition">+ Normal Flow</button>
                <button disabled={loading} onClick={() => handleSimulate("dos")} className="px-4 py-2 rounded-full text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25 transition">+ DoS / DDoS</button>
                <button disabled={loading} onClick={() => handleSimulate("portscan")} className="px-4 py-2 rounded-full text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/25 transition">+ Port Scan</button>
                <button disabled={loading} onClick={() => handleSimulate("bruteforce")} className="px-4 py-2 rounded-full text-xs font-semibold bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/25 transition">+ Brute Force</button>
              </div>
            </section>

            {/* CHARTS GRID */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-3xl bg-[#111114] border border-white/[0.08] p-6">
                <h2 className="text-sm font-bold text-white">Attack Class Distribution</h2>
                <p className="text-xs text-zinc-500 mb-4">Proportion of normal vs malicious flows</p>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={stats?.attack_distribution || []} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={60} outerRadius={92} paddingAngle={3} stroke="none">
                        {(stats?.attack_distribution || []).map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ backgroundColor: "#18181b", borderColor: "rgba(255,255,255,0.1)", borderRadius: "12px", fontSize: "12px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap justify-center gap-4 mt-2">
                  {(stats?.attack_distribution || []).map((item, i) => (
                    <div key={item.name} className="flex items-center gap-1.5 text-xs text-zinc-300">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                      <span>{item.name}</span>
                      <span className="text-zinc-500 font-mono">({item.value})</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl bg-[#111114] border border-white/[0.08] p-6">
                <h2 className="text-sm font-bold text-white">Threat Severity Breakdown</h2>
                <p className="text-xs text-zinc-500 mb-4">Automated 4-tier prioritization</p>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats?.severity_distribution || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                      <XAxis dataKey="name" stroke="#71717a" fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis stroke="#71717a" fontSize={12} tickLine={false} axisLine={false} />
                      <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} contentStyle={{ backgroundColor: "#18181b", borderColor: "rgba(255,255,255,0.1)", borderRadius: "12px", fontSize: "12px" }} />
                      <Bar dataKey="value" fill="#f4f4f5" radius={[8, 8, 0, 0]} maxBarSize={48} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </section>

            {/* RECENT ALERTS */}
            <section className="rounded-3xl bg-[#111114] border border-white/[0.08] overflow-hidden">
              <div className="p-6 border-b border-white/[0.06] flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-white">Recent Detections</h2>
                  <p className="text-xs text-zinc-500">Click any event for Dual-AI explainability & one-click IP blocking</p>
                </div>
                <button onClick={() => setActiveTab("threats")} className="text-xs font-semibold text-zinc-300 hover:text-white flex items-center gap-1 transition">
                  View Full Feed <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <AlertsTable rows={alerts.slice(0, 8)} onInspect={setSelectedAlert} />
            </section>
          </>
        )}

        {/* ==================== TAB 2: THREAT FEED ==================== */}
        {activeTab === "threats" && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-white">Live Threat Feed</h1>
                <p className="text-sm text-zinc-400 mt-1">Search, filter, and triage all flows from Live NIC, Simulator, and CSV batches.</p>
              </div>
              <label className="cursor-pointer px-5 py-2.5 rounded-full bg-white hover:bg-zinc-200 text-black text-xs font-bold transition flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4" />
                {loading ? "Scanning CSV..." : "Batch Upload CSV"}
                <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>

            <div className="rounded-2xl bg-[#111114] border border-white/[0.08] p-4 flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search IP, class, port, protocol, or source (Live Laptop NIC)..."
                  className="w-full bg-white/[0.04] border border-white/10 rounded-full pl-10 pr-4 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/30"
                />
              </div>
              <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="bg-zinc-900 border border-white/10 text-xs text-zinc-200 rounded-full px-4 py-2">
                <option value="All">All Classes</option>
                <option value="Normal">Normal</option>
                <option value="DoS/DDoS">DoS/DDoS</option>
                <option value="Port Scan">Port Scan</option>
                <option value="Brute Force">Brute Force</option>
              </select>
              <select value={filterSeverity} onChange={(e) => setFilterSeverity(e.target.value)} className="bg-zinc-900 border border-white/10 text-xs text-zinc-200 rounded-full px-4 py-2">
                <option value="All">All Severities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>

            <div className="rounded-3xl bg-[#111114] border border-white/[0.08] overflow-hidden">
              <AlertsTable rows={filteredAlerts} onInspect={setSelectedAlert} />
            </div>
          </section>
        )}

        {/* ==================== TAB 3: INTERACTIVE WHAT-IF AI SANDBOX ==================== */}
        {activeTab === "sandbox" && (
          <section className="space-y-6">
            <div>
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-semibold text-zinc-300 uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> Live Real-Time ML Inference Lab
              </span>
              <h1 className="text-3xl font-extrabold tracking-tight text-white mt-3">
                Interactive "What-If" AI Sandbox
              </h1>
              <p className="text-sm text-zinc-400 mt-1">
                Drag any network parameter below and watch both AI models re-classify the flow instantaneously.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Sliders */}
              <div className="lg:col-span-7 rounded-3xl bg-[#111114] border border-white/[0.08] p-7 space-y-6">
                <div className="flex flex-wrap gap-2 pb-2 border-b border-white/[0.06]">
                  <span className="text-xs text-zinc-500 mr-1 self-center">Quick Presets:</span>
                  <button onClick={() => setSandbox({ protocol: 6, dst_port: 443, duration: 15, packet_count: 40, byte_count: 30000, failed_logins: 0 })} className="px-3 py-1 rounded-full text-xs bg-white/[0.06] hover:bg-white/15 text-zinc-200">Normal HTTPS</button>
                  <button onClick={() => setSandbox({ protocol: 6, dst_port: 80, duration: 0.2, packet_count: 5500, byte_count: 3500000, failed_logins: 0 })} className="px-3 py-1 rounded-full text-xs bg-rose-500/15 hover:bg-rose-500/25 text-rose-300">DoS Flood</button>
                  <button onClick={() => setSandbox({ protocol: 6, dst_port: 49210, duration: 0.02, packet_count: 2, byte_count: 120, failed_logins: 0 })} className="px-3 py-1 rounded-full text-xs bg-amber-500/15 hover:bg-amber-500/25 text-amber-300">Port Scan</button>
                  <button onClick={() => setSandbox({ protocol: 6, dst_port: 22, duration: 5.0, packet_count: 85, byte_count: 14000, failed_logins: 32 })} className="px-3 py-1 rounded-full text-xs bg-purple-500/15 hover:bg-purple-500/25 text-purple-300">SSH Brute Force</button>
                </div>

                {/* Protocol & Port */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-zinc-400 block mb-2">Protocol</label>
                    <select
                      value={sandbox.protocol}
                      onChange={(e) => setSandbox({ ...sandbox, protocol: Number(e.target.value) })}
                      className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white"
                    >
                      <option value={6}>TCP (6)</option>
                      <option value={17}>UDP (17)</option>
                      <option value={1}>ICMP (1)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-zinc-400 block mb-2">
                      Destination Port: <span className="font-mono text-white">{sandbox.dst_port}</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="65535"
                      value={sandbox.dst_port}
                      onChange={(e) => setSandbox({ ...sandbox, dst_port: Number(e.target.value) || 80 })}
                      className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2 text-xs font-mono text-white"
                    />
                  </div>
                </div>

                {/* Sliders */}
                {[
                  { key: "packet_count", label: "Packet Count", min: 1, max: 10000, step: 1, unit: "pkts" },
                  { key: "duration", label: "Flow Duration", min: 0.01, max: 40, step: 0.05, unit: "sec" },
                  { key: "byte_count", label: "Total Bytes", min: 60, max: 5000000, step: 500, unit: "bytes" },
                  { key: "failed_logins", label: "Failed Login Attempts", min: 0, max: 50, step: 1, unit: "fails" },
                ].map((s) => (
                  <div key={s.key} className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-zinc-300">{s.label}</span>
                      <span className="font-mono text-white bg-white/[0.06] px-2.5 py-0.5 rounded-full">
                        {sandbox[s.key]} {s.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      value={sandbox[s.key]}
                      onChange={(e) => setSandbox({ ...sandbox, [s.key]: Number(e.target.value) })}
                      className="w-full accent-white cursor-pointer"
                    />
                  </div>
                ))}
              </div>

              {/* Right Live Prediction Output */}
              <div className="lg:col-span-5 rounded-3xl border border-white/10 bg-[#111114] relative overflow-hidden p-7 flex flex-col justify-between">
                <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${HERO_GLOW[sandboxResult?.severity || "Low"]} opacity-80`} />
                <div className="relative z-10 space-y-5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">Live Dual-AI Verdict</span>
                    {sandboxResult && (
                      <span className={`px-3 py-1 rounded-full border text-xs font-bold ${SEV_BADGE[sandboxResult.severity]}`}>
                        {sandboxResult.severity}
                      </span>
                    )}
                  </div>

                  <div>
                    <h2 className="text-4xl font-extrabold text-white tracking-tight">
                      {sandboxResult?.prediction || "Analyzing..."}
                    </h2>
                    <p className="text-xs font-mono text-zinc-400 mt-1.5">
                      Rate: {sandboxResult?.packets_per_sec ?? 0} pkt/s • {sandboxResult?.bytes_per_sec ?? 0} B/s
                    </p>
                  </div>

                  {/* Supervised Confidence Meter */}
                  <div className="rounded-2xl bg-black/40 border border-white/10 p-4 space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-zinc-400 font-medium">Random Forest Confidence</span>
                      <span className="font-mono font-bold text-white">{sandboxResult?.confidence ?? 0}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full bg-white rounded-full transition-all duration-300" style={{ width: `${sandboxResult?.confidence ?? 0}%` }} />
                    </div>
                  </div>

                  {/* Unsupervised Zero-Day Meter */}
                  <div className="rounded-2xl bg-black/40 border border-white/10 p-4 space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-zinc-400 font-medium flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5 text-purple-400" /> Isolation Forest Zero-Day Risk
                      </span>
                      <span className="font-mono font-bold text-purple-300">{sandboxResult?.anomaly_score ?? 0}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500 rounded-full transition-all duration-300"
                        style={{ width: `${sandboxResult?.anomaly_score ?? 0}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-zinc-400">
                      {sandboxResult?.is_zero_day
                        ? "Flagged as statistically anomalous compared to normal baseline traffic."
                        : "Within normal unsupervised distribution boundaries."}
                    </p>
                  </div>

                  <p className="text-xs text-zinc-300 leading-relaxed bg-black/30 rounded-xl p-3.5 border border-white/[0.06]">
                    {sandboxResult?.explanation}
                  </p>
                </div>

                <button
                  disabled={loading}
                  onClick={handleLogSandboxToAlerts}
                  className="relative z-10 mt-6 w-full py-3 rounded-full bg-white hover:bg-zinc-200 text-black text-xs font-bold transition"
                >
                  Log This Flow to Threat Feed & SQLite DB
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ==================== TAB 4: AUTO-FIREWALL BLOCKER ==================== */}
        {activeTab === "firewall" && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/25 text-[11px] font-semibold text-rose-300 uppercase tracking-wider">
                  <Ban className="w-3.5 h-3.5" /> Automated Response (SOAR / IPS Layer)
                </span>
                <h1 className="text-3xl font-extrabold tracking-tight text-white mt-3">Active Firewall Blocklist</h1>
                <p className="text-sm text-zinc-400 mt-1">
                  Automatically isolates Critical attackers or manually block suspicious IP addresses.
                </p>
              </div>

              <button
                onClick={handleToggleAutoBlock}
                className={`px-5 py-2.5 rounded-full text-xs font-bold border transition flex items-center gap-2 ${
                  stats?.auto_block_enabled
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                    : "bg-white/[0.04] border-white/10 text-zinc-400"
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                Auto-Block Critical IPs: {stats?.auto_block_enabled ? "ENABLED" : "DISABLED"}
              </button>
            </div>

            {/* Manual Block Form */}
            <div className="rounded-2xl bg-[#111114] border border-white/[0.08] p-5 flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={newBlockIp}
                onChange={(e) => setNewBlockIp(e.target.value)}
                placeholder="Enter IP to block (e.g. 192.168.1.55)"
                className="flex-1 min-w-[200px] bg-white/[0.04] border border-white/10 rounded-full px-4 py-2 text-xs font-mono text-white focus:outline-none"
              />
              <input
                type="text"
                value={newBlockReason}
                onChange={(e) => setNewBlockReason(e.target.value)}
                placeholder="Reason for blocking"
                className="flex-1 min-w-[220px] bg-white/[0.04] border border-white/10 rounded-full px-4 py-2 text-xs text-white focus:outline-none"
              />
              <button
                onClick={() => {
                  handleBlockIp(newBlockIp, newBlockReason);
                  setNewBlockIp("");
                }}
                className="px-5 py-2 rounded-full bg-white hover:bg-zinc-200 text-black text-xs font-bold flex items-center gap-1.5 transition"
              >
                <Plus className="w-4 h-4" /> Add Firewall Rule
              </button>
            </div>

            {/* Blocked IPs Table */}
            <div className="rounded-3xl bg-[#111114] border border-white/[0.08] overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/[0.02] text-zinc-500 uppercase border-b border-white/[0.06]">
                  <tr>
                    <th className="px-6 py-4">Blocked IP</th>
                    <th className="px-6 py-4">Trigger Reason</th>
                    <th className="px-6 py-4">Mode</th>
                    <th className="px-6 py-4">Timestamp</th>
                    <th className="px-6 py-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {(stats?.blocked_ips || []).length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-6 py-12 text-center text-zinc-500">
                        No IPs currently blocked. Trigger a DoS/DDoS attack with Auto-Block enabled to see SOAR in action.
                      </td>
                    </tr>
                  ) : (
                    (stats?.blocked_ips || []).map((b) => (
                      <tr key={b.id} className="hover:bg-white/[0.02]">
                        <td className="px-6 py-4 font-mono font-bold text-rose-400">{b.ip}</td>
                        <td className="px-6 py-4 text-zinc-300">{b.reason}</td>
                        <td className="px-6 py-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                            b.auto_blocked ? "bg-purple-500/15 text-purple-300 border-purple-500/30" : "bg-white/5 text-zinc-300 border-white/10"
                          }`}>
                            {b.auto_blocked ? "Auto-SOAR" : "Manual"}
                          </span>
                        </td>
                        <td className="px-6 py-4 font-mono text-zinc-400">{b.blocked_at}</td>
                        <td className="px-6 py-4 text-right">
                          <button
                            onClick={() => handleUnblockIp(b.ip)}
                            className="px-3 py-1 rounded-full bg-white/[0.06] hover:bg-rose-500 hover:text-white text-zinc-300 font-semibold inline-flex items-center gap-1 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Unblock
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ==================== TAB 5: MODEL EVALUATION ==================== */}
        {activeTab === "evaluation" && (
          <section className="space-y-6">
            <div>
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-semibold text-zinc-300 uppercase tracking-wider">
                <Cpu className="w-3.5 h-3.5 text-emerald-400" /> Dual-AI Architecture (Random Forest + Isolation Forest)
              </span>
              <h1 className="text-3xl font-extrabold tracking-tight text-white mt-3">Model Evaluation & Explainability</h1>
              <p className="text-sm text-zinc-400 mt-1">Validation benchmarks on stratified 20% holdout test set (N = 1,000 flows).</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-3xl bg-[#111114] border border-white/[0.08] p-6">
                <h2 className="text-sm font-bold text-white mb-1">Feature Importance (%)</h2>
                <p className="text-xs text-zinc-500 mb-5">Gini impurity contribution across 8 flow features</p>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={featureChartData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
                      <XAxis type="number" stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis dataKey="name" type="category" width={115} stroke="#d4d4d8" fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} contentStyle={{ backgroundColor: "#18181b", borderColor: "rgba(255,255,255,0.1)", borderRadius: "12px", fontSize: "12px" }} />
                      <Bar dataKey="value" fill="#ffffff" radius={[0, 8, 8, 0]} maxBarSize={22} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-3xl bg-[#111114] border border-white/[0.08] p-6">
                <div className="flex items-center justify-between mb-5">
                  <div>
                    <h2 className="text-sm font-bold text-white">Classification Report</h2>
                    <p className="text-xs text-zinc-500">Per-class Precision, Recall & F1-Score</p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-bold">
                    {metrics?.accuracy ?? 100}% Acc
                  </span>
                </div>
                <table className="w-full text-xs text-left">
                  <thead className="text-zinc-500 uppercase border-b border-white/[0.06]">
                    <tr>
                      <th className="py-3">Class</th>
                      <th className="py-3">Precision</th>
                      <th className="py-3">Recall</th>
                      <th className="py-3">F1-Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {metrics &&
                      Object.entries(metrics.classification_report).map(([cls, vals]) => (
                        <tr key={cls}>
                          <td className="py-3.5 font-semibold text-white">{cls}</td>
                          <td className="py-3.5 font-mono text-zinc-300">{(vals.precision * 100).toFixed(2)}%</td>
                          <td className="py-3.5 font-mono text-zinc-300">{(vals.recall * 100).toFixed(2)}%</td>
                          <td className="py-3.5 font-mono font-bold text-emerald-400">{(vals.f1_score * 100).toFixed(2)}%</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-3xl bg-[#111114] border border-white/[0.08] p-6">
              <h2 className="text-sm font-bold text-white mb-1">Confusion Matrix</h2>
              <p className="text-xs text-zinc-500 mb-5">Rows = Actual ground truth | Columns = Model Predictions</p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-center border-collapse">
                  <thead>
                    <tr className="text-zinc-400">
                      <th className="p-3 border border-white/[0.08] bg-white/[0.02]">Actual \ Predicted</th>
                      {metrics?.classes.map((c) => (
                        <th key={c} className="p-3 border border-white/[0.08] bg-white/[0.02] font-semibold text-zinc-200">{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {metrics?.confusion_matrix.map((row, i) => (
                      <tr key={i}>
                        <td className="p-3 font-semibold text-zinc-200 bg-white/[0.02] border border-white/[0.08]">{metrics.classes[i]}</td>
                        {row.map((val, j) => (
                          <td key={j} className={`p-3 border border-white/[0.08] font-mono text-sm ${i === j ? "bg-emerald-500/15 text-emerald-300 font-bold" : "text-zinc-500"}`}>
                            {val}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* ==================== XAI INSPECTION MODAL ==================== */}
      {selectedAlert && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="bg-[#111114] border border-white/15 rounded-3xl max-w-lg w-full p-7 space-y-5 shadow-2xl animate-fade-up">
            <div className="flex justify-between items-start gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`px-3 py-1 rounded-full border text-[11px] font-bold uppercase tracking-wider ${SEV_BADGE[selectedAlert.severity]}`}>
                    {selectedAlert.severity} Severity
                  </span>
                  {selectedAlert.is_zero_day ? (
                    <span className="px-2.5 py-1 rounded-full bg-purple-500/20 border border-purple-500/40 text-purple-300 text-[11px] font-bold">
                      Zero-Day Risk: {selectedAlert.anomaly_score}%
                    </span>
                  ) : null}
                </div>
                <h3 className="text-2xl font-extrabold text-white mt-2.5 tracking-tight">{selectedAlert.prediction}</h3>
                <p className="text-xs font-mono text-zinc-400 mt-1">
                  {selectedAlert.src_ip} → {selectedAlert.protocol}:{selectedAlert.dst_port} • {selectedAlert.confidence}% RF Conf
                </p>
              </div>
              <button onClick={() => setSelectedAlert(null)} className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/15 flex items-center justify-center text-zinc-400 hover:text-white transition">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> Dual-AI Prediction Explanation
              </p>
              <p className="text-sm text-zinc-200 leading-relaxed">{selectedAlert.explanation}</p>
            </div>

            <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" /> Recommended Action
              </p>
              <p className="text-sm text-zinc-200 leading-relaxed">{selectedAlert.recommendation}</p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => handleBlockIp(selectedAlert.src_ip, `Manual Block: ${selectedAlert.prediction}`)}
                  className="px-4 py-2 rounded-full text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 transition"
                >
                  Block IP
                </button>
                <button
                  onClick={() => handleStatusChange(selectedAlert.id, "Investigating")}
                  className="px-4 py-2 rounded-full text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 transition"
                >
                  Investigating
                </button>
                <button
                  onClick={() => handleStatusChange(selectedAlert.id, "Resolved")}
                  className="px-4 py-2 rounded-full text-xs font-semibold bg-white hover:bg-zinc-200 text-black transition"
                >
                  Resolve
                </button>
              </div>
              <span className="text-xs text-zinc-500">Status: <strong className="text-zinc-200">{selectedAlert.status}</strong></span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== REUSABLE ALERTS TABLE ==================== */
function AlertsTable({ rows, onInspect }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-white/[0.02] text-zinc-500 uppercase tracking-wider border-b border-white/[0.06]">
          <tr>
            <th className="px-5 py-3.5">Timestamp</th>
            <th className="px-5 py-3.5">Source</th>
            <th className="px-5 py-3.5">IP / Port</th>
            <th className="px-5 py-3.5">RF Class</th>
            <th className="px-5 py-3.5">Zero-Day Risk</th>
            <th className="px-5 py-3.5">Severity</th>
            <th className="px-5 py-3.5">Status</th>
            <th className="px-5 py-3.5 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.05]">
          {rows.length === 0 ? (
            <tr>
              <td colSpan="8" className="px-6 py-12 text-center text-zinc-500">
                No network flows logged yet. Click <span className="text-white font-semibold">Scan Live Laptop Traffic</span> or use a Simulator button.
              </td>
            </tr>
          ) : (
            rows.map((alert) => (
              <tr key={alert.id} onClick={() => onInspect(alert)} className="hover:bg-white/[0.03] cursor-pointer transition">
                <td className="px-5 py-4 text-zinc-400 font-mono">{alert.timestamp}</td>
                <td className="px-5 py-4">
                  <span className="px-2 py-0.5 rounded-full bg-white/[0.05] text-zinc-300 text-[11px]">
                    {alert.source_type || "Simulator"}
                  </span>
                </td>
                <td className="px-5 py-4 font-mono text-zinc-200">{alert.src_ip} <span className="text-zinc-500">:{alert.dst_port}</span></td>
                <td className="px-5 py-4 font-bold text-white">{alert.prediction}</td>
                <td className="px-5 py-4 font-mono">
                  <span className={alert.is_zero_day ? "text-purple-400 font-bold" : "text-zinc-400"}>
                    {alert.anomaly_score ?? 0}%
                  </span>
                </td>
                <td className="px-5 py-4">
                  <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${SEV_BADGE[alert.severity]}`}>
                    {alert.severity}
                  </span>
                </td>
                <td className="px-5 py-4 text-zinc-300">{alert.status}</td>
                <td className="px-5 py-4 text-right">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onInspect(alert);
                    }}
                    className="px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white hover:text-black text-zinc-200 font-semibold transition"
                  >
                    Inspect
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}