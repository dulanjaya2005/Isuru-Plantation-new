import React, { useState, useEffect } from 'react';
import { Labour, JobCode, Deduction } from '../types';
import { 
  Scale, Bluetooth, User, Calendar, Clock, Plus, Trash2, 
  Loader2, CheckCircle, AlertTriangle, Settings, RefreshCw, Radio, X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface PluginModuleProps {
  labours: Labour[];
  jobCodes: JobCode[];
  onDataAdded: () => void;
}

export default function PluginModule({ labours, jobCodes, onDataAdded }: PluginModuleProps) {
  // Bluetooth references to handle live subscriptions & garbage collection
  const connectedDeviceRef = React.useRef<any>(null);
  const activeCharRef = React.useRef<any>(null);
  const serialBufferRef = React.useRef<string>('');

  // Form State
  const [selectedLabour, setSelectedLabour] = useState<string>('');
  const [workType, setWorkType] = useState<'CHECKROLL' | 'CASH_WORK' | 'UNREGISTERED'>('CHECKROLL');
  const [fieldName, setFieldName] = useState<string>('Field 01');
  const [selectedJobCode, setSelectedJobCode] = useState<string>('');
  const [collectionTime, setCollectionTime] = useState<string>('');
  const [currentDate, setCurrentDate] = useState<string>('');

  // Weight logic
  const [liveScaleWeight, setLiveScaleWeight] = useState<number>(0.00);
  const [parkedWeight, setParkedWeight] = useState<number | null>(null);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [isHapticActive, setIsHapticActive] = useState<boolean>(false);
  
  // Bluetooth Panel State
  const [isBluetoothConnected, setIsBluetoothConnected] = useState<boolean>(false);
  const [bluetoothDeviceName, setBluetoothDeviceName] = useState<string>('');
  const [isConnectingBt, setIsConnectingBt] = useState<boolean>(false);
  const [btErrorMessage, setBtErrorMessage] = useState<string>('');
  const [autoReconnectCount, setAutoReconnectCount] = useState<number>(0);
  const [isHighSpeedStreaming, setIsHighSpeedStreaming] = useState<boolean>(false);
  
  // Connect Modal status
  const [isConnectModalActive, setIsConnectModalActive] = useState<boolean>(false);

  // Background base weight to prevent dry/empty zeros for simulated fallback
  const [simulatedOffset, setSimulatedOffset] = useState<number>(24.3);

  // Deductions State
  const [deductions, setDeductions] = useState<Deduction[]>([
    { deduction_type: 'Bag Tare Weight', kg_amount: 1.2, notes: 'Standard tare bag deduction' }
  ]);
  const [newDecType, setNewDecType] = useState<string>('Water Deduction');
  const [newDecAmount, setNewDecAmount] = useState<string>('0.5');
  const [newDecNotes, setNewDecNotes] = useState<string>('');

  // Bulk weight logs
  const [todayEntries, setTodayEntries] = useState<any[]>([]);
  const [isLoadingEntries, setIsLoadingEntries] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submissionSuccess, setSubmissionSuccess] = useState<string>('');
  const [submissionError, setSubmissionError] = useState<string>('');

  // Clock tick & fetch entries
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setCollectionTime(now.toTimeString().split(' ')[0]);
      setCurrentDate(now.toISOString().split('T')[0]);
    }, 1000);

    if (jobCodes.length > 0) {
      setSelectedJobCode(jobCodes[0].id.toString());
    }

    fetchLoggedWeighings();

    return () => {
      clearInterval(timer);
      // Clean up Bluetooth links on component unmount
      try {
        if (activeCharRef.current) {
          const { characteristic, handleValueChange } = activeCharRef.current;
          characteristic.removeEventListener('characteristicvaluechanged', handleValueChange);
        }
        if (connectedDeviceRef.current && connectedDeviceRef.current.gatt.connected) {
          connectedDeviceRef.current.gatt.disconnect();
        }
      } catch (e) {
        console.warn('Silent unmount BLE connection cleanup:', e);
      }
    };
  }, [jobCodes]);

  // In real Bluetooth mode, we do not auto-calculate/simulate weights when offline.
  // Weight will be 0.00 until a real device is coupled and streams values.
  useEffect(() => {
    if (!isBluetoothConnected) {
      setLiveScaleWeight(0.00);
    }
  }, [isBluetoothConnected]);

  const fetchLoggedWeighings = async () => {
    setIsLoadingEntries(true);
    try {
      const res = await fetch('/api/work-entries');
      if (res.ok) {
        const data = await res.json();
        setTodayEntries(data.slice(0, 10));
      }
    } catch (e) {
      console.error('Failed to load plucking catalog', e);
    } finally {
      setIsLoadingEntries(false);
    }
  };

  // Web Bluetooth API Setup
  const handleConnectBluetooth = async () => {
    setIsConnectingBt(true);
    setBtErrorMessage('');
    
    const nav = navigator as any;
    if (!nav.bluetooth) {
      setBtErrorMessage('Web Bluetooth is only supported on a secure (HTTPS) origin or when opened in a new tab. Connection cannot be simulated.');
      setIsConnectingBt(false);
      return;
    }

    try {
      setBtErrorMessage('Accessing device list over Web Bluetooth...');
      
      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [
          '0000181d-0000-1000-8000-00805f9b34fb', // Standard Weight Scale (0x181D)
          '0000ffe0-0000-1000-8000-00805f9b34fb', // Serial UART Bridge (0xFFE0)
          '6e400001-b5a3-f393-e0a9-e50e24dcca9e'  // Nordic UART RX/TX Service
        ]
      });

      setBluetoothDeviceName(device.name || 'Alona Smart Scale');
      setBtErrorMessage('Establishing secure channels with digital scale...');
      const server = await device.gatt.connect();
      connectedDeviceRef.current = device;

      let characteristic: any = null;
      let isSerialMode = false;

      // 1. Try Weight Scale Service (Standard BLE)
      try {
        setBtErrorMessage('Gathering standard weight service...');
        const service = await server.getPrimaryService('0000181d-0000-1000-8000-00805f9b34fb');
        characteristic = await service.getCharacteristic('00002a98-0000-1000-8000-00805f9b34fb');
        isSerialMode = false;
      } catch (err) {
        console.log('Standard weight channel missed. Checking UART bridge...', err);
        try {
          const service = await server.getPrimaryService('0000ffe0-0000-1000-8000-00805f9b34fb');
          characteristic = await service.getCharacteristic('0000ffe1-0000-1000-8000-00805f9b34fb');
          isSerialMode = true;
        } catch (err2) {
          try {
            const service = await server.getPrimaryService('6e400001-b5a3-f393-e0a9-e50e24dcca9e'); // Nordic UART
            characteristic = await service.getCharacteristic('6e400003-b5a3-f393-e0a9-e50e24dcca9e'); // TX Characteristic (Notify)
            isSerialMode = true;
          } catch (err3) {
            console.log('Alternative mapping attempt failing...');
          }
        }
      }

      // 2. Scan fallback: find any characteristic that notifies/indicates
      if (!characteristic) {
        setBtErrorMessage('Scanning dynamic BLE streams...');
        const services = await server.getPrimaryServices();
        for (const s of services) {
          try {
            const chars = await s.getCharacteristics();
            for (const c of chars) {
              if (c.properties.notify || c.properties.indicate) {
                characteristic = c;
                isSerialMode = true;
                break;
              }
            }
          } catch (e) {
            // Safe ignore
          }
          if (characteristic) break;
        }
      }

      if (characteristic) {
        setBtErrorMessage('Successfully coupled dynamic stream!');
        await characteristic.startNotifications();

        const handleValueChange = (event: any) => {
          const value = event.target.value;
          if (!value) return;

          if (isSerialMode) {
            const decoder = new TextDecoder('utf-8');
            const dataString = decoder.decode(value);
            serialBufferRef.current += dataString;

            if (serialBufferRef.current.includes('\n') || serialBufferRef.current.includes('\r')) {
              const lines = serialBufferRef.current.split(/[\r\n]+/);
              const completedLine = lines[lines.length - 2] || lines[0];
              const match = completedLine.match(/[+\-]?\d+(\.\d+)?/);
              if (match) {
                const parsed = parseFloat(match[0]);
                if (!isNaN(parsed) && parsed >= 0) {
                  setLiveScaleWeight(parsed);
                }
              }
              serialBufferRef.current = lines[lines.length - 1];
            }
          } else {
            try {
              const flags = value.getUint8(0);
              const isLbs = (flags & 0x01) === 1;
              const rawWeightValue = value.getUint16(1, true); // Little endian

              let processedWeight = isLbs ? (rawWeightValue * 0.01) : (rawWeightValue * 0.005);
              if (processedWeight > 1000) {
                processedWeight = processedWeight / 1000;
              } else if (processedWeight > 250 && rawWeightValue < 10000) {
                processedWeight = processedWeight / 10;
              }

              setLiveScaleWeight(parseFloat(Math.max(0, processedWeight).toFixed(2)));
            } catch (err) {
              console.error('Binary weight parser exception:', err);
            }
          }
        };

        characteristic.addEventListener('characteristicvaluechanged', handleValueChange);
        activeCharRef.current = { characteristic, handleValueChange };

        setIsBluetoothConnected(true);
        setIsHighSpeedStreaming(true);
        setBtErrorMessage('Scale broadcast paired successfully! Capture online.');
        setIsConnectModalActive(false); // Close wizard on connection
      } else {
        throw new Error('Unable to resolve a suitable weight telemetry channel.');
      }

      setAutoReconnectCount(0);
      device.addEventListener('gattserverdisconnected', handleDisconnect);
    } catch (err: any) {
      console.log('Bluetooth pairing aborted.', err);
      setIsBluetoothConnected(false);
      setBluetoothDeviceName('');
      setIsHighSpeedStreaming(false);
      setBtErrorMessage(err.message || 'Scale connection aborted or failed.');
    } finally {
      setIsConnectingBt(false);
    }
  };

  const handleDisconnect = () => {
    try {
      if (activeCharRef.current) {
        const { characteristic, handleValueChange } = activeCharRef.current;
        characteristic.removeEventListener('characteristicvaluechanged', handleValueChange);
      }
    } catch (e) {
      console.error('BLE link cleanup exception:', e);
    }

    activeCharRef.current = null;
    connectedDeviceRef.current = null;

    setIsBluetoothConnected(false);
    setIsHighSpeedStreaming(false);
    setBluetoothDeviceName('');
    setLiveScaleWeight(0.00);
    setBtErrorMessage('Scale signal dropped. Please pair again.');
  };

  // GET WEIGHT Action
  const handleGetWeight = () => {
    setIsHapticActive(true);
    setTimeout(() => setIsHapticActive(false), 300);

    if (navigator.vibrate) {
      navigator.vibrate(80);
    }

    setParkedWeight(liveScaleWeight);
  };

  // Deduction handlers
  const handleAddDeduction = () => {
    const amt = parseFloat(newDecAmount);
    if (!newDecType || isNaN(amt) || amt <= 0) return;
    
    setDeductions([
      ...deductions,
      { deduction_type: newDecType, kg_amount: amt, notes: newDecNotes }
    ]);
    setNewDecAmount('0.5');
    setNewDecNotes('');
  };

  const handleRemoveDeduction = (index: number) => {
    setDeductions(deductions.filter((_, i) => i !== index));
  };

  const totalDeductions = deductions.reduce((sum, d) => sum + d.kg_amount, 0);
  const calculatedNet = parkedWeight !== null ? Math.max(0, parkedWeight - totalDeductions) : 0;

  // Final Form Submit with Parked Weight values
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLabour) {
      setSubmissionError('Please select a worker/laborer! (කරුණාකර සේවකයා තෝරන්න)');
      return;
    }
    if (parkedWeight === null || parkedWeight <= 0) {
      setSubmissionError('Please capture/park pluckings weight using GET WEIGHT first! (දළු බර සටහන් කර නොමැත)');
      return;
    }

    setIsSubmitting(true);
    setSubmissionError('');
    setSubmissionSuccess('');

    try {
      const response = await fetch('/api/work-entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          labour_id: parseInt(selectedLabour),
          date: currentDate,
          kg_amount: parkedWeight,
          work_type: workType,
          field_name: fieldName,
          job_code_id: selectedJobCode ? parseInt(selectedJobCode) : null,
          collection_time: collectionTime,
          deductions: deductions
        })
      });

      const resData = await response.json();
      if (!response.ok) {
        throw new Error(resData.error || 'Failed to persist scale plucking data.');
      }

      setSubmissionSuccess('Weight recorded successfully in ledger! (දත්ත සාර්ථකව ඇතුළත් විය)');
      
      setParkedWeight(null);
      setSelectedLabour('');
      setDeductions([{ deduction_type: 'Bag Tare Weight', kg_amount: 1.2, notes: 'Standard tare bag deduction' }]);
      onDataAdded();
      fetchLoggedWeighings();

      setTimeout(() => setSubmissionSuccess(''), 5000);
    } catch (err: any) {
      setSubmissionError(err.message || 'Transmission failed. Verify server environment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="plugin-module-root">
      
      {/* 1. LEFT FORM VIEW (Core selectors, Massive Action details) - 7 Columns */}
      <div className="lg:col-span-7 flex flex-col space-y-6">
        
        {/* Core Weighing Box (දළු කිරණ) */}
        <div className="glass-panel p-6 rounded-2xl relative overflow-hidden bg-white border border-slate-200/80">
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-50 rounded-full blur-3xl pointer-events-none"></div>
          
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
            <div>
              <span className="text-[10px] uppercase font-mono font-bold text-emerald-600 tracking-widest block mb-0.5">Primary plucking center</span>
              <h2 className="text-lg font-bold font-display text-slate-800">Tea Leaf Weighing Dashboard ("දළු කිරණ")</h2>
            </div>
            
            <button
              type="button"
              onClick={() => setIsConnectModalActive(true)}
              className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center gap-1.5 transition-all text-xs font-mono font-bold"
            >
              <Bluetooth className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
              <span>Connect scale</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            
            {/* Field Selector & Worker ID selection wrapper */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                  Select Division/Field (දළු කඩපු ඛණ්ඩය)
                </label>
                <select
                  value={fieldName}
                  onChange={(e) => setFieldName(e.target.value)}
                  className="w-full bg-slate-50/90 border border-slate-250 rounded-xl px-4 py-3 text-sm text-slate-800 font-semibold focus:outline-none focus:border-emerald-500 transition-colors"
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
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-emerald-600" />
                  Assigned Laborer (වැඩ කල සේවකයා)
                </label>
                <select
                  value={selectedLabour}
                  onChange={(e) => setSelectedLabour(e.target.value)}
                  className="w-full bg-slate-50/90 border border-slate-250 rounded-xl px-4 py-3 text-sm text-slate-800 font-medium focus:outline-none focus:border-emerald-500 transition-colors"
                >
                  <option value="">-- Choose Assigned Worker --</option>
                  {labours.map(lab => (
                    <option key={lab.id} value={lab.id} className="bg-white text-slate-800">
                      {lab.labour_number} - {lab.full_name} ({lab.status})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Plucking categorization button selection block */}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Work Classification Type (වැඩ වර්ගය)
              </label>
              <div className="grid grid-cols-3 gap-3">
                {(['CHECKROLL', 'CASH_WORK', 'UNREGISTERED'] as const).map((type) => {
                  const labelStr = type === 'CHECKROLL' ? 'Checkroll (දවස් ක්‍රමය)' : type === 'CASH_WORK' ? 'Cash Work (කන්ට්‍රැක්)' : 'Unregistered';
                  const isSelected = workType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setWorkType(type)}
                      className={`border rounded-xl py-3 px-2 text-xs transition-all uppercase tracking-wider font-semibold cursor-pointer ${
                        isSelected 
                          ? 'bg-emerald-600 text-white border-emerald-650 shadow-md' 
                          : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                      }`}
                    >
                      {labelStr}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Date and Time automatic locks */}
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200/65 font-mono text-xs text-slate-700">
              <div>
                <span className="text-slate-450 block mb-0.5 uppercase tracking-widest text-[9px] font-bold">Live Data Lock Date</span>
                <span className="text-slate-800 font-semibold">{currentDate || "SYNCING..."}</span>
              </div>
              <div className="text-right">
                <span className="text-slate-450 block mb-0.5 uppercase tracking-widest text-[9px] font-bold">Autocapture Time</span>
                <span className="text-emerald-700 font-bold tracking-wider">{collectionTime || "CONNECTING..."}</span>
              </div>
            </div>

            {/* DIGITAL PARKS SCREEN (Uneditable locked counter) */}
            <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200/80 flex items-center justify-between">
              <div>
                <span className="bg-emerald-100 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-full text-[10px] tracking-wider uppercase font-bold inline-block">
                  PARKED WEIGHT
                </span>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Raw leaf weight securely locked in state logic to prevent manual tampering in the field.
                </p>
              </div>

              <div className="text-right">
                {parkedWeight !== null ? (
                  <div className="text-3xl font-black font-display text-emerald-700 bg-white rounded-xl px-5 py-2.5 border border-emerald-300 shadow-sm">
                    {parkedWeight.toFixed(2)} <span className="text-xs text-slate-500 font-sans">KG</span>
                  </div>
                ) : (
                  <div className="text-xs font-semibold italic text-slate-400 bg-white rounded-xl px-4 py-2 border border-slate-200">
                    -- Empty count --
                  </div>
                )}
              </div>
            </div>

            {/* Submit alerts */}
            <AnimatePresence mode="wait">
              {submissionError && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="p-3.5 bg-red-50 text-red-800 rounded-xl flex items-center gap-2.5 border border-red-200 text-xs"
                >
                  <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />
                  <span>{submissionError}</span>
                </motion.div>
              )}

              {submissionSuccess && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="p-3.5 bg-emerald-50 text-emerald-900 rounded-xl flex items-center gap-2.5 border border-emerald-200 text-xs font-semibold"
                >
                  <CheckCircle className="w-4.5 h-4.5 text-emerald-600 flex-shrink-0 animate-bounce" />
                  <span>{submissionSuccess}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Persistent parking triggers */}
            <button
              type="submit"
              disabled={isSubmitting || parkedWeight === null}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white disabled:bg-slate-200 disabled:text-slate-450 disabled:cursor-not-allowed p-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 uppercase tracking-widest font-display shadow-sm cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Parking record context...</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 text-white" />
                  <span>DOCK & SUBMIT HARVEST (දත්ත පද්ධතියට ඇතුලත් කරන්න)</span>
                </>
              )}
            </button>

          </form>
        </div>
      </div>

      {/* 2. RIGHT PANEL: Bluetooth Weighing Settings Panel & Deductions - 5 columns */}
      <div className="lg:col-span-5 flex flex-col space-y-6">
        
        {/* BLE CONFIGURATION CARD (Styled precisely like a professional device console) */}
        <div className="rounded-2xl p-6 bg-[#091b11] text-white border border-emerald-950 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-600/10 rounded-full blur-2xl pointer-events-none"></div>

          <div className="border-b border-emerald-900/60 pb-3.5 mb-5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="relative">
                <Bluetooth className={`w-4.5 h-4.5 ${isBluetoothConnected ? 'text-emerald-400 animate-pulse' : 'text-slate-400'}`} />
              </div>
              <h3 className="font-extrabold text-xs font-sans tracking-wider uppercase text-emerald-200">BT SCALES LINK</h3>
            </div>
            
            <button
              type="button"
              onClick={() => setIsConnectModalActive(true)}
              className="px-3 py-1.5 rounded-lg border border-emerald-800 hover:bg-emerald-950/40 text-[10px] font-bold uppercase tracking-wide text-emerald-300 transition-colors"
            >
              Connect scale
            </button>
          </div>

          <div className="text-center py-5 space-y-4">
            <span className="text-[10px] uppercase font-mono tracking-widest text-emerald-400 block font-semibold">
              LIVE READING (සජීවී බර)
            </span>
            
            {/* Massive real-time digital scale value */}
            <div className="inline-block px-8 py-5 bg-[#05110a] rounded-2xl border border-emerald-900/80 shadow-[inset_0_2px_8px_rgba(0,0,0,0.5)] min-w-[210px]">
              <div className="text-4xl font-extrabold text-emerald-400 font-mono tracking-tighter flex items-baseline justify-center gap-1">
                <span>{liveScaleWeight.toFixed(2)}</span>
                <span className="text-xs text-emerald-500 font-sans font-bold">KG</span>
              </div>
              <span className="text-[9px] text-[#22c55e]/60 uppercase tracking-widest font-mono mt-1.5 block">
                {isBluetoothConnected ? "ACTIVE HARVEST READ" : "DISCONNECTED"}
              </span>
            </div>
          </div>

          {/* Scale signals & connection diagnostics instead of manual sliders */}
          <div className="bg-[#05110a]/60 p-3.5 rounded-xl border border-emerald-900/30 text-[10px] font-mono space-y-1.5 select-none text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400">Scale Device ID:</span>
              <span className="text-emerald-400 font-bold">{isBluetoothConnected ? bluetoothDeviceName : "NONE"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Pairing State:</span>
              <span className="text-emerald-400 font-semibold">{isBluetoothConnected ? "LINK ONLINE" : "DISCONNECTED"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Automatic Sampling:</span>
              <span className="text-emerald-400">High-Speed Broadcast</span>
            </div>
          </div>

          {/* Capture Weight button in console */}
          <div className="pt-5 mt-2">
            <motion.button
              type="button"
              onClick={handleGetWeight}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black py-4 px-4 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer text-xs uppercase tracking-wider font-sans shadow-md"
            >
              <Scale className="w-4 h-4 text-slate-950" />
              <span>LOCK SCALE WEIGHT (බර ලබාගන්න)</span>
            </motion.button>
          </div>
        </div>

        {/* DEDUCTIONS MODULE (අඩුවැඩි කිරීම්) */}
        <div className="glass-panel p-5 rounded-2xl bg-white border border-slate-200/80 shadow-sm relative overflow-hidden">
          <div className="border-b border-slate-100 pb-3 mb-4">
            <h3 className="font-bold text-sm text-slate-800">Wages Deductions Control</h3>
            <p className="text-xs text-slate-500 leading-relaxed mt-0.5">Configure bag tare weights, sand/water penalties</p>
          </div>

          {/* Form to insert deductions */}
          <div className="space-y-3.5 p-3.5 bg-slate-50 rounded-xl mb-4 border border-slate-200/60">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Deduction Type</label>
                <select
                  value={newDecType}
                  onChange={(e) => setNewDecType(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-xs text-slate-850"
                >
                  <option value="Bag Tare Weight">Bag Tare Weight</option>
                  <option value="Water Deduction">Water Deduction</option>
                  <option value="Coarse Leaves Deduction">Coarse Leaves Deduction</option>
                  <option value="Other Deduction">Other Deduction</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Deducted (KG)</label>
                <input
                  type="number"
                  step="0.1"
                  value={newDecAmount}
                  onChange={(e) => setNewDecAmount(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-xs text-emerald-700 font-mono font-bold"
                />
              </div>
            </div>

            <input
              type="text"
              placeholder="Deduction reason / voucher logs..."
              value={newDecNotes}
              onChange={(e) => setNewDecNotes(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-700 placeholder-slate-400 focus:outline-none"
            />

            <button
              type="button"
              onClick={handleAddDeduction}
              className="w-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold py-2 rounded-lg text-xs flex items-center justify-center gap-1 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>DEDUCT FROM HARVEST (අඩු කරන්න)</span>
            </button>
          </div>

          {/* Deductions catalog list */}
          <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
            {deductions.map((dec, idx) => (
              <div key={idx} className="flex items-center justify-between bg-slate-50 border border-slate-200/40 rounded-lg py-2 px-3 text-xs">
                <div>
                  <span className="font-bold text-slate-800 block">{dec.deduction_type}</span>
                  {dec.notes && <span className="text-[10px] text-slate-455 block">{dec.notes}</span>}
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-bold text-rose-700">-{dec.kg_amount} KG</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveDeduction(idx)}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Combined totals calculator */}
          {parkedWeight !== null && (
            <div className="mt-4 pt-3.5 border-t border-slate-100 text-xs space-y-1 bg-slate-50 p-3 rounded-xl font-mono text-slate-705">
              <div className="flex justify-between text-slate-500">
                <span>Gross Weight Selected:</span>
                <span>{parkedWeight.toFixed(2)} KG</span>
              </div>
              <div className="flex justify-between text-rose-650 font-medium">
                <span>Combined Deductions:</span>
                <span>-{totalDeductions.toFixed(2)} KG</span>
              </div>
              <div className="flex justify-between text-slate-800 font-bold text-xs pt-1.5 border-t border-dashed border-slate-200">
                <span>Estimated Net Weight:</span>
                <span className="text-emerald-700 font-extrabold">{calculatedNet.toFixed(2)} KG</span>
              </div>
            </div>
          )}
        </div>

      </div>

      {/* 3. BOTTOM WORKFLOW SECTION (Logged Pluckings of the Day) - 12 Columns */}
      <div className="lg:col-span-12">
        <div className="glass-panel p-6 rounded-2xl bg-white border border-slate-200/80 shadow-sm relative overflow-hidden">
          <div className="border-b border-slate-100 pb-4 mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-base text-slate-800">Weight Persistence Journal</h3>
              <p className="text-xs text-slate-500">Real-time mapped ledger records stored in Cloud DB</p>
            </div>
            
            <button
              onClick={fetchLoggedWeighings}
              className="px-3.5 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-150 border border-slate-200 text-emerald-700 font-mono text-xs font-bold flex items-center gap-1.5 transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Quiet Refresh</span>
            </button>
          </div>

          {isLoadingEntries ? (
            <div className="flex flex-col items-center justify-center py-10 text-sm text-slate-450 font-mono">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-605 mb-2" />
              Syncing Ledger indexes...
            </div>
          ) : todayEntries.length === 0 ? (
            <div className="text-center py-10 text-xs italic text-slate-400">
              No entries parked today. Connect scales and gather weight above!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono text-slate-700">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-[9.5px] border-b border-slate-200/80">
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4 text-sans text-slate-600">Laborer Name</th>
                    <th className="py-3 px-4 text-slate-600">Field Block</th>
                    <th className="py-3 px-4 text-slate-600">Shift Rate</th>
                    <th className="py-3 px-4 text-right text-slate-600">Raw Harvest</th>
                    <th className="py-3 px-4 text-right text-slate-600">Deductions</th>
                    <th className="py-3 px-4 text-right text-emerald-700">Net Packed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {todayEntries.map((entry) => {
                    const gross = Number(entry.kg_amount);
                    const dedAmt = Number(entry.total_deductions || 0);
                    const netVal = Math.max(0, gross - dedAmt);
                    const timestamp = entry.collection_time || entry.date?.split('T')[0] || currentDate;
                    return (
                      <tr key={entry.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="py-3.5 px-4 text-slate-450 font-mono">{timestamp}</td>
                        <td className="py-3.5 px-4 text-sans font-bold text-slate-800">
                          <span className="block">{entry.labour_name}</span>
                          <span className="text-[10px] block text-slate-450 font-mono">{entry.labour_number}</span>
                        </td>
                        <td className="py-3.5 px-4 text-sans text-slate-655">{entry.field_name}</td>
                        <td className="py-3.5 px-4">
                          <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase ${
                            entry.work_type === 'CASH_WORK' ? 'bg-[#e0e7ff] text-[#4338ca] border border-indigo-200' : 'bg-[#dcfce7] text-[#15803d] border border-emerald-200'
                          }`}>
                            {entry.work_type === 'CASH_WORK' ? 'CASH' : 'CHECKROLL'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-slate-650">{gross.toFixed(2)} KG</td>
                        <td className="py-3.5 px-4 text-right text-rose-650">{dedAmt > 0 ? `-${dedAmt.toFixed(2)} KG` : "0.00"}</td>
                        <td className="py-3.5 px-4 text-right font-black text-emerald-700">{netVal.toFixed(2)} KG</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* POPUP BLUETOOTH CONNECTION MODAL WIZARD */}
      <AnimatePresence>
        {isConnectModalActive && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4" id="connect-scale-modal">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl p-6 max-w-md w-full border border-slate-200 shadow-2xl relative text-slate-800"
            >
              <button 
                type="button"
                onClick={() => setIsConnectModalActive(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3 border-b border-slate-100 pb-4 mb-4">
                <div className="bg-emerald-50 p-2.5 rounded-xl border border-emerald-100">
                  <Bluetooth className="w-6 h-6 text-emerald-600 animate-pulse" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-850">Smart Scale Connection</h3>
                  <p className="text-xs text-slate-400">Web Bluetooth Pairing Assistant</p>
                </div>
              </div>

              <div className="space-y-4 text-xs text-slate-600">
                <p className="leading-relaxed">
                  Pair with your physical digital weighing scale to automatically capture leaf plucking weights.
                </p>
                
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-150 space-y-3 font-medium">
                  <div className="flex gap-2.5">
                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center text-[10px]">1</span>
                    <span className="text-slate-650">Enable Bluetooth on the Scale hardware.</span>
                  </div>
                  <div className="flex gap-2.5">
                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center text-[10px]">2</span>
                    <span className="text-slate-650">Ensure the scale is located near this device (max 5 meters).</span>
                  </div>
                  <div className="flex gap-2.5">
                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center text-[10px]">3</span>
                    <span className="text-slate-650">Press "Initiate Pairing" below to scan and couple the device.</span>
                  </div>
                </div>

                {btErrorMessage && (
                  <div className="p-3 bg-slate-50 text-slate-700 rounded-xl border border-slate-205 text-[10px] font-mono leading-tight">
                    {btErrorMessage}
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsConnectModalActive(false)}
                    className="flex-1 border border-slate-200 text-slate-600 hover:bg-slate-50 py-3 rounded-xl font-bold cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await handleConnectBluetooth();
                    }}
                    disabled={isConnectingBt}
                    className="flex-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold py-3 rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                  >
                    {isConnectingBt ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-white" />
                        <span>Pairing...</span>
                      </>
                    ) : (
                      <>
                        <Bluetooth className="w-4 h-4" />
                        <span>Initiate Pairing</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
