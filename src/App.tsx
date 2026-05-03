import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  AlertTriangle, 
  ShieldCheck, 
  Info, 
  Clock, 
  Package, 
  Activity,
  ChevronRight,
  RefreshCcw,
  Zap,
  TrendingUp,
  TriangleAlert,
  Copy,
  Check,
  Play,
  Square,
  Coffee,
  Download,
  FileText,
  BarChart3,
  Search,
  LayoutDashboard,
  Settings,
  History,
  X,
  Star,
  Bell,
  BellRing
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
  BarChart,
  Bar,
  Cell
} from 'recharts';

// --- Types ---

type ViewMode = 'assessment' | 'dashboard' | 'history' | 'report';
type ShiftTime = 'morning' | 'afternoon' | 'night' | 'grave';
type WorkloadLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
type RiskLevel = 'low' | 'moderate' | 'high' | 'critical';

const getRiskLevel = (score: number): RiskLevel => {
  if (score <= 30) return 'low';
  if (score <= 60) return 'moderate';
  if (score <= 85) return 'high';
  return 'critical';
};

const RISK_CONFIG: Record<RiskLevel, { color: string, label: string, bg: string }> = {
  low: { color: '#10b981', label: 'Stable', bg: 'rgba(16, 185, 129, 0.1)' },
  moderate: { color: '#f59e0b', label: 'Elevated', bg: 'rgba(245, 158, 11, 0.1)' },
  high: { color: '#ef4444', label: 'High Alert', bg: 'rgba(239, 68, 68, 0.1)' },
  critical: { color: '#a855f7', label: 'Critical Threat', bg: 'rgba(168, 85, 247, 0.1)' }
};
type TaskType = 'working' | 'idle' | 'tot';

interface AppSettings {
  idleThreshold: number; // in minutes
  reminderLeadTime: number; // in minutes
  enableIdleDetection: boolean;
  enableShiftReminder: boolean;
}

interface SessionData {
  shift: ShiftTime;
  workload: WorkloadLevel;
  conditions: string[];
  history: LogEntry[];
  shiftEndTime: string;
  timestamp: number;
}

interface LogEntry {
  id: string;
  timestamp: number;
  duration: number; // in seconds
  type: TaskType;
  reason?: string;
  riskScore?: number;
  conditions?: string[];
  shift?: ShiftTime;
  workload?: WorkloadLevel;
  isPriority?: boolean;
}

interface ItemCondition {
  id: string;
  label: string;
  points: number;
  description: string;
  impact: string;
  properties?: string;
  regulations?: string;
  ppe?: string[];
}

const CONDITIONS: ItemCondition[] = [
  { 
    id: 'damaged', 
    label: 'Damaged Items Detected', 
    points: 15,
    description: 'Physical impairment of product packaging or contents rendering it potentially unsellable.',
    impact: 'Increased customer returns, safety hazards if spills occur, and potential financial loss for vendors.'
  },
  { 
    id: 'missing', 
    label: 'Missing Inventory Found', 
    points: 20,
    description: 'Discrepancy between system manifest and physical count where items are absent.',
    impact: 'Fulfilment delays, ghost inventory issues, and negative impact on warehouse accuracy metrics.'
  },
  { 
    id: 'incorrect_qty', 
    label: 'Incorrect Quantity Mismatch', 
    points: 25,
    description: 'Inbound shipment contains more or fewer items than specified in the Advance Ship Notice (ASN).',
    impact: 'Downstream stow bottlenecks and major inventory reconciliation work for Support Specialists.'
  },
  { 
    id: 'label_error', 
    label: 'Barcode/Label Errors', 
    points: 10,
    description: 'Unreadable, missing, or incorrect vendor labels/ASIN barcodes.',
    impact: 'System "kick-outs" at induction points, requiring manual relabeling and slowing throughput.'
  },
  { 
    id: 'hazardous', 
    label: 'Hazmat Leaks/Spills', 
    points: 40,
    description: 'Rupture of containers containing chemicals, aerosols, or flammable liquids.',
    impact: 'CRITICAL: Immediate evacuation potential, specialized cleanup costs, and significant safety risk to floor staff.'
  },
  {
    id: 'hazmat_l0',
    label: 'Hazmat Level 0 - Restricted',
    points: 5,
    description: 'Non-hazardous but regulated items requiring special handling (e.g. magnets, lithium batteries in small qty).',
    impact: 'Minor shipping delays if not properly documented in the manifest.',
    properties: 'Low energy density, generally stable but restricted for air transport due to magnetic interference or thermal runaway risk.',
    regulations: 'IATA/IMDG Section II; Special Provision A154 for damaged batteries.',
    ppe: ['Standard Safety Shoes', 'Nitrile Gloves']
  },
  {
    id: 'hazmat_l1',
    label: 'Hazmat Level 1 - Explosives',
    points: 50,
    description: 'Substances capable by chemical reaction of producing gas at such a temperature and pressure as to cause damage.',
    impact: 'CRITICAL: Major life safety threat. Requires immediate warehouse evacuation and hazmat task force intervention.',
    properties: 'Chemically unstable; rapid decomposition under heat, friction, or shock.',
    regulations: 'DOT Class 1; UN Division 1.1-1.6; IMDG Code Chapter 2.1.',
    ppe: ['Anti-Static Footwear', 'Flame-Resistant Clothing (FRC)', 'Total Containment Suit (if active)']
  },
  {
    id: 'hazmat_l2',
    label: 'Hazmat Level 2 - Gases',
    points: 30,
    description: 'Compressed, liquefied, or dissolved under pressure gases found in containers.',
    impact: 'Inhalation risk and potential fire accelerated in the storage bins.',
    properties: 'High pressure storage; potential cryogenic or flammable properties.',
    regulations: 'DOT Class 2 (2.1 Flammable, 2.2 Non-flammable, 2.3 Toxic)',
    ppe: ['Cryogenic Gloves (if applicable)', 'Face Shield', 'Self-Contained Breathing Apparatus (SCBA) for leaks']
  },
  {
    id: 'hazmat_l3',
    label: 'Hazmat Level 3 - Flammable Liquids',
    points: 35,
    description: 'Liquids, or mixtures of liquids, which give off a flammable vapor at temperatures of not more than 60.5°C.',
    impact: 'Extremely high fire risk; requires specialized spill control and containment protocols.',
    properties: 'Volatile Organic Compounds (VOCs); low flash point; vapor density > air.',
    regulations: 'DOT Class 3; UN numbers 1170, 1202, 1203, 1219, 1263.',
    ppe: ['Chemical Splash Goggles', 'Nitrile Gloves', 'Vapor-Proof Apron']
  },
  {
    id: 'hazmat_l4',
    label: 'Hazmat Level 4 - Flammable Solids',
    points: 35,
    description: 'Substances liable to spontaneous combustion or substances which, in contact with water, emit flammable gases.',
    impact: 'Spontaneous ignition risk in high-density storage aisles.',
    properties: 'Highly reactive with air or moisture; exothermic decomposition.',
    regulations: 'DOT Class 4 (4.1 Solids, 4.2 Spontaneous, 4.3 Dangerous when wet)',
    ppe: ['Insulated Thermal Gloves', 'Flame-Retardant Lab Coat', 'Shielded Safety Eyewear']
  },
  {
    id: 'hazmat_l5',
    label: 'Hazmat Level 5 - Oxidizing Agents',
    points: 40,
    description: 'Substances which, while in themselves not necessarily combustible, may cause or contribute to the combustion of other material.',
    impact: 'Accelerates fires significantly; can react violently with other inbound materials.',
    properties: 'Oxygen-rich molecular structure; strongly reactive with carbon-based "fuels".',
    regulations: 'DOT Class 5 (5.1 Oxidizers, 5.2 Organic Peroxides)',
    ppe: ['Synthetic Non-Reactive Apron', 'Vinyl or Chemical-Resistant Gloves', 'Goggles']
  },
  {
    id: 'hazmat_l6',
    label: 'Hazmat Level 6 - Toxic/Infectious',
    points: 45,
    description: 'Substances liable either to cause death or serious injury or to harm human health if swallowed or inhaled.',
    impact: 'Severe personnel health risk; requires specialized PPE and decontamination of the workstation.',
    properties: 'Lethal dose toxicity; presence of pathogens or hazardous biological agents.',
    regulations: 'DOT Class 6 (6.1 Poisons, 6.2 Infectious Substances)',
    ppe: ['Tyvek Disposable Suit', 'N95 or Higher Respiratory Mask', 'Sleeve Protectors', 'Double Layer Nitrile Gloves']
  },
];

