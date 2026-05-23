import React, { useState, useEffect } from 'react';
import { WorkEntry, SundryWork, VarianceRecord } from '../types';
import { Scale, Search, ShieldAlert, SlidersHorizontal, Download, ArrowDownToLine, Loader2, Plus, Calendar, AlertCircle, CheckCircle } from 'lucide-react';
import { motion } from 'motion/react';

interface ReportsModuleProps {
  onWeightUpdated: () => void;
}

export default function ReportsModule({ onWeightUpdated }: ReportsModuleProps) {
  const [plucks, setPlucks] = useState<WorkEntry[]>([]);
  const [sundries, setSundries] = useState<SundryWork[]>([]);
  const [variances, setVariances] = useState<VarianceRecord[]>([]);
  
  const [loading, setLoading] = useState<boolean>(false);
  const [activeTab, setActiveTab2] = useState<'PLUCKING' | 'SUNDRY' | 'VARIANCE_CONTROL'>('PLUCKING');

  // Filter conditions
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedFieldFilter, setSelectedFieldFilter] = useState<string>('ALL');

  // Record bulk field weight form
  const [bulkDate, setBulkDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [bulkField, setBulkField] = useState<string>('Field 01');
  const [bulkWeight, setBulkWeight] = useState<string>('');
  const [bulkSuccess, setBulkSuccess] = useState<string>('');
  const [bulkError, setBulkError] = useState<string>('');
  const [bulkLoading, setBulkLoading] = useState<boolean>(false);

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const pRes = await fetch('/api/work-entries');
      const sRes = await fetch('/api/sundry-works');
      const aRes = await fetch('/api/analytics');

      if (pRes.ok) {
        const data = await pRes.json();
        setPlucks(data);
      }
      if (sRes.ok) {
        const data = await sRes.json();
        setSundries(data);
      }
      if (aRes.ok) {
        const data = await aRes.json();
        setVariances(data.varianceReport || []);
      }
    } catch (err) {
      console.error('Error fetching estate logs:', err);
    } finally {
      setLoading(false);
    }
  };

  const submitBulkWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkWeight || isNaN(parseFloat(bulkWeight)) || parseFloat(bulkWeight) <= 0) {
      setBulkError('Please enter a valid numeric weight in Kg (බර නිවැරදිව ඇතුළත් කරන්න).');
      return;
    }

    setBulkLoading(true);
    setBulkError('');
    setBulkSuccess('');

    try {
      const response = await fetch('/api/bulk-field-weight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: bulkDate,
          field_name: bulkField,
          field_weight: parseFloat(bulkWeight)
        })
      });

      const resData = await response.json();
      if (!response.ok) {
        throw new Error(resData.error || 'Failed to record bulk field weight.');
      }

      setBulkSuccess(`Bulk Field Weight of ${bulkWeight} Kg registered successfully! (දත්ත ඇතුළත් කලා)`);
      setBulkWeight('');
      fetchLogs();
      onWeightUpdated();
    } catch (err: any) {
      setBulkError(err.message || 'Error occurred while saving bulk weights.');
    } finally {
      setBulkLoading(false);
    }
  };

  // Filter application
  const filteredPlucks = plucks.filter(p => {
    const matchesSearch = p.labour_name?.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          p.labour_number?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          p.work_type?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesField = selectedFieldFilter === 'ALL' || p.field_name === selectedFieldFilter;
    return matchesSearch && matchesField;
  });

  const filteredSundries = sundries.filter(s => {
    const matchesSearch = s.labour_name?.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          s.labour_number?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          s.job_code?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesField = selectedFieldFilter === 'ALL' || s.field_name === selectedFieldFilter;
    return matchesSearch && matchesField;
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="reports-module-root">
      
      {/* Logger selection & listings table (Left - 8 columns) */}
      <div className="lg:col-span-8 glass-panel p-6 rounded-2xl border border-white/10 shadow-2xl space-y-6">
        
        {/* Tab filters headers */}
        <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-white/5 max-md:gap-4 pb-4">
          <div className="flex flex-wrap gap-2">
            {(['PLUCKING', 'SUNDRY', 'VARIANCE_CONTROL'] as const).map((tab) => {
              const label = tab === 'PLUCKING' ? 'Plucking Entries' : tab === 'SUNDRY' ? 'Sundry Activities' : 'Variance Report';
              const activeStyle = activeTab === tab 
                ? 'bg-emerald-500 text-slate-950 font-extrabold shadow-[0_0_12px_rgba(16,185,129,0.3)]' 
                : 'bg-white/5 hover:bg-white/10 text-slate-350 border border-white/5';
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab2(tab)}
                  className={`px-4 py-2 text-xs rounded-xl transition-all font-display uppercase tracking-wider cursor-pointer ${activeStyle}`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Quick print actions */}
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 bg-slate-900 border border-white/10 hover:border-emerald-500/30 text-white text-xs px-3.5 py-2 rounded-xl font-bold cursor-pointer self-start md:self-auto font-mono transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" /> Print Sheet
          </button>
        </div>

        {/* Global Search & Estate division filters */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="relative">
            <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search by worker name, ID or code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-900/65 border border-white/10 rounded-xl pl-10 pr-4 py-2 text-xs focus:outline-none focus:border-emerald-400 text-slate-200"
            />
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-slate-500 flex-shrink-0" />
            <select
              value={selectedFieldFilter}
              onChange={(e) => setSelectedFieldFilter(e.target.value)}
              className="w-full bg-slate-900/65 border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-400 font-medium"
            >
              <option value="ALL">All Fields (සියල්ල)</option>
              <option value="Field 01">Field 01 - Main Upper</option>
              <option value="Field 02">Field 02 - Valley East</option>
              <option value="Field 03">Field 03 - Venture South</option>
              <option value="Field 04">Field 04 - Lower Flat</option>
              <option value="Lower Division">Lower Division Area</option>
              <option value="Upper Division">Upper Division Area</option>
            </select>
          </div>
        </div>

        {/* LOADING SCREEN */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500 text-xs font-mono">
            <Loader2 className="w-7 h-7 animate-spin text-emerald-400 mb-2" />
            Analyzing records database...
          </div>
        ) : (
          <div className="overflow-x-auto min-h-[300px]">
            
            {/* TAB 1: PLUCKING LOGS */}
            {activeTab === 'PLUCKING' && (
              <table className="w-full text-slate-300 text-left text-xs">
                <thead>
                  <tr className="bg-slate-950/80 text-slate-400 font-extrabold uppercase tracking-widest text-[9px] border-b border-white/5">
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Labour Member</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Field</th>
                    <th className="py-3 px-3 text-right">Raw.Wt</th>
                    <th className="py-3 px-3 text-right">Deductions</th>
                    <th className="py-3 px-3 text-right text-emerald-400 font-bold">Net Pack.Wt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono">
                  {filteredPlucks.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-slate-500 italic">No tea plucking records fit the filter.</td>
                    </tr>
                  ) : (
                    filteredPlucks.map((p) => {
                      const raw = Number(p.kg_amount);
                      const deds = Number(p.total_deductions || 0);
                      const net = Math.max(0, raw - deds);
                      
                      return (
                        <tr key={p.id} className="hover:bg-white/5 transition-colors">
                          <td className="py-3.5 px-3 text-slate-500 text-[11px] whitespace-nowrap">{p.date ? p.date.split('T')[0] : ''}</td>
                          <td className="py-3.5 px-3">
                            <span className="font-sans font-bold text-white block">{p.labour_name}</span>
                            <span className="text-[10px] text-slate-500 block">{p.labour_number}</span>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider inline-block ${
                              p.work_type === 'CASH_WORK' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' :
                              p.work_type === 'CHECKROLL' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                              'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            }`}>
                              {p.work_type === 'CASH_WORK' ? 'Cash Work' : p.work_type === 'CHECKROLL' ? 'Checkroll' : 'Unregistered'}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 font-sans text-slate-400 font-medium whitespace-nowrap">{p.field_name}</td>
                          <td className="py-3.5 px-3 text-right font-semibold">{raw.toFixed(1)} Kg</td>
                          <td className="py-3.5 px-3 text-right text-red-400 font-medium whitespace-nowrap">
                            {deds > 0 ? `-${deds.toFixed(1)} Kg` : '0.0'}
                          </td>
                          <td className="py-3.5 px-3 text-right font-black text-emerald-400 neon-text-green">{net.toFixed(1)} Kg</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}

            {/* TAB 2: SUNDRY LOGS */}
            {activeTab === 'SUNDRY' && (
              <table className="w-full text-slate-300 text-left text-xs">
                <thead>
                  <tr className="bg-slate-950/80 text-slate-400 font-extrabold uppercase tracking-widest text-[9px] border-b border-white/5">
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Labour Member</th>
                    <th className="py-3 px-3">Job Code</th>
                    <th className="py-3 px-3">Field</th>
                    <th className="py-3 px-3 text-right">Base Wage</th>
                    <th className="py-3 px-3 text-right">Deductions</th>
                    <th className="py-3 px-3 text-right text-emerald-400 font-bold">Net Wages</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono">
                  {filteredSundries.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-slate-500 italic">No sundry active logs fit the filter.</td>
                    </tr>
                  ) : (
                    filteredSundries.map((sw) => {
                      const wage = Number(sw.daily_wages);
                      const ded = Number(sw.deduction || 0);
                      const net = wage - ded;
                      
                      return (
                        <tr key={sw.id} className="hover:bg-white/5 transition-colors">
                          <td className="py-3.5 px-3 text-slate-500 text-[11px] whitespace-nowrap">{sw.date ? sw.date.split('T')[0] : ''}</td>
                          <td className="py-3.5 px-3">
                            <span className="font-sans font-bold text-white block">{sw.labour_name}</span>
                            <span className="text-[10px] text-slate-500 block">{sw.labour_number}</span>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="bg-white/5 border border-white/10 text-slate-200 px-2.5 py-0.5 rounded-md font-semibold text-[10px]">{sw.job_code}</span>
                          </td>
                          <td className="py-3.5 px-3 font-sans text-slate-400 font-medium">{sw.field_name}</td>
                          <td className="py-3.5 px-3 text-right">LKR {wage.toFixed(0)}</td>
                          <td className="py-3.5 px-3 text-right text-red-400 font-medium">
                            {ded > 0 ? `-LKR ${ded.toFixed(0)}` : '0'}
                          </td>
                          <td className="py-3.5 px-3 text-right font-black text-emerald-400 neon-text-green">LKR {net.toFixed(0)}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}

            {/* TAB 3: VARIANCE COMPARE REPORT */}
            {activeTab === 'VARIANCE_CONTROL' && (
              <table className="w-full text-slate-300 text-left text-xs">
                <thead>
                  <tr className="bg-slate-950/80 text-slate-400 font-extrabold uppercase tracking-widest text-[9px] border-b border-white/5">
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Estate Division</th>
                    <th className="py-3 px-3 text-right">Sum of Checkrolls (Plucked)</th>
                    <th className="py-3 px-3 text-right">Recorded Dispatch Wt</th>
                    <th className="py-3 px-3 text-right text-emerald-400 font-bold">Loss / Variance Weight</th>
                    <th className="py-3 px-3 text-center">Audit Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono">
                  {variances.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-12 text-slate-500 italic">No bulk field weight comparisons calculated. Log a dispatch on the right side panel!</td>
                    </tr>
                  ) : (
                    variances.map((v, i) => {
                      const checkrollVal = Number(v.checkroll_weight);
                      const fieldVal = Number(v.field_weight);
                      const varVal = Number(v.variance);
                      const isHighLoss = Math.abs(varVal) > 1.0;
                      
                      return (
                        <tr key={i} className="hover:bg-white/5 transition-colors">
                          <td className="py-3.5 px-3 text-slate-500 text-[11px] whitespace-nowrap">{v.date ? v.date.split('T')[0] : ''}</td>
                          <td className="py-3.5 px-3 font-sans font-bold text-white">{v.field_name}</td>
                          <td className="py-3.5 px-3 text-right font-semibold">{checkrollVal.toFixed(1)} Kg</td>
                          <td className="py-3.5 px-3 text-right font-semibold text-slate-300">{fieldVal.toFixed(1)} Kg</td>
                          <td className={`py-3.5 px-3 text-right font-bold ${varVal > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                            {varVal > 0 ? '+' : ''}{varVal.toFixed(1)} Kg
                          </td>
                          <td className="py-3.5 px-3 text-center">
                            {isHighLoss ? (
                              <span className="bg-red-500/10 text-red-400 px-2 py-0.5 rounded-md font-bold text-[10px] border border-red-500/20 flex items-center gap-1 justify-center max-w-[110px] mx-auto">
                                <ShieldAlert className="w-3 h-3" /> Audit Loss!
                              </span>
                            ) : (
                              <span className="bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-md font-bold text-[10px] border border-emerald-500/20 flex items-center gap-1 justify-center max-w-[110px] mx-auto">
                                Check Ok
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}

          </div>
        )}
      </div>

      {/* Bulk Dispatch Scale recorder (Right - 4 columns) */}
      <div className="lg:col-span-4 glass-panel p-6 rounded-2xl border border-white/10 shadow-2xl space-y-6">
        
        {/* Bulk Weight dispatch cards */}
        <div className="border-b border-white/5 pb-3">
          <h3 className="font-bold text-white font-display flex items-center gap-2">
            <Scale className="w-5 h-5 text-emerald-400" />
            Record Bulk Dispatch Weight
          </h3>
          <p className="text-xs text-slate-400">Record final block weights prior to shipping crop (Field Weight)</p>
        </div>

        <form onSubmit={submitBulkWeight} className="space-y-4">
          <div>
            <label htmlFor="bulk-date-input" className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-emerald-400" /> Collection Date
            </label>
            <input
              id="bulk-date-input"
              type="date"
              value={bulkDate}
              onChange={(e) => setBulkDate(e.target.value)}
              className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs focus:outline-none text-white focus:border-emerald-500"
            />
          </div>

          <div>
            <label htmlFor="bulk-field-selector" className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
              Estate Field Block
            </label>
            <select
              id="bulk-field-selector"
              value={bulkField}
              onChange={(e) => setBulkField(e.target.value)}
              className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs focus:outline-none text-white focus:border-emerald-500 font-medium"
            >
              <option value="Field 01">Field 01 - Main Upper</option>
              <option value="Field 02">Field 02 - Valley East</option>
              <option value="Field 03">Field 03 - Venture South</option>
              <option value="Field 04">Field 04 - Lower Flat</option>
              <option value="Lower Division">Lower Division Area</option>
              <option value="Upper Division">Upper Division Area</option>
            </select>
          </div>

          <div>
            <label htmlFor="bulk-weight-input" className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
              Final Dispatch Weight (Kg)
            </label>
            <input
              id="bulk-weight-input"
              type="number"
              step="0.1"
              placeholder="e.g. 154.5"
              value={bulkWeight}
              onChange={(e) => setBulkWeight(e.target.value)}
              className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-emerald-500 text-cyan-400 font-mono font-bold"
            />
          </div>

          {bulkError && (
            <div className="p-3 bg-red-955/20 text-red-200 rounded-lg text-xs leading-5 flex items-center gap-2 border border-red-500/20">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-500" />
              <span>{bulkError}</span>
            </div>
          )}

          {bulkSuccess && (
            <div className="p-3 bg-emerald-955/20 text-emerald-300 rounded-lg text-xs leading-5 flex items-center gap-2 font-medium border border-emerald-500/20">
              <CheckCircle className="w-5 h-5 flex-shrink-0 text-emerald-400" />
              <span>{bulkSuccess}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={bulkLoading}
            className="w-full bg-slate-100 hover:bg-white text-slate-950 font-bold py-2.5 rounded-lg text-xs md:text-sm font-display uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-inner transition-colors"
          >
            {bulkLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Registering weight dispatch...
              </>
            ) : (
              <>
                <ArrowDownToLine className="w-4 h-4" />
                REGISTER DISPATCH WEIGHT
              </>
            )}
          </button>
        </form>

        {/* Informative helper banner */}
        <div className="bg-slate-950 p-4 rounded-xl border border-white/5 space-y-2">
          <h4 className="text-xs font-bold text-slate-350 uppercase font-display tracking-wider">How weights are audited</h4>
          <p className="text-[10.5px] text-slate-500 leading-relaxed">
            Pluckers weigh their leafy crop on standard hanging scales under supervision. Then, all plucked bags are put on a transport lorry where the aggregate dispatch weight is taken.
            We record both scales here to verify accuracy, detect transport siphoning, shrinkage, or scales error.
          </p>
        </div>

      </div>

    </div>
  );
}
