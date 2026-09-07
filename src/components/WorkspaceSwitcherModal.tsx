// src/components/WorkspaceSwitcherModal.tsx
import React, { useState, useEffect } from 'react';
import { Building2, Plus, Check, Users, Shield, Globe, X } from 'lucide-react';
import { Workspace, WorkspaceMembership } from '../types';
import { getWorkspaces, createWorkspace, getActiveWorkspaceId, setActiveWorkspaceId, getWorkspaceMembers } from '../services/workspaceService';

interface WorkspaceSwitcherModalProps {
  isOpen: boolean;
  onClose: () => void;
  onWorkspaceChanged: (workspaceId: string) => void;
}

export const WorkspaceSwitcherModal: React.FC<WorkspaceSwitcherModalProps> = ({
  isOpen,
  onClose,
  onWorkspaceChanged
}) => {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWsId, setActiveWsId] = useState<string>(getActiveWorkspaceId());
  const [members, setMembers] = useState<WorkspaceMembership[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen]);

  const loadData = async () => {
    setLoading(true);
    const list = await getWorkspaces();
    setWorkspaces(list);
    const active = getActiveWorkspaceId();
    setActiveWsId(active);
    const mems = await getWorkspaceMembers(active);
    setMembers(mems);
    setLoading(false);
  };

  const handleSelectWorkspace = async (id: string) => {
    setActiveWorkspaceId(id);
    setActiveWsId(id);
    const mems = await getWorkspaceMembers(id);
    setMembers(mems);
    onWorkspaceChanged(id);
    onClose();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsName.trim()) return;
    const created = await createWorkspace(newWsName.trim(), 'user-current', 'seller@example.com');
    setNewWsName('');
    setIsCreating(false);
    await loadData();
    onWorkspaceChanged(created.id);
    onClose();
  };

  if (!isOpen) return null;

  const activeWorkspace = workspaces.find(w => w.id === activeWsId) || workspaces[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/80 backdrop-blur-sm dark:bg-black/85 p-4 animate-fadeIn">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="workspace-switcher-title"
        className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 rounded-2xl shadow-2xl dark:shadow-none border-2 border-neutral-900 dark:border-slate-800 w-full max-w-lg overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="bg-neutral-900 dark:bg-slate-950 text-white px-6 py-4 flex items-center justify-between border-b-2 border-neutral-900 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-600 rounded-xl border border-indigo-400">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 id="workspace-switcher-title" className="text-lg font-black tracking-tight">Team Workspaces</h2>
              <p className="text-xs text-neutral-400 dark:text-slate-400">Manage team collaboration & resource isolation</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg hover:bg-neutral-800 dark:hover:bg-slate-800 text-neutral-400 hover:text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 overflow-y-auto max-h-[70vh]">
          {/* Active Workspace Info Banner */}
          {activeWorkspace && (
            <div className="p-4 bg-indigo-50 dark:bg-indigo-950/40 border-2 border-indigo-200 dark:border-indigo-800 rounded-xl flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 bg-indigo-200 dark:bg-indigo-900 text-indigo-900 dark:text-indigo-200 rounded-md">
                  Active Workspace
                </span>
                <h3 className="text-base font-bold text-neutral-900 dark:text-white mt-1">{activeWorkspace.name}</h3>
                <p className="text-xs text-neutral-600 dark:text-slate-400">Slug: <code className="bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded border border-indigo-200 dark:border-indigo-800">{activeWorkspace.slug}</code></p>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold text-indigo-800 dark:text-indigo-300 flex items-center gap-1 justify-end">
                  <Users className="w-3.5 h-3.5" /> {members.length} Members
                </span>
                <span className="text-[11px] text-neutral-500 dark:text-slate-400">Owner ID: {activeWorkspace.ownerId.substring(0, 8)}...</span>
              </div>
            </div>
          )}

          {/* List Workspaces */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-neutral-700 dark:text-slate-300 uppercase tracking-wider">Available Workspaces</h4>
              {!isCreating && (
                <button
                  onClick={() => setIsCreating(true)}
                  className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Create Workspace
                </button>
              )}
            </div>

            {isCreating && (
              <form onSubmit={handleCreate} className="p-4 bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-300 dark:border-slate-800 rounded-xl space-y-3">
                <h5 className="text-xs font-bold text-neutral-900 dark:text-slate-100">Create New Team Workspace</h5>
                <input
                  type="text"
                  value={newWsName}
                  onChange={e => setNewWsName(e.target.value)}
                  placeholder="e.g., EU Expansion Brand Alpha"
                  className="w-full px-3 py-2 text-sm border-2 border-neutral-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 focus:outline-hidden focus:border-indigo-600"
                  autoFocus
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    className="px-3 py-1.5 text-xs font-semibold text-neutral-600 dark:text-slate-400 hover:bg-neutral-200 dark:hover:bg-slate-800 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 shadow-xs"
                  >
                    Save & Switch
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2">
              {workspaces.map(ws => {
                const isSelected = ws.id === activeWsId;
                return (
                  <button
                    type="button"
                    key={ws.id}
                    aria-pressed={isSelected}
                    onClick={() => handleSelectWorkspace(ws.id)}
                    className={`w-full text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer flex items-center justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      isSelected
                        ? 'border-neutral-900 dark:border-slate-700 bg-neutral-900 dark:bg-slate-950 text-white shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] dark:shadow-none'
                        : 'border-neutral-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 hover:border-neutral-400 dark:hover:border-slate-700 hover:bg-neutral-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${isSelected ? 'bg-indigo-600 text-white' : 'bg-neutral-100 dark:bg-slate-800 text-neutral-700 dark:text-slate-300'}`}>
                        <Building2 className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-sm text-left">{ws.name}</div>
                        <div className={`text-xs text-left ${isSelected ? 'text-neutral-400 dark:text-slate-400' : 'text-neutral-500 dark:text-slate-400'}`}>
                          Created {new Date(ws.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                    {isSelected && (
                      <span className="flex items-center gap-1 text-xs font-bold bg-amber-400 text-neutral-950 px-2.5 py-1 rounded-full border border-neutral-900 dark:border-amber-500">
                        <Check className="w-3.5 h-3.5" /> Active
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-neutral-100 dark:bg-slate-950 px-6 py-3 border-t border-neutral-200 dark:border-slate-800 flex items-center justify-between text-xs text-neutral-600 dark:text-slate-400">
          <span>Enforced via Server & Database Row-Level Security</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-neutral-900 dark:bg-slate-800 text-white font-bold rounded-xl hover:bg-neutral-800 dark:hover:bg-slate-700"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
