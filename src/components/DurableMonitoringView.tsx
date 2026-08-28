import React, { useState, useEffect } from "react";
import {
  Bell,
  ShieldCheck,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Settings,
  Mail,
  Webhook,
  Trash2,
  Check,
  Sliders,
  ExternalLink,
  Clock,
  Zap
} from "lucide-react";
import {
  ProductMonitorConfig,
  MonitorAlertEvent,
  EmailAlertConfig,
  MonitorTargetType,
  RefreshSchedule,
  DataSource
} from "../types";
import {
  getMonitors,
  saveMonitors,
  getAlertEvents,
  saveAlertEvents,
  getEmailAlertConfig,
  saveEmailAlertConfig,
  evaluateSingleMonitor,
  runMonitoringWorker,
  DEFAULT_THRESHOLDS,
  simulateEmailDispatch
} from "../services/durableMonitoringEngine";
import { getWebhookEndpoints } from "../services/webhookService";

interface DurableMonitoringViewProps {
  onOpenExplorer: () => void;
}

export const DurableMonitoringView: React.FC<DurableMonitoringViewProps> = ({
  onOpenExplorer
}) => {
  const [monitors, setMonitors] = useState<ProductMonitorConfig[]>([]);
  const [alerts, setAlerts] = useState<MonitorAlertEvent[]>([]);
  const [emailConfig, setEmailConfig] = useState<EmailAlertConfig>({
    enabled: false,
    recipientEmail: '',
    smtpProvider: 'none',
    minSeverity: 'warning'
  });

  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'resolved'>('active');
  const [filterSeverity, setFilterSeverity] = useState<string>('all');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [showNewMonitorModal, setShowNewMonitorModal] = useState<boolean>(false);
  const [showEmailConfigModal, setShowEmailConfigModal] = useState<boolean>(false);

  // New monitor form state
  const [newName, setNewName] = useState<string>('');
  const [newTargetType, setNewTargetType] = useState<MonitorTargetType>('keyword');
  const [newTargetValue, setNewTargetValue] = useState<string>('');
  const [newMarketplace, setNewMarketplace] = useState<string>('US');
  const [newDataSource, setNewDataSource] = useState<DataSource>('Keepa API');
  const [newRefreshSchedule, setNewRefreshSchedule] = useState<RefreshSchedule>('daily');
  const [newPriceThreshold, setNewPriceThreshold] = useState<number>(5);
  const [newReviewVelocity, setNewReviewVelocity] = useState<number>(10);
  const [newSponsoredMax, setNewSponsoredMax] = useState<number>(45);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    setMonitors(getMonitors());
    setAlerts(getAlertEvents());
    setEmailConfig(getEmailAlertConfig());
  };

  const handleRunWorker = async () => {
    setIsRefreshing(true);
    try {
      const res = await runMonitoringWorker();
      loadData();
      alert(`Monitoring check completed successfully! Evaluated ${res.evaluatedCount} monitors. Found ${res.newAlertsCount} new alert events.`);
    } catch (err: any) {
      alert(`Worker run failed: ${err?.message || 'Unknown error'}`);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleEvaluateSingle = async (monitor: ProductMonitorConfig) => {
    setIsRefreshing(true);
    try {
      const newAlerts = await evaluateSingleMonitor(monitor);
      loadData();
      alert(`Check completed for "${monitor.name}". Generated ${newAlerts.length} new alert(s).`);
    } catch (err: any) {
      alert(`Evaluation failed: ${err?.message || 'Error'}`);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleToggleMonitor = (id: string) => {
    const updated = monitors.map(m => m.id === id ? { ...m, enabled: !m.enabled, updatedAt: Date.now() } : m);
    saveMonitors(updated);
    setMonitors(updated);
  };

  const handleDeleteMonitor = (id: string) => {
    if (!confirm('Are you sure you want to delete this monitor?')) return;
    const updated = monitors.filter(m => m.id !== id);
    saveMonitors(updated);
    setMonitors(updated);
  };

  const handleResolveAlert = (alertId: string, newStatus: 'acknowledged' | 'resolved' | 'dismissed') => {
    const updated = alerts.map(a => a.id === alertId ? { ...a, status: newStatus } : a);
    saveAlertEvents(updated);
    setAlerts(updated);
  };

  const handleCreateMonitor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newTargetValue.trim()) {
      alert('Please provide a monitor name and target keyword/ASIN.');
      return;
    }

    const newMonitor: ProductMonitorConfig = {
      id: `mon-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name: newName.trim(),
      targetType: newTargetType,
      targetValue: newTargetValue.trim(),
      marketplace: newMarketplace,
      dataSource: newDataSource,
      refreshSchedule: newRefreshSchedule,
      thresholds: {
        ...DEFAULT_THRESHOLDS,
        priceChangePercent: newPriceThreshold,
        reviewVelocityDelta: newReviewVelocity,
        sponsoredDensityMax: newSponsoredMax
      },
      enabled: true,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    const updated = [newMonitor, ...monitors];
    saveMonitors(updated);
    setMonitors(updated);
    setShowNewMonitorModal(false);
    setNewName('');
    setNewTargetValue('');
  };

  const handleSaveEmailConfig = (e: React.FormEvent) => {
    e.preventDefault();
    saveEmailAlertConfig(emailConfig);
    setShowEmailConfigModal(false);
    alert('Email alert configuration saved successfully.');
  };

  const activeAlertsCount = alerts.filter(a => a.status === 'active').length;
  const filteredAlerts = alerts.filter(a => {
    if (filterStatus === 'active' && a.status !== 'active' && a.status !== 'acknowledged') return false;
    if (filterStatus === 'resolved' && a.status !== 'resolved' && a.status !== 'dismissed') return false;
    if (filterSeverity !== 'all' && a.severity !== filterSeverity) return false;
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-16">
      
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-indigo-100 text-indigo-900 border border-indigo-300 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800">
              Durable Change Detection
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-300 text-neutral-950 border border-neutral-900 dark:border-slate-700">
              {activeAlertsCount} Active Alerts
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-white tracking-tight mt-1">
            Product & Keyword Monitoring Engine
          </h1>
          <p className="text-xs sm:text-sm text-neutral-600 dark:text-slate-400 mt-1 font-medium max-w-2xl">
            Track price shifts, review velocity surges, top brand entrants, sponsored ad density, and stockout availability with verified evidence sources and confidence scores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleRunWorker}
            disabled={isRefreshing}
            className="px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-neutral-950 text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-700 flex items-center gap-2 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Run All Checks Now</span>
          </button>

          <button
            onClick={() => setShowEmailConfigModal(true)}
            className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 hover:bg-neutral-50 dark:hover:bg-slate-700 text-neutral-900 dark:text-slate-100 text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-700 flex items-center gap-2 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
          >
            <Mail className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Email Alerts</span>
          </button>

          <button
            onClick={() => setShowNewMonitorModal(true)}
            className="px-4 py-2.5 rounded-2xl bg-neutral-900 dark:bg-slate-800 hover:bg-neutral-800 text-white text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-700 flex items-center gap-2 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
          >
            <Plus className="w-4 h-4 text-amber-400" />
            <span>New Monitor</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Alerts Feed & Monitors List */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left 2 Cols: Alert Feed */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-4">
            
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-neutral-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h2 className="text-lg font-black text-neutral-900 dark:text-white tracking-tight">Alert Intelligence Feed</h2>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="flex bg-neutral-100 dark:bg-slate-800 p-1 rounded-xl border border-neutral-300 dark:border-slate-700">
                  <button
                    onClick={() => setFilterStatus('active')}
                    className={`px-3 py-1 rounded-lg font-black transition-all ${filterStatus === 'active' ? 'bg-neutral-900 dark:bg-slate-950 text-white shadow-sm' : 'text-neutral-700 dark:text-slate-300'}`}
                  >
                    Active ({activeAlertsCount})
                  </button>
                  <button
                    onClick={() => setFilterStatus('resolved')}
                    className={`px-3 py-1 rounded-lg font-black transition-all ${filterStatus === 'resolved' ? 'bg-neutral-900 dark:bg-slate-950 text-white shadow-sm' : 'text-neutral-700 dark:text-slate-300'}`}
                  >
                    History
                  </button>
                </div>

                <select
                  value={filterSeverity}
                  onChange={(e) => setFilterSeverity(e.target.value)}
                  className="bg-white dark:bg-slate-950 px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-slate-800 font-bold text-neutral-900 dark:text-slate-100 focus:outline-none"
                >
                  <option value="all">All Severities</option>
                  <option value="critical">Critical Only</option>
                  <option value="warning">Warning Only</option>
                  <option value="info">Info Only</option>
                </select>
              </div>
            </div>

            {/* Alert List */}
            {filteredAlerts.length === 0 ? (
              <div className="py-12 text-center text-neutral-500 font-medium space-y-2">
                <ShieldCheck className="w-12 h-12 text-emerald-500 mx-auto" />
                <p className="text-sm font-bold text-neutral-900">No alert events match your filter criteria.</p>
                <p className="text-xs text-neutral-600">All monitored ASINs and keywords are currently within normal baseline thresholds.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredAlerts.map((alert) => {
                  const isCritical = alert.severity === 'critical';
                  const isWarning = alert.severity === 'warning';
                  return (
                    <div
                      key={alert.id}
                      className={`p-4 rounded-2xl border-2 border-neutral-900 transition-all ${
                        alert.status === 'active'
                          ? isCritical
                            ? 'bg-rose-50 shadow-[3px_3px_0px_0px_rgba(225,29,72,0.4)]'
                            : isWarning
                            ? 'bg-amber-50 shadow-[3px_3px_0px_0px_rgba(217,119,6,0.3)]'
                            : 'bg-indigo-50 shadow-[3px_3px_0px_0px_rgba(79,70,229,0.3)]'
                          : 'bg-neutral-100 opacity-75'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                            isCritical
                              ? 'bg-rose-200 text-rose-950 border-rose-400'
                              : isWarning
                              ? 'bg-amber-200 text-amber-950 border-amber-400'
                              : 'bg-indigo-200 text-indigo-950 border-indigo-400'
                          }`}>
                            {alert.severity} • {alert.alertType.replace('_', ' ')}
                          </span>
                          <span className="text-xs text-neutral-600 font-bold">
                            {new Date(alert.createdAt).toLocaleString()}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {alert.status === 'active' && (
                            <>
                              <button
                                onClick={() => handleResolveAlert(alert.id, 'acknowledged')}
                                className="px-2.5 py-1 rounded-xl bg-white hover:bg-neutral-50 text-neutral-900 text-xs font-black border border-neutral-300 shadow-sm"
                              >
                                Acknowledge
                              </button>
                              <button
                                onClick={() => handleResolveAlert(alert.id, 'resolved')}
                                className="px-2.5 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-sm flex items-center gap-1"
                              >
                                <Check className="w-3 h-3" />
                                <span>Resolve</span>
                              </button>
                            </>
                          )}
                          {alert.status !== 'active' && (
                            <span className="px-2 py-0.5 rounded-lg bg-neutral-200 text-neutral-800 text-xs font-bold uppercase">
                              {alert.status}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-2.5 space-y-1">
                        <h3 className="text-sm font-black text-neutral-900">{alert.title}</h3>
                        <p className="text-xs text-neutral-700 font-medium leading-relaxed">{alert.message}</p>
                      </div>

                      {/* Evidence Source & Confidence Citation */}
                      <div className="mt-3 pt-2.5 border-t border-neutral-300/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-600 font-medium">
                        <div className="flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          <span><strong>Evidence Source:</strong> {alert.evidenceSource}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-white border border-neutral-300 text-neutral-900 font-black">
                            Confidence: {alert.confidencePercent}%
                          </span>
                          {alert.webhookDispatched && (
                            <span className="text-[10px] bg-indigo-100 text-indigo-800 px-1.5 py-0.5 rounded font-bold">
                              Webhook Dispatched
                            </span>
                          )}
                          {alert.emailSent && (
                            <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-bold">
                              Email Sent
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right 1 Col: Active Product & Keyword Monitors */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-4">
            
            <div className="flex items-center justify-between pb-3 border-b-2 border-neutral-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Sliders className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                <h2 className="text-lg font-black text-neutral-900 dark:text-white tracking-tight">Configured Monitors ({monitors.length})</h2>
              </div>
            </div>

            {monitors.length === 0 ? (
              <div className="p-6 text-center bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-4 text-neutral-900 dark:text-slate-100">
                <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 mx-auto flex items-center justify-center font-black border-2 border-neutral-900 dark:border-slate-800 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
                  <Bell className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-black text-neutral-900 dark:text-white tracking-tight">
                    Scheduled Change Detection Onboarding
                  </h3>
                  <p className="text-xs text-neutral-600 dark:text-slate-400 leading-relaxed font-medium max-w-sm mx-auto">
                    Automate 24/7 tracking for competitor price drops, review velocity surges, new top-brand entrants, and sponsored ad slot shifts.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-1">
                  <button
                    onClick={() => setShowNewMonitorModal(true)}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-black uppercase tracking-tight text-xs border-2 border-neutral-900 dark:border-slate-800 transition-all inline-flex items-center justify-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5"
                  >
                    <Plus className="w-3.5 h-3.5 text-neutral-950" />
                    <span>Create First Monitor</span>
                  </button>
                  <button
                    onClick={() => {
                      setNewName("Espresso Puck Screen Monitor");
                      setNewTargetValue("bamboo matcha whisk");
                      setNewTargetType("keyword");
                      setShowNewMonitorModal(true);
                    }}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-2xl bg-neutral-100 dark:bg-slate-800 hover:bg-neutral-200 dark:hover:bg-slate-700 text-neutral-900 dark:text-slate-100 font-bold text-xs border-2 border-neutral-900 dark:border-slate-700 transition-all"
                  >
                    Load Sample Monitor
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {monitors.map((mon) => (
                  <div
                    key={mon.id}
                    className="p-4 rounded-2xl bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 space-y-2.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className={`w-2.5 h-2.5 rounded-full ${mon.enabled ? 'bg-emerald-500 animate-pulse' : 'bg-neutral-400'}`} />
                        <h3 className="text-xs font-black text-neutral-900 dark:text-white">{mon.name}</h3>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleEvaluateSingle(mon)}
                          title="Run check now"
                          className="p-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-neutral-100 dark:hover:bg-slate-700 text-neutral-700 dark:text-slate-300 border border-neutral-300 dark:border-slate-700"
                        >
                          <RefreshCw className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => handleDeleteMonitor(mon.id)}
                          title="Delete monitor"
                          className="p-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-rose-50 text-neutral-700 dark:text-slate-300 hover:text-rose-600 border border-neutral-300 dark:border-slate-700"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="text-[11px] text-neutral-600 space-y-1 font-medium">
                      <div className="flex justify-between">
                        <span>Target: <strong className="text-neutral-900 font-bold">{mon.targetValue}</strong></span>
                        <span className="uppercase px-1.5 py-0.5 rounded bg-neutral-200 text-neutral-800 text-[10px] font-black">{mon.targetType}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Source: <strong className="text-neutral-900">{mon.dataSource}</strong></span>
                        <span>Market: <strong className="text-neutral-900">{mon.marketplace}</strong></span>
                      </div>
                      <div className="flex justify-between">
                        <span>Schedule: <strong className="text-neutral-900">{mon.refreshSchedule}</strong></span>
                        <span>Checked: <strong className="text-neutral-900">{mon.lastCheckedTimestamp ? new Date(mon.lastCheckedTimestamp).toLocaleTimeString() : 'Never'}</strong></span>
                      </div>
                    </div>

                    {mon.lastState && (
                      <div className="pt-2 border-t border-neutral-200 grid grid-cols-3 gap-1 text-[10px] text-neutral-700 font-bold text-center">
                        <div className="bg-white p-1 rounded border border-neutral-200">
                          <div>Price</div>
                          <div className="text-neutral-900 font-black">${mon.lastState.price}</div>
                        </div>
                        <div className="bg-white p-1 rounded border border-neutral-200">
                          <div>Rating</div>
                          <div className="text-neutral-900 font-black">★ {mon.lastState.rating}</div>
                        </div>
                        <div className="bg-white p-1 rounded border border-neutral-200">
                          <div>Reviews</div>
                          <div className="text-neutral-900 font-black">{mon.lastState.reviewCount}</div>
                        </div>
                      </div>
                    )}

                    <div className="pt-1 flex items-center justify-between">
                      <label className="text-[10px] font-bold text-neutral-600 flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={mon.enabled}
                          onChange={() => handleToggleMonitor(mon.id)}
                          className="rounded border-neutral-400 text-indigo-600 focus:ring-0"
                        />
                        <span>Active Monitoring</span>
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>

      {/* New Monitor Modal */}
      {showNewMonitorModal && (
        <div className="fixed inset-0 z-50 bg-neutral-950/80 backdrop-blur-sm dark:bg-black/85 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-6 text-neutral-900 dark:text-slate-100">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-black text-neutral-900 dark:text-white tracking-tight">Configure New Product Monitor</h2>
              <button onClick={() => setShowNewMonitorModal(false)} className="text-neutral-500 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white font-bold text-sm">✕</button>
            </div>

            <form onSubmit={handleCreateMonitor} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-black uppercase text-neutral-700">Monitor Name / Title</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Organic Bamboo Cutting Board US"
                  className="w-full p-3 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-xl font-bold text-neutral-900 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-neutral-700">Target Type</label>
                  <select
                    value={newTargetType}
                    onChange={(e) => setNewTargetType(e.target.value as MonitorTargetType)}
                    className="w-full p-3 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-xl font-bold text-neutral-900 focus:bg-white focus:outline-none"
                  >
                    <option value="keyword">Keyword</option>
                    <option value="asin">ASIN</option>
                    <option value="opportunity">Opportunity ID</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-neutral-700">Marketplace</label>
                  <select
                    value={newMarketplace}
                    onChange={(e) => setNewMarketplace(e.target.value)}
                    className="w-full p-3 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-xl font-bold text-neutral-900 focus:bg-white focus:outline-none"
                  >
                    <option value="US">US (com)</option>
                    <option value="UK">UK (co.uk)</option>
                    <option value="DE">DE (de)</option>
                    <option value="CA">CA (ca)</option>
                    <option value="JP">JP (co.jp)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black uppercase text-neutral-700">Target Value (Keyword or ASIN)</label>
                <input
                  type="text"
                  required
                  value={newTargetValue}
                  onChange={(e) => setNewTargetValue(e.target.value)}
                  placeholder="e.g. B09XYZ1234 or bamboo cutting board"
                  className="w-full p-3 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-xl font-bold text-neutral-900 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-neutral-700">Data Source</label>
                  <select
                    value={newDataSource}
                    onChange={(e) => setNewDataSource(e.target.value as DataSource)}
                    className="w-full p-3 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-xl font-bold text-neutral-900 focus:bg-white focus:outline-none"
                  >
                    <option value="Keepa API">Keepa API</option>
                    <option value="SP-API">SP-API Feed</option>
                    <option value="Amazon Live SERP Snapshot">Amazon Live SERP Snapshot</option>
                    <option value="Helium 10">Helium 10</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-neutral-700">Refresh Schedule</label>
                  <select
                    value={newRefreshSchedule}
                    onChange={(e) => setNewRefreshSchedule(e.target.value as RefreshSchedule)}
                    className="w-full p-3 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-xl font-bold text-neutral-900 focus:bg-white focus:outline-none"
                  >
                    <option value="hourly">Hourly</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                  </select>
                </div>
              </div>

              {/* Threshold sliders */}
              <div className="p-4 rounded-2xl bg-neutral-100 border-2 border-neutral-900 space-y-3">
                <h4 className="text-xs font-black uppercase text-neutral-900">Alert Trigger Thresholds</h4>
                
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-bold text-neutral-700">
                    <span>Price Change Threshold:</span>
                    <span className="text-neutral-900 font-black">±{newPriceThreshold}%</span>
                  </div>
                  <input
                    type="range"
                    min="2"
                    max="20"
                    value={newPriceThreshold}
                    onChange={(e) => setNewPriceThreshold(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-bold text-neutral-700">
                    <span>Review Velocity Surge:</span>
                    <span className="text-neutral-900 font-black">+{newReviewVelocity} reviews / day</span>
                  </div>
                  <input
                    type="range"
                    min="3"
                    max="30"
                    value={newReviewVelocity}
                    onChange={(e) => setNewReviewVelocity(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-black uppercase text-xs border-2 border-neutral-900 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]"
                >
                  Save & Activate Monitor
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewMonitorModal(false)}
                  className="px-5 py-3 rounded-2xl bg-neutral-100 hover:bg-neutral-200 text-neutral-900 font-black text-xs border-2 border-neutral-900"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Email Config Modal */}
      {showEmailConfigModal && (
        <div className="fixed inset-0 z-50 bg-neutral-950/80 backdrop-blur-sm dark:bg-black/85 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-6 text-neutral-900 dark:text-slate-100">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-black text-neutral-900 dark:text-white tracking-tight">Email Alert Configuration</h2>
              <button onClick={() => setShowEmailConfigModal(false)} className="text-neutral-500 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white font-bold text-sm">✕</button>
            </div>

            <form onSubmit={handleSaveEmailConfig} className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-xl bg-neutral-100 border border-neutral-300">
                <span className="text-xs font-black text-neutral-900">Enable Email Notifications</span>
                <input
                  type="checkbox"
                  checked={emailConfig.enabled}
                  onChange={(e) => setEmailConfig({ ...emailConfig, enabled: e.target.checked })}
                  className="w-4 h-4 text-indigo-600 rounded border-neutral-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black uppercase text-neutral-700">Recipient Email Address</label>
                <input
                  type="email"
                  value={emailConfig.recipientEmail}
                  onChange={(e) => setEmailConfig({ ...emailConfig, recipientEmail: e.target.value })}
                  placeholder="seller@yourbrand.com"
                  className="w-full p-3 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-xl font-bold text-neutral-900 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black uppercase text-neutral-700">SMTP Provider Abstraction</label>
                <select
                  value={emailConfig.smtpProvider}
                  onChange={(e) => setEmailConfig({ ...emailConfig, smtpProvider: e.target.value as any })}
                  className="w-full p-3 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-xl font-bold text-neutral-900 focus:bg-white focus:outline-none"
                >
                  <option value="none">None (Simulated Local Log)</option>
                  <option value="sendgrid">SendGrid Web API</option>
                  <option value="ses">Amazon SES</option>
                  <option value="smtp">Standard SMTP Server</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black uppercase text-neutral-700">Minimum Alert Severity</label>
                <select
                  value={emailConfig.minSeverity}
                  onChange={(e) => setEmailConfig({ ...emailConfig, minSeverity: e.target.value as any })}
                  className="w-full p-3 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-xl font-bold text-neutral-900 focus:bg-white focus:outline-none"
                >
                  <option value="info">Info &amp; Above</option>
                  <option value="warning">Warning &amp; Critical Only</option>
                  <option value="critical">Critical Only</option>
                </select>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-black uppercase text-xs border-2 border-neutral-900 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]"
                >
                  Save Configuration
                </button>
                <button
                  type="button"
                  onClick={() => setShowEmailConfigModal(false)}
                  className="px-5 py-3 rounded-2xl bg-neutral-100 hover:bg-neutral-200 text-neutral-900 font-black text-xs border-2 border-neutral-900"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
