import React, { useState, useEffect } from 'react';
import { Salary } from '../types';
import { DollarSign, Printer, ArrowRight, ClipboardCheck, Sparkles, Loader2, CheckCircle, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function PayslipsModule() {
  const [salaries, setSalaries] = useState<Salary[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>('5'); // May
  const [selectedYear, setSelectedYear] = useState<string>('2026');
  
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isFetching, setIsFetching] = useState<boolean>(false);
  
  const [processingSuccess, setProcessingSuccess] = useState<string>('');
  const [processingError, setProcessingError] = useState<string>('');
  
  const [activePayslip, setActivePayslip] = useState<Salary | null>(null);

  useEffect(() => {
    fetchSalaries();
  }, [selectedMonth, selectedYear]);

  const fetchSalaries = async () => {
    setIsFetching(true);
    setProcessingError('');
    try {
      const response = await fetch(`/api/salaries?month=${selectedMonth}&year=${selectedYear}`);
      if (response.ok) {
        const data = await response.json();
        setSalaries(data);
      }
    } catch (err: any) {
      console.error('Error fetching salaries:', err);
    } finally {
      setIsFetching(false);
    }
  };

  const processPeriodSalaries = async () => {
    setIsProcessing(true);
    setProcessingError('');
    setProcessingSuccess('');
    try {
      const response = await fetch('/api/salaries/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          month: selectedMonth,
          year: selectedYear,
          cashWorkRate: 80,   // Standard Rate per KG for cash work LKR 80
          checkrollRate: 60   // Standard Rate per KG for checkroll LKR 60
        })
      });

      const resData = await response.json();
      if (!response.ok) {
        throw new Error(resData.error || 'Failed to process salaries.');
      }

      setProcessingSuccess(`Salaries processed successfully! Generated ${resData.count} payslips for period ${selectedMonth}/${selectedYear}.`);
      fetchSalaries();
    } catch (err: any) {
      setProcessingError(err.message || 'Error occurred while running salary processor.');
    } finally {
      setIsProcessing(false);
    }
  };

  const printPayslipElement = () => {
    window.print();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="payslips-module-root">
      
      {/* Salary controller & records (Left - 7 cols) */}
      <div className="lg:col-span-7 glass-panel p-6 rounded-2xl border border-white/10 shadow-2xl space-y-6">
        
        <div className="border-b border-white/5 pb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold font-display text-white">Salary Processing Center</h2>
            <p className="text-xs text-slate-400">Close accounts and calculate statutory payslips (වැටුප් සැකසීම)</p>
          </div>
        </div>

        {/* Controls block */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 bg-slate-950 border border-white/5 rounded-xl">
          <div>
            <label htmlFor="sal-month" className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Pay Month</label>
            <select
              id="sal-month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full bg-slate-900 border border-white/10 rounded-lg p-2 text-xs font-semibold text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="1">January (01)</option>
              <option value="2">February (02)</option>
              <option value="3">March (03)</option>
              <option value="4">April (04)</option>
              <option value="5">May (05)</option>
              <option value="6">June (06)</option>
              <option value="7">July (07)</option>
              <option value="8">August (08)</option>
              <option value="9">September (09)</option>
              <option value="10">October (10)</option>
              <option value="11">November (11)</option>
              <option value="12">December (12)</option>
            </select>
          </div>

          <div>
            <label htmlFor="sal-year" className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Pay Year</label>
            <select
              id="sal-year"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-full bg-slate-900 border border-white/10 rounded-lg p-2 text-xs font-semibold text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="2025">2025</option>
              <option value="2026">2026</option>
              <option value="2027">2027</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              onClick={processPeriodSalaries}
              disabled={isProcessing}
              className="w-full bg-gradient-to-r from-emerald-600 to-teal-650 hover:from-emerald-500 hover:to-teal-550 text-slate-950 disabled:bg-slate-900/60 disabled:text-slate-655 text-xs py-2 px-3 rounded-lg font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors uppercase font-display tracking-wider"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-950" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-slate-950" />
                  <span>Process Salaries</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Processing alerts */}
        <AnimatePresence mode="wait">
          {processingError && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="p-3 bg-red-950/30 text-red-200 rounded-lg text-xs flex items-center gap-2 border border-red-500/20"
            >
              <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0" />
              <span>{processingError}</span>
            </motion.div>
          )}

          {processingSuccess && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="p-3 bg-emerald-950/30 text-emerald-300 rounded-lg text-xs flex items-center gap-2 border border-emerald-500/20 font-medium"
            >
              <CheckCircle className="w-4.5 h-4.5 text-emerald-400 flex-shrink-0" />
              <span>{processingSuccess}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Paid computed registers */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-350 font-display">Salary Register for division ({selectedMonth}/{selectedYear})</h3>

          {isFetching ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-500 font-mono text-xs">
              <Loader2 className="w-7 h-7 animate-spin text-emerald-400 mb-2" />
              Loading payroll records...
            </div>
          ) : salaries.length === 0 ? (
            <div className="text-center py-16 border border-dashed border-white/5 rounded-xl space-y-3 text-slate-500 text-xs">
              <ClipboardCheck className="w-8 h-8 text-slate-700 mx-auto" />
              <p className="font-bold text-slate-400">No active calculated records found</p>
              <p className="text-[10px] text-slate-600 max-w-sm mx-auto leading-relaxed">
                Click "Process Salaries" above to fetch active field plucking weighing books and sundry duty sheets into payroll vouchers!
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/5 border border-white/10 rounded-xl overflow-hidden shadow-md">
              {salaries.map((s) => (
                <div
                  key={s.id}
                  onClick={() => setActivePayslip(s)}
                  className={`flex items-center justify-between p-3.5 transition-colors cursor-pointer text-xs ${
                    activePayslip?.id === s.id ? 'bg-emerald-500/10 border-l-2 border-emerald-400 text-white font-medium' : 'bg-transparent hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="bg-white/5 text-slate-305 rounded-lg py-1.5 px-2.5 font-mono font-bold text-[10px] border border-white/5">
                      {s.labour_number}
                    </div>
                    <div>
                      <span className="font-bold text-slate-100 block text-[13px]">{s.full_name}</span>
                      <span className="text-[10px] text-slate-500 font-mono">Month yield: {Number(s.checkroll_kg || 0) + Number(s.cash_work_kg || 0)} Kg</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="text-[10px] text-slate-500 block font-mono">Net wages paid:</span>
                      <span className="font-mono font-bold text-emerald-400 text-[13px] neon-text-green">LKR {Number(s.net_salary).toFixed(0)}</span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-500" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

      {/* Payslip Greeting Card - printable (Right - 5 cols) */}
      <div className="lg:col-span-5 relative" id="payslip-preview-area">
        {activePayslip ? (
          <div className="bg-slate-900 p-6 rounded-2xl shadow-xl border border-white/10 space-y-6 print:bg-white print:text-black print:border-none print:shadow-none font-sans">
            
            {/* Stamp header */}
            <div className="text-center pb-4 border-b border-dashed border-white/10 print:border-slate-300">
              <span className="text-[10px] uppercase font-bold tracking-widest text-emerald-400 block font-mono">Official Payslip Voucher</span>
              <h1 className="text-lg font-bold font-display text-white print:text-black">Isuru Plantation estate</h1>
              <p className="text-[10px] text-slate-500 font-mono">Labour Management & Payroll ledger platform</p>
            </div>

            {/* General info */}
            <div className="grid grid-cols-2 gap-x-2 gap-y-3 p-3.5 bg-slate-950 rounded-xl text-[11px] font-mono border border-white/5 print:bg-slate-50 print:border-slate-300 print:text-black">
              <div>
                <span className="text-slate-500 block text-[10px]">Labour ID:</span>
                <span className="font-bold text-slate-300 print:text-black">{activePayslip.labour_number}</span>
              </div>
              <div>
                <span className="text-slate-505 block text-[10px]">Full Name:</span>
                <span className="font-bold text-white print:text-black truncate block">{activePayslip.full_name}</span>
              </div>
              <div className="border-t border-white/5 print:border-slate-300 pt-2 col-span-2"></div>
              <div>
                <span className="text-slate-500 block text-[10px]">Pay Period:</span>
                <span className="font-bold text-slate-300 print:text-black">Month: {selectedMonth === '5' ? 'May' : selectedMonth} / {selectedYear}</span>
              </div>
              <div>
                <span className="text-slate-505 block text-[10px]">Processed Date:</span>
                <span className="font-bold text-slate-400 print:text-black">2026-05-22</span>
              </div>
            </div>

            {/* Pay components details */}
            <div className="space-y-3.5">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider font-display border-b border-white/10 pb-1 print:text-black print:border-slate-300">Earnings breakdown</h4>
              
              <div className="space-y-2 text-xs font-mono">
                {/* Checkroll component */}
                <div className="flex justify-between text-slate-301 print:text-black">
                  <div>
                    <span className="block">Checkroll Weight plucking</span>
                    <span className="text-[10px] text-slate-500">Yield: {Number(activePayslip.checkroll_kg || 0).toFixed(1)} Kg @ LKR 60</span>
                  </div>
                  <span className="font-semibold text-slate-100 print:text-black">LKR {(Number(activePayslip.checkroll_kg || 0) * 60).toFixed(0)}</span>
                </div>

                {/* Cash work component */}
                <div className="flex justify-between text-slate-102 print:text-black">
                  <div>
                    <span className="block">Cash Work plucking (Overtime)</span>
                    <span className="text-[10px] text-slate-500">Yield: {Number(activePayslip.cash_work_kg || 0).toFixed(1)} Kg @ LKR 80</span>
                  </div>
                  <span className="font-semibold text-slate-100 print:text-black">LKR {(Number(activePayslip.cash_work_kg || 0) * 80).toFixed(0)}</span>
                </div>

                {/* Sundry days earned */}
                <div className="flex justify-between pt-1 border-t border-white/5 print:border-slate-200 text-slate-103 print:text-black">
                  <div>
                    <span className="block">Sundry Work allocated</span>
                    <span className="text-[10px] text-slate-500">Total sundry wages recorded</span>
                  </div>
                  <span className="font-semibold text-slate-100 print:text-black">LKR {Number(activePayslip.other_amount || 0).toFixed(0)}</span>
                </div>

                {/* Gross wages */}
                <div className="flex justify-between pt-2 border-t border-white/10 print:border-slate-400 text-white print:text-black font-bold">
                  <span>Gross estate Earnings:</span>
                  <span className="text-white print:text-black">LKR {Number(activePayslip.gross_salary || 0).toFixed(0)}</span>
                </div>
              </div>
            </div>

            {/* Deductions statutory */}
            <div className="space-y-3.5">
              <h4 className="text-xs font-bold text-slate-405 uppercase tracking-wider font-display border-b border-white/10 pb-1 print:text-black print:border-slate-300 font-bold">Statutory Deductions</h4>
              
              <div className="space-y-2 text-xs font-mono text-slate-300 print:text-black">
                <div className="flex justify-between">
                  <div>
                    <span className="block text-slate-300 print:text-black">EPF Deduction (8%)</span>
                    <span className="text-[10px] text-slate-550">Directly from checkroll+sundry wages</span>
                  </div>
                  <span className="text-red-400 font-medium font-sans">-LKR {Number(activePayslip.epf_amount || 0).toFixed(0)}</span>
                </div>

                <div className="flex justify-between text-slate-550 text-[10px]">
                  <div>
                    <span>Estate ETF Contribution (3%)</span>
                    <span className="block italic">Paid by employer to Central Board</span>
                  </div>
                  <span>LKR {Number(activePayslip.etf_amount || 0).toFixed(0)}</span>
                </div>
              </div>
            </div>

            {/* Final wages summary */}
            <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-xl flex items-center justify-between font-mono print:bg-slate-100 print:border-slate-400">
              <div>
                <span className="text-slate-400 print:text-slate-700 block text-[10.5px] uppercase font-bold">NET BANK DEPOSIT (Wages paid):</span>
                <span className="text-lg font-black text-emerald-400 print:text-black neon-text-green">LKR {Number(activePayslip.net_salary).toFixed(0)}</span>
              </div>
              <button
                onClick={printPayslipElement}
                className="bg-emerald-600 hover:bg-emerald-505 text-slate-950 p-2.5 rounded-lg cursor-pointer transition-colors"
                title="Print Payslip"
              >
                <Printer className="w-4 h-4 text-slate-950" />
              </button>
            </div>

            {/* Authorization sign-off block */}
            <div className="grid grid-cols-2 gap-4 text-center text-[10px] text-slate-500 print:text-black font-mono pt-6 border-t border-dashed border-white/10 print:border-slate-300">
              <div>
                <div className="h-8 border-b border-white/5 print:border-slate-300 mx-auto w-32"></div>
                <span className="mt-1 block">Prepared By Accountant</span>
              </div>
              <div>
                <div className="h-8 border-b border-white/5 print:border-slate-300 mx-auto w-32"></div>
                <span className="mt-1 block">Authorized Estate Manager</span>
              </div>
            </div>

          </div>
        ) : (
          <div className="glass-panel p-8 border border-dashed border-white/10 rounded-2xl text-center py-24 text-slate-505 text-xs space-y-2 h-full flex flex-col items-center justify-center">
            <ClipboardCheck className="w-10 h-10 text-slate-705" />
            <p className="font-extrabold text-slate-300 uppercase tracking-widest text-xs">Verify salary voucher</p>
            <p className="text-slate-500 leading-relaxed max-w-xs">
              Preview official computed estate payslip voucher slip by clicking any completed worker row in the register.
            </p>
          </div>
        )}
      </div>

    </div>
  );
}
