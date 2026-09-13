// src/components/AuditLogDrawer.tsx
import React, { useState, useEffect } from 'react';
import { ShieldCheck, Clock, X, Filter, Lock } from 'lucide-react';
import { AuditLogEvent } from '../types';
import { getAuditLogs, getActiveWorkspaceId } from '../services/workspaceService';

interface AuditLogDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuditLogDrawer: React.FC<AuditLogDrawerProps> = ({ isOpen, onClose }) => {
  const [logs, setLogs] = useState<AuditLogEvent[]>([]);
  const [filterAction, setFilterAction] = useState<string>('ALL');
  const [loading, setLoading] = useState(false);

  const activeWsId = getActiveWorkspaceId();

  useEffect(() => {
    if (isOpen) {
      loadLogs();
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const loadLogs = async () => {
    setLoading(true);
    const data = await getAuditLogs(activeWsId);
    setLogs(data);
    setLoading(false);
  };

  if (!isOpen) return null;

  const filteredLogs = filterAction === 'ALL'
    ? logs
    : logs.filter(l => l.action === filterAction);

  const getActionBadgeColor = (action: string) => {
    switch (action) {
      case 'LAUNCH_DECISION': return 'bg-emerald-100 text-emerald-900 border-emerald-300';
      case 'REJECT_DECISION': return 'bg-red-100 text-red-900 border-red-300';
      case 'VALIDATION_STATUS_CHANGE': return 'bg-indigo-100 text-indigo-900 border-indigo-300';
      case 'SCORE_CHANGE': return 'bg-amber-100 text-amber-900 border-amber-300';
      case 'ASSUMPTION_CHANGE': return 'bg-purple-100 text-purple-900 border-purple-300';
      default: return 'bg-neutral-100 text-neutral-800 border-neutral-300';
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-log-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs animate-fadeIn"
    >
      <div className="bg-white w-full max-w-xl h-full shadow-2xl border-l-2 border-neutral-900 flex flex-col">
        {/* Header */}
        <div className="bg-neutral-900 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-500 text-neutral-950 rounded-xl font-black">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 id="audit-log-drawer-title" className="text-lg font-black tracking-tight">Immutable Audit Ledger</h2>
              <p className="text-xs text-neutral-400">Append-only compliance & decision history</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close audit log drawer"
            className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar / Filters */}
        <div className="p-4 bg-neutral-50 border-b border-neutral-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-neutral-500" />
            <select
              value={filterAction}
              onChange={e => setFilterAction(e.target.value)}
              aria-label="Filter audit log actions"
              className="text-xs font-bold px-3 py-1.5 rounded-lg border-2 border-neutral-300 bg-white focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none"
            >
              <option value="ALL">All Audit Actions</option>
              <option value="LAUNCH_DECISION">Launch Decisions</option>
              <option value="REJECT_DECISION">Reject Decisions</option>
              <option value="VALIDATION_STATUS_CHANGE">Validation Status</option>
              <option value="SCORE_CHANGE">Score Changes</option>
              <option value="ASSUMPTION_CHANGE">Assumption Changes</option>
              <option value="IMPORT">Imports</option>
            </select>
          </div>

          <div className="text-xs font-bold text-neutral-600 flex items-center gap-1">
            <Lock className="w-3.5 h-3.5 text-emerald-600" /> Tamper-Evident ({filteredLogs.length})
          </div>
        </div>

        {/* Log Stream */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1 bg-neutral-50/50">
          {filteredLogs.length === 0 ? (
            <div className="text-center py-12 text-neutral-500 text-sm">
              No audit events recorded for this workspace yet.
            </div>
          ) : (
            filteredLogs.map(log => (
              <div key={log.id} className="p-4 bg-white border-2 border-neutral-200 rounded-2xl shadow-xs space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border ${getActionBadgeColor(log.action)}`}>
                    {log.action.replace(/_/g, ' ')}
                  </span>
                  <span className="text-xs text-neutral-500 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {new Date(log.timestamp).toLocaleString()}
                  </span>
                </div>

                <p className="text-xs font-medium text-neutral-900">{log.details}</p>

                {(log.previousValue || log.newValue) && (
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-neutral-100 text-[11px]">
                    <div className="p-2 bg-red-50/60 border border-red-200 rounded-lg">
                      <div className="font-bold text-red-900 mb-0.5">Previous Value</div>
                      <pre className="text-neutral-700 font-mono text-[10px] whitespace-pre-wrap">{JSON.stringify(log.previousValue, null, 2)}</pre>
                    </div>
                    <div className="p-2 bg-emerald-50/60 border border-emerald-200 rounded-lg">
                      <div className="font-bold text-emerald-900 mb-0.5">New Value</div>
                      <pre className="text-neutral-700 font-mono text-[10px] whitespace-pre-wrap">{JSON.stringify(log.newValue, null, 2)}</pre>
                    </div>
                  </div>
                )}

                <div className="text-[11px] text-neutral-500 pt-1 flex items-center justify-between border-t border-neutral-100">
                  <span>User: <strong className="text-neutral-800">{log.userEmail}</strong></span>
                  <span className="font-mono text-[10px] text-neutral-400">ID: {log.id}</span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="bg-white px-6 py-4 border-t border-neutral-200 flex items-center justify-between">
          <span className="text-xs text-neutral-500">Immutable Ledger enforced by DB policies</span>
          <button
            onClick={onClose}
            aria-label="Close audit log drawer"
            className="px-4 py-2 bg-neutral-900 text-white font-bold text-xs rounded-xl hover:bg-neutral-800 focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none"
          >
            Close Ledger
          </button>
        </div>
      </div>
    </div>
  );
};
