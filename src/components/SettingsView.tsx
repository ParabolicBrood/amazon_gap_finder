import React, { useState, useEffect } from 'react';
import { 
  Webhook, 
  Send, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  XCircle, 
  Sliders, 
  Radio, 
  ShieldCheck, 
  Save, 
  RotateCcw, 
  Key, 
  ExternalLink, 
  Code2, 
  Bell, 
  Clock, 
  Sparkles, 
  Zap,
  Wrench,
  Package,
  Upload,
  Layers,
  FileSpreadsheet,
  AlertTriangle
} from 'lucide-react';
import { 
  WebhookEndpoint, 
  WebhookDispatchLog, 
  WebhookPlatform, 
  AppIntegrationsConfig,
  ProxyProtocol,
  ProxyTestResult,
  DEFAULT_PROXY_CONFIG
} from '../types';
import { 
  getWebhookEndpoints, 
  saveWebhookEndpoints, 
  getAppIntegrationsConfig, 
  saveAppIntegrationsConfig, 
  getWebhookLogs, 
  clearWebhookLogs, 
  dispatchWebhook,
  DEFAULT_INTEGRATIONS_CONFIG 
} from '../services/webhookService';
import { calculateStockoutRiskBuffer } from '../services/revenueVelocity';

interface SettingsViewProps {
  onBackToDiscovery?: () => void;
  onOpenListingOptimizer?: (params?: any) => void;
  onOpenReviewMiner?: (params?: any) => void;
  onOpenAlibabaRfq?: (params?: any) => void;
  onOpenCsvImporter?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  onBackToDiscovery,
  onOpenListingOptimizer,
  onOpenReviewMiner,
  onOpenAlibabaRfq,
  onOpenCsvImporter
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'webhooks' | 'ai-tools' | 'velocity' | 'apis' | 'general'>('ai-tools');
  
  // Webhooks State
  const [endpoints, setEndpoints] = useState<WebhookEndpoint[]>(() => getWebhookEndpoints());
  const [logs, setLogs] = useState<WebhookDispatchLog[]>(() => getWebhookLogs());
  const [isAddingEndpoint, setIsAddingEndpoint] = useState<boolean>(false);
  const [testingEndpointId, setTestingEndpointId] = useState<string | null>(null);
  const [inspectedLog, setInspectedLog] = useState<WebhookDispatchLog | null>(null);
  const [showSaveToast, setShowSaveToast] = useState<string | null>(null);

  // New Endpoint Form State
  const [newEndpointName, setNewEndpointName] = useState<string>('');
  const [newEndpointUrl, setNewEndpointUrl] = useState<string>('');
  const [newEndpointPlatform, setNewEndpointPlatform] = useState<WebhookPlatform>('zapier');
  const [newEndpointSecret, setNewEndpointSecret] = useState<string>('');
  const [newMinViability, setNewMinViability] = useState<number>(70);
  const [newMinGap, setNewMinGap] = useState<number>(70);
  const [newMinVolume, setNewMinVolume] = useState<number>(1000);
  const [newEvents, setNewEvents] = useState({
    blueOceanGapFound: true,
    autoPilotPrimeGap: true,
    xrayHighRevenueOpportunity: true,
    stockoutRiskAlert: true
  });

  // App Integrations Config State
  const [config, setConfig] = useState<AppIntegrationsConfig>(() => getAppIntegrationsConfig());

  // Proxy Configuration State
  const [proxyEnabled, setProxyEnabled] = useState<boolean>(config.proxyConfig?.enabled ?? false);
  const [proxyProtocol, setProxyProtocol] = useState<ProxyProtocol>(config.proxyConfig?.protocol || 'http://');
  const [proxyHost, setProxyHost] = useState<string>(config.proxyConfig?.host || '');
  const [proxyPort, setProxyPort] = useState<string | number>(config.proxyConfig?.port || 8080);
  const [proxyUsername, setProxyUsername] = useState<string>(config.proxyConfig?.username || '');
  const [proxyPassword, setProxyPassword] = useState<string>(config.proxyConfig?.password || '');

  // Proxy Diagnostic Test State
  const [proxyTestMarketplace, setProxyTestMarketplace] = useState<'US' | 'UK' | 'DE' | 'CA'>('US');
  const [isTestingProxy, setIsTestingProxy] = useState<boolean>(false);
  const [proxyTestResult, setProxyTestResult] = useState<ProxyTestResult | null>(null);

  const handleSaveProxyConfig = () => {
    const updatedProxyConfig = {
      enabled: proxyEnabled,
      protocol: proxyProtocol,
      host: proxyHost.trim(),
      port: proxyPort,
      username: proxyUsername.trim(),
      password: proxyPassword
    };

    const updatedConfig = {
      ...config,
      proxyConfig: updatedProxyConfig
    };

    setConfig(updatedConfig);
    saveAppIntegrationsConfig(updatedConfig);
    triggerToast('Proxy configuration saved successfully');
  };

