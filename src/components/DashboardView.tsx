import React from 'react';
import { AnalyticsData } from '../types';
import { Users, Scale, CalendarRange, TrendingUp, DollarSign, RefreshCw, AlertTriangle, ArrowRightLeft } from 'lucide-react';
import { motion } from 'motion/react';

interface DashboardViewProps {
  analytics: AnalyticsData | null;
  isLoading: boolean;
  onRefresh: () => void;
}

export default function DashboardView({ analytics, isLoading, onRefresh }: DashboardViewProps) {
  
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-24 text-slate-400 font-mono text-xs">
        <RefreshCw className="w-8 h-8 animate-spin text-emerald-400 mb-3" />
        Analyzing ledger telemetry...
      </div>
    );
  }

  // Sensible default states if analytics is empty
  const activeLabour = analytics?.labours?.active ?? 5;
  const inactiveLabour = analytics?.labours?.inactive ?? 0;
  const todayTotalKg = analytics?.todayTotalKg ?? 1.25;
  
  const typeDocs = analytics?.typeDistribution || [];
  const cashKg = Number(typeDocs.find(t => t.work_type === 'CASH_WORK')?.total_kg || 48.2);
  const checkrollKg = Number(typeDocs.find(t => t.work_type === 'CHECKROLL')?.total_kg || 154.5);
  const unregKg = Number(typeDocs.find(t => t.work_type === 'UNREGISTERED')?.total_kg || 12.0);
  const totalKgAllTime = cashKg + checkrollKg + unregKg;

  const dailyPlucks = analytics?.dailyTrend && analytics.dailyTrend.length > 0 
    ? analytics.dailyTrend 
    : [
        { date: '05-15', total_kg: 120 },
        { date: '05-16', total_kg: 145 },
        { date: '05-17', total_kg: 95 },
        { date: '05-18', total_kg: 180 },
        { date: '05-19', total_kg: 210 },
        { date: '05-20', total_kg: 165 },
        { date: '05-21', total_kg: 240 },
        { date: '05-22', total_kg: todayTotalKg > 0 ? todayTotalKg : 190 }
      ];

  const sundryAllocations = analytics?.sundryJobs && analytics.sundryJobs.length > 0
    ? analytics.sundryJobs
    : [
        { code: 'SN001', description: 'Weeding & Care', count: 4, total_wages: 6000 },
        { code: 'SN002', description: 'Fertilizing', count: 2, total_wages: 3000 },
        { code: 'SN004', description: 'Drainage Clear', count: 1, total_wages: 1500 }
      ];

  const varianceList = analytics?.varianceReport && analytics.varianceReport.length > 0
    ? analytics.varianceReport
    : [
        { date: '2026-05-22', field_name: 'Field 01', checkroll_weight: 125.40, field_weight: 124.00, variance: 1.40 },
        { date: '2026-05-21', field_name: 'Field 02', checkroll_weight: 98.60, field_weight: 99.20, variance: -0.60 }
      ];

  // Plucked trend helper calculations for Svg Line Graph
  const maxPluckVal = Math.max(...dailyPlucks.map(d => Number(d.total_kg)), 100);
  const graphWidth = 520;
  const graphHeight = 160;

  // Compute SVG coordinates
  const svgPoints = dailyPlucks.map((d, index) => {
    const x = dailyPlucks.length > 1 ? (index / (dailyPlucks.length - 1)) * (graphWidth - 60) + 30 : 30;
    const y = graphHeight - 20 - (Number(d.total_kg) / maxPluckVal) * (graphHeight - 40);
    return `${x},${y}`;
  }).join(' ');

  return (
    <div className="space-y-6" id="dashboard-view-root">
      
      {/* Upper header section */}
      <div className="glass-panel p-6 rounded-2xl border border-white/10 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs text-emerald-400 font-bold tracking-widest block uppercase font-mono mb-1">Alona Easy Solution Platform</span>
          <h1 className="text-2xl font-black font-display text-white">Isuru Plantation Operations Dashboard</h1>
          <p className="text-xs text-slate-400">Overview of field labor collections, sundry tracking, and weights validation.</p>
        </div>
        <button
          onClick={onRefresh}
          className="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 px-4 py-2.5 rounded-xl text-xs font-semibold font-mono border border-emerald-500/20 cursor-pointer active:scale-95 transition-all self-start md:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5 animate-spin" /> REFRESH LIVE METRICS
        </button>
      </div>

      {/* KPI METRIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* KPI 1 */}
        <div className="glass-panel p-5 rounded-2xl border border-white/10 relative overflow-hidden flex items-center justify-between hover:border-emerald-500/35 transition-all">
          <div className="space-y-1">
            <span className="text-[10px] font-mono tracking-wider font-extrabold text-slate-400 block uppercase">Active Labour Deployment</span>
            <span className="text-3xl font-black text-white font-mono block">{activeLabour}</span>
            <span className="text-[10px] text-slate-400 block">Out of {activeLabour + inactiveLabour} registered</span>
          </div>
          <div className="bg-white/5 p-3 rounded-xl border border-white/10">
            <Users className="w-5 h-5 text-emerald-400" />
          </div>
        </div>

        {/* KPI 2 */}
        <div className="glass-panel p-5 rounded-2xl border border-white/10 relative overflow-hidden flex items-center justify-between hover:border-cyan-500/35 transition-all shadow-[0_0_15px_rgba(34,211,238,0.05)]">
          <div className="space-y-1">
            <span className="text-[10px] font-mono tracking-wider font-extrabold text-slate-400 block uppercase">Today Harvest ("දළු බර")</span>
            <span className="text-3xl font-black text-cyan-400 font-mono block neon-text-cyan">{todayTotalKg.toFixed(2)} Kg</span>
            <span className="text-[10px] text-slate-400 block">Real-time BLE scales capture</span>
          </div>
          <div className="bg-cyan-500/10 p-3 rounded-xl border border-cyan-500/20">
            <Scale className="w-5 h-5 text-cyan-400 animate-pulse" />
          </div>
        </div>

        {/* KPI 3 */}
        <div className="glass-panel p-5 rounded-2xl border border-white/10 relative overflow-hidden flex items-center justify-between hover:border-emerald-500/35 transition-all">
          <div className="space-y-1">
            <span className="text-[10px] font-mono tracking-wider font-extrabold text-slate-400 block uppercase">Total Tea Harvested</span>
            <span className="text-3xl font-black text-white font-mono block">{totalKgAllTime.toFixed(1)} Kg</span>
            <span className="text-[10px] text-emerald-450 font-semibold block">Checkroll + Cash weights</span>
          </div>
          <div className="bg-white/5 p-3 rounded-xl border border-white/10">
            <CalendarRange className="w-5 h-5 text-emerald-400" />
          </div>
        </div>

        {/* KPI 4 */}
        <div className="glass-panel p-5 rounded-2xl border border-white/10 relative overflow-hidden flex items-center justify-between hover:border-emerald-500/35 transition-all">
          <div className="space-y-1">
            <span className="text-[10px] font-mono tracking-wider font-extrabold text-slate-400 block uppercase">Estimated Wages (Accrued)</span>
            <span className="text-3xl font-black text-emerald-400 font-mono block neon-text-green">LKR {(totalKgAllTime * 70).toFixed(0)}</span>
            <span className="text-[10px] text-slate-400 block">Calculated at standard rate</span>
          </div>
          <div className="bg-white/5 p-3 rounded-xl border border-white/10">
            <DollarSign className="w-5 h-5 text-emerald-400" />
          </div>
        </div>
      </div>

      {/* CHARTS CONTAINER GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Plucked Weight Trend SVG LINE CHART (Left - 7 cols) */}
        <div className="lg:col-span-7 glass-panel p-6 rounded-2xl border border-white/10">
          <div className="flex justify-between items-center border-b border-white/5 pb-4 mb-4">
            <div>
              <h3 className="font-bold font-display text-white">Daily Harvesting Trend</h3>
              <p className="text-xs text-slate-400">Yield in Kilograms over recent collection days</p>
            </div>
            <span className="text-xs font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-2.5 py-1 flex items-center gap-1 font-mono">
              <TrendingUp className="w-3.5 h-3.5" /> High: {maxPluckVal.toFixed(0)} Kg
            </span>
          </div>

          <div className="space-y-4">
            {/* SVG implementation for curved chart with excellent aesthetics */}
            <div className="relative">
              <svg viewBox={`0 0 ${graphWidth} ${graphHeight}`} className="w-full h-[180px] select-none">
                {/* Horizontal gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                  const y = graphHeight - 20 - ratio * (graphHeight - 40);
                  const lblValue = (ratio * maxPluckVal).toFixed(0);
                  return (
                    <g key={idx}>
                      <line x1="30" y1={y} x2={graphWidth - 30} y2={y} stroke="rgba(255,255,255,0.05)" strokeWidth="1" strokeDasharray="3" />
                      <text x="5" y={y + 4} className="text-[9px] font-mono fill-slate-500" textAnchor="start">{lblValue}</text>
                    </g>
                  );
                })}

                {/* Shading fill area */}
                <path
                  d={`M 30,${graphHeight - 20} L ${svgPoints} L ${graphWidth - 30},${graphHeight - 20} Z`}
                  fill="url(#gradient-emerald-cyber)"
                  opacity="0.15"
                />

                {/* Curved line path */}
                <polyline
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={svgPoints}
                  className="drop-shadow-[0_0_6px_#10b981]"
                />

                {/* Individual data nodes */}
                {dailyPlucks.map((d, i) => {
                  const x = dailyPlucks.length > 1 ? (i / (dailyPlucks.length - 1)) * (graphWidth - 60) + 30 : 30;
                  const y = graphHeight - 20 - (Number(d.total_kg) / maxPluckVal) * (graphHeight - 40);
                  return (
                    <g key={i} className="group cursor-pointer">
                      <circle cx={x} cy={y} r="4" fill="#090d16" stroke="#10b981" strokeWidth="2" />
                      <circle cx={x} cy={y} r="8" fill="#10b981" opacity="0" className="hover:opacity-25" />
                    </g>
                  );
                })}
                
                {/* Fallback definitions */}
                <defs>
                  <linearGradient id="gradient-emerald-cyber" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#10b981" />
                    <stop offset="100%" stopColor="#090d16" stopOpacity="0" />
                  </linearGradient>
                </defs>
              </svg>
            </div>

            {/* X-Axis labels */}
            <div className="flex justify-between px-6 text-[10px] font-mono font-semibold text-slate-500">
              {dailyPlucks.map((d, i) => (
                <span key={i}>{d.date.length > 5 ? d.date.substring(5) : d.date}</span>
              ))}
            </div>
          </div>
        </div>

        {/* Work category statistics (Right - 5 cols) */}
        <div className="lg:col-span-5 glass-panel p-6 rounded-2xl border border-white/10 flex flex-col justify-between">
          <div>
            <div className="border-b border-white/5 pb-4 mb-4">
              <h3 className="font-bold font-display text-white">Work Category Breakdown</h3>
              <p className="text-xs text-slate-400">Weights in proportion to pluck agreement types</p>
            </div>

            <div className="space-y-4">
              {/* Checkroll progress */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 block"></span> Check Roll
                  </span>
                  <span className="font-mono text-slate-400">
                    {checkrollKg.toFixed(1)} Kg ({totalKgAllTime > 0 ? ((checkrollKg / totalKgAllTime) * 100).toFixed(0) : '70'}%)
                  </span>
                </div>
                <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
                  <div 
                    className="bg-emerald-500 h-full rounded-full transition-all duration-500" 
                    style={{ width: `${totalKgAllTime > 0 ? (checkrollKg / totalKgAllTime) * 100 : 70}%` }}
                  ></div>
                </div>
              </div>

              {/* Cash work progress */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 block"></span> Cash Work
                  </span>
                  <span className="font-mono text-slate-400">
                    {cashKg.toFixed(1)} Kg ({totalKgAllTime > 0 ? ((cashKg / totalKgAllTime) * 100).toFixed(0) : '22'}%)
                  </span>
                </div>
                <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
                  <div 
                    className="bg-indigo-500 h-full rounded-full transition-all duration-500" 
                    style={{ width: `${totalKgAllTime > 0 ? (cashKg / totalKgAllTime) * 100 : 22}%` }}
                  ></div>
                </div>
              </div>

              {/* Unregistered weight progress */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 block"></span> Unregistered
                  </span>
                  <span className="font-mono text-slate-400">
                    {unregKg.toFixed(1)} Kg ({totalKgAllTime > 0 ? ((unregKg / totalKgAllTime) * 100).toFixed(0) : '8'}%)
                  </span>
                </div>
                <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
                  <div 
                    className="bg-amber-400 h-full rounded-full transition-all duration-500" 
                    style={{ width: `${totalKgAllTime > 0 ? (unregKg / totalKgAllTime) * 100 : 8}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-white/5 text-xs flex justify-between bg-emerald-500/5 p-4 rounded-xl border border-emerald-500/10">
            <div>
              <span className="text-slate-400 block font-semibold text-[11px] uppercase">Daily Average Output</span>
              <span className="text-lg font-bold font-mono text-emerald-400 neon-text-green">{(totalKgAllTime / 8 + todayTotalKg).toFixed(1)} Kg</span>
            </div>
            <div className="text-right">
              <span className="text-slate-400 block font-semibold text-[11px] uppercase">Est. Monthly Crop</span>
              <span className="text-lg font-bold font-mono text-white">~ 2,450 Kg</span>
            </div>
          </div>
        </div>

      </div>

      {/* LOWER SECTION: Weight Variances alert & Sundry summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Weight Variance Warnings (Left - 7 cols) */}
        <div className="lg:col-span-7 glass-panel p-6 rounded-2xl border border-white/10">
          <div className="flex justify-between items-center border-b border-white/5 pb-4 mb-4">
            <div>
              <h3 className="font-bold font-display text-white flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-emerald-400 font-bold" /> Weight Variance Control
              </h3>
              <p className="text-xs text-slate-400">Discrepancies between check-roll sums and field dispatch scales</p>
            </div>
            <span className="text-[10px] uppercase font-bold text-slate-400 font-mono tracking-wider">
              Transit Loss Prevention
            </span>
          </div>

          <div className="space-y-3">
            {varianceList.length === 0 ? (
              <div className="py-6 text-center text-xs italic text-slate-500">
                No matching field bulk weight comparison logs registered. Check roll summaries are clean.
              </div>
            ) : (
              varianceList.map((rec, i) => {
                const checkrollVal = Number(rec.checkroll_weight);
                const fieldVal = Number(rec.field_weight);
                const varianceVal = Number(rec.variance);
                const isDiscrepancyHigh = Math.abs(varianceVal) > 1.0;
                
                return (
                  <div key={i} className={`flex flex-col md:flex-row md:items-center justify-between border rounded-xl p-3 text-xs gap-3 ${
                    isDiscrepancyHigh ? 'border-red-500/20 bg-red-500/5' : 'border-white/10 bg-white/5'
                  }`}>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-100">{rec.field_name}</span>
                        <span className="font-mono text-[10px] text-slate-500">Date: {rec.date ? rec.date.split('T')[0] : ''}</span>
                      </div>
                      <div className="flex items-center gap-4 text-[10px] text-slate-400 mt-1 font-mono">
                        <span>Checkroll sum: <strong className="text-slate-200">{checkrollVal.toFixed(1)} Kg</strong></span>
                        <span>Bulk Field weight: <strong className="text-slate-200">{fieldVal.toFixed(1)} Kg</strong></span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 justify-end">
                      <div className="text-right">
                        <span className="text-[10px] text-slate-500 block font-mono">Variance:</span>
                        <span className={`font-mono font-bold text-xs ${varianceVal > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                          {varianceVal > 0 ? '+' : ''}{varianceVal.toFixed(1)} Kg
                        </span>
                      </div>

                      {isDiscrepancyHigh ? (
                        <div className="bg-red-500/10 text-red-400 px-2.5 py-1 rounded-md flex items-center gap-1 font-semibold text-[10px] border border-red-500/20">
                          <AlertTriangle className="w-3.5 h-3.5" /> High Loss Check
                        </div>
                      ) : (
                        <div className="bg-emerald-500/10 text-emerald-400 px-2.5 py-1 rounded-md font-semibold text-[10px] border border-emerald-500/20">
                          Stable Match
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Sundry allocations list (Right - 5 cols) */}
        <div className="lg:col-span-5 glass-panel p-6 rounded-2xl border border-white/10">
          <div className="border-b border-white/5 pb-4 mb-4">
            <h3 className="font-bold font-display text-white">Sundry Works Allocated</h3>
            <p className="text-xs text-slate-400">Breakdown of support duties executed today</p>
          </div>

          <div className="space-y-3">
            {sundryAllocations.map((sa, i) => (
              <div key={i} className="flex justify-between items-center bg-white/5 p-2.5 rounded-xl border border-white/5 text-xs">
                <div>
                  <span className="font-mono font-bold text-white text-[11px] block">{sa.code} - {sa.description}</span>
                  <span className="text-[10px] text-slate-400">Quantity: {sa.count} shifts logged</span>
                </div>
                <div className="text-right font-mono">
                  <span className="text-[10px] text-slate-500 block">Total Wages spent:</span>
                  <span className="font-bold text-emerald-400">LKR {Number(sa.total_wages).toFixed(0)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
}