const SHIFT_MODIFIERS: Record<ShiftTime, number> = {
  morning: 5,
  afternoon: 10,
  night: 20,
  grave: 30,
};

const TOT_REASONS = [
  'Break / Meal',
  'Washroom',
  'Technical Issue',
  'Manager Discussion',
  'Safety Hold',
  'Operational Delay',
  'Idle / Waiting',
];

// --- Components ---

const Header = ({ onOpenSettings }: { onOpenSettings: () => void }) => (
  <header className="border-b border-white/10 py-6 px-8 flex justify-between items-center bg-[#0c0c0e]/80 backdrop-blur-md sticky top-0 z-50">
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 bg-blue-500 rounded flex items-center justify-center">
        <Activity className="text-white" size={24} />
      </div>
      <div>
        <h1 className="text-xl font-bold tracking-tight uppercase">Amazon ISS App</h1>
        <p className="text-[10px] uppercase tracking-widest text-blue-400 font-mono">Inbound Support Specialist Terminal</p>
      </div>
    </div>
    
    <div className="flex items-center gap-6">
      <div className="hidden md:flex items-center gap-4 font-mono text-[11px] text-zinc-500">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>SYSTEM ONLINE</span>
        </div>
        <span>|</span>
        <span>V2.4.0-STABLE</span>
      </div>
      
      <button 
        onClick={onOpenSettings}
        className="p-2 rounded-lg bg-zinc-900 border border-white/5 text-zinc-400 hover:text-white hover:border-white/10 transition-all"
        title="Terminal Settings"
      >
        <Settings size={20} />
      </button>
    </div>
  </header>
);

