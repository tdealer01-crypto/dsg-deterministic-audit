import React, { useState, useEffect, useRef } from 'react';
import { 
  Activity, 
  ShieldCheck, 
  Zap, 
  AlertTriangle, 
  Globe, 
  Lock, 
  Cpu, 
  History,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Play,
  Pause,
  Trash2,
  Terminal
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area,
  ReferenceLine
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';

// --- Types ---
interface AuditSummary {
  header: {
    epoch: string;
    status: string;
    lastSeq: number;
    globalHash: string;
  };
  matrix: {
    sequence: number;
    regions: Record<string, string>;
  }[];
  freezeLog: {
    id: number;
    action: string;
    reason: string;
    trigger_sequence: number;
    signed_by: string;
    timestamp: string;
  }[];
}

interface EntropyData {
  seq: number;
  entropy: number;
  gate: string;
}

// --- Components ---

const StatusBadge = ({ status }: { status: string }) => {
  const isConsistent = status === 'CONSISTENT';
  return (
    <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold tracking-wider uppercase ${
      isConsistent ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
    }`}>
      <div className={`w-2 h-2 rounded-full ${isConsistent ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
      {status}
    </div>
  );
};

export default function App() {
  const [summary, setSummary] = useState<AuditSummary | null>(null);
  const [entropy, setEntropy] = useState<EntropyData[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAutoSimulating, setIsAutoSimulating] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const logEndRef = useRef<HTMLDivElement>(null);

  const addLog = (msg: string) => {
    setLogs(prev => [...prev.slice(-19), `[${new Date().toLocaleTimeString()}] ${msg}`]);
  };

  const fetchData = async () => {
    try {
      const [summaryRes, entropyRes] = await Promise.all([
        fetch('/api/v1/audit/summary'),
        fetch('/api/v1/audit/entropy?from=102300&to=999999')
      ]);
      
      if (!summaryRes.ok || !entropyRes.ok) throw new Error('Failed to fetch audit data');
      
      const summaryData = await summaryRes.json();
      const entropyData = await entropyRes.json();
      
      setSummary(summaryData);
      setEntropy(entropyData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const generateEvent = async (diverge: boolean = false) => {
    addLog(diverge ? "⚠️ Injecting Divergent State..." : "📡 Broadcasting Consistent Event...");
    await fetch('/api/v1/debug/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ diverge })
    });
    fetchData();
  };

  const resetSystem = async () => {
    if (!confirm("Reset all audit logs and governance history?")) return;
    addLog("🧹 System Reset Initiated...");
    await fetch('/api/v1/debug/reset', { method: 'POST' });
    fetchData();
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 3000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let simInterval: any;
    if (isAutoSimulating) {
      simInterval = setInterval(() => {
        const shouldDiverge = Math.random() > 0.9;
        generateEvent(shouldDiverge);
      }, 2000);
    }
    return () => clearInterval(simInterval);
  }, [isAutoSimulating]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  if (loading && !summary) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-zinc-400 flex items-center justify-center font-mono">
        <div className="flex flex-col items-center gap-4">
          <RefreshCw className="w-8 h-8 animate-spin text-emerald-500" />
          <p className="text-xs tracking-[0.2em] uppercase">Initializing CCDAD-100...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-400 font-mono selection:bg-emerald-500/30">
      {/* Global Header */}
      <header className="border-b border-zinc-800/50 bg-[#0d0d0d] sticky top-0 z-50">
        <div className="max-w-[1600px] mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3">
              <div className="bg-emerald-500 p-1.5 rounded">
                <Activity className="w-5 h-5 text-black" />
              </div>
              <div>
                <h1 className="text-zinc-100 font-bold text-lg tracking-tight">CCDAD-100</h1>
                <p className="text-[10px] text-zinc-500 uppercase tracking-widest">Cross-Cloud Deterministic Audit</p>
              </div>
            </div>
            <div className="h-8 w-px bg-zinc-800" />
            <div className="flex flex-col">
              <span className="text-[10px] text-zinc-500 uppercase">Epoch</span>
              <span className="text-xs text-zinc-300">{summary?.header.epoch}</span>
            </div>
          </div>

          <div className="flex items-center gap-8">
            {/* Quick Demo Controls */}
            <div className="flex items-center gap-2 bg-zinc-900/50 p-1 rounded-lg border border-zinc-800/50">
              <button 
                onClick={() => generateEvent(false)}
                className="flex items-center gap-2 px-3 py-1.5 text-[10px] font-bold text-emerald-400 hover:bg-emerald-500/10 rounded transition-colors uppercase"
              >
                <Zap className="w-3 h-3" /> Match
              </button>
              <button 
                onClick={() => generateEvent(true)}
                className="flex items-center gap-2 px-3 py-1.5 text-[10px] font-bold text-rose-400 hover:bg-rose-500/10 rounded transition-colors uppercase"
              >
                <AlertTriangle className="w-3 h-3" /> Diverge
              </button>
              <div className="w-px h-4 bg-zinc-800" />
              <button 
                onClick={() => setIsAutoSimulating(!isAutoSimulating)}
                className={`flex items-center gap-2 px-3 py-1.5 text-[10px] font-bold rounded transition-colors uppercase ${
                  isAutoSimulating ? 'bg-emerald-500 text-black' : 'text-zinc-400 hover:bg-zinc-800'
                }`}
              >
                {isAutoSimulating ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {isAutoSimulating ? 'Live' : 'Auto'}
              </button>
              <button 
                onClick={resetSystem}
                className="p-1.5 text-zinc-600 hover:text-rose-500 transition-colors"
                title="Reset System"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="h-8 w-px bg-zinc-800" />
            
            <div className="flex flex-col items-end">
              <span className="text-[10px] text-zinc-500 uppercase">Last Sequence</span>
              <span className="text-xs text-zinc-100 font-bold">{summary?.header.lastSeq}</span>
            </div>
            <StatusBadge status={summary?.header.status || 'UNKNOWN'} />
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto p-6 grid grid-cols-12 gap-6">
        
        {/* Determinism Matrix */}
        <section className="col-span-12 lg:col-span-8 bg-[#0d0d0d] border border-zinc-800/50 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-zinc-800/50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-emerald-500" />
              <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-200">Determinism Matrix</h2>
            </div>
            <span className="text-[10px] text-zinc-500 italic">A_t^r_i = A_t^r_j Invariant Check</span>
          </div>
          <div className="overflow-x-auto max-h-[400px]">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-[#0d0d0d] z-10">
                <tr className="bg-zinc-900/30">
                  <th className="px-6 py-3 text-[10px] uppercase tracking-wider text-zinc-500 font-medium">Sequence</th>
                  <th className="px-6 py-3 text-[10px] uppercase tracking-wider text-zinc-500 font-medium">Asia (GCP)</th>
                  <th className="px-6 py-3 text-[10px] uppercase tracking-wider text-zinc-500 font-medium">EU (AWS)</th>
                  <th className="px-6 py-3 text-[10px] uppercase tracking-wider text-zinc-500 font-medium">US (Bare)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/30">
                <AnimatePresence initial={false}>
                  {summary?.matrix.map((row) => (
                    <motion.tr 
                      key={row.sequence}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="hover:bg-zinc-800/10 transition-colors group"
                    >
                      <td className="px-6 py-4 text-xs font-bold text-zinc-300 group-hover:text-emerald-400 transition-colors">
                        #{row.sequence}
                      </td>
                      {['asia-southeast1', 'eu-central-1', 'us-east-1'].map((region) => {
                        const status = row.regions[region];
                        const isMatch = status === 'MATCH';
                        return (
                          <td key={region} className="px-6 py-4">
                            <div className={`flex items-center gap-2 text-[10px] font-bold ${isMatch ? 'text-emerald-500' : 'text-rose-500'}`}>
                              {isMatch ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                              {status}
                            </div>
                          </td>
                        );
                      })}
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        </section>

        {/* Live Proof Feed */}
        <section className="col-span-12 lg:col-span-4 bg-[#0d0d0d] border border-zinc-800/50 rounded-xl flex flex-col">
          <div className="px-6 py-4 border-b border-zinc-800/50 flex items-center gap-2">
            <Terminal className="w-4 h-4 text-emerald-500" />
            <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-200">Live Proof Feed</h2>
          </div>
          <div className="flex-1 p-4 font-mono text-[10px] overflow-y-auto max-h-[400px] space-y-1 bg-black/20">
            {logs.length === 0 && <div className="text-zinc-700 italic">Waiting for events...</div>}
            {logs.map((log, i) => (
              <div key={i} className={log.includes('⚠️') ? 'text-rose-400' : 'text-zinc-500'}>
                {log}
              </div>
            ))}
            <div ref={logEndRef} />
          </div>
          <div className="p-4 border-t border-zinc-800/50 bg-zinc-900/20">
            <div className="flex items-center justify-between text-[10px] uppercase font-bold text-zinc-500">
              <span>Z3 Verification Engine</span>
              <span className="text-emerald-500">Active</span>
            </div>
          </div>
        </section>

        {/* Entropy + Gate Timeline */}
        <section className="col-span-12 bg-[#0d0d0d] border border-zinc-800/50 rounded-xl p-6">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-500" />
              <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-200">Entropy + Gate Timeline</h2>
            </div>
            <div className="flex gap-4 text-[10px] uppercase font-bold">
              <div className="flex items-center gap-1.5 text-emerald-500">
                <div className="w-2 h-2 rounded-full bg-emerald-500" /> ALLOW
              </div>
              <div className="flex items-center gap-1.5 text-amber-500">
                <div className="w-2 h-2 rounded-full bg-amber-500" /> STABILIZE
              </div>
              <div className="flex items-center gap-1.5 text-rose-500">
                <div className="w-2 h-2 rounded-full bg-rose-500" /> BLOCK
              </div>
            </div>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={entropy}>
                <defs>
                  <linearGradient id="colorEntropy" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                <XAxis 
                  dataKey="seq" 
                  stroke="#52525b" 
                  fontSize={10} 
                  tickLine={false} 
                  axisLine={false}
                  tickFormatter={(val) => `#${val}`}
                />
                <YAxis 
                  stroke="#52525b" 
                  fontSize={10} 
                  tickLine={false} 
                  axisLine={false}
                  domain={[0, 1]}
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0d0d0d', border: '1px solid #27272a', fontSize: '10px' }}
                  itemStyle={{ color: '#10b981' }}
                />
                <ReferenceLine y={0.8} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: 'θ Threshold', position: 'right', fill: '#f59e0b', fontSize: 10 }} />
                <Area 
                  type="monotone" 
                  dataKey="entropy" 
                  stroke="#10b981" 
                  fillOpacity={1} 
                  fill="url(#colorEntropy)" 
                  strokeWidth={2}
                  animationDuration={500}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Violation & Freeze Log */}
        <section className="col-span-12 bg-[#0d0d0d] border border-zinc-800/50 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-zinc-800/50 flex items-center gap-2">
            <History className="w-4 h-4 text-rose-500" />
            <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-200">Violation & Freeze Log</h2>
          </div>
          <div className="divide-y divide-zinc-800/30">
            {summary?.freezeLog.length === 0 ? (
              <div className="px-6 py-12 text-center text-[10px] text-zinc-600 uppercase tracking-widest">
                No critical violations detected in current epoch
              </div>
            ) : (
              summary?.freezeLog.map((log) => (
                <div key={log.id} className="px-6 py-4 flex items-start justify-between bg-rose-500/5">
                  <div className="flex gap-4">
                    <div className="mt-1">
                      <AlertTriangle className="w-4 h-4 text-rose-500" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-bold text-rose-400 uppercase tracking-wider">[{log.action}] Seq {log.trigger_sequence}</span>
                        <span className="text-[10px] text-zinc-500">{new Date(log.timestamp).toLocaleString()}</span>
                      </div>
                      <p className="text-xs text-zinc-300 mb-2">{log.reason}</p>
                      <div className="flex items-center gap-2 text-[10px] text-zinc-500">
                        <Lock className="w-3 h-3" />
                        Signed By: <span className="text-zinc-400 font-mono">{log.signed_by}</span>
                      </div>
                    </div>
                  </div>
                  <div className="bg-rose-500/20 text-rose-400 text-[10px] font-bold px-2 py-1 rounded uppercase">
                    Critical
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

      </main>

      {/* Footer / Meta */}
      <footer className="max-w-[1600px] mx-auto px-6 py-12 border-t border-zinc-800/30 flex justify-between items-center">
        <div className="flex items-center gap-4">
          <div className="text-[10px] text-zinc-600 uppercase tracking-[0.2em]">
            Deterministic Audit Protocol v1.0.4-stable
          </div>
          <div className="h-4 w-px bg-zinc-800" />
          <div className="text-[10px] font-bold text-emerald-500/50 uppercase tracking-widest">
            DSG Infrastructure
          </div>
        </div>
        <div className="flex gap-6">
          <button className="text-[10px] text-zinc-500 hover:text-emerald-500 transition-colors uppercase tracking-widest font-bold">Documentation</button>
          <button className="text-[10px] text-zinc-500 hover:text-emerald-500 transition-colors uppercase tracking-widest font-bold">Governance</button>
          <button className="text-[10px] text-zinc-500 hover:text-emerald-500 transition-colors uppercase tracking-widest font-bold">API Status</button>
        </div>
      </footer>
    </div>
  );
}