  const handleTestProxyConnection = async () => {
    if (!proxyHost.trim()) {
      triggerToast('Please enter a proxy host IP or domain');
      return;
    }

    setIsTestingProxy(true);
    setProxyTestResult(null);

    try {
      const res = await fetch('/api/proxy/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          marketplace: proxyTestMarketplace,
          protocol: proxyProtocol,
          host: proxyHost.trim(),
          port: proxyPort,
          username: proxyUsername.trim(),
          password: proxyPassword
        })
      });

      const data = await res.json();
      setProxyTestResult(data);
      if (data.success) {
        triggerToast(`Proxy test passed (${data.latencyMs}ms)`);
      } else {
        triggerToast(`Proxy test failed: ${data.message || 'Error'}`);
      }
    } catch (err: any) {
      setProxyTestResult({
        marketplace: proxyTestMarketplace,
        success: false,
        latencyMs: 0,
        message: err?.message || 'Failed to ping proxy test endpoint'
      });
      triggerToast('Proxy connection test failed');
    } finally {
      setIsTestingProxy(false);
    }
  };

  // Quick Velocity Test State
  const [simDailyVelocity, setSimDailyVelocity] = useState<number>(35);
  const [simCurrentInventory, setSimCurrentInventory] = useState<number>(850);
  const [simPrice, setSimPrice] = useState<number>(29.99);

  const stockoutAnalysis = calculateStockoutRiskBuffer(
    simDailyVelocity,
    simCurrentInventory,
    simPrice,
    config.defaultTargetMarginPercent / 100,
    config.defaultSupplierLeadTimeDays,
    config.defaultSafetyStockDays,
    15
  );

  useEffect(() => {
    saveWebhookEndpoints(endpoints);
  }, [endpoints]);

  useEffect(() => {
    saveAppIntegrationsConfig(config);
  }, [config]);

  const triggerToast = (msg: string) => {
    setShowSaveToast(msg);
    setTimeout(() => setShowSaveToast(null), 3000);
  };

  const handleAddEndpoint = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEndpointName.trim() || !newEndpointUrl.trim()) return;

    const newEp: WebhookEndpoint = {
      id: `wh-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name: newEndpointName.trim(),
      url: newEndpointUrl.trim(),
      platform: newEndpointPlatform,
      enabled: true,
      events: { ...newEvents },
      minViabilityThreshold: newMinViability,
      minGapThreshold: newMinGap,
      minVolumeThreshold: newMinVolume,
      secretHeader: newEndpointSecret.trim() || undefined,
      createdAt: Date.now()
    };

    setEndpoints(prev => [newEp, ...prev]);
    setIsAddingEndpoint(false);
    setNewEndpointName('');
    setNewEndpointUrl('');
    setNewEndpointSecret('');
    triggerToast('Webhook endpoint added successfully');
  };

  const handleDeleteEndpoint = (id: string) => {
    setEndpoints(prev => prev.filter(ep => ep.id !== id));
    triggerToast('Webhook endpoint removed');
  };

  const handleToggleEndpoint = (id: string) => {
    setEndpoints(prev => prev.map(ep => ep.id === id ? { ...ep, enabled: !ep.enabled } : ep));
  };

  const handleTestWebhook = async (endpoint: WebhookEndpoint) => {
    setTestingEndpointId(endpoint.id);
    
    // Sample high-fidelity payload for testing
    const samplePayload = {
      id: `test-gap-${Date.now()}`,
      keyword: 'carnivore electrolyte powder unflavored',
      title: 'Carnivore Electrolyte Powder Unflavored 90 Servings',
      viabilityScore: 88,
      notInTitlePercent: 78,
      estimatedMonthlySearches: 4600,
      estimatedSearchFrequencyRank: 18450,
      avgPrice: 34.99,
      opportunityLevel: 'Prime Gap',
      priceCategory: 'Ideal Margin ($25-$85)',
      isEvergreen: true,
      coreNoun: 'electrolyte powder',
      analyzedProductsCount: 32,
      productsWithoutKeywordCount: 25,
      details: '78% of Page 1 competitors lack exact phrase match in listing titles.'
    };

    try {
      const log = await dispatchWebhook(endpoint, 'TEST_PAYLOAD_VERIFICATION', samplePayload);
      setLogs(getWebhookLogs());
      setInspectedLog(log);
      triggerToast(`Test dispatched to ${endpoint.name} (${log.status === 'success' ? '200 OK' : 'Simulated'})`);
    } catch (e: any) {
      triggerToast(`Dispatch failed: ${e?.message || 'Error'}`);
    } finally {
      setTestingEndpointId(null);
    }
  };

  const handleClearLogs = () => {
    clearWebhookLogs();
    setLogs([]);
    triggerToast('Webhook logs cleared');
  };

  const handleResetDefaults = () => {
    setConfig(DEFAULT_INTEGRATIONS_CONFIG);
    saveAppIntegrationsConfig(DEFAULT_INTEGRATIONS_CONFIG);
    triggerToast('Settings restored to factory defaults');
  };

  return (
    <div className="space-y-6">
      
      {/* Toast Notification */}
      {showSaveToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-900 text-white px-5 py-3 rounded-2xl border-2 border-amber-400 shadow-[4px_4px_0px_0px_rgba(251,191,36,1)] flex items-center gap-3 text-xs font-black animate-bounce">
          <CheckCircle2 className="w-4 h-4 text-amber-400" />
          <span>{showSaveToast}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-0.5 rounded-full text-xs font-black bg-amber-400 text-neutral-950 border border-neutral-900 dark:border-slate-800">
                System Configuration
              </span>
              <span className="px-3 py-0.5 rounded-full text-xs font-black bg-purple-100 text-purple-900 border border-neutral-900 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800 flex items-center gap-1">
                <Webhook className="w-3.5 h-3.5 text-purple-700 dark:text-purple-400" />
                Live Webhooks &amp; Automations
              </span>
              <span className="px-3 py-0.5 rounded-full text-xs font-black bg-emerald-100 text-emerald-900 border border-neutral-900 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                Client-Side Encrypted
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-neutral-950 dark:text-white uppercase">
              Settings, Webhooks &amp; Sourcing Engine
            </h1>
            <p className="text-xs sm:text-sm font-semibold text-neutral-600 dark:text-slate-400 max-w-3xl">
              Configure automated webhook notifications (Discord, Slack, Zapier, Make), connect external intelligence APIs, and tune statistical parameters for revenue velocity, freight costs, and inventory buffers.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleResetDefaults}
              className="px-4 py-2.5 rounded-2xl bg-neutral-100 dark:bg-slate-800 hover:bg-neutral-200 dark:hover:bg-slate-700 text-neutral-800 dark:text-slate-200 text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-700 flex items-center gap-2 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
          </div>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setActiveSubTab('ai-tools')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-800 transition-all ${
            activeSubTab === 'ai-tools'
              ? 'bg-amber-400 text-neutral-950 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none'
              : 'bg-white dark:bg-slate-900 text-neutral-700 dark:text-slate-300 hover:bg-neutral-50 dark:hover:bg-slate-800'
          }`}
        >
          <Sparkles className="w-4 h-4 text-purple-700 dark:text-purple-400" />
          <span>AI Execution Tools (Listing, RFQ, Defects)</span>
        </button>

        <button
          onClick={() => setActiveSubTab('webhooks')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-800 transition-all ${
            activeSubTab === 'webhooks'
              ? 'bg-amber-400 text-neutral-950 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none'
              : 'bg-white dark:bg-slate-900 text-neutral-700 dark:text-slate-300 hover:bg-neutral-50 dark:hover:bg-slate-800'
          }`}
        >
          <Webhook className="w-4 h-4" />
          <span>Webhooks &amp; Alerts ({endpoints.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('velocity')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-800 transition-all ${
            activeSubTab === 'velocity'
              ? 'bg-amber-400 text-neutral-950 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none'
              : 'bg-white dark:bg-slate-900 text-neutral-700 dark:text-slate-300 hover:bg-neutral-50 dark:hover:bg-slate-800'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>Velocity &amp; Sourcing Defaults</span>
        </button>

        <button
          onClick={() => setActiveSubTab('apis')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-800 transition-all ${
            activeSubTab === 'apis'
              ? 'bg-amber-400 text-neutral-950 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none'
              : 'bg-white dark:bg-slate-900 text-neutral-700 dark:text-slate-300 hover:bg-neutral-50 dark:hover:bg-slate-800'
          }`}
        >
          <Radio className="w-4 h-4" />
          <span>Data Connectors &amp; APIs</span>
        </button>

        <button
          onClick={() => setActiveSubTab('general')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-800 transition-all ${
            activeSubTab === 'general'
              ? 'bg-amber-400 text-neutral-950 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none'
              : 'bg-white dark:bg-slate-900 text-neutral-700 dark:text-slate-300 hover:bg-neutral-50 dark:hover:bg-slate-800'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>General Preferences</span>
        </button>
      </div>

      {/* SUB-VIEW 0: AI EXECUTION ENGINES */}
      {activeSubTab === 'ai-tools' && (
        <div className="space-y-6">
          
          {/* Header Description */}
          <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <span className="px-3 py-0.5 rounded-full text-xs font-black bg-purple-100 text-purple-900 border border-purple-300">
                  Prescriptive Intelligence Suite
                </span>
                <h2 className="text-xl font-black text-neutral-950 uppercase tracking-tight mt-1">
                  AI Operational Modules &amp; Execution Handlers
                </h2>
                <p className="text-xs font-medium text-neutral-600 max-w-3xl mt-1">
                  Launch full-cycle Amazon FBA workflows: generate conversion-driven listing copy with 249-byte backend search terms, cluster negative review defect root-causes, calculate Alibaba master carton volumetric freight, and import raw Helium 10 / ABA CSV keyword exports.
                </p>
              </div>

              {onBackToDiscovery && (
                <button
                  onClick={onBackToDiscovery}
                  className="px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 rounded-xl text-xs font-black border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                >
                  &larr; Back to Discovery
                </button>
              )}
            </div>
          </div>

          {/* 4 Tool Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Card 1: AI Listing Optimizer & Search Term Sanitizer */}
            <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-2xl bg-amber-400 border-2 border-neutral-900 flex items-center justify-center text-neutral-950 font-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                    249-Byte UTF-8 Compliant
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-black text-neutral-950 uppercase tracking-tight">
                    AI Amazon Listing Optimizer
                  </h3>
                  <p className="text-xs text-neutral-600 font-medium mt-1">
                    Uses Gemini AI with copy formulas (PAS, AIDA, Feature-Benefit-Proof) to generate high CTR titles (180 chars max), 5 conversion bullets targeting competitor flaws, and automatically sanitized 249-byte backend search terms.
                  </p>
                </div>

                <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200 text-[11px] space-y-1 font-semibold text-neutral-700">
                  <div>• <strong>Amazon Title</strong>: Brand + Target Core Gap + Material + Key Benefit</div>
                  <div>• <strong>5 Bullets</strong>: Pain point rebuttal, certifications, guarantee</div>
                  <div>• <strong>Search Terms</strong>: Deduplicated, no commas, strictly ≤ 249 bytes</div>
                </div>
              </div>

              <div className="pt-2 border-t border-neutral-100 flex items-center gap-2">
                {onOpenListingOptimizer && (
                  <button
                    onClick={() => onOpenListingOptimizer({
                      productTitle: "Ergonomic Ceramic Coffee Dripper & Walnut Stand",
                      coreKeyword: "ceramic pour over dripper",
                      category: "Home & Kitchen",
                      gapKeywords: ["ceramic coffee dripper", "pour over dripper set", "walnut coffee stand"],
                      competitorWeaknesses: ["Fragile thin ceramic", "Clogs quickly without paper filter", "Wobbly wooden base"],
                      materials: ["High-Fire Ceramic", "Solid Walnut", "304 Stainless Steel"]
                    })}
                    className="w-full py-2.5 px-4 bg-amber-400 hover:bg-amber-300 text-neutral-950 font-black text-xs uppercase rounded-xl border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all flex items-center justify-center gap-2 active:translate-x-0.5 active:translate-y-0.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Launch AI Listing Optimizer &rarr;</span>
                  </button>
                )}
              </div>
            </div>

            {/* Card 2: Competitor Review Defect Miner */}
            <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-2xl bg-rose-400 border-2 border-neutral-900 flex items-center justify-center text-neutral-950 font-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    <AlertTriangle className="w-5 h-5 text-neutral-950" />
                  </div>
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300">
                    Defect Clustering
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-black text-neutral-950 uppercase tracking-tight">
                    Review Defect &amp; Flaw Miner
                  </h3>
                  <p className="text-xs text-neutral-600 font-medium mt-1">
                    Scans 1-star to 3-star competitor customer feedback, categorizes complaints into engineering &amp; packaging root causes, and generates actionable supplier manufacturing fix blueprints.
                  </p>
                </div>

                <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200 text-[11px] space-y-1 font-semibold text-neutral-700">
                  <div>• <strong>Complaint Clustering</strong>: Material failure, sizing, durability</div>
                  <div>• <strong>Manufacturing Fixes</strong>: Exact specs to give Chinese OEM factories</div>
                  <div>• <strong>Prevent 1-Star Traps</strong>: Protect 4.8+ review rating pre-launch</div>
                </div>
              </div>

              <div className="pt-2 border-t border-neutral-100 flex items-center gap-2">
                {onOpenReviewMiner && (
                  <button
                    onClick={() => onOpenReviewMiner({
                      targetProductOrAsin: "Bamboo Matcha Whisk Set with Ceramic Holder",
                      category: "Home & Kitchen"
                    })}
                    className="w-full py-2.5 px-4 bg-rose-500 hover:bg-rose-400 text-white font-black text-xs uppercase rounded-xl border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all flex items-center justify-center gap-2 active:translate-x-0.5 active:translate-y-0.5"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Launch Review Defect Miner &rarr;</span>
                  </button>
                )}
              </div>
            </div>

            {/* Card 3: Alibaba RFQ & Landed Freight Matrix */}
            <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-2xl bg-blue-400 border-2 border-neutral-900 flex items-center justify-center text-neutral-950 font-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    <Package className="w-5 h-5 text-neutral-950" />
                  </div>
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-300">
                    CBM &amp; Volumetric Freight
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-black text-neutral-950 uppercase tracking-tight">
                    Alibaba RFQ &amp; Landed Cost Estimator
                  </h3>
                  <p className="text-xs text-neutral-600 font-medium mt-1">
                    Calculates master carton dimensions, CBM ocean shipping volume, and volumetric weight to generate formal English &amp; Mandarin RFQs for 1688 / Alibaba suppliers.
                  </p>
                </div>

                <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200 text-[11px] space-y-1 font-semibold text-neutral-700">
                  <div>• <strong>Bilingual RFQ</strong>: Ready to paste into Alibaba Trade Messenger</div>
                  <div>• <strong>Sea DDP vs. Air Express</strong>: Automatic break-even timeline model</div>
                  <div>• <strong>Total Landed Cost</strong>: Unit FOB + Duty (7.5%) + Freight per unit</div>
                </div>
              </div>

              <div className="pt-2 border-t border-neutral-100 flex items-center gap-2">
                {onOpenAlibabaRfq && (
                  <button
                    onClick={() => onOpenAlibabaRfq({
                      productTitle: "Carnivore Electrolyte Powder Unflavored 90 Servings",
                      category: "Health & Household",
                      targetFobPrice: 5.50,
                      retailPrice: 34.99,
                      materials: ["Food-Grade HDPE Tub", "Electrolyte Mineral Blend", "Induction Heat Seal"]
                    })}
                    className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-500 text-white font-black text-xs uppercase rounded-xl border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all flex items-center justify-center gap-2 active:translate-x-0.5 active:translate-y-0.5"
                  >
                    <Package className="w-3.5 h-3.5" />
                    <span>Launch Alibaba RFQ Estimator &rarr;</span>
                  </button>
                )}
              </div>
            </div>

            {/* Card 4: Helium 10 / ABA CSV Importer */}
            <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-2xl bg-purple-400 border-2 border-neutral-900 flex items-center justify-center text-neutral-950 font-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    <FileSpreadsheet className="w-5 h-5 text-neutral-950" />
                  </div>
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-300">
                    Cerebro / Magnet / ABA
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-black text-neutral-950 uppercase tracking-tight">
                    CSV Data Importer &amp; Viability Engine
                  </h3>
                  <p className="text-xs text-neutral-600 font-medium mt-1">
                    Import keyword exports directly from Helium 10 (Cerebro/Magnet), Jungle Scout, DataDive, or Amazon Brand Analytics. Instantly calculates Not in Title % and Blue Ocean Viability scores.
                  </p>
                </div>

                <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200 text-[11px] space-y-1 font-semibold text-neutral-700">
                  <div>• <strong>Auto-Header Detection</strong>: Matches Search Volume, SFR, and Price</div>
                  <div>• <strong>Batch Processing</strong>: Parses up to 1,000 keywords in milliseconds</div>
                  <div>• <strong>Seamless Merging</strong>: Injects directly into Blue Ocean Finder</div>
                </div>
              </div>

              <div className="pt-2 border-t border-neutral-100 flex items-center gap-2">
                {onOpenCsvImporter && (
                  <button
                    onClick={onOpenCsvImporter}
                    className="w-full py-2.5 px-4 bg-purple-600 hover:bg-purple-500 text-white font-black text-xs uppercase rounded-xl border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all flex items-center justify-center gap-2 active:translate-x-0.5 active:translate-y-0.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Open CSV Importer &rarr;</span>
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* SUB-VIEW 1: WEBHOOKS & AUTOMATIONS */}
      {activeSubTab === 'webhooks' && (
        <div className="space-y-6">
          
          {/* Webhook Endpoints Card */}
          <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b-2 border-neutral-100">
              <div>
                <h2 className="text-lg font-black text-neutral-950 uppercase tracking-tight flex items-center gap-2">
                  <Zap className="w-5 h-5 text-amber-500" />
                  Active Webhook Integrations
                </h2>
                <p className="text-xs font-semibold text-neutral-600">
                  Automatically push newly discovered Blue Ocean gaps to Slack channels, Discord alerts, or Zapier/Make automation workflows.
                </p>
              </div>

              <button
                onClick={() => setIsAddingEndpoint(true)}
                className="px-4 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-2xl text-xs font-black uppercase tracking-tight border-2 border-neutral-900 flex items-center gap-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-0.5 active:translate-y-0.5 transition-all self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Add Webhook</span>
              </button>
            </div>

            {/* Add New Endpoint Form Modal / Drawer */}
            {isAddingEndpoint && (
              <form onSubmit={handleAddEndpoint} className="mt-4 p-5 bg-amber-50/70 border-2 border-neutral-900 rounded-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-neutral-950 uppercase tracking-tight">
                    Configure New Webhook Endpoint
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsAddingEndpoint(false)}
                    className="text-neutral-500 hover:text-neutral-900 text-xs font-bold"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-black uppercase text-neutral-700 mb-1">
                      Integration Name
                    </label>
                    <input
                      type="text"
                      required
                      value={newEndpointName}
                      onChange={(e) => setNewEndpointName(e.target.value)}
                      placeholder="e.g. Slack Product Alerts Channel"
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-900 text-xs font-bold text-neutral-950 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase text-neutral-700 mb-1">
                      Target Platform Format
                    </label>
                    <select
                      value={newEndpointPlatform}
                      onChange={(e) => setNewEndpointPlatform(e.target.value as WebhookPlatform)}
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-900 text-xs font-bold text-neutral-950 bg-white"
                    >
                      <option value="zapier">Zapier (REST Ingest)</option>
                      <option value="make">Make.com (Custom Webhook)</option>
                      <option value="discord">Discord (Rich Embed Format)</option>
                      <option value="slack">Slack (Block Kit Message)</option>
                      <option value="custom_http">Custom HTTP JSON POST</option>
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-black uppercase text-neutral-700 mb-1">
                      Webhook Target URL
                    </label>
                    <input
                      type="url"
                      required
                      value={newEndpointUrl}
                      onChange={(e) => setNewEndpointUrl(e.target.value)}
                      placeholder="https://hooks.zapier.com/hooks/catch/... or https://discord.com/api/webhooks/..."
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-900 text-xs font-bold text-neutral-950 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase text-neutral-700 mb-1">
                      Secret Header / Auth Token (Optional)
                    </label>
                    <input
                      type="text"
                      value={newEndpointSecret}
                      onChange={(e) => setNewEndpointSecret(e.target.value)}
                      placeholder="Bearer token or secret key"
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-900 text-xs font-bold text-neutral-950 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase text-neutral-700 mb-1">
                      Min Viability Score Trigger (0 - 100)
                    </label>
                    <input
                      type="number"
                      min={50}
                      max={95}
                      value={newMinViability}
                      onChange={(e) => setNewMinViability(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-900 text-xs font-bold text-neutral-950 bg-white"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <label className="block text-[11px] font-black uppercase text-neutral-700 mb-2">
                    Dispatch Events
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-bold">
                    <label className="flex items-center gap-2 p-2 bg-white rounded-xl border border-neutral-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newEvents.blueOceanGapFound}
                        onChange={(e) => setNewEvents(v => ({ ...v, blueOceanGapFound: e.target.checked }))}
                        className="rounded"
                      />
                      <span>Blue Ocean Gap</span>
                    </label>
                    <label className="flex items-center gap-2 p-2 bg-white rounded-xl border border-neutral-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newEvents.autoPilotPrimeGap}
                        onChange={(e) => setNewEvents(v => ({ ...v, autoPilotPrimeGap: e.target.checked }))}
                        className="rounded"
                      />
                      <span>AutoPilot Prime</span>
                    </label>
                    <label className="flex items-center gap-2 p-2 bg-white rounded-xl border border-neutral-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newEvents.xrayHighRevenueOpportunity}
                        onChange={(e) => setNewEvents(v => ({ ...v, xrayHighRevenueOpportunity: e.target.checked }))}
                        className="rounded"
                      />
                      <span>X-Ray Opportunity</span>
                    </label>
                    <label className="flex items-center gap-2 p-2 bg-white rounded-xl border border-neutral-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newEvents.stockoutRiskAlert}
                        onChange={(e) => setNewEvents(v => ({ ...v, stockoutRiskAlert: e.target.checked }))}
                        className="rounded"
                      />
                      <span>Stockout Risk Alert</span>
                    </label>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-neutral-950 rounded-xl text-xs font-black uppercase tracking-tight border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                  >
                    Save Endpoint
                  </button>
                </div>
              </form>
            )}

            {/* Endpoints List */}
            <div className="mt-4 space-y-3">
              {endpoints.length === 0 ? (
                <div className="p-8 text-center bg-neutral-50 rounded-2xl border-2 border-dashed border-neutral-300">
                  <p className="text-xs font-bold text-neutral-500">
                    No webhooks configured. Click &quot;Add Webhook&quot; to connect Slack, Discord, Zapier, or custom endpoints.
                  </p>
                </div>
              ) : (
                endpoints.map((ep) => (
                  <div
                    key={ep.id}
                    className={`p-4 rounded-2xl border-2 border-neutral-900 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      ep.enabled ? 'bg-white' : 'bg-neutral-50 opacity-75'
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`w-2.5 h-2.5 rounded-full ${ep.enabled ? 'bg-emerald-500' : 'bg-neutral-400'}`} />
                        <h4 className="text-sm font-black text-neutral-950 truncate">
                          {ep.name}
                        </h4>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-neutral-100 text-neutral-800 border border-neutral-900">
                          {ep.platform}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">
                          Trigger ≥ {ep.minViabilityThreshold} Viability
                        </span>
                      </div>

                      <div className="text-xs font-mono text-neutral-600 truncate">
                        {ep.url}
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap text-[10px] font-bold text-neutral-500">
                        <span>Active for:</span>
                        {ep.events.blueOceanGapFound && <span className="px-1.5 py-0.5 bg-neutral-100 rounded text-neutral-700">Blue Ocean</span>}
                        {ep.events.autoPilotPrimeGap && <span className="px-1.5 py-0.5 bg-neutral-100 rounded text-neutral-700">AutoPilot</span>}
                        {ep.events.xrayHighRevenueOpportunity && <span className="px-1.5 py-0.5 bg-neutral-100 rounded text-neutral-700">X-Ray</span>}
                        {ep.events.stockoutRiskAlert && <span className="px-1.5 py-0.5 bg-neutral-100 rounded text-neutral-700">Stockout</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                      <button
                        onClick={() => handleToggleEndpoint(ep.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black border border-neutral-900 ${
                          ep.enabled ? 'bg-emerald-100 text-emerald-950' : 'bg-neutral-200 text-neutral-600'
                        }`}
                      >
                        {ep.enabled ? 'Enabled' : 'Paused'}
                      </button>

                      <button
                        onClick={() => handleTestWebhook(ep)}
                        disabled={testingEndpointId === ep.id}
                        className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-neutral-950 rounded-xl text-xs font-black border border-neutral-900 flex items-center gap-1.5 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] active:translate-x-0.5 active:translate-y-0.5"
                      >
                        <Send className="w-3 h-3" />
                        <span>{testingEndpointId === ep.id ? 'Sending...' : 'Test Payload'}</span>
                      </button>

                      <button
                        onClick={() => handleDeleteEndpoint(ep.id)}
                        className="p-1.5 text-neutral-400 hover:text-rose-600 transition-colors"
                        title="Delete Webhook"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Webhook Delivery Activity Log */}
          <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            <div className="flex items-center justify-between gap-4 pb-4 border-b-2 border-neutral-100">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-neutral-700" />
                <div>
                  <h3 className="text-base font-black text-neutral-950 uppercase tracking-tight">
                    Webhook Activity &amp; Delivery Telemetry ({logs.length})
                  </h3>
                  <p className="text-xs font-semibold text-neutral-600">
                    Live delivery audit log verifying JSON payload integrity and HTTP response codes.
                  </p>
                </div>
              </div>

              {logs.length > 0 && (
                <button
                  onClick={handleClearLogs}
                  className="text-xs font-black text-rose-600 hover:underline"
                >
                  Clear Logs
                </button>
              )}
            </div>

            <div className="mt-4 overflow-x-auto">
              {logs.length === 0 ? (
                <div className="p-6 text-center text-xs font-bold text-neutral-400">
                  No webhook delivery attempts yet. Click &quot;Test Payload&quot; above to verify an endpoint.
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b-2 border-neutral-900 text-[11px] font-black uppercase text-neutral-600">
                      <th className="pb-2">Timestamp</th>
                      <th className="pb-2">Endpoint</th>
                      <th className="pb-2">Event Type</th>
                      <th className="pb-2">Status</th>
                      <th className="pb-2">Latency</th>
                      <th className="pb-2 text-right">Inspect Payload</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {logs.map((log) => (
                      <tr key={log.id} className="hover:bg-neutral-50 font-bold">
                        <td className="py-2.5 text-neutral-500 font-mono text-[11px]">
                          {new Date(log.timestamp).toLocaleTimeString()}
                        </td>
                        <td className="py-2.5 text-neutral-950">
                          {log.endpointName}
                        </td>
                        <td className="py-2.5">
                          <span className="px-2 py-0.5 rounded bg-neutral-100 text-neutral-800 text-[10px] font-mono">
                            {log.event}
                          </span>
                        </td>
                        <td className="py-2.5">
                          {log.status === 'success' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 text-xs font-black">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              200 OK
                            </span>
                          ) : log.status === 'simulated' ? (
                            <span className="inline-flex items-center gap-1 text-amber-700 text-xs font-black">
                              <Sparkles className="w-3.5 h-3.5" />
                              Simulated OK
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-rose-700 text-xs font-black">
                              <XCircle className="w-3.5 h-3.5" />
                              Failed ({log.statusCode || 'Err'})
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 font-mono text-neutral-600">
                          {log.latencyMs}ms
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            onClick={() => setInspectedLog(log)}
                            className="px-2.5 py-1 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 rounded-lg text-[11px] font-black border border-neutral-900"
                          >
                            View JSON
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* JSON Payload Inspector Modal */}
          {inspectedLog && (
            <div className="fixed inset-0 z-50 bg-neutral-950/70 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white border-2 border-neutral-900 rounded-3xl max-w-2xl w-full p-6 space-y-4 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
                <div className="flex items-center justify-between pb-3 border-b-2 border-neutral-900">
                  <div className="flex items-center gap-2">
                    <Code2 className="w-5 h-5 text-amber-500" />
                    <h3 className="text-base font-black text-neutral-950 uppercase">
                      Webhook Payload &amp; Response Audit
                    </h3>
                  </div>
                  <button
                    onClick={() => setInspectedLog(null)}
                    className="p-1 rounded-lg border border-neutral-900 hover:bg-neutral-100 text-xs font-black px-2"
                  >
                    Close
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <span className="font-black uppercase text-neutral-600 block mb-1">
                      Delivered Payload ({inspectedLog.platform.toUpperCase()} format):
                    </span>
                    <pre className="p-3 bg-neutral-950 text-emerald-400 rounded-2xl overflow-x-auto font-mono text-[11px] max-h-64">
                      {JSON.stringify(inspectedLog.requestPayload, null, 2)}
                    </pre>
                  </div>

                  <div>
                    <span className="font-black uppercase text-neutral-600 block mb-1">
                      Endpoint Response:
                    </span>
                    <pre className="p-3 bg-neutral-100 text-neutral-800 rounded-2xl overflow-x-auto font-mono text-[11px] max-h-24">
                      {inspectedLog.responseBody || inspectedLog.errorMessage || 'No response body'}
                    </pre>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      )}

      {/* SUB-VIEW 2: VELOCITY & SOURCING DEFAULTS */}
      {activeSubTab === 'velocity' && (
        <div className="space-y-6">
          
          <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-6">
            <div>
              <h2 className="text-lg font-black text-neutral-950 uppercase tracking-tight flex items-center gap-2">
                <Sliders className="w-5 h-5 text-amber-500" />
                Sourcing Freight &amp; Inventory Velocity Defaults
              </h2>
              <p className="text-xs font-semibold text-neutral-600">
                Calibrate unit economic assumptions, international shipping rate models, and stockout buffer equations used across X-Ray and FBA calculators.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              
              {/* Sea Freight DDP Rate */}
              <div className="p-4 bg-neutral-50 rounded-2xl border-2 border-neutral-900 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black uppercase text-neutral-900">
                    Sea Freight (DDP $/kg)
                  </label>
                  <span className="text-xs font-black text-amber-600">
                    ${config.seaFreightRatePerKg.toFixed(2)}/kg
                  </span>
                </div>
                <input
                  type="range"
                  min={1.50}
                  max={6.00}
                  step={0.05}
                  value={config.seaFreightRatePerKg}
                  onChange={(e) => setConfig(c => ({ ...c, seaFreightRatePerKg: parseFloat(e.target.value) }))}
                  className="w-full accent-amber-500"
                />
                <p className="text-[11px] font-semibold text-neutral-500">
                  Standard ocean shipping door-to-door (25-35 days transit to US FBA warehouse).
                </p>
              </div>

              {/* Air Express Rate */}
              <div className="p-4 bg-neutral-50 rounded-2xl border-2 border-neutral-900 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black uppercase text-neutral-900">
                    Air Express (DDP $/kg)
                  </label>
                  <span className="text-xs font-black text-amber-600">
                    ${config.airExpressRatePerKg.toFixed(2)}/kg
                  </span>
                </div>
                <input
                  type="range"
                  min={4.50}
                  max={14.00}
                  step={0.10}
                  value={config.airExpressRatePerKg}
                  onChange={(e) => setConfig(c => ({ ...c, airExpressRatePerKg: parseFloat(e.target.value) }))}
                  className="w-full accent-amber-500"
                />
                <p className="text-[11px] font-semibold text-neutral-500">
                  Emergency air courier rate for fast restocking or initial product launch testing.
                </p>
              </div>

              {/* Target Margin % */}
              <div className="p-4 bg-neutral-50 rounded-2xl border-2 border-neutral-900 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black uppercase text-neutral-900">
                    Target Net Margin %
                  </label>
                  <span className="text-xs font-black text-emerald-700">
                    {config.defaultTargetMarginPercent}%
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={60}
                  step={1}
                  value={config.defaultTargetMarginPercent}
                  onChange={(e) => setConfig(c => ({ ...c, defaultTargetMarginPercent: parseInt(e.target.value) }))}
                  className="w-full accent-emerald-500"
                />
                <p className="text-[11px] font-semibold text-neutral-500">
                  Benchmark threshold for identifying High-Margin Opportunities.
                </p>
              </div>

              {/* Supplier Lead Time */}
              <div className="p-4 bg-neutral-50 rounded-2xl border-2 border-neutral-900 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black uppercase text-neutral-900">
                    Supplier Lead Time (Days)
                  </label>
                  <span className="text-xs font-black text-neutral-950">
                    {config.defaultSupplierLeadTimeDays} Days
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={75}
                  step={5}
                  value={config.defaultSupplierLeadTimeDays}
                  onChange={(e) => setConfig(c => ({ ...c, defaultSupplierLeadTimeDays: parseInt(e.target.value) }))}
                  className="w-full accent-neutral-900"
                />
                <p className="text-[11px] font-semibold text-neutral-500">
                  Manufacturing + customs clearance + inland transit buffer.
                </p>
              </div>

              {/* Safety Stock Days */}
              <div className="p-4 bg-neutral-50 rounded-2xl border-2 border-neutral-900 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black uppercase text-neutral-900">
                    Safety Stock Buffer (Days)
                  </label>
                  <span className="text-xs font-black text-neutral-950">
                    {config.defaultSafetyStockDays} Days
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={60}
                  step={5}
                  value={config.defaultSafetyStockDays}
                  onChange={(e) => setConfig(c => ({ ...c, defaultSafetyStockDays: parseInt(e.target.value) }))}
                  className="w-full accent-neutral-900"
                />
                <p className="text-[11px] font-semibold text-neutral-500">
                  Inventory cushion preventing stockouts during demand spikes.
                </p>
              </div>

              {/* Target ROI % */}
              <div className="p-4 bg-neutral-50 rounded-2xl border-2 border-neutral-900 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black uppercase text-neutral-900">
                    Target Minimum ROI %
                  </label>
                  <span className="text-xs font-black text-emerald-700">
                    {config.defaultTargetRoiPercent}%
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={250}
                  step={10}
                  value={config.defaultTargetRoiPercent}
                  onChange={(e) => setConfig(c => ({ ...c, defaultTargetRoiPercent: parseInt(e.target.value) }))}
                  className="w-full accent-emerald-500"
                />
                <p className="text-[11px] font-semibold text-neutral-500">
                  Target Return on Capital Invested (Net Profit / Landed COGS).
                </p>
              </div>

            </div>
          </div>

          {/* Interactive Stockout Risk Buffer Simulator */}
          <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b-2 border-neutral-100">
              <div>
                <h3 className="text-base font-black text-neutral-950 uppercase tracking-tight flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-indigo-600" />
                  Live Stockout Risk &amp; Reorder Point (ROP) Calculator
                </h3>
                <p className="text-xs font-semibold text-neutral-600">
                  Testing engine calculating Days of Inventory Remaining (DOIR) and Reorder Points using your calibrated lead time defaults.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-black uppercase text-neutral-700 mb-1">
                  Daily Sales Velocity (Units/Day)
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={simDailyVelocity}
                  onChange={(e) => setSimDailyVelocity(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full px-3.5 py-2 rounded-xl border-2 border-neutral-900 text-xs font-bold text-neutral-950"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-neutral-700 mb-1">
                  Current Amazon FBA Inventory (Units)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={simCurrentInventory}
                  onChange={(e) => setSimCurrentInventory(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-full px-3.5 py-2 rounded-xl border-2 border-neutral-900 text-xs font-bold text-neutral-950"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-neutral-700 mb-1">
                  Selling Price ($)
                </label>
                <input
                  type="number"
                  step={0.5}
                  min={5}
                  max={250}
                  value={simPrice}
                  onChange={(e) => setSimPrice(Math.max(5, parseFloat(e.target.value) || 29.99))}
                  className="w-full px-3.5 py-2 rounded-xl border-2 border-neutral-900 text-xs font-bold text-neutral-950"
                />
              </div>
            </div>

            {/* Calculated Risk Dashboard */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div className="p-3.5 bg-neutral-50 rounded-2xl border border-neutral-900">
                <div className="text-[10px] font-black uppercase text-neutral-500">Days of Inventory Remaining</div>
                <div className="text-xl font-black text-neutral-950 mt-0.5">
                  {stockoutAnalysis.daysOfInventoryRemaining} Days
                </div>
                <div className={`text-[10px] font-bold mt-1 ${
                  stockoutAnalysis.stockoutRiskLevel.includes('Critical') ? 'text-rose-600' : 'text-emerald-700'
                }`}>
                  Status: {stockoutAnalysis.stockoutRiskLevel}
                </div>
              </div>

              <div className="p-3.5 bg-neutral-50 rounded-2xl border border-neutral-900">
                <div className="text-[10px] font-black uppercase text-neutral-500">Reorder Point (ROP)</div>
                <div className="text-xl font-black text-amber-600 mt-0.5">
                  {stockoutAnalysis.reorderPointUnits} Units
                </div>
                <div className="text-[10px] font-bold text-neutral-500 mt-1">
                  Includes {stockoutAnalysis.safetyStockUnits} safety units
                </div>
              </div>

              <div className="p-3.5 bg-neutral-50 rounded-2xl border border-neutral-900">
                <div className="text-[10px] font-black uppercase text-neutral-500">Days Until Reorder Trigger</div>
                <div className="text-xl font-black text-indigo-600 mt-0.5">
                  {stockoutAnalysis.daysUntilReorderNeeded} Days
                </div>
                <div className="text-[10px] font-bold text-neutral-500 mt-1">
                  Reorder Qty: {stockoutAnalysis.suggestedReorderQuantity} units
                </div>
              </div>

              <div className="p-3.5 bg-neutral-50 rounded-2xl border border-neutral-900">
                <div className="text-[10px] font-black uppercase text-neutral-500">Stockout Loss Risk / Day</div>
                <div className="text-xl font-black text-rose-600 mt-0.5">
                  -${stockoutAnalysis.potentialLostRevenueDaily.toFixed(0)}/day
                </div>
                <div className="text-[10px] font-bold text-neutral-500 mt-1">
                  Net Profit: -${stockoutAnalysis.potentialLostProfitDaily.toFixed(0)}/day
                </div>
              </div>
            </div>

          </div>

        </div>
      )}

      {/* SUB-VIEW 3: DATA CONNECTORS & APIS */}
      {activeSubTab === 'apis' && (
        <div className="space-y-6">
          <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-6">
            <div>
              <h2 className="text-lg font-black text-neutral-950 uppercase tracking-tight flex items-center gap-2">
                <Radio className="w-5 h-5 text-amber-500" />
                External Amazon Intelligence Connectors
              </h2>
              <p className="text-xs font-semibold text-neutral-600">
                Connect external FBA data sources to synchronize historical BSR sales velocity graphs and real-time category rankings.
              </p>
            </div>

            <div className="space-y-4">
              
              {/* Keepa API Connector */}
              <div className="p-5 bg-neutral-50 border-2 border-neutral-900 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-neutral-950">Keepa Product Graph API</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-neutral-200 text-neutral-800">
                      Optional
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-neutral-600 max-w-xl">
                    Enables historical 90-day and 365-day BSR price drop tracking directly inside the ASIN Auditor and Competitor X-Ray.
                  </p>
                  <div className="pt-2">
                    <input
                      type="password"
                      placeholder="Enter Keepa API Key (e.g. 8f92a4...)"
                      value={config.keepaApiKey}
                      onChange={(e) => setConfig(c => ({ ...c, keepaApiKey: e.target.value, keepaConnected: e.target.value.length > 10 }))}
                      className="px-3 py-1.5 rounded-xl border border-neutral-900 text-xs font-mono w-full max-w-md bg-white"
                    />
                  </div>
                </div>

                <div className="shrink-0">
                  <span className={`px-3 py-1.5 rounded-xl text-xs font-black border border-neutral-900 inline-flex items-center gap-1.5 ${
                    config.keepaApiKey ? 'bg-emerald-100 text-emerald-950' : 'bg-neutral-200 text-neutral-600'
                  }`}>
                    {config.keepaApiKey ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /> : null}
                    {config.keepaApiKey ? 'Token Configured' : 'Inactive'}
                  </span>
                </div>
              </div>

              {/* Amazon SP-API / LWA Client */}
              <div className="p-5 bg-neutral-50 border-2 border-neutral-900 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-neutral-950">Amazon Selling Partner API (SP-API)</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-neutral-200 text-neutral-800">
                      Enterprise
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-neutral-600 max-w-xl">
                    Direct Amazon Seller Central LWA Client ID for real-time inventory restock webhook triggers.
                  </p>
                  <div className="pt-2">
                    <input
                      type="text"
                      placeholder="amzn1.application-oa2-client.xxxxxx"
                      value={config.spApiLwaClientId}
                      onChange={(e) => setConfig(c => ({ ...c, spApiLwaClientId: e.target.value, spApiConnected: e.target.value.length > 10 }))}
                      className="px-3 py-1.5 rounded-xl border border-neutral-900 text-xs font-mono w-full max-w-md bg-white"
                    />
                  </div>
                </div>

                <div className="shrink-0">
                  <span className={`px-3 py-1.5 rounded-xl text-xs font-black border border-neutral-900 inline-flex items-center gap-1.5 ${
                    config.spApiLwaClientId ? 'bg-emerald-100 text-emerald-950' : 'bg-neutral-200 text-neutral-600'
                  }`}>
                    {config.spApiLwaClientId ? 'Client Configured' : 'Inactive'}
                  </span>
                </div>
              </div>

              {/* Scraping & Proxy Infrastructure Card */}
              <div className="p-5 bg-neutral-50 border-2 border-neutral-900 rounded-2xl space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-neutral-200">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-neutral-950 uppercase tracking-tight">
                        Scraping &amp; Proxy Infrastructure
                      </span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                        proxyEnabled
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-400'
                          : 'bg-neutral-200 text-neutral-700 border-neutral-300'
                      }`}>
                        {proxyEnabled ? 'Custom Proxy Enabled' : 'Direct Residential Fetch'}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-neutral-600 max-w-2xl">
                      Configure custom residential or datacenter proxies (BrightData, Smartproxy, Oxylabs, ScraperAPI) to bypass Amazon IP rate-limits and access localized regional SERPs. Credentials are strictly masked and encrypted in browser state.
                    </p>
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setProxyEnabled(!proxyEnabled)}
                      className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tight border-2 border-neutral-900 transition-all ${
                        proxyEnabled ? 'bg-emerald-400 text-neutral-950 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]' : 'bg-neutral-200 text-neutral-700'
                      }`}
                    >
                      {proxyEnabled ? 'Proxy Enabled' : 'Proxy Disabled'}
                    </button>
                  </div>
                </div>

                {/* Proxy Inputs Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-black uppercase text-neutral-700 mb-1">
                      Proxy Protocol
                    </label>
                    <select
                      value={proxyProtocol}
                      onChange={(e) => setProxyProtocol(e.target.value as ProxyProtocol)}
                      className="w-full px-3.5 py-2 rounded-xl border-2 border-neutral-900 text-xs font-bold text-neutral-950 bg-white"
                    >
                      <option value="http://">http://</option>
                      <option value="https://">https://</option>
                      <option value="socks5://">socks5://</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase text-neutral-700 mb-1">
                      Proxy Host / IP Address
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. brd.superproxy.io or 185.130.104.2"
                      value={proxyHost}
                      onChange={(e) => setProxyHost(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border-2 border-neutral-900 text-xs font-mono font-bold text-neutral-950 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase text-neutral-700 mb-1">
                      Proxy Port
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 22225 or 8080"
                      value={proxyPort}
                      onChange={(e) => setProxyPort(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border-2 border-neutral-900 text-xs font-mono font-bold text-neutral-950 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase text-neutral-700 mb-1">
                      Proxy Username
                    </label>
                    <input
                      type="text"
                      placeholder="brd-customer-hl_abc123-zone-residential"
                      value={proxyUsername}
                      onChange={(e) => setProxyUsername(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border-2 border-neutral-900 text-xs font-mono font-bold text-neutral-950 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase text-neutral-700 mb-1">
                      Proxy Password (Masked)
                    </label>
                    <input
                      type="password"
                      placeholder="••••••••••••••••"
                      value={proxyPassword}
                      onChange={(e) => setProxyPassword(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border-2 border-neutral-900 text-xs font-mono font-bold text-neutral-950 bg-white"
                    />
                  </div>

                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={handleSaveProxyConfig}
                      className="w-full py-2 px-4 bg-neutral-900 hover:bg-neutral-800 text-white font-black text-xs uppercase tracking-tight rounded-xl border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all flex items-center justify-center gap-2"
                    >
                      <Save className="w-4 h-4 text-amber-400" />
                      <span>Save Proxy Settings</span>
                    </button>
                  </div>
                </div>

                {/* Connection Diagnostics & Test Button */}
                <div className="pt-3 border-t border-neutral-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black uppercase text-neutral-800">Test Marketplace:</span>
                    <select
                      value={proxyTestMarketplace}
                      onChange={(e) => setProxyTestMarketplace(e.target.value as any)}
                      className="px-3 py-1.5 rounded-xl border-2 border-neutral-900 text-xs font-bold text-neutral-950 bg-white"
                    >
                      <option value="US">Amazon US (.com)</option>
                      <option value="UK">Amazon UK (.co.uk)</option>
                      <option value="DE">Amazon DE (.de)</option>
                      <option value="CA">Amazon CA (.ca)</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={handleTestProxyConnection}
                    disabled={isTestingProxy}
                    className="px-5 py-2 bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-neutral-950 font-black text-xs uppercase tracking-tight rounded-xl border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all flex items-center justify-center gap-2"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isTestingProxy ? 'Pinging Amazon...' : 'Test Connection'}</span>
                  </button>
                </div>

                {/* Diagnostics Test Result Panel */}
                {proxyTestResult && (
                  <div className={`p-4 rounded-2xl border-2 space-y-1 text-xs font-bold ${
                    proxyTestResult.success
                      ? 'bg-emerald-50 border-emerald-900 text-emerald-950'
                      : 'bg-rose-50 border-rose-900 text-rose-950'
                  }`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-black uppercase">
                        {proxyTestResult.success ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-600" />
                        )}
                        <span>Amazon {proxyTestResult.marketplace} Diagnostic Ping: {proxyTestResult.success ? '200 OK' : 'Failed'}</span>
                      </div>
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white border border-neutral-900">
                        Latency: {proxyTestResult.latencyMs}ms
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold">
                      {proxyTestResult.message}
                    </p>
                    {proxyTestResult.ipStatus && (
                      <div className="text-[10px] font-mono text-neutral-600 pt-1">
                        IP Status / Proxy Route: {proxyTestResult.ipStatus}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Live Proxy Endpoint */}
              <div className="p-5 bg-neutral-50 border-2 border-neutral-900 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-neutral-950">Real-Time Amazon Autocomplete Suggest Proxy</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-900">
                      Active
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-neutral-600 max-w-xl">
                    Live proxy pipe querying Amazon search suggestion clusters with fallback client-side linguistic heuristics.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      setConfig(c => ({ ...c, enableLiveProxy: !c.enableLiveProxy }));
                      triggerToast(`Live Amazon proxy ${!config.enableLiveProxy ? 'Enabled' : 'Disabled'}`);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black border border-neutral-900 ${
                      config.enableLiveProxy ? 'bg-emerald-400 text-neutral-950' : 'bg-neutral-200 text-neutral-600'
                    }`}
                  >
                    {config.enableLiveProxy ? 'Enabled (Online)' : 'Local Simulation Only'}
                  </button>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 4: GENERAL PREFERENCES */}
      {activeSubTab === 'general' && (
        <div className="space-y-6">
          <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-6">
            <div>
              <h2 className="text-lg font-black text-neutral-950 uppercase tracking-tight flex items-center gap-2">
                <Bell className="w-5 h-5 text-amber-500" />
                Alerts &amp; Sound Preferences
              </h2>
              <p className="text-xs font-semibold text-neutral-600">
                Customize local browser audio chimes and UI notifications during live AutoPilot discovery runs.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-neutral-50 rounded-2xl border border-neutral-900">
                <div>
                  <div className="text-xs font-black text-neutral-950 uppercase">Audio Chimes on Gap Discovery</div>
                  <div className="text-[11px] font-semibold text-neutral-600">
                    Play an audible chime when AutoPilot discovers a Prime Relevancy Gap (≥ 70% Not in Title).
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={config.soundAlertsEnabled}
                  onChange={(e) => {
                    setConfig(c => ({ ...c, soundAlertsEnabled: e.target.checked }));
                    triggerToast(`Sound alerts ${e.target.checked ? 'Enabled' : 'Disabled'}`);
                  }}
                  className="w-5 h-5 accent-amber-500"
                />
              </div>

              <div className="flex items-center justify-between p-4 bg-neutral-50 rounded-2xl border border-neutral-900">
                <div>
                  <div className="text-xs font-black text-neutral-950 uppercase">Desktop Push Notifications</div>
                  <div className="text-[11px] font-semibold text-neutral-600">
                    Display native browser notification banner when long background AutoPilot sessions complete.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={config.desktopNotificationsEnabled}
                  onChange={(e) => {
                    setConfig(c => ({ ...c, desktopNotificationsEnabled: e.target.checked }));
                    triggerToast(`Desktop notifications ${e.target.checked ? 'Enabled' : 'Disabled'}`);
                  }}
                  className="w-5 h-5 accent-amber-500"
                />
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
