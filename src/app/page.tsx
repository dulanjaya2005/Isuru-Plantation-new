"use client";

import React, { useState, useEffect } from "react";
import { Labour, JobCode, AnalyticsData } from "../types";
import DashboardView from "../components/DashboardView";
import PluginModule from "../components/PluginModule";
import SundryModule from "../components/SundryModule";
import ReportsModule from "../components/ReportsModule";
import PayslipsModule from "../components/PayslipsModule";
import {
  Leaf,
  LayoutDashboard,
  Scale,
  Construction,
  ClipboardList,
  AlertCircle,
  RefreshCw,
  Receipt,
  Menu,
  X,
  Wifi,
  Upload,
  RotateCcw,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

type Tab =
  | "DASHBOARD"
  | "BLUETOOTH_SCALE"
  | "SUNDRY_WORK"
  | "REPORTS"
  | "PAYSLIPS";

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>("DASHBOARD");
  const [labours, setLabours] = useState<Labour[]>([]);
  const [jobCodes, setJobCodes] = useState<JobCode[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string>("");
  const [currentTime, setCurrentTime] = useState<string>("");
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  // Custom Logo Upload States & Actions
  const [alonaLogo, setAlonaLogo] = useState<string | null>(null);
  const [isuruLogo, setIsuruLogo] = useState<string | null>(null);

  useEffect(() => {
    try {
      const savedAlonaLogo = localStorage.getItem("alona_easy_custom_logo");
      if (savedAlonaLogo) {
        setAlonaLogo(savedAlonaLogo);
      }
    } catch (err) {
      console.warn("Failed to load custom Alona logo from localStorage:", err);
    }

    try {
      const savedIsuruLogo = localStorage.getItem("isuru_plantation_custom_logo");
      if (savedIsuruLogo) {
        setIsuruLogo(savedIsuruLogo);
      }
    } catch (err) {
      console.warn("Failed to load custom Isuru logo from localStorage:", err);
    }
  }, []);

  const handleAlonaLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setAlonaLogo(reader.result);
          try {
            localStorage.setItem("alona_easy_custom_logo", reader.result);
          } catch (err) {
            console.warn("LocalStorage save failed (image size limit likely exceeded)", err);
          }
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleIsuruLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setIsuruLogo(reader.result);
          try {
            localStorage.setItem("isuru_plantation_custom_logo", reader.result);
          } catch (err) {
            console.warn("LocalStorage save failed (image size limit likely exceeded)", err);
          }
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const resetAlonaLogo = () => {
    setAlonaLogo(null);
    try {
      localStorage.removeItem("alona_easy_custom_logo");
    } catch {}
  };

  const resetIsuruLogo = () => {
    setIsuruLogo(null);
    try {
      localStorage.removeItem("isuru_plantation_custom_logo");
    } catch {}
  };

  // Clock ticking logic
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const options: Intl.DateTimeFormatOptions = {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      };
      setCurrentTime(now.toLocaleString("en-US", options));
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    loadSystemData();
  }, []);

  const loadSystemData = async () => {
    setIsLoading(true);
    setFetchError("");
    try {
      const [lRes, jRes, aRes] = await Promise.all([
        fetch("/api/labours"),
        fetch("/api/job-codes"),
        fetch("/api/analytics"),
      ]);

      if (!lRes.ok || !jRes.ok || !aRes.ok) {
        throw new Error("Could not connect to Aiven Cloud MySQL database via Prisma Client. Verify settings.");
      }

      const laboursList = await lRes.json();
      const jobCodesList = await jRes.json();
      const analyticsData = await aRes.json();

      setLabours(laboursList);
      setJobCodes(jobCodesList);
      setAnalytics(analyticsData);
    } catch (err: any) {
      console.error("System bootstrap failed:", err);
      setFetchError(err.message || "Database link failed. Auto-retrying connection pool...");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDataChange = () => {
    fetch("/api/analytics")
      .then((res) => res.json())
      .then((data) => setAnalytics(data))
      .catch((e) => console.error("Silent stats reload failed", e));
  };

  const menuItems = [
    { id: "DASHBOARD", label: "Dashboard", icon: LayoutDashboard },
    { id: "BLUETOOTH_SCALE", label: "Plugin Module (කිරුම්)", icon: Scale },
    { id: "SUNDRY_WORK", label: "Sundry Work", icon: Construction },
    { id: "REPORTS", label: "Reports", icon: ClipboardList },
    { id: "PAYSLIPS", label: "Payslips", icon: Receipt },
  ] as const;

  const handleTabClick = (tabId: Tab) => {
    setActiveTab(tabId);
    setIsMobileSidebarOpen(false);
  };

  return (
    <div
      className="min-h-screen bg-slate-950 text-slate-100 flex flex-row font-sans selection:bg-emerald-500 selection:text-white"
      id="estate-system-body"
    >
      {/* 1. Left Sidebar Navigation Panel (Desktop) */}
      <aside className="hidden lg:flex w-64 bg-slate-900/60 backdrop-blur-md text-slate-300 flex-shrink-0 flex-col justify-between border-r border-white/10 print:hidden z-10">
        <div className="flex flex-col">
          {/* Sidebar Top branding logo */}
          <div className="p-4 border-b border-white/5 flex items-center gap-3">
            <div className="relative group flex items-center justify-center flex-shrink-0">
              <div className="bg-white rounded-xl shadow-md p-1.5 w-11 h-11 flex items-center justify-center relative overflow-hidden">
                {alonaLogo ? (
                  <img
                    src={alonaLogo}
                    alt="Alona Logo"
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <svg viewBox="0 0 48 48" fill="none" className="w-8 h-8">
                    <defs>
                      <linearGradient id="alona-infinity-grad" x1="0%" y1="100%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#2563eb" />
                        <stop offset="35%" stopColor="#7c3aed" />
                        <stop offset="70%" stopColor="#db2777" />
                        <stop offset="100%" stopColor="#ea580c" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M14 15C10.134 15 7 19.03 7 24C7 28.97 10.134 33 14 33C17.0224 33 19.8242 30.016 24 24C28.1758 17.984 30.9776 15 34 15C37.866 15 41 19.03 41 24C41 28.97 37.866 33 34 33C30.9776 33 28.1758 30.016 24 24C19.8242 17.984 17.0224 15 14 15Z"
                      stroke="url(#alona-infinity-grad)"
                      strokeWidth="5.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}

                <label
                  className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
                  title="Click to upload custom Alona logo"
                >
                  <input type="file" accept="image/*" className="hidden" onChange={handleAlonaLogoChange} />
                  <Upload className="w-4 h-4 text-white" />
                </label>
              </div>

              {alonaLogo && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    resetAlonaLogo();
                  }}
                  className="absolute -top-1.5 -right-1.5 bg-red-600 hover:bg-red-700 text-white p-1 rounded-full shadow-lg z-20 cursor-pointer hidden group-hover:block"
                  title="Reset to default Alona logo"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                </button>
              )}
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold text-[15px] leading-tight text-white tracking-tight">Alona Easy</h1>
              <p className="text-[11px] text-[#38bdf8] font-semibold leading-tight mt-0.5">Solution System</p>
            </div>
          </div>

          {/* Sidebar Menu Items */}
          <nav className="p-4 space-y-1.5 flex-1 select-none">
            {menuItems.map((item) => {
              const isActive = activeTab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => handleTabClick(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all cursor-pointer font-sans text-xs uppercase tracking-wider font-semibold group ${
                    isActive
                      ? "bg-emerald-500/10 text-white font-bold border-l-2 border-emerald-400 shadow-[inset_0_0_8px_rgba(16,185,129,0.15)]"
                      : "text-slate-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon
                      className={`w-4 h-4 transition-colors ${
                        isActive ? "text-emerald-400" : "text-slate-400 group-hover:text-emerald-300"
                      }`}
                    />
                    <span>{item.label}</span>
                  </div>
                  {isActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#10b981]" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-white/5 text-center font-mono text-[9px] text-slate-500 leading-normal bg-slate-950/40">
          <p className="font-bold text-slate-400 text-[10px]">ALONA EASY SOLUTION</p>
          <p className="mt-0.5 text-emerald-500/80">V1.0.2 - Live Build</p>
          <p className="text-[8px] text-slate-600 mt-1">© 2026 Alona Systems</p>
        </div>
      </aside>

      {/* 2. Right Side: Master Body Section */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        {/* Dynamic Upper Top Header */}
        <header className="h-[72px] bg-slate-900/40 backdrop-blur-md border-b border-white/5 px-4 md:px-6 flex justify-between items-center sticky top-0 z-40 print:hidden shadow-lg">
          <div className="flex items-center gap-3">
            {/* Mobile Hamburger toggle button */}
            <button
              onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
              className="lg:hidden p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
            >
              {isMobileSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            {/* Isuru Plantation Logo Block */}
            <div className="flex items-center gap-3">
              <div className="relative group flex items-center justify-center flex-shrink-0">
                <div className="bg-white rounded-xl shadow-md px-1.5 py-1.5 w-11 h-11 flex flex-col items-center justify-center relative overflow-hidden border border-white/10 select-none">
                  {isuruLogo ? (
                    <img
                      src={isuruLogo}
                      alt="Isuru Logo"
                      className="w-full h-full object-contain"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <>
                      <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-emerald-600">
                        <path
                          d="M2 22C2 22 8 20 12 15M2 22C2 22 4 16 9 12M12 15C16 11 21 6 22 2C22 2 17 3 13 7C9 11 11 15 12 15Z"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path d="M13 7L12 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                        <path d="M17 11L15 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                      </svg>
                      <div className="text-[5px] font-extrabold text-emerald-800 leading-none mt-0.5 tracking-tighter uppercase text-center select-none font-sans">
                        ISURU
                      </div>
                    </>
                  )}

                  <label
                    className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
                    title="Click to upload custom Plantation logo"
                  >
                    <input type="file" accept="image/*" className="hidden" onChange={handleIsuruLogoChange} />
                    <Upload className="w-4 h-4 text-white" />
                  </label>
                </div>

                {isuruLogo && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      resetIsuruLogo();
                    }}
                    className="absolute -top-1.5 -right-1.5 bg-red-600 hover:bg-red-700 text-white p-1 rounded-full shadow-lg z-20 cursor-pointer hidden group-hover:block"
                    title="Reset to default Plantation logo"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
              <div className="min-w-0">
                <h1 className="text-sm md:text-[16px] font-extrabold text-white leading-none tracking-tight">
                  Isuru Plantation
                </h1>
                <p className="text-[10px] md:text-[11px] text-slate-400 font-semibold leading-none mt-1">
                  Labour Management & Payroll Platform
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="hidden sm:inline font-mono text-[11px] md:text-xs font-semibold text-emerald-400 bg-white/5 rounded-xl px-3 py-1.5 border border-white/10">
              {currentTime || "Synchronizing UTC..."}
            </span>

            <div className="flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 px-2 rounded-lg py-1">
              <Wifi className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
              <span className="text-[9.5px] font-bold text-emerald-400 font-mono">LIVE CLOUD</span>
            </div>
          </div>
        </header>

        {/* Floating Mobile Sidebar Drawer */}
        <AnimatePresence>
          {isMobileSidebarOpen && (
            <>
              {/* Backdrop */}
              <div
                className="fixed inset-0 bg-slate-950/40 z-45 lg:hidden"
                onClick={() => setIsMobileSidebarOpen(false)}
              ></div>
              <motion.aside
                initial={{ x: -280 }}
                animate={{ x: 0 }}
                exit={{ x: -280 }}
                transition={{ type: "spring", damping: 25, stiffness: 220 }}
                className="fixed top-0 bottom-0 left-0 w-64 bg-[#0c1424] text-slate-300 z-50 p-4 border-r border-slate-800 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/5">
                    <div className="flex items-center gap-2.5">
                      <div className="relative group flex items-center justify-center flex-shrink-0">
                        <div className="bg-white rounded-xl p-1.5 w-9 h-9 flex items-center justify-center relative overflow-hidden">
                          {alonaLogo ? (
                            <img
                              src={alonaLogo}
                              alt="Alona Logo"
                              className="w-full h-full object-contain"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <svg viewBox="0 0 48 48" fill="none" className="w-6 h-6">
                              <path
                                d="M14 15C10.134 15 7 19.03 7 24C7 28.97 10.134 33 14 33C17.0224 33 19.8242 30.016 24 24C28.1758 17.984 30.9776 15 34 15C37.866 15 41 19.03 41 24C41 28.97 37.866 33 34 33C30.9776 33 28.1758 30.016 24 24C19.8242 17.984 17.0224 15 14 15Z"
                                stroke="url(#alona-infinity-grad)"
                                strokeWidth="5.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          )}

                          <label className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer">
                            <input type="file" accept="image/*" className="hidden" onChange={handleAlonaLogoChange} />
                            <Upload className="w-3.5 h-3.5 text-white" />
                          </label>
                        </div>
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-extrabold text-sm leading-tight text-white">Alona Easy</h2>
                        <p className="text-[9px] text-[#38bdf8] font-semibold leading-none mt-0.5">Solution System</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setIsMobileSidebarOpen(false)}
                      className="p-1 rounded-lg bg-slate-800 text-slate-400 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <nav className="space-y-1.5">
                    {menuItems.map((item) => {
                      const isActive = activeTab === item.id;
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          onClick={() => handleTabClick(item.id)}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs uppercase font-semibold cursor-pointer ${
                            isActive ? "bg-[#182339] text-white border-l-2 border-emerald-500" : "text-slate-400 hover:text-white"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <Icon className="w-4 h-4 text-slate-400" />
                            <span>{item.label}</span>
                          </div>
                          {isActive && <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />}
                        </button>
                      );
                    })}
                  </nav>
                </div>

                <div className="text-center font-mono text-[9px] text-slate-500 py-3 block border-t border-slate-850">
                  <p className="font-bold text-slate-400">ALONA SYSTEMS</p>
                  <p>v1.0.2</p>
                </div>
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        {/* Content Box */}
        <main className="flex-1 p-4 md:p-6 lg:p-8 space-y-6 relative overflow-y-auto">
          {fetchError && (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-2xl p-4 flex flex-col md:flex-row items-center gap-4 justify-between shadow-xs">
              <div className="flex items-center gap-3">
                <AlertCircle className="w-6 h-6 text-red-500 flex-shrink-0" />
                <div>
                  <p className="font-bold text-sm">Cluster Sync Link Fault</p>
                  <p className="text-xs text-red-600 leading-relaxed max-w-xl">{fetchError}</p>
                </div>
              </div>
              <button
                onClick={loadSystemData}
                className="bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-xs px-4 py-2 rounded-xl flex items-center gap-2 transition-all cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> RE-TRY LINK CONNECTION
              </button>
            </div>
          )}

          {/* Render individual layouts */}
          <div className="min-h-[450px]">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-32 text-slate-400 font-mono text-xs">
                <RefreshCw className="w-8 h-8 animate-spin text-emerald-500 mb-3" />
                Synchronizing with cloud databases...
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.15 }}
                >
                  {activeTab === "DASHBOARD" && (
                    <DashboardView analytics={analytics} isLoading={isLoading} onRefresh={loadSystemData} />
                  )}

                  {activeTab === "BLUETOOTH_SCALE" && (
                    <PluginModule labours={labours} jobCodes={jobCodes} onDataAdded={handleDataChange} />
                  )}

                  {activeTab === "SUNDRY_WORK" && (
                    <SundryModule labours={labours} jobCodes={jobCodes} onDataAdded={handleDataChange} />
                  )}

                  {activeTab === "REPORTS" && <ReportsModule onWeightUpdated={handleDataChange} />}

                  {activeTab === "PAYSLIPS" && <PayslipsModule />}
                </motion.div>
              </AnimatePresence>
            )}
          </div>
        </main>

        {/* Global Footer */}
        <footer className="bg-slate-900/20 border-t border-white/5 py-4 text-center text-[11px] text-slate-500 font-mono font-medium print:hidden">
          <p className="flex justify-center items-center gap-1">
            <span>ALONA EASY SOLUTION SYSTEM</span>
            <span className="text-emerald-500">◆</span>
            <span>Version 1.0.2</span>
          </p>
        </footer>
      </div>
    </div>
  );
}
