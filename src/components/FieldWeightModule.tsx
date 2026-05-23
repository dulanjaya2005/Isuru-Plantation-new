import React, { useState, useRef } from 'react';
import { Weight, Bluetooth, Plus, Trash2, Download, RefreshCw, AlertCircle, CheckCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface FieldWeightEntry {
  id: number;
  weight: number;
  timestamp: string;
  note: string;
}

interface FieldWeightModuleProps {
  labours?: any[];
  jobCodes?: any[];
}

const FIELDS = ['Field 01', 'Field 02', 'Field 03', 'Field 04', 'Field 05', 'Field 06'];

export default function FieldWeightModule({ labours, jobCodes }: FieldWeightModuleProps) {
  const [selectedField, setSelectedField] = useState<string>('Field 01');
  const [currentWeight, setCurrentWeight] = useState<string>('');
  const [entries, setEntries] = useState<FieldWeightEntry[]>([]);
  const [grandTotal, setGrandTotal] = useState<number>(0);
  const [isBluetoothConnected, setIsBluetoothConnected] = useState<boolean>(false);
  const [btDeviceName, setBtDeviceName] = useState<string>('');
  const [isConnecting, setIsConnecting] = useState<boolean>(false);
  const [btError, setBtError] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
  const connectedDeviceRef = useRef<any>(null);
  const activeCharRef = useRef<any>(null);

  const connectBluetooth = async () => {
    setIsConnecting(true);
    setBtError('');
    try {
      const nav = navigator as any;
      if (!nav.bluetooth) throw new Error('Web Bluetooth not supported on this browser.');
      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: ['0000fff0-0000-1000-8000-00805f9b34fb', 'generic_access']
      });
      connectedDeviceRef.current = device;
      const server = await device.gatt?.connect();
      const services = await server?.getPrimaryServices();
      let connected = false;
      for (const service of services || []) {
        try {
          const chars = await service.getCharacteristics();
          for (const char of chars) {
            if (char.properties.notify) {
              await char.startNotifications();
              const handler = (event: any) => {
                const value = event.target.value;
                const text = new TextDecoder().decode(value);
                const num = parseFloat(text.replace(/[^0-9.]/g, ''));
                if (!isNaN(num) && num > 0) setCurrentWeight(num.toFixed(2));
              };
              char.addEventListener('characteristicvaluechanged', handler);
              activeCharRef.current = { characteristic: char, handleValueChange: handler };
              connected = true;
              break;
            }
          }
          if (connected) break;
        } catch {}
      }
      setIsBluetoothConnected(true);
      setBtDeviceName(device.name || 'BT Scale');
      device.addEventListener('gattserverdisconnected', () => {
        setIsBluetoothConnected(false);
        setBtDeviceName('');
      });
    } catch (err: any) {
      setBtError(err.message || 'Bluetooth connection failed.');
    } finally {
      setIsConnecting(false);
    }
  };

  const disconnectBluetooth = () => {
    try {
      if (activeCharRef.current) {
        const { characteristic, handleValueChange } = activeCharRef.current;
        characteristic.removeEventListener('characteristicvaluechanged', handleValueChange);
      }
      if (connectedDeviceRef.current?.gatt?.connected) connectedDeviceRef.current.gatt.disconnect();
    } catch {}
    setIsBluetoothConnected(false);
    setBtDeviceName('');
  };

  const addWeight = () => {
    const w = parseFloat(currentWeight);
    if (isNaN(w) || w <= 0) { setBtError('Valid weight required.'); return; }
    const entry: FieldWeightEntry = {
      id: Date.now(),
      weight: w,
      timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      note: selectedField
    };
    const newEntries = [...entries, entry];
    setEntries(newEntries);
    const newTotal = newEntries.reduce((s, e) => s + e.weight, 0);
    setGrandTotal(newTotal);
    setCurrentWeight('');
    setBtError('');
    setSuccessMsg(`Added ${w.toFixed(2)} kg — Total: ${newTotal.toFixed(2)} kg`);
    setTimeout(() => setSuccessMsg(''), 2500);
  };

  const removeEntry = (id: number) => {
    const newEntries = entries.filter(e => e.id !== id);
    setEntries(newEntries);
    setGrandTotal(newEntries.reduce((s, e) => s + e.weight, 0));
  };

  const resetAll = () => {
    setEntries([]);
    setGrandTotal(0);
    setCurrentWeight('');
  };

  const downloadPdf = async () => {
    if (entries.length === 0) { setBtError('No entries to export.'); return; }
    setIsGeneratingPdf(true);
    try {
      const { default: jsPDF } = await import('jspdf');
      const { default: autoTable } = await import('jspdf-autotable');
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const now = new Date();

      // Header
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, 210, 40, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.setFont('helvetica', 'bold');
      doc.text('ISURU PLANTATION', 105, 15, { align: 'center' });
      doc.setFontSize(11);
      doc.setFont('helvetica', 'normal');
      doc.text('Field Weight Collection Report', 105, 23, { align: 'center' });
      doc.setFontSize(9);
      doc.text(`Field: ${selectedField}  |  Date: ${now.toLocaleDateString()}  |  Time: ${now.toLocaleTimeString()}`, 105, 31, { align: 'center' });

      // Grand Total
      doc.setFillColor(16, 185, 129);
      doc.rect(14, 46, 182, 20, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(22);
      doc.setFont('helvetica', 'bold');
      doc.text(`GRAND TOTAL: ${grandTotal.toFixed(2)} Kg`, 105, 60, { align: 'center' });

      // Table
      autoTable(doc, {
        startY: 74,
        head: [['#', 'Time', 'Field', 'Weight (Kg)']],
        body: entries.map((e, i) => [i + 1, e.timestamp, e.note, `${e.weight.toFixed(2)} Kg`]),
        foot: [['', '', 'TOTAL', `${grandTotal.toFixed(2)} Kg`]],
        headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 10, fontStyle: 'bold' },
        footStyles: { fillColor: [16, 185, 129], textColor: [255, 255, 255], fontSize: 11, fontStyle: 'bold' },
        bodyStyles: { fontSize: 9 },
        alternateRowStyles: { fillColor: [241, 245, 249] },
        margin: { left: 14, right: 14 },
      });

      doc.setTextColor(100, 116, 139);
      doc.setFontSize(8);
      const pageCount = (doc as any).internal.getNumberOfPages();
      doc.text(`Generated by Alona Easy Solution System — ${now.toLocaleString()}`, 105, 287, { align: 'center' });

      doc.save(`field-weight-${selectedField.replace(' ', '-')}-${now.toISOString().split('T')[0]}.pdf`);
    } catch (err: any) {
      setBtError('PDF generation failed: ' + err.message);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Grand Total Header */}
      <div className="bg-gradient-to-br from-emerald-900/40 to-slate-900/60 border border-emerald-500/20 rounded-2xl p-6 text-center relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(16,185,129,0.08),transparent_70%)]" />
        <p className="text-xs font-bold uppercase tracking-widest text-emerald-400 mb-2 font-mono">Grand Total — {selectedField}</p>
        <div className="text-7xl font-black text-white tabular-nums tracking-tight">
          {grandTotal.toFixed(2)}
        </div>
        <p className="text-2xl font-bold text-emerald-400 mt-1">Kilograms</p>
        <p className="text-xs text-slate-500 mt-2 font-mono">{entries.length} batch{entries.length !== 1 ? 'es' : ''} recorded</p>
      </div>

      {/* Controls Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Field Selection + BT */}
        <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-5 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Field & Scale</h3>

          <div>
            <label className="text-xs text-slate-400 font-semibold mb-1.5 block">Select Field</label>
            <select value={selectedField} onChange={e => setSelectedField(e.target.value)}
              className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer">
              {FIELDS.map(f => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>

          {/* Bluetooth */}
          <div>
            <label className="text-xs text-slate-400 font-semibold mb-1.5 block">Bluetooth Scale</label>
            {!isBluetoothConnected ? (
              <button onClick={connectBluetooth} disabled={isConnecting}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer text-sm">
                {isConnecting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Bluetooth className="w-4 h-4" />}
                {isConnecting ? 'Connecting...' : 'Connect Bluetooth Scale'}
              </button>
            ) : (
              <div className="flex items-center justify-between bg-blue-500/10 border border-blue-500/20 rounded-xl px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse" />
                  <span className="text-blue-300 text-sm font-semibold">{btDeviceName}</span>
                </div>
                <button onClick={disconnectBluetooth} className="text-xs text-red-400 hover:text-red-300 cursor-pointer font-semibold">Disconnect</button>
              </div>
            )}
          </div>
        </div>

        {/* Weight Input */}
        <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-5 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Weight Input</h3>

          <div>
            <label className="text-xs text-slate-400 font-semibold mb-1.5 block">Current Batch Weight (Kg)</label>
            <input type="number" value={currentWeight} onChange={e => setCurrentWeight(e.target.value)}
              placeholder="0.00"
              className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white text-2xl font-bold text-center focus:outline-none focus:ring-2 focus:ring-emerald-500 placeholder:text-slate-600"
            />
          </div>

          <div className="flex gap-2">
            <button onClick={addWeight}
              className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer text-sm">
              <Plus className="w-4 h-4" /> Add to Total
            </button>
            <button onClick={() => setCurrentWeight('')}
              className="bg-slate-700 hover:bg-slate-600 text-slate-300 font-bold py-3 px-4 rounded-xl transition-all cursor-pointer">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Messages */}
      <AnimatePresence>
        {successMsg && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3 flex items-center gap-3">
            <CheckCircle className="w-4 h-4 text-emerald-400" />
            <span className="text-emerald-300 text-sm font-semibold">{successMsg}</span>
          </motion.div>
        )}
        {btError && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 flex items-center gap-3">
            <AlertCircle className="w-4 h-4 text-red-400" />
            <span className="text-red-300 text-sm">{btError}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Entries Table */}
      {entries.length > 0 && (
        <div className="bg-slate-900/60 border border-white/10 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Batch Log</h3>
            <div className="flex items-center gap-2">
              <button onClick={resetAll}
                className="text-xs text-red-400 hover:text-red-300 cursor-pointer font-semibold px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 transition-all flex items-center gap-1">
                <Trash2 className="w-3 h-3" /> Reset All
              </button>
              <button onClick={downloadPdf} disabled={isGeneratingPdf}
                className="text-xs text-emerald-300 cursor-pointer font-semibold px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 transition-all flex items-center gap-1 disabled:opacity-50">
                {isGeneratingPdf ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                Download PDF
              </button>
            </div>
          </div>
          <div className="divide-y divide-white/5">
            {entries.map((entry, i) => (
              <div key={entry.id} className="flex items-center justify-between px-5 py-3 hover:bg-white/3 transition-colors">
                <div className="flex items-center gap-4">
                  <span className="text-xs font-mono text-slate-500 w-5">#{i + 1}</span>
                  <div>
                    <p className="text-sm font-bold text-white">{entry.weight.toFixed(2)} Kg</p>
                    <p className="text-xs text-slate-500">{entry.note} — {entry.timestamp}</p>
                  </div>
                </div>
                <button onClick={() => removeEntry(entry.id)}
                  className="p-1.5 rounded-lg hover:bg-red-500/20 text-slate-500 hover:text-red-400 transition-all cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between px-5 py-4 bg-emerald-500/5 border-t border-emerald-500/10">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">Total</span>
            <span className="text-xl font-black text-emerald-400 tabular-nums">{grandTotal.toFixed(2)} Kg</span>
          </div>
        </div>
      )}

      {entries.length === 0 && (
        <div className="text-center py-16 text-slate-600">
          <Weight className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm font-semibold">No batches recorded yet</p>
          <p className="text-xs mt-1">Enter a weight above and click "Add to Total"</p>
        </div>
      )}

      {/* Download PDF Button (floating bottom) */}
      {entries.length > 0 && (
        <button onClick={downloadPdf} disabled={isGeneratingPdf}
          className="fixed bottom-6 right-6 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-2 transition-all cursor-pointer z-30 text-sm print:hidden">
          {isGeneratingPdf ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          Download PDF Report
        </button>
      )}
    </div>
  );
}