import React, { useState, useEffect, useRef } from 'react';
import { Labour, JobCode, SundryWork } from '../types';
import { 
  Clock, Play, Square, User, AlertCircle, Sparkles, Plus, 
  Loader2, CheckCircle, Sliders, X, Check, EyeOff, ClipboardList
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface SundryModuleProps {
  labours: Labour[];
  jobCodes: JobCode[];
  onDataAdded: () => void;
}

interface ActiveJob {
  id: string;
  labour_id: number;
  labour_name: string;
  labour_number: string;
  field_name: string;
  job_code_id: number;
  job_code: string;
  job_description: string;
  category: 'Cash Work' | 'Unregistered' | 'General';
  startedAt: string; // ISO String
}

export default function SundryModule({ labours, jobCodes, onDataAdded }: SundryModuleProps) {
  // Master On/Off Switch
  const [isSundryModeOn, setIsSundryModeOn] = useState<boolean>(true);

  // Form states
  const [selectedLabour, setSelectedLabour] = useState<string>('');
  const [selectedJobCode, setSelectedJobCode] = useState<string>('');
  const [selectedField, setSelectedField] = useState<string>('Field 02');
  const [jobCategory, setJobCategory] = useState<'Cash Work' | 'Unregistered' | 'General'>('General');
  const [dailyWages, setDailyWages] = useState<string>('1500'); // LKR 1500/day

  // Active jobs listing with live timers
  const [activeJobs, setActiveJobs] = useState<ActiveJob[]>([]);
  const [nowTime, setNowTime] = useState<number>(Date.now());

  // Cancel overlay state
  const [cancellingJobId, setCancellingJobId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('');
  const [cancelErrorMessage, setCancelErrorMessage] = useState<string>('');

  // Settle states
  const [settledJournal, setSettledJournal] = useState<SundryWork[]>([]);
  const [loadingEntries, setLoadingEntries] = useState<boolean>(false);
  const [formSuccessMessage, setFormSuccessMessage] = useState<string>('');
  const [formErrorMessage, setFormErrorMessage] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Ticks for calculating elapsed durations
  useEffect(() => {
    const clock = setInterval(() => {
         setNowTime(Date.now());
    }, 1000);

    // Initial load
    fetchSundryJournal();

    // Default first job code
    const baseCode = jobCodes.find(jc => jc.code.startsWith('SN'));
    if (baseCode) {
         setSelectedJobCode(baseCode.id.toString());
    } else if (jobCodes.length > 0) {
         setSelectedJobCode(jobCodes[0].id.toString());
    }

    // Load active jobs from localStorage if present
    const cached = localStorage.getItem('alona_active_sundry_jobs');
    if (cached) {
         try {
           setActiveJobs(JSON.parse(cached));
         } catch (e) {
           console.error('Failed to parse cached active jobs', e);
         }
    }

    return () => clearInterval(clock);
  }, [jobCodes]);

  const saveActiveJobsToCache = (updatedList: ActiveJob[]) => {
    setActiveJobs(updatedList);
    localStorage.setItem('alona_active_sundry_jobs', JSON.stringify(updatedList));
  };

  const fetchSundryJournal = async () => {
    setLoadingEntries(true);
    try {
      const response = await fetch('/api/sundry-works');
      if (response.ok) {
        const data = await response.json();
        setSettledJournal(data);
      }
    } catch (err) {
      console.error('Error fetching sundry log', err);
    } finally {
      setLoadingEntries(false);
    }
  };

  // ON JOB (Assign & Activate)
  const handleActivateJob = () => {
    setFormErrorMessage('');
    setFormSuccessMessage('');

    if (!selectedLabour) {
         setFormErrorMessage('Please select a Worker/Laborer before activating task! (සේවකයා තෝරන්න.)');
         return;
    }
    if (!selectedJobCode) {
         setFormErrorMessage('Please select a valid Job Description code! (ජොබ් කෝඩ් එකක් තෝරන්න.)');
         return;
    }

    // Capture laborer and job metadata
    const worker = labours.find(l => l.id === parseInt(selectedLabour));
    const jobItem = jobCodes.find(jc => jc.id === parseInt(selectedJobCode));

    if (!worker || !jobItem) {
         setFormErrorMessage('Worker or Job selection index is corrupt.');
         return;
    }

    const newJob: ActiveJob = {
         id: 'job_' + Date.now() + '_' + Math.floor(Math.random() * 100),
         labour_id: worker.id,
         labour_name: worker.full_name,
         labour_number: worker.labour_number,
         field_name: selectedField,
         job_code_id: jobItem.id,
         job_code: jobItem.code,
         job_description: jobItem.description,
         category: jobCategory,
         startedAt: new Date().toISOString()
    };

    const updated = [newJob, ...activeJobs];
    saveActiveJobsToCache(updated);

    // Clear worker select to prevent quick double triggers, keep fields setup
    setSelectedLabour('');
    setFormSuccessMessage(`Task successfully activated for worker ${worker.full_name}! (වැඩ ඇරඹුනා)`);
    setTimeout(() => setFormSuccessMessage(''), 4000);
  };

  // COMPLETE Button (Saves to backend)
  const handleCompleteJob = async (job: ActiveJob) => {
    setFormErrorMessage('');
    setFormSuccessMessage('');
    setIsSubmitting(true);

    try {
      const payload = {
        labour_id: job.labour_id,
        date: new Date().toISOString().split('T')[0],
        daily_wages: parseFloat(dailyWages),
        deduction: 0,
        deduct_reason: null,
        job_code_id: job.job_code_id,
        field_name: job.field_name,
        apply_etf_epf: true,
        etf_amount: (parseFloat(dailyWages) * 0.03).toFixed(2),
        epf_amount: (parseFloat(dailyWages) * 0.08).toFixed(2),
        gratuity_amount: 0,
        day: new Date().getDate()
      };

      const res = await fetch('/api/sundry-works', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error || 'Server rejected completed sundry mapping.');
      }

      // Remove from active tasks with success animation
      const updated = activeJobs.filter(j => j.id !== job.id);
      saveActiveJobsToCache(updated);

      setFormSuccessMessage(`Job successfully completed and archived for ${job.labour_name}! (වැඩේ සාර්ථකව අවසන් විය)`);
      fetchSundryJournal();
      onDataAdded();
    } catch (err: any) {
      setFormErrorMessage(err.message || 'Could not serialize completed sundry data.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // CANCEL Button Handler (Aborts and requires cancellation reason "හේතුව")
  const handleCancelTrigger = (jobId: string) => {
    setCancellingJobId(jobId);
    setCancelReason('');
    setCancelErrorMessage('');
  };

  const handleConfirmCancel = (jobId: string) => {
    if (!cancelReason.trim()) {
         setCancelErrorMessage('Please specify the reason for cancellation (හේතුව)!');
         return;
    }

    // Abort job from active tracking list
    const updated = activeJobs.filter(j => j.id !== jobId);
    saveActiveJobsToCache(updated);

    // Prompt user
    setFormSuccessMessage(`Task cancelled successfully. Reason logged: "${cancelReason}"`);
    setCancellingJobId(null);
    setCancelReason('');
    setTimeout(() => setFormSuccessMessage(''), 4000);
  };

  // Live Timer Helper calculating exact seconds
  const calculateElapsedString = (startedAtIso: string) => {
    const start = new Date(startedAtIso).getTime();
    const elapsedMs = Math.max(0, nowTime - start);
    
    const hrs = Math.floor(elapsedMs / 3600000);
    const mins = Math.floor((elapsedMs % 3600000) / 60000);
    const secs = Math.floor((elapsedMs % 60000) / 1000);
    
    return `${hrs.toString().padStart(2, '0')} : ${mins.toString().padStart(2, '0')} : ${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="sundry-module-root">
      
      {/* 1. SUNDRY CONTROL CENTER / CREATION CONSOLE (Left side) - 7 Columns */}
      <div className="lg:col-span-7 flex flex-col space-y-6">
        
        {/* Neon toggle panel */}
        <div className="glass-panel p-6 rounded-2xl border border-white/10 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-3xl pointer-events-none"></div>

          <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-6">
            <div>
              <span className="text-[10px] uppercase font-mono font-black text-amber-400 tracking-widest block mb-0.5">Scheduling matrix & rosters</span>
              <h2 className="text-xl font-bold font-display text-white">Sundry & Work Order Tracker ("සන්රි")</h2>
            </div>

            {/* Master Switch */}
            <div className="flex items-center gap-3">
              <span className={`text-xs font-bold uppercase tracking-wider font-mono ${
                isSundryModeOn ? 'text-amber-400 neon-text-cyan' : 'text-slate-500'
              }`}>
                {isSundryModeOn ? "SUNDRY ON" : "SUNDRY OFF"}
              </span>

              <button
                type="button"
                onClick={() => setIsSundryModeOn(!isSundryModeOn)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none cursor-pointer border ${
                  isSundryModeOn ? 'bg-amber-500/35 border-amber-400/80 shadow-[0_0_8px_rgba(245,158,11,0.5)]' : 'bg-slate-900 border-white/10'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    isSundryModeOn ? 'translate-x-6 bg-amber-400' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {!isSundryModeOn ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-center py-10 bg-slate-950/40 rounded-xl border border-white/5 flex flex-col items-center justify-center space-y-3"
              >
                <EyeOff className="w-8 h-8 text-slate-600" />
                <h3 className="font-bold text-slate-400">Creation Form Locked</h3>
                <p className="text-xs text-slate-600 max-w-sm leading-relaxed">
                  Turn the "Sundry" master neon switch to ON to activate scheduling form and start tracking ongoing field laborer shifts.
                </p>
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="space-y-4"
              >
                {/* Select Laborer */}
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-amber-400" />
                    Select Laborer to Deploy (සේවකයා තෝරන්න)
                  </label>
                  <select
                    value={selectedLabour}
                    onChange={(e) => setSelectedLabour(e.target.value)}
                    className="w-full bg-slate-900/85 border border-white/10 rounded-xl px-4 py-3 text-sm text-slate-100 font-medium focus:outline-none focus:border-amber-400"
                  >
                    <option value="">-- Choose Assigned Worker --</option>
                    {labours.map(lab => (
                      <option key={lab.id} value={lab.id}>
                        {lab.labour_number} - {lab.full_name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Select Field block & Job Code */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                      Estate Field Blocks
                    </label>
                    <select
                      value={selectedField}
                      onChange={(e) => setSelectedField(e.target.value)}
                      className="w-full bg-slate-900/85 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-slate-200"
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
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                      Sundry Duty Task Description
                    </label>
                    <select
                      value={selectedJobCode}
                      onChange={(e) => setSelectedJobCode(e.target.value)}
                      className="w-full bg-slate-900/85 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-slate-200"
                    >
                      <option value="">-- select Job Code --</option>
                      {jobCodes.filter(jc => !jc.code.startsWith('PL')).map((jc) => (
                        <option key={jc.id} value={jc.id}>
                          {jc.code} - {jc.description}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Job Category Sector: 3-Way Segment Button [Cash Work | Unregistered | General] */}
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Job Category Classification
                  </label>
                  <div className="bg-slate-950 p-1.5 rounded-xl border border-white/5 grid grid-cols-3 gap-1.5">
                    {(['Cash Work', 'Unregistered', 'General'] as const).map((cat) => {
                      const isSel = jobCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setJobCategory(cat)}
                          className={`py-2 px-1 text-xs font-extrabold uppercase tracking-wider rounded-lg transition-all cursor-pointer ${
                            isSel 
                              ? 'bg-amber-500 text-slate-950 shadow-[0_0_8px_rgba(245,158,11,0.4)]'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Rate details wages */}
                <div className="grid grid-cols-2 gap-4 p-4 bg-slate-950/80 rounded-xl border border-white/5">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Shift wages (LKR)</label>
                    <input
                      type="number"
                      value={dailyWages}
                      onChange={(e) => setDailyWages(e.target.value)}
                      className="w-full bg-slate-900 border border-white/10 rounded-lg py-1.5 px-3 text-xs font-bold font-mono text-amber-400"
                    />
                  </div>
                  <div className="flex flex-col justify-end">
                    <span className="text-[10px] text-slate-500 font-bold block mb-1">Live exchange value:</span>
                    <span className="text-xs font-bold font-mono text-emerald-400">EPF & ETF Automatic Deducts</span>
                  </div>
                </div>

                {/* Alert banners */}
                <AnimatePresence mode="wait">
                  {formErrorMessage && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="p-3 bg-red-950/30 text-red-200 border border-red-500/20 rounded-xl text-xs flex items-center gap-2"
                    >
                      <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                      <span>{formErrorMessage}</span>
                    </motion.div>
                  )}
                  {formSuccessMessage && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="p-3 bg-emerald-950/30 text-emerald-300 border border-emerald-500/20 rounded-xl text-xs flex items-center gap-2 font-medium animate-pulse"
                    >
                      <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                      <span>{formSuccessMessage}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* ON JOB Trigger */}
                <button
                  type="button"
                  onClick={handleActivateJob}
                  className="w-full bg-slate-100 hover:bg-white text-slate-950 font-black py-3 px-4 rounded-xl text-xs transition-colors tracking-widest font-display flex items-center justify-center gap-2 uppercase cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-slate-950" />
                  <span>ON JOB (Assign & Activate)</span>
                </button>

              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* COMPLETED SUNDRY ROLL HISTORY */}
        <div className="glass-panel p-6 rounded-2xl border border-white/10 shadow-2xl relative">
          <div className="border-b border-white/5 pb-3 mb-4 flex justify-between items-center">
            <div>
              <h3 className="font-bold text-sm font-display text-white">Sunday/Work-Shift Ledger Journal</h3>
              <p className="text-xs text-slate-400">Successfully archived shifts compare logs</p>
            </div>
            
            <button
              onClick={fetchSundryJournal}
              className="text-xs text-amber-400 hover:text-amber-300 font-mono font-bold uppercase transition-all"
            >
              Refresh
            </button>
          </div>

          {loadingEntries ? (
            <div className="flex flex-col items-center justify-center py-6 text-slate-500 text-xs font-mono">
              <Loader2 className="w-5 h-5 animate-spin text-amber-400 mb-2" />
              Fetching DB rosters...
            </div>
          ) : settledJournal.length === 0 ? (
            <p className="text-xs text-slate-500 italic py-4 text-center">No completed sundries recorded today.</p>
          ) : (
            <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
              {settledJournal.map((entry) => {
                const wages = Number(entry.daily_wages);
                const deduct = Number(entry.deduction || 0);
                const net = wages - deduct;
                return (
                  <div key={entry.id} className="bg-slate-900/60 p-3 rounded-xl border border-white/5 flex items-center justify-between text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white block">{entry.labour_name}</span>
                        <span className="text-[10px] font-mono text-amber-400">[{entry.job_code}]</span>
                      </div>
                      <span className="text-[10px] text-slate-400 block font-sans">Portion: {entry.field_name}</span>
                    </div>

                    <div className="text-right font-mono text-slate-300">
                      <span className="text-[9px] block text-slate-500">Net Wages Paid:</span>
                      <span className="font-bold text-emerald-400">LKR {net.toFixed(0)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>

      {/* 2. ACTIVE TASK CARD TRACKING MATRIX (The List View) - 5 Columns */}
      <div className="lg:col-span-5 flex flex-col space-y-6">
        <div className="glass-panel p-5 rounded-2xl border border-white/10 shadow-2xl flex flex-col h-full min-h-[500px]">
          
          <div className="border-b border-white/5 pb-3.5 mb-4 flex justify-between items-center select-none">
            <div>
              <h3 className="font-bold text-sm font-display tracking-widest uppercase text-white">Live Operations matrix</h3>
              <p className="text-xs text-slate-400">ongoing active tasks with digital tickers</p>
            </div>
            
            {/* Counts badge */}
            <span className="bg-amber-500/10 text-amber-400 border border-amber-400/20 font-bold px-2.5 py-0.5 rounded-full text-xs">
              {activeJobs.length} active
            </span>
          </div>

          {activeJobs.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-20 text-center select-none text-slate-500 space-y-4">
              <ClipboardList className="w-10 h-10 text-slate-700 animate-pulse" />
              <div className="space-y-1">
                <p className="font-bold text-slate-400">No Active Shifts Tracking</p>
                <p className="text-xs text-slate-650 max-w-xs leading-relaxed">
                  Start an ON JOB deploy action on the left board to spawn simulated real-time ticking rosters.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5 max-h-[600px] overflow-y-auto pr-1">
              <AnimatePresence>
                {activeJobs.map((job) => {
                  const isThisCancelling = cancellingJobId === job.id;
                  
                  return (
                    <motion.div
                      key={job.id}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.2 }}
                      className="bg-slate-950/80 p-4.5 rounded-xl border border-white/5 space-y-3 relative overflow-hidden"
                    >
                      {/* Cyan neon border indicator */}
                      <div className="absolute top-0 bottom-0 left-0 w-1.5 bg-amber-400"></div>

                      <div className="flex justify-between items-center pl-2">
                        <span className="font-bold text-white text-xs">{job.labour_name}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[9px] bg-white/5 text-slate-300 font-bold px-2 py-0.5 rounded">
                            {job.job_code}
                          </span>
                          
                          {/* Glowing PENDING Badge */}
                          <span className="bg-amber-400/10 text-amber-400 border border-amber-400/20 text-[9px] font-extrabold px-1.5 py-0.5 rounded animate-pulse">
                            PENDING
                          </span>
                        </div>
                      </div>

                      <div className="pl-2 space-y-1 text-[10.5px] text-slate-400">
                        <div className="flex justify-between">
                          <span>Division: Block:</span>
                          <span className="text-slate-100 font-semibold">{job.field_name}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Shift class:</span>
                          <span className="text-amber-400 font-mono font-bold text-[10px] uppercase">
                            {job.category}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Deployed timestamp:</span>
                          <span className="font-mono">{new Date(job.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                      </div>

                      {/* Live Ticking Elapsed Timer (HH : MM : SS) */}
                      <div className="pl-2 py-2 bg-slate-900/50 rounded-lg border border-white/5 text-center flex items-center justify-between">
                        <span className="text-[9px] uppercase font-mono font-bold text-slate-500 tracking-wider">Elapsed Shift:</span>
                        <div className="text-lg font-mono font-black text-amber-400 px-3 py-1 bg-slate-950 border border-amber-500/20 rounded">
                          {calculateElapsedString(job.startedAt)}
                        </div>
                      </div>

                      {/* Abort cancellation dialog box */}
                      <AnimatePresence>
                        {isThisCancelling && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="bg-red-950/20 border border-red-500/20 p-2.5 rounded-lg space-y-2 text-xs"
                          >
                            <label className="text-[9px] uppercase font-bold text-red-400 tracking-wider block">
                              MANDATORY CANCELLATION REASON (හේතුව) *
                            </label>
                            
                            <input
                              type="text"
                              value={cancelReason}
                              onChange={(e) => setCancelReason(e.target.value)}
                              placeholder="e.g. Weather disruption / Shift short..."
                              className="w-full bg-slate-900 border border-red-500/30 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none"
                              required
                            />

                            {cancelErrorMessage && (
                              <p className="text-[10px] text-red-400 font-medium font-sans leading-none">{cancelErrorMessage}</p>
                            )}

                            <div className="flex gap-2 justify-end">
                              <button
                                type="button"
                                onClick={() => setCancellingJobId(null)}
                                className="bg-slate-900 border border-white/5 text-white p-1 rounded-md text-[10px] font-bold"
                              >
                                BACK
                              </button>
                               <button
                                type="button"
                                onClick={() => handleConfirmCancel(job.id)}
                                className="bg-red-500 hover:bg-red-600 text-white leading-none p-1 px-2.5 rounded-md text-[10px] font-bold uppercase transition-all"
                              >
                                ABORT ORDER
                              </button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Regular Actions block */}
                      {!isThisCancelling && (
                        <div className="pl-2 pt-1 grid grid-cols-2 gap-2 text-xs font-semibold">
                          <button
                            type="button"
                            onClick={() => handleCancelTrigger(job.id)}
                            className="bg-slate-900 border border-red-500/20 text-red-400 p-2 rounded-lg text-center hover:bg-slate-800 cursor-pointer flex items-center justify-center gap-1.5 transition-colors uppercase font-mono text-[10px]"
                          >
                            <X className="w-3.5 h-3.5 text-red-500" />
                            <span>CANCEL</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleCompleteJob(job)}
                            disabled={isSubmitting}
                            className="bg-gradient-to-r from-emerald-600/30 to-teal-650/30 border border-emerald-500/20 text-emerald-200 p-2 rounded-lg text-center hover:from-emerald-600/40 hover:to-teal-650/40 cursor-pointer flex items-center justify-center gap-1.5 transition-colors uppercase font-mono text-[10px]"
                          >
                            {isSubmitting ? (
                              <Loader2 className="w-3 h-3 animate-spin text-emerald-400" />
                            ) : (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            )}
                            <span>COMPLETE</span>
                          </button>
                        </div>
                      )}

                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}

        </div>
      </div>

    </div>
  );
}