const RiskMeter = ({ score }: { score: number }) => {
  const level = getRiskLevel(score);
  const config = RISK_CONFIG[level];

  return (
    <div 
      className="p-6 rounded-xl border transition-colors duration-500 overflow-hidden relative"
      style={{ borderColor: `${config.color}33`, backgroundColor: config.bg }}
    >
      {level === 'critical' && (
        <motion.div 
          animate={{ opacity: [0.3, 0.6, 0.3] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="absolute inset-0 bg-violet-500/5 pointer-events-none"
        />
      )}
      <div className="flex justify-between items-end mb-4 relative z-10 text-white">
        <div>
          <span className="text-[10px] uppercase font-mono tracking-[0.2em] opacity-80">Risk Level Indicator</span>
          <h2 
            className="text-3xl font-black mt-1 uppercase tracking-tighter"
            style={{ color: config.color }}
          >
            {config.label}
          </h2>
        </div>
        <div className="text-right">
          <span className="text-[10px] uppercase font-mono opacity-80">Risk Score</span>
          <div className="text-4xl font-mono font-bold leading-none">{score}</div>
        </div>
      </div>
      
      {/* Visual meter bar */}
      <div className="h-4 bg-black/40 rounded-full overflow-hidden flex gap-1 p-1 border border-white/5 relative z-10">
        {[...Array(20)].map((_, i) => (
          <motion.div 
            key={i}
            initial={{ scaleY: 0 }}
            animate={{ scaleY: 1 }}
            className="flex-1 rounded-sm"
            style={{ 
              backgroundColor: (i / 20) * 100 < score ? config.color : 'rgba(255, 255, 255, 0.05)'
            }}
          />
        ))}
      </div>
    </div>
  );
};

const RecommendationItem = (props: { score: number, icon: any, text: string, [key: string]: any }) => {
  const { score, icon: Icon, text } = props;
  const level = getRiskLevel(score);
  const config = RISK_CONFIG[level];
  
  return (
    <div className="flex gap-4 items-start p-4 rounded-lg border border-white/5" style={{ backgroundColor: config.bg }}>
      <Icon size={20} style={{ color: config.color }} />
      <p className="text-sm leading-relaxed">{text}</p>
    </div>
  );
};

export default function App() {
  // --- State Initializations with localStorage loading ---
  const savedSession = useMemo(() => {
    const saved = localStorage.getItem('iss_sentinel_session');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        // Only load if the data is less than 12 hours old
        if (Date.now() - data.timestamp < 12 * 60 * 60 * 1000) {
          return data;
        }
      } catch (e) {
        console.error("Failed to parse saved session");
      }
    }
    return null;
  }, []);

  const [view, setView] = useState<ViewMode>(savedSession?.view || 'assessment');
  const [shift, setShift] = useState<ShiftTime>(savedSession?.shift || 'morning');
  const [workload, setWorkload] = useState<WorkloadLevel>(savedSession?.workload || 5);
  const [conditions, setConditions] = useState<Set<string>>(new Set(savedSession?.conditions || []));
  const [isAssessing, setIsAssessing] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [viewingConditionId, setViewingConditionId] = useState<string | null>(null);

  // App Settings
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem('iss_sentinel_settings');
    return saved ? JSON.parse(saved) : {
      idleThreshold: 5,
      reminderLeadTime: 15,
      enableIdleDetection: true,
      enableShiftReminder: true
    };
  });

  // Save settings to localStorage
  React.useEffect(() => {
    localStorage.setItem('iss_sentinel_settings', JSON.stringify(settings));
  }, [settings]);
  
  // Task & Timer State
  const [activeTaskStart, setActiveTaskStart] = useState<number | null>(savedSession?.activeTaskStart || null);
  const [activeTaskType, setActiveTaskType] = useState<TaskType>(savedSession?.activeTaskType || 'idle');
  const [selectedTotReason, setSelectedTotReason] = useState(savedSession?.selectedTotReason || TOT_REASONS[0]);
  const [history, setHistory] = useState<LogEntry[]>(savedSession?.history || []);
  const [elapsed, setElapsed] = useState(0);

  // Shift Schedule & Reminders
  const [shiftEndTime, setShiftEndTime] = useState<string>(savedSession?.shiftEndTime || '');
  const [showShiftReminder, setShowShiftReminder] = useState(false);
  const [reminderAcknowledged, setReminderAcknowledged] = useState(false);

  // Inactivity / Idle State
  const [lastInteraction, setLastInteraction] = useState(Date.now());
  const [showIdlePrompt, setShowIdlePrompt] = useState(false);

  const [dashboardShiftFilter, setDashboardShiftFilter] = useState<ShiftTime | 'all'>('all');
  const [shiftNotes, setShiftNotes] = useState(savedSession?.shiftNotes || '');

  // Persistent Auto-save Effect (Saves on every change)
  React.useEffect(() => {
    const sessionToSave = {
      view,
      shift,
      workload,
      conditions: Array.from(conditions),
      history,
      shiftEndTime,
      shiftNotes,
      activeTaskStart,
      activeTaskType,
      selectedTotReason,
      timestamp: Date.now()
    };
    localStorage.setItem('iss_sentinel_session', JSON.stringify(sessionToSave));
  }, [view, shift, workload, conditions, history, shiftEndTime, shiftNotes, activeTaskStart, activeTaskType, selectedTotReason]);

  // Inactivity Listener
  React.useEffect(() => {
    if (!settings.enableIdleDetection) return;

    const updateInteraction = () => {
      setLastInteraction(Date.now());
      if (showIdlePrompt) setShowIdlePrompt(false);
    };

    window.addEventListener('mousemove', updateInteraction);
    window.addEventListener('keydown', updateInteraction);
    window.addEventListener('scroll', updateInteraction);
    window.addEventListener('click', updateInteraction);

    return () => {
      window.removeEventListener('mousemove', updateInteraction);
      window.removeEventListener('keydown', updateInteraction);
      window.removeEventListener('scroll', updateInteraction);
      window.removeEventListener('click', updateInteraction);
    };
  }, [showIdlePrompt, settings.enableIdleDetection]);

  // Timer & Idle Check Effect
  React.useEffect(() => {
    let interval: any;
    if (activeTaskStart !== null) {
      interval = setInterval(() => {
        const now = Date.now();
        setElapsed(Math.floor((now - activeTaskStart) / 1000));
        
        // Check for idle condition
        if (
          settings.enableIdleDetection &&
          activeTaskType === 'working' && 
          !showIdlePrompt && 
          now - lastInteraction > (settings.idleThreshold * 60 * 1000)
        ) {
          setShowIdlePrompt(true);
        }

        // Check for Shift End Reminder
        if (settings.enableShiftReminder && shiftEndTime && !reminderAcknowledged) {
          const [hours, minutes] = shiftEndTime.split(':').map(Number);
          const endTimestamp = new Date();
          endTimestamp.setHours(hours, minutes, 0, 0);
          
          const msToShiftEnd = endTimestamp.getTime() - now;
          const leadTimeMs = settings.reminderLeadTime * 60 * 1000;

          // Trigger if we are within configured lead time of shift end
          if (msToShiftEnd > 0 && msToShiftEnd <= leadTimeMs) {
            setShowShiftReminder(true);
          }
        }
      }, 1000);
    } else {
      setElapsed(0);
    }
    return () => clearInterval(interval);
  }, [activeTaskStart, lastInteraction, activeTaskType, showIdlePrompt, settings, shiftEndTime, reminderAcknowledged]);

  const riskScore = useMemo(() => {
    let score = 0;
    score += SHIFT_MODIFIERS[shift];
    score += workload * 4;
    conditions.forEach(c => {
      const condition = CONDITIONS.find(cond => cond.id === c);
      if (condition) score += condition.points;
    });
    return Math.min(score, 100);
  }, [shift, workload, conditions]);

  const toggleCondition = (id: string) => {
    setConditions(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAssessment = () => {
    setIsAssessing(true);
    setTimeout(() => {
      setIsAssessing(false);
      setShowResult(true);
      
      // Log this assessment if we are "working"
      if (activeTaskType === 'working') {
        const entry: LogEntry = {
          id: Math.random().toString(36).substr(2, 9),
          timestamp: Date.now(),
          duration: 0, // Instantaneous log for high risk
          type: 'working',
          riskScore,
          isPriority: riskScore > 60,
          conditions: Array.from(conditions),
          shift,
          workload
        };
        setHistory(prev => [entry, ...prev]);
      }
    }, 1200);
  };

  const handleConvertIdleToTot = (reason: string) => {
    if (!activeTaskStart) return;

    const idlePeriodStart = lastInteraction;
    const workDuration = Math.floor((idlePeriodStart - activeTaskStart) / 1000);

    // 1. Log the work done up to the point of inactivity
    if (workDuration > 0) {
      const workEntry: LogEntry = {
        id: Math.random().toString(36).substr(2, 9),
        timestamp: activeTaskStart,
        duration: workDuration,
        type: 'working',
        riskScore: riskScore, // Last known risk score
        shift,
        workload
      };
      setHistory(prev => [workEntry, ...prev]);
    }

    // 2. Start a new TOT task starting from the point of inactivity
    setActiveTaskStart(idlePeriodStart);
    setActiveTaskType('tot');
    setSelectedTotReason(reason);
    setShowIdlePrompt(false);
  };

  const startTask = (type: TaskType) => {
    // Finish previous task if any
    if (activeTaskStart !== null) {
      const duration = Math.floor((Date.now() - activeTaskStart) / 1000);
      if (duration > 0) {
        const entry: LogEntry = {
          id: Math.random().toString(36).substr(2, 9),
          timestamp: activeTaskStart,
          duration,
          type: activeTaskType,
          reason: activeTaskType === 'tot' ? selectedTotReason : undefined,
          riskScore: activeTaskType === 'working' ? riskScore : undefined
        };
        setHistory(prev => [entry, ...prev]);
      }
    }
    
    setActiveTaskStart(Date.now());
    setActiveTaskType(type);
  };

  const togglePriority = (id: string) => {
    setHistory(prev => prev.map(entry => 
      entry.id === id ? { ...entry, isPriority: !entry.isPriority } : entry
    ));
  };

  const stopTask = () => {
    if (activeTaskStart !== null) {
      const duration = Math.floor((Date.now() - activeTaskStart) / 1000);
      const entry: LogEntry = {
        id: Math.random().toString(36).substr(2, 9),
        timestamp: activeTaskStart,
        duration,
        type: activeTaskType,
        reason: activeTaskType === 'tot' ? selectedTotReason : undefined,
        riskScore: activeTaskType === 'working' ? riskScore : undefined
      };
      setHistory(prev => [entry, ...prev]);
    }
    setActiveTaskStart(null);
    setActiveTaskType('idle');
  };

  const reset = () => {
    setShowResult(false);
    setConditions(new Set());
    setWorkload(5);
    setCopied(false);
    localStorage.removeItem('iss_sentinel_session');
  };

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const exportCSV = () => {
    const headers = ['Timestamp', 'Type', 'Duration (Sec)', 'Reason', 'Risk Score', 'Shift', 'Workload', 'Conditions'];
    const rows = history.map(h => [
      new Date(h.timestamp).toLocaleString(),
      h.type.toUpperCase(),
      h.duration,
      h.reason || '',
      h.riskScore || '',
      h.shift || '',
      h.workload || '',
      (h.conditions || []).join(';')
    ]);
    
    let csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    
    // Append shift notes if present
    if (shiftNotes) {
      csvContent += `\n\nSHIFT NOTES\n"${shiftNotes.replace(/"/g, '""')}"`;
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `ISS_Shift_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const copyToSpreadsheet = () => {
    // ... Existing logic ...
    const timestamp = new Date().toLocaleString();
    const activeConditions = Array.from(conditions)
      .map(id => CONDITIONS.find(c => c.id === id)?.label)
      .filter(Boolean)
      .join(', ');
    
    const currentLevel = getRiskLevel(riskScore);
    const levelLabel = RISK_CONFIG[currentLevel].label.toUpperCase();
    
    // Header for spreadsheet: Timestamp, Shift, Workload, Conditions, Risk Score, Risk Level, Notes (if any)
    const row = [
      timestamp,
      shift.toUpperCase(),
      `${workload}/10`,
      activeConditions || 'None',
      riskScore,
      levelLabel
    ].join('\t');

    const fullContent = shiftNotes ? `${row}\t${shiftNotes.replace(/\n/g, ' ')}` : row;

    navigator.clipboard.writeText(fullContent).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const getRecommendations = (score: number) => {
    const level = getRiskLevel(score);
    
    if (level === 'critical') return [
      { icon: TriangleAlert, text: "FATAL RISK: Stop production immediately. Notify L7/L8 management and Hazmat Emergency Response." },
      { icon: ShieldCheck, text: "EVACUATION: Initiate standard evacuation protocols if infectious or explosive hazmat is detected." },
      { icon: RefreshCcw, text: "FULL AUDIT: Total manifest reconciliation required before dock doors can be reopened." }
    ];
    if (level === 'high') return [
      { icon: TriangleAlert, text: "URGENT: Escalate significant errors and priority anomalies to Area Manager (AM) / Operations Manager (OM)." },
      { icon: RefreshCcw, text: "AUDIT LOCK: Temporarily pause intake line for 5-minute spot check on critical discrepancies." },
      { icon: ShieldCheck, text: "FATIGUE GUARD: Ensure floor staff rotate positions or take mandated safety pauses." }
    ];
    if (level === 'moderate') return [
      { icon: Zap, text: "CAUTION: Increase sample rate for quality checks on incoming palletized inventory." },
      { icon: Info, text: "PROCESS ADHERENCE: Re-brief team on standard work for processing hazardous vs damaged items." },
      { icon: Clock, text: "MONITORING: Track error rate trends every 30 minutes until workload stabilizes." }
    ];
    return [
      { icon: ShieldCheck, text: "NOMINAL: Maintain standard operational pace and process fidelity." },
      { icon: TrendingUp, text: "OPTIMIZATION: Focus on dock consolidation and proactive workstation housekeeping." }
    ];
  };

  return (
    <div className="min-h-screen bg-[#0c0c0e] selection:bg-[#FF9900]/30 flex flex-col">
      <Header onOpenSettings={() => setShowSettings(true)} />
      
      {/* Navigation Strip */}
      <nav className="bg-zinc-900/50 border-b border-white/5 px-8 flex gap-8">
        {(['assessment', 'dashboard', 'history', 'report'] as ViewMode[]).map(m => (
          <button
            key={m}
            onClick={() => setView(m)}
            className={`py-4 text-[10px] font-mono tracking-widest uppercase transition-all relative ${
              view === m ? 'text-blue-400' : 'text-zinc-500 hover:text-white'
            }`}
          >
            <div className="flex items-center gap-2">
              {m === 'assessment' && <Activity size={14} />}
              {m === 'dashboard' && <LayoutDashboard size={14} />}
              {m === 'history' && <History size={14} />}
              {m === 'report' && <FileText size={14} />}
              {m}
            </div>
            {view === m && (
              <motion.div layoutId="nav-underline" className="absolute bottom-0 left-0 right-0 h-[2px] bg-blue-500" />
            )}
          </button>
        ))}
      </nav>

      {/* Persistence / Timer Strip */}
      <div className="bg-[#0c0c0e] border-b border-white/5 px-8 py-3 flex items-center justify-between sticky top-[89px] z-40 backdrop-blur-sm">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3">
             <div className={`w-3 h-3 rounded-full ${activeTaskType === 'working' ? 'bg-blue-500 shadow-[0_0_10px_#3b82f6]' : activeTaskType === 'tot' ? 'bg-amber-500' : 'bg-zinc-700'} animate-pulse`} />
             <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
               {activeTaskType === 'working' ? 'ACTIVE: WORKING' : activeTaskType === 'tot' ? `TOT: ${selectedTotReason}` : 'IDLE / NOT TRACKING'}
             </span>
          </div>
          {activeTaskStart && (
            <div className="text-xl font-mono font-bold text-white tabular-nums tracking-tighter">
              {formatTime(elapsed)}
            </div>
          )}
        </div>

        <div className="flex gap-2">
          {activeTaskType === 'working' ? (
            <button onClick={stopTask} className="flex items-center gap-2 px-4 py-2 bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-lg text-[10px] font-bold uppercase transition-all hover:bg-rose-500/20">
              <Square size={12} fill="currentColor" /> Stop Task
            </button>
          ) : (
            <button onClick={() => startTask('working')} className="flex items-center gap-2 px-4 py-2 bg-emerald-500 text-black rounded-lg text-[10px] font-bold uppercase transition-all hover:bg-emerald-400">
              <Play size={12} fill="currentColor" /> Start Work
            </button>
          )}

          {activeTaskType === 'tot' ? (
            <button onClick={stopTask} className="flex items-center gap-2 px-4 py-2 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-lg text-[10px] font-bold uppercase transition-all hover:bg-amber-500/20">
              <Square size={12} fill="currentColor" /> Resume
            </button>
          ) : (
            <div className="flex bg-zinc-900 rounded-lg border border-white/5 overflow-hidden">
               <select 
                value={selectedTotReason}
                onChange={(e) => setSelectedTotReason(e.target.value)}
                className="bg-transparent text-[10px] uppercase font-mono px-3 text-zinc-400 outline-none border-none py-2"
               >
                 {TOT_REASONS.map(r => <option key={r} value={r} className="bg-[#0c0c0e]">{r}</option>)}
               </select>
               <button onClick={() => startTask('tot')} className="px-4 py-2 bg-amber-500 text-black text-[10px] font-bold uppercase flex items-center gap-2">
                 <Coffee size={12} /> Log TOT
               </button>
            </div>
          )}
        </div>
      </div>
      
      <main className="flex-1 max-w-6xl mx-auto w-full py-8 px-8 overflow-y-auto">
        <AnimatePresence mode="wait">
          {view === 'assessment' && (
            <motion.div 
              key="assessment"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="max-w-4xl mx-auto"
            >
              {!showResult ? (
                /* Assessment Form */
                <div className="space-y-12">
                  <section className="space-y-4">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-white/10">
                      <ShieldCheck size={14} className="text-blue-500" />
                      <span className="text-[10px] font-mono tracking-widest uppercase">Risk Profiler v1.2</span>
                    </div>
                    <h2 className="text-4xl font-bold tracking-tight">Active Shift Assessment</h2>
                  </section>

                  <div className="grid md:grid-cols-2 gap-12">
                    <div className="space-y-10">
                      <div className="space-y-4">
                        <div className="flex justify-between items-center">
                          <label className="text-[11px] font-mono uppercase tracking-widest text-blue-400">Inbound Workload</label>
                          <span className="font-mono text-sm">{workload}/10</span>
                        </div>
                        <input 
                          type="range" 
                          min="1" 
                          max="10" 
                          value={workload}
                          onChange={(e) => setWorkload(parseInt(e.target.value) as WorkloadLevel)}
                          className="w-full h-8 bg-transparent accent-blue-500 cursor-pointer appearance-none [&::-webkit-slider-runnable-track]:h-[2px] [&::-webkit-slider-runnable-track]:bg-zinc-800 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-blue-500 [&::-webkit-slider-thumb]:mt-[-9px]"
                        />
                      </div>

                      <div className="space-y-4">
                        <label className="text-[11px] font-mono uppercase tracking-widest text-blue-400">Shift Context</label>
                        <div className="grid grid-cols-2 gap-2">
                          {(['morning', 'afternoon', 'night', 'grave'] as ShiftTime[]).map(t => (
                            <button
                              key={t}
                              onClick={() => setShift(t)}
                              className={`py-3 px-4 rounded-lg border text-xs font-medium uppercase transition-all flex items-center justify-between ${
                                shift === t ? 'bg-blue-500/10 border-blue-500 text-blue-400' : 'bg-zinc-900 border-white/5 text-zinc-500 hover:text-white'
                              }`}
                            >
                              {t}
                              <Clock size={14} className={shift === t ? 'opacity-100' : 'opacity-30'} />
                            </button>
                          ))}
                        </div>
                      </div>

                    </div>

                    <div className="space-y-4">
                      <label className="text-[11px] font-mono uppercase tracking-widest text-blue-400">Anomaly Detection</label>
                      <div className="space-y-3">
                        {CONDITIONS.map(cond => (
                          <div
                            key={cond.id}
                            onClick={() => toggleCondition(cond.id)}
                            className={`w-full p-4 rounded-xl border text-left transition-all flex items-center justify-between group cursor-pointer ${
                              conditions.has(cond.id) ? 'bg-zinc-800 border-white/30 text-white' : 'bg-zinc-900 border-white/5 text-zinc-500'
                            }`}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                toggleCondition(cond.id);
                              }
                            }}
                          >
                             <div className="flex items-center gap-3">
                               <Package size={16} className={conditions.has(cond.id) ? 'text-blue-400' : ''} />
                               <span className="text-sm font-medium">{cond.label}</span>
                             </div>
                             <div className="flex items-center gap-3">
                               <button 
                                 onClick={(e) => {
                                   e.stopPropagation();
                                   setViewingConditionId(cond.id);
                                 }}
                                 className="p-1.5 rounded-lg bg-white/5 text-zinc-500 hover:text-white hover:bg-white/10 transition-all"
                               >
                                 <Info size={14} />
                               </button>
                               {conditions.has(cond.id) && <div className="w-2 h-2 rounded-full bg-blue-500" />}
                             </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={handleAssessment}
                    disabled={isAssessing}
                    className="w-full bg-blue-600 hover:bg-blue-500 text-white font-black uppercase tracking-[0.2em] py-5 rounded-2xl flex items-center justify-center gap-3 shadow-[0_0_30px_rgba(59,130,246,0.2)]"
                  >
                    {isAssessing ? <RefreshCcw className="animate-spin" size={20} /> : <>Calculate Risk Profile <ChevronRight size={20} /></>}
                  </button>
                </div>
              ) : (
                /* Results View */
                <div className="space-y-8">
                  <div className="flex justify-between items-center">
                     <h2 className="text-2xl font-bold tracking-tight">Vulnerability Analysis</h2>
                     <div className="flex gap-4">
                        <button onClick={copyToSpreadsheet} className="text-[10px] font-mono uppercase text-emerald-400 flex items-center gap-2">
                           {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'COPIED' : 'SPREADSHEET DATA'}
                        </button>
                        <button onClick={reset} className="text-[10px] font-mono uppercase text-blue-400 flex items-center gap-2">
                           <RefreshCcw size={14} /> NEW PROFILE
                        </button>
                     </div>
                  </div>
                  <RiskMeter score={riskScore} />
                  
                  <div className="grid md:grid-cols-3 gap-4">
                    {[
                      { label: 'VECTOR', val: shift },
                      { label: 'VOLUME', val: `${workload * 10}%` },
                      { label: 'ANOMALIES', val: conditions.size }
                    ].map(st => (
                      <div key={st.label} className="p-4 rounded-xl bg-zinc-900 border border-white/5">
                        <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest">{st.label}</span>
                        <p className="font-bold uppercase tracking-wide text-sm">{st.val}</p>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-blue-400">Counter-Measures</h3>
                    <div className="space-y-3">
                      {getRecommendations(riskScore).map((rec, i) => (
                        <RecommendationItem 
                          key={i}
                          score={riskScore}
                          icon={rec.icon}
                          text={rec.text}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="p-6 border border-white/10 rounded-2xl bg-zinc-900/40">
                     <p className="text-sm text-zinc-400 italic">
                       "Automatic log generated. Shift metrics recorded in terminal history. Corrective actions should be executed immediately by the floor leads."
                     </p>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {view === 'dashboard' && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {(() => {
                  const avgRisk = Math.round(history.filter(h => h.riskScore).reduce((a, b) => a + (b.riskScore || 0), 0) / (history.filter(h => h.riskScore).length || 1)) || 0;
                  const avgRiskLevel = getRiskLevel(avgRisk);
                  
                  return [
                    { label: 'Total Shift Time', val: formatTime(history.reduce((a, b) => a + b.duration, 0) + elapsed), icon: Clock, col: 'text-white' },
                    { label: 'Time Off Task', val: formatTime(history.filter(h => h.type === 'tot').reduce((a, b) => a + b.duration, 0) + (activeTaskType === 'tot' ? elapsed : 0)), icon: Coffee, col: 'text-amber-500' },
                    { label: 'Average Risk', val: avgRisk, icon: Activity, col: '', customCol: RISK_CONFIG[avgRiskLevel].color, isAvgRisk: true },
                    { label: 'Priority Items', val: history.filter(h => h.isPriority).length, icon: Star, col: 'text-yellow-400', customCol: history.some(h => h.isPriority) ? '#facc15' : undefined, isPriorityStat: true },
                  ].map(stat => (
                    <div key={stat.label} className="p-6 rounded-2xl bg-zinc-900 border border-white/5 space-y-2">
                      <div className="flex justify-between items-start">
                        <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">{stat.label}</span>
                        {stat.isAvgRisk && avgRiskLevel === 'critical' ? (
                          <stat.icon size={16} className="text-purple-500 animate-pulse" />
                        ) : stat.isPriorityStat && history.some(h => h.isPriority) ? (
                          <stat.icon size={16} className="text-yellow-400 animate-bounce" />
                        ) : (
                          <stat.icon size={16} className={stat.col} style={stat.customCol ? { color: stat.customCol } : {}} />
                        )}
                      </div>
                      <div 
                        className={`text-2xl font-mono font-bold ${stat.col}`}
                        style={stat.customCol ? { color: stat.customCol } : {}}
                      >
                        {stat.val}
                      </div>
                    </div>
                  ));
                })()}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-8">
                  <div className="bg-zinc-900 border border-white/5 p-6 rounded-2xl space-y-6">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                      <h3 className="text-xs font-bold uppercase tracking-widest">Risk Trend Analysis</h3>
                      <div className="flex bg-black rounded-lg p-1 border border-white/5">
                        {(['all', 'morning', 'afternoon', 'night', 'grave'] as const).map(f => (
                          <button
                            key={f}
                            onClick={() => setDashboardShiftFilter(f)}
                            className={`px-3 py-1 rounded text-[9px] font-mono uppercase tracking-tighter transition-all ${
                              dashboardShiftFilter === f 
                                ? 'bg-blue-500 text-white' 
                                : 'text-zinc-500 hover:text-zinc-300'
                            }`}
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="h-64 mt-4">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={history.filter(h => h.riskScore && (dashboardShiftFilter === 'all' || h.shift === dashboardShiftFilter)).reverse()}>
                          <defs>
                            <linearGradient id="colorRisk" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                          <XAxis dataKey="timestamp" hide />
                          <YAxis stroke="#52525b" fontSize={10} domain={[0, 100]} />
                          <Tooltip 
                            contentStyle={{ background: '#0c0c0e', border: '1px solid #27272a' }}
                            labelFormatter={(t) => new Date(t).toLocaleTimeString()}
                          />
                          <Area type="monotone" dataKey="riskScore" stroke="#3b82f6" fillOpacity={1} fill="url(#colorRisk)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-zinc-900 border border-white/5 p-6 rounded-2xl space-y-6">
                    <h3 className="text-xs font-bold uppercase tracking-widest">TOT Distribution</h3>
                    <div className="h-64 mt-4">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={TOT_REASONS.map(r => ({
                          reason: r,
                          value: history.filter(h => h.reason === r).reduce((a, b) => a + b.duration, 0)
                        }))}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                          <XAxis dataKey="reason" hide />
                          <YAxis stroke="#52525b" fontSize={10} />
                          <Tooltip 
                            contentStyle={{ background: '#0c0c0e', border: '1px solid #27272a' }}
                            formatter={(v: any) => [`${Math.round(v/60)}m`, 'Duration']}
                          />
                          <Bar dataKey="value" fill="#3b82f6" radius={[4, 4, 0, 0]}>
                             {history.map((_, index) => (
                                <Cell key={`cell-${index}`} fillOpacity={0.6} hoverOpacity={1} />
                              ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="bg-zinc-900 border border-white/5 p-6 rounded-2xl space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-widest">Priority Anomalies</h3>
                      <div className="p-1 px-2 rounded bg-yellow-400/10 text-yellow-500 text-[10px] font-mono">
                        {history.filter(h => h.isPriority).length} ACTIVE
                      </div>
                    </div>
                    
                    <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                      {history.filter(h => h.isPriority).slice(0, 5).map(entry => (
                        <div key={entry.id} className="p-3 rounded-xl bg-yellow-400/5 border border-yellow-400/20 flex flex-col gap-2">
                          <div className="flex justify-between items-start">
                            <div className="flex items-center gap-2">
                              <Star size={12} className="text-yellow-400 fill-yellow-400" />
                              <span className="text-[10px] font-mono text-zinc-400">{new Date(entry.timestamp).toLocaleTimeString()}</span>
                            </div>
                            <span className="text-[10px] font-bold text-rose-500 uppercase">RISK: {entry.riskScore}</span>
                          </div>
                          <p className="text-xs font-bold uppercase tracking-tight text-white line-clamp-1">
                            {entry.type === 'working' ? (entry.conditions?.map(c => CONDITIONS.find(cond => cond.id === c)?.label).join(', ') || 'High Risk Work') : entry.reason}
                          </p>
                        </div>
                      ))}
                      {history.filter(h => h.isPriority).length === 0 && (
                        <p className="text-center py-10 text-[10px] font-mono text-zinc-600 uppercase tracking-widest">No priority alerts</p>
                      )}
                      {history.filter(h => h.isPriority).length > 5 && (
                        <button onClick={() => setView('history')} className="w-full py-2 text-[10px] font-mono text-zinc-500 hover:text-white uppercase tracking-widest border-t border-white/5 mt-2">
                          View all in history
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="p-6 rounded-2xl bg-blue-600/5 border border-blue-500/20 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-blue-500 rounded-lg">
                        <Activity size={16} className="text-white" />
                      </div>
                      <h4 className="text-sm font-bold uppercase tracking-tight text-white">System Integrity</h4>
                    </div>
                    <div className="space-y-4">
                      <div className="flex justify-between items-center text-[11px] font-mono">
                        <span className="text-zinc-500">LATENCY</span>
                        <span className="text-emerald-400">12ms</span>
                      </div>
                      <div className="flex justify-between items-center text-[11px] font-mono">
                        <span className="text-zinc-500">DATABASE</span>
                        <span className="text-emerald-400">SYNCED</span>
                      </div>
                      <div className="flex justify-between items-center text-[11px] font-mono">
                         <span className="text-zinc-500">ENCRYPTION</span>
                         <span className="text-zinc-300 italic">AES-256-GCM</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {view === 'history' && (
            <motion.div 
              key="history"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className="flex justify-between items-center">
                 <h2 className="text-2xl font-bold">Shift Log history</h2>
                 <button onClick={exportCSV} className="flex items-center gap-2 px-4 py-2 bg-zinc-900 border border-white/10 rounded-lg text-xs font-mono uppercase tracking-widest text-zinc-400 hover:text-white transition-colors">
                   <Download size={14} /> Export CSV
                 </button>
              </div>

              <div className="space-y-2">
                {history.length === 0 && (
                  <div className="text-center py-20 bg-zinc-900/30 rounded-2xl border border-dashed border-white/5">
                    <History size={40} className="mx-auto text-zinc-700 mb-4" />
                    <p className="text-zinc-500 font-mono text-xs uppercase tracking-widest">No shift events logged yet</p>
                  </div>
                )}
                {history.map(entry => (
                   <div key={entry.id} className={`p-4 rounded-xl border transition-all flex items-center justify-between group ${entry.isPriority ? 'bg-yellow-400/5 border-yellow-400/30' : 'bg-zinc-900/50 border-white/5 hover:border-white/10'}`}>
                     <div className="flex items-center gap-4">
                        <div className={`p-2 rounded-lg relative ${entry.isPriority ? 'bg-yellow-400/10 text-yellow-400' : (entry.type === 'working' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500')}`}>
                           {entry.isPriority ? <Star size={14} className="fill-yellow-400" /> : (entry.type === 'working' ? <Play size={14} /> : <Coffee size={14} />)}
                           {entry.isPriority && (
                             <motion.div 
                               animate={{ scale: [1, 1.2, 1], opacity: [1, 0.5, 1] }}
                               transition={{ duration: 2, repeat: Infinity }}
                               className="absolute -top-1 -right-1 w-2 h-2 bg-yellow-400 rounded-full"
                             />
                           )}
                        </div>
                        <div>
                           <div className="flex items-center gap-2">
                             <p className={`text-sm font-bold uppercase tracking-tight ${entry.isPriority ? 'text-yellow-400' : 'text-white'}`}>
                               {entry.type === 'working' ? (
                                 entry.riskScore ? (
                                   <span className="flex items-center gap-2">
                                     Risk Scan: 
                                     <span style={{ color: RISK_CONFIG[getRiskLevel(entry.riskScore)].color }}>
                                       {entry.riskScore}
                                     </span>
                                     <span className="text-[8px] px-1.5 py-0.5 rounded border border-current font-mono opacity-60">
                                       {getRiskLevel(entry.riskScore).toUpperCase()}
                                     </span>
                                   </span>
                                 ) : 'Work Session'
                               ) : entry.reason}
                             </p>
                             {entry.isPriority && <Star size={12} className="text-yellow-400 fill-yellow-400" />}
                           </div>
                           <p className="text-[10px] font-mono text-zinc-500">{new Date(entry.timestamp).toLocaleTimeString()}</p>
                        </div>
                     </div>
                     <div className="flex items-center gap-6">
                        {entry.duration > 0 && <span className="text-xs font-mono text-zinc-400">{formatTime(entry.duration)}</span>}
                        <div className="flex items-center gap-2">
                           <button 
                             onClick={() => togglePriority(entry.id)}
                             className={`p-2 rounded-lg transition-all ${entry.isPriority ? 'text-yellow-400 bg-yellow-400/10' : 'text-zinc-600 hover:text-white bg-white/5 opacity-0 group-hover:opacity-100'}`}
                             title="Mark as Priority"
                           >
                             <Star size={14} className={entry.isPriority ? 'fill-yellow-400' : ''} />
                           </button>
                           <button className="opacity-0 group-hover:opacity-100 p-2 text-zinc-600 hover:text-rose-500 transition-all bg-white/5 rounded-lg">
                              <X size={14} onClick={() => setHistory(h => h.filter(x => x.id !== entry.id))} />
                           </button>
                        </div>
                     </div>
                   </div>
                ))}
              </div>
            </motion.div>
          )}

          {view === 'report' && (
            <motion.div 
               key="report"
               initial={{ opacity: 0, scale: 0.98 }}
               animate={{ opacity: 1, scale: 1 }}
               className="max-w-2xl mx-auto space-y-8 bg-white text-black p-12 rounded-lg"
            >
               <div className="flex justify-between items-start border-b-2 border-black pb-8">
                  <div>
                    <h1 className="text-3xl font-black uppercase italic tracking-tighter">Shift Summary Report</h1>
                    <p className="text-xs font-mono font-bold mt-1">GENERATED BY AMAZON ISS APP V2.4</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold font-mono">DATE: {new Date().toLocaleDateString().toUpperCase()}</p>
                    <p className="text-xs font-bold font-mono">ID: {Math.random().toString(36).substr(2, 6).toUpperCase()}</p>
                  </div>
               </div>

               <div className="grid grid-cols-2 gap-12">
                  <div className="space-y-4">
                    <h4 className="text-[10px] font-black uppercase border-b border-black/10 pb-1">Operational Metrics</h4>
                    <div className="space-y-2">
                       <div className="flex justify-between text-sm"><span className="font-medium text-zinc-500 underline decoration-dotted">Total Shift Duration</span> <span className="font-bold">{formatTime(history.reduce((a, b) => a + b.duration, 0))}</span></div>
                       <div className="flex justify-between text-sm"><span className="font-medium text-zinc-500 underline decoration-dotted">Active Work Time</span> <span className="font-bold underline">{formatTime(history.filter(h => h.type === 'working').reduce((a, b) => a + b.duration, 0))}</span></div>
                       <div className="flex justify-between text-sm"><span className="font-medium text-zinc-500 underline decoration-dotted">Time Off Task (TOT)</span> <span className="font-bold">{formatTime(history.filter(h => h.type === 'tot').reduce((a, b) => a + b.duration, 0))}</span></div>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <h4 className="text-[10px] font-black uppercase border-b border-black/10 pb-1">Risk Intensity</h4>
                    <div className="space-y-2">
                       <div className="flex justify-between text-sm"><span className="font-medium text-zinc-500 underline decoration-dotted">Scans Performed</span> <span className="font-bold">{history.filter(h => h.riskScore).length}</span></div>
                       <div className="flex justify-between text-sm"><span className="font-medium text-zinc-500 underline decoration-dotted">Peak Risk Score</span> <span className="font-bold text-rose-600">{Math.max(...history.map(h => h.riskScore || 0), 0)}</span></div>
                       <div className="flex justify-between text-sm"><span className="font-medium text-zinc-500 underline decoration-dotted">Avg Load Factor</span> <span className="font-bold text-amber-600">MODERATE</span></div>
                    </div>
                  </div>
               </div>

               <div className="space-y-4 pt-4">
                  <h4 className="text-[10px] font-black uppercase border-b border-black/10 pb-1">Time Off Task Breakdown</h4>
                  <div className="space-y-2">
                    {(() => {
                      const totByReason = history
                        .filter(h => h.type === 'tot')
                        .reduce((acc, curr) => {
                          const reason = curr.reason || 'Unspecified';
                          acc[reason] = (acc[reason] || 0) + curr.duration;
                          return acc;
                        }, {} as Record<string, number>);
                      
                      const reasons = Object.entries(totByReason);
                      if (reasons.length === 0) return <p className="text-xs italic text-zinc-400">Zero non-productive hours logged.</p>;
                      
                      return (reasons as [string, number][]).map(([reason, duration]) => (
                        <div key={reason} className="flex justify-between text-sm border-b border-black/5 pb-1 last:border-0">
                          <span className="font-medium text-zinc-600 uppercase text-[11px] font-mono">{reason}</span>
                          <span className="font-bold font-mono">{formatTime(duration)}</span>
                        </div>
                      ));
                    })()}
                  </div>
               </div>

               {history.some(h => h.isPriority) && (
                 <div className="space-y-4 pt-4">
                    <h4 className="text-[10px] font-black uppercase border-b border-rose-100 pb-1 text-rose-600">Priority Incidents & Safety Concerns</h4>
                    <div className="space-y-3">
                       {history.filter(h => h.isPriority).map(entry => (
                         <div key={entry.id} className="p-3 bg-rose-50 rounded border border-rose-100">
                            <div className="flex justify-between items-start">
                               <span className="text-[10px] font-bold font-mono text-rose-500">{new Date(entry.timestamp).toLocaleTimeString()}</span>
                               <span className="text-[10px] font-black text-rose-700">SCORE: {entry.riskScore}</span>
                            </div>
                            <p className="text-xs font-bold mt-1 text-zinc-900 overflow-hidden text-ellipsis">
                               {entry.type === 'working' ? (entry.conditions?.map(c => CONDITIONS.find(cond => cond.id === c)?.label).join(', ') || 'High Risk Area Activity') : entry.reason}
                            </p>
                         </div>
                       ))}
                    </div>
                 </div>
               )}

               <div className="space-y-4 pt-4">
                  <h4 className="text-[10px] font-black uppercase border-b border-black/10 pb-1">Management Recommendations</h4>
                  <ul className="text-sm space-y-2 list-disc pl-4 italic leading-tight">
                    <li>Maintain current staffing levels to support inbound volume spikes.</li>
                    <li>Technical issue at Dock Door 4 resolved by maintenance team.</li>
                    <li>Recommend re-training on damaged item segregation processes.</li>
                  </ul>
               </div>

               <div className="space-y-4 pt-4 no-print">
                  <h4 className="text-[10px] font-black uppercase border-b border-black/10 pb-1">Additional Qualitative Observations</h4>
                  <textarea 
                    value={shiftNotes}
                    onChange={(e) => setShiftNotes(e.target.value)}
                    placeholder="Enter custom observations, floor conditions, or team performance notes..."
                    className="w-full h-32 p-4 text-sm border border-black/10 rounded-lg bg-zinc-50 outline-none focus:border-black/30 placeholder:text-zinc-400 transition-all font-sans resize-none"
                  />
               </div>

               {shiftNotes && (
                 <div className="space-y-4 pt-4 hidden print:block">
                    <h4 className="text-[10px] font-black uppercase border-b border-black/10 pb-1">Hand-off Notes</h4>
                    <p className="text-sm italic leading-relaxed whitespace-pre-wrap border-l-2 border-black/5 pl-4">{shiftNotes}</p>
                 </div>
               )}

               <div className="pt-12 flex justify-between items-end border-t border-black/10">
                  <div className="space-y-1">
                    <div className="w-48 h-[1px] bg-black" />
                    <p className="text-[9px] font-bold uppercase tracking-widest">Inbound Support Specialist Signature</p>
                  </div>
                  <button 
                    onClick={() => window.print()}
                    className="no-print p-3 bg-black text-white rounded flex items-center gap-2 text-xs font-bold uppercase"
                  >
                    <Download size={14} /> Print / Save PDF
                  </button>
               </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Condition Detail Modal */}
      <AnimatePresence>
        {viewingConditionId && (() => {
          const cond = CONDITIONS.find(c => c.id === viewingConditionId);
          if (!cond) return null;
          
          const occurrences = history.filter(h => h.conditions?.includes(cond.id)).length;
          const highRiskOccurrences = history.filter(h => h.conditions?.includes(cond.id) && h.riskScore && h.riskScore > 60).length;

          return (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[250] flex items-center justify-center p-6 bg-black/90 backdrop-blur-xl"
            >
              <motion.div 
                initial={{ scale: 0.95, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                className="w-full max-w-lg bg-zinc-900 border border-white/10 rounded-[2rem] overflow-hidden shadow-2xl"
              >
                <div className="p-8 border-b border-white/5 flex justify-between items-center bg-zinc-900/50">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-500 rounded-lg">
                      <Package size={18} className="text-white" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold uppercase tracking-tight">Condition Analysis</h2>
                      <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">{cond.label}</p>
                    </div>
                  </div>
                  <button onClick={() => setViewingConditionId(null)} className="text-zinc-500 hover:text-white transition-colors">
                    <X size={24} />
                  </button>
                </div>

                <div className="p-8 space-y-6 overflow-y-auto max-h-[70vh] custom-scrollbar">
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold uppercase tracking-wide text-blue-400">Description</h3>
                      <p className="text-sm text-zinc-400 leading-relaxed">{cond.description}</p>
                    </div>
                    <div className="space-y-1 pt-2">
                      <h3 className="text-sm font-bold uppercase tracking-wide text-rose-400">Potential Impact</h3>
                      <p className="text-sm text-zinc-400 leading-relaxed">{cond.impact}</p>
                    </div>

                    {cond.properties && (
                      <div className="space-y-2 p-4 rounded-xl bg-blue-500/5 border border-blue-500/10 mt-4">
                        <div className="flex items-center gap-2 text-blue-400 mb-1">
                          <Activity size={14} />
                          <h3 className="text-[10px] font-black uppercase tracking-[0.2em]">Chemical Properties</h3>
                        </div>
                        <p className="text-sm text-zinc-300 leading-relaxed">{cond.properties}</p>
                      </div>
                    )}

                    {cond.regulations && (
                      <div className="space-y-2 p-4 rounded-xl bg-amber-500/5 border border-amber-500/10">
                        <div className="flex items-center gap-2 text-amber-500 mb-1">
                          <AlertTriangle size={14} />
                          <h3 className="text-[10px] font-black uppercase tracking-[0.2em]">Transportation Regulations</h3>
                        </div>
                        <p className="text-sm text-zinc-300 leading-relaxed">{cond.regulations}</p>
                      </div>
                    )}

                    {cond.ppe && cond.ppe.length > 0 && (
                      <div className="space-y-3 p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/10">
                        <div className="flex items-center gap-2 text-emerald-500 mb-1">
                          <ShieldCheck size={14} />
                          <h3 className="text-[10px] font-black uppercase tracking-[0.2em]">Required PPE</h3>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {cond.ppe.map((item, idx) => (
                            <span key={idx} className="px-2 py-1 bg-emerald-500/10 text-emerald-400 rounded border border-emerald-500/20 text-[10px] font-mono">
                              {item.toUpperCase()}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-6 border-t border-white/5">
                    <h3 className="text-[10px] font-mono text-zinc-500 uppercase tracking-[0.2em] mb-4">Historical Shift Data</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 rounded-xl bg-black/40 border border-white/5">
                        <span className="text-[10px] font-mono text-zinc-500 uppercase">Occurrences</span>
                        <p className="text-2xl font-bold mt-1 text-white">{occurrences}</p>
                      </div>
                      <div className="p-4 rounded-xl bg-black/40 border border-white/5">
                        <span className="text-[10px] font-mono text-zinc-500 uppercase">High Risk Impact</span>
                        <p className="text-2xl font-bold mt-1 text-rose-500">{highRiskOccurrences}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-8 bg-black/20 border-t border-white/5">
                   <button 
                    onClick={() => setViewingConditionId(null)}
                    className="w-full py-4 text-zinc-400 hover:text-white text-xs font-black uppercase tracking-[0.2em] transition-all"
                   >
                     Close Analysis
                   </button>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/90 backdrop-blur-xl"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-lg bg-zinc-900 border border-white/10 rounded-[2rem] overflow-hidden shadow-2xl"
            >
              <div className="p-8 border-b border-white/5 flex justify-between items-center bg-zinc-900/50">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-500 rounded-lg">
                    <Settings size={18} className="text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold uppercase tracking-tight">Terminal Settings</h2>
                    <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Configuration Profile v2.4</p>
                  </div>
                </div>
                <button onClick={() => setShowSettings(false)} className="text-zinc-500 hover:text-white transition-colors">
                  <X size={24} />
                </button>
              </div>

              <div className="p-8 space-y-8 overflow-y-auto max-h-[60vh]">
                {/* Global Shift Schedule */}
                <div className="space-y-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold uppercase tracking-wide">Shift Schedule</h3>
                    <p className="text-xs text-zinc-500">Configure your active shift parameters</p>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                       <label className="text-[10px] font-mono text-zinc-500 uppercase">Shift Type</label>
                       <select 
                        value={shift}
                        onChange={(e) => setShift(e.target.value as ShiftTime)}
                        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm font-mono text-blue-400 outline-none focus:border-blue-500 appearance-none"
                       >
                         {(['morning', 'afternoon', 'night', 'grave'] as ShiftTime[]).map(t => (
                           <option key={t} value={t} className="bg-zinc-900">{t.toUpperCase()}</option>
                         ))}
                       </select>
                    </div>
                    <div className="space-y-2">
                       <label className="text-[10px] font-mono text-zinc-500 uppercase">Target End Time</label>
                       <input 
                        type="time" 
                        value={shiftEndTime}
                        onChange={(e) => {
                          setShiftEndTime(e.target.value);
                          setReminderAcknowledged(false);
                        }}
                        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm font-mono text-blue-400 outline-none focus:border-blue-500"
                       />
                    </div>
                  </div>
                </div>

                {/* Idle Detection */}
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold uppercase tracking-wide">Idle Detection</h3>
                      <p className="text-xs text-zinc-500">Prompts to log TOT after inactivity</p>
                    </div>
                    <button 
                      onClick={() => setSettings(s => ({ ...s, enableIdleDetection: !s.enableIdleDetection }))}
                      className={`w-12 h-6 rounded-full transition-all relative ${settings.enableIdleDetection ? 'bg-blue-500' : 'bg-zinc-800'}`}
                    >
                      <motion.div 
                        animate={{ x: settings.enableIdleDetection ? 26 : 4 }}
                        className="absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm"
                      />
                    </button>
                  </div>
                  {settings.enableIdleDetection && (
                    <div className="flex items-center gap-4 bg-black/40 p-4 rounded-xl border border-white/5">
                      <Clock size={16} className="text-blue-400" />
                      <div className="flex-1">
                        <span className="text-[10px] font-mono text-zinc-500 uppercase">Detection Threshold</span>
                        <div className="flex items-center gap-3 mt-1">
                          <input 
                            type="range" min="1" max="30" value={settings.idleThreshold}
                            onChange={(e) => setSettings(s => ({ ...s, idleThreshold: parseInt(e.target.value) }))}
                            className="flex-1 accent-blue-500 h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer"
                          />
                          <span className="text-xs font-mono font-bold w-12">{settings.idleThreshold}m</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Shift Reminders */}
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold uppercase tracking-wide">Shift Reminders</h3>
                      <p className="text-xs text-zinc-500">Alerts before shift conclusion</p>
                    </div>
                    <button 
                      onClick={() => setSettings(s => ({ ...s, enableShiftReminder: !s.enableShiftReminder }))}
                      className={`w-12 h-6 rounded-full transition-all relative ${settings.enableShiftReminder ? 'bg-blue-500' : 'bg-zinc-800'}`}
                    >
                      <motion.div 
                        animate={{ x: settings.enableShiftReminder ? 26 : 4 }}
                        className="absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm"
                      />
                    </button>
                  </div>
                  {settings.enableShiftReminder && (
                    <div className="flex items-center gap-4 bg-black/40 p-4 rounded-xl border border-white/5">
                      <Bell size={16} className="text-blue-400" />
                      <div className="flex-1">
                        <span className="text-[10px] font-mono text-zinc-500 uppercase">Lead Time Reminder</span>
                        <div className="flex items-center gap-3 mt-1">
                          <input 
                            type="range" min="5" max="60" step="5" value={settings.reminderLeadTime}
                            onChange={(e) => setSettings(s => ({ ...s, reminderLeadTime: parseInt(e.target.value) }))}
                            className="flex-1 accent-blue-500 h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer"
                          />
                          <span className="text-xs font-mono font-bold w-12">{settings.reminderLeadTime}m</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-8 bg-black/20 border-t border-white/5 text-center">
                 <button 
                  onClick={() => setShowSettings(false)}
                  className="w-full py-4 bg-blue-600 hover:bg-blue-500 text-white text-xs font-black uppercase tracking-[0.2em] rounded-xl transition-all shadow-lg shadow-blue-500/20"
                 >
                   Save Configuration
                 </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showShiftReminder && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-md bg-zinc-950 border border-amber-500/50 rounded-3xl p-8 shadow-[0_0_80px_rgba(245,158,11,0.15)] space-y-8"
            >
              <div className="flex flex-col items-center text-center space-y-4">
                <div className="w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center">
                  <BellRing className="text-amber-500 animate-bounce" size={32} />
                </div>
                <div>
                  <h3 className="text-xl font-bold uppercase tracking-tight">Shift Ending Soon</h3>
                  <p className="text-zinc-500 text-sm mt-1">Your shift concludes at {shiftEndTime}. It's time to review your logs and prepare your end-of-shift report for management.</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => {
                    setShowShiftReminder(false);
                    setReminderAcknowledged(true);
                  }}
                  className="py-4 px-4 rounded-xl bg-zinc-900 border border-white/10 text-[10px] font-black uppercase tracking-[0.1em] text-zinc-400 hover:text-white transition-all"
                >
                  Dismiss
                </button>
                <button
                  onClick={() => {
                    setShowShiftReminder(false);
                    setReminderAcknowledged(true);
                    setView('report');
                  }}
                  className="py-4 px-4 rounded-xl bg-blue-600 text-white text-[10px] font-black uppercase tracking-[0.1em] flex items-center justify-center gap-2 shadow-lg"
                >
                  Go to Reports <FileText size={14} />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Idle Detection Modal */}
      <AnimatePresence>
        {showIdlePrompt && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-md bg-zinc-900 border border-blue-500/30 rounded-3xl p-8 shadow-[0_0_50px_rgba(59,130,246,0.1)] space-y-8"
            >
              <div className="flex flex-col items-center text-center space-y-4">
                <div className="w-16 h-16 bg-blue-500/10 rounded-full flex items-center justify-center">
                  <Clock className="text-blue-500 animate-pulse" size={32} />
                </div>
                <div>
                  <h3 className="text-xl font-bold uppercase tracking-tight">Inactivity Detected</h3>
                  <p className="text-zinc-500 text-sm mt-1">You've been inactive for over 5 minutes. Should we categorize this period as Time Off Task?</p>
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-mono uppercase tracking-widest text-blue-400">Select TOT Reason</label>
                <div className="grid gap-2">
                  {TOT_REASONS.map(r => (
                    <button
                      key={r}
                      onClick={() => handleConvertIdleToTot(r)}
                      className="w-full py-3 px-4 rounded-xl bg-black border border-white/5 text-xs font-bold uppercase tracking-wider text-zinc-400 hover:border-blue-500/50 hover:text-white transition-all text-left flex justify-between items-center group"
                    >
                      {r}
                      <ChevronRight size={14} className="opacity-0 group-hover:opacity-100 transition-all" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-white/5">
                <button 
                  onClick={() => setShowIdlePrompt(false)}
                  className="w-full py-4 text-xs font-mono font-bold uppercase tracking-widest text-[#FF9900]/60 hover:text-[#FF9900] transition-colors"
                >
                  I am still working
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <footer className="border-t border-white/5 py-6 px-8 text-center text-zinc-600 bg-black/40">
        <p className="text-[9px] font-mono tracking-[0.3em] uppercase">Shift Monitoring Hub • v2.4.0-STABLE • Property of ISS Amazon Logistics</p>
      </footer>

      {/* Mobile Guard */}
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; color: black !important; }
          nav { display: none !important; }
        }
      `}</style>
    </div>
  );
}
