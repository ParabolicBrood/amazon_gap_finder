// src/components/TeamMembersModal.tsx
import React, { useState, useEffect } from 'react';
import { Users, UserPlus, Shield, Trash2, X, CheckCircle, AlertTriangle } from 'lucide-react';
import { WorkspaceMembership, WorkspaceRole } from '../types';
import { getWorkspaceMembers, inviteMember, updateMemberRole, removeMember, getActiveWorkspaceId } from '../services/workspaceService';

interface TeamMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TeamMembersModal: React.FC<TeamMembersModalProps> = ({ isOpen, onClose }) => {
  const [members, setMembers] = useState<WorkspaceMembership[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>('editor');
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const activeWsId = getActiveWorkspaceId();

  useEffect(() => {
    if (isOpen) {
      loadMembers();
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

  const loadMembers = async () => {
    setLoading(true);
    const list = await getWorkspaceMembers(activeWsId);
    setMembers(list);
    setLoading(false);
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    await inviteMember(activeWsId, inviteEmail.trim(), inviteRole);
    setInviteEmail('');
    setSuccessMsg(`Successfully invited ${inviteEmail} as ${inviteRole}`);
    setTimeout(() => setSuccessMsg(''), 4000);
    loadMembers();
  };

  const handleRoleChange = async (userId: string, newRole: WorkspaceRole) => {
    await updateMemberRole(activeWsId, userId, newRole);
    loadMembers();
  };

  const handleRemove = async (userId: string) => {
    if (confirm('Are you sure you want to remove this member from the workspace?')) {
      await removeMember(activeWsId, userId);
      loadMembers();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="team-members-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/80 backdrop-blur-sm dark:bg-black/85 p-4 animate-fadeIn"
    >
      <div className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 rounded-2xl shadow-2xl dark:shadow-none border-2 border-neutral-900 dark:border-slate-800 w-full max-w-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-neutral-900 dark:bg-slate-950 text-white px-6 py-4 flex items-center justify-between border-b-2 border-neutral-900 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-400 text-neutral-950 rounded-xl font-black">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 id="team-members-modal-title" className="text-lg font-black tracking-tight">Team Members & Permissions</h2>
              <p className="text-xs text-neutral-400 dark:text-slate-400">Configure workspace roles (Owner, Admin, Editor, Viewer)</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg hover:bg-neutral-800 dark:hover:bg-slate-800 text-neutral-400 hover:text-white transition-colors focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto max-h-[70vh]">
          {successMsg && (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border-2 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-300 rounded-xl text-xs font-bold flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> {successMsg}
            </div>
          )}

          {/* Invite Form */}
          <form onSubmit={handleInvite} className="p-4 bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-300 dark:border-slate-800 rounded-xl space-y-3">
            <h3 className="text-xs font-bold text-neutral-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
              <UserPlus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" /> Invite Team Member
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="email"
                value={inviteEmail}
                onChange={e => setInviteEmail(e.target.value)}
                placeholder="colleague@brand.com"
                aria-label="Team member email address"
                className="sm:col-span-2 px-3 py-2 text-sm border-2 border-neutral-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 focus:outline-hidden focus:border-indigo-600 focus-visible:ring-2 focus-visible:ring-indigo-500"
                required
              />
              <select
                value={inviteRole}
                onChange={e => setInviteRole(e.target.value as WorkspaceRole)}
                aria-label="Select member role"
                className="px-3 py-2 text-sm border-2 border-neutral-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 font-bold focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <option value="admin">Admin</option>
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 bg-indigo-600 text-white text-xs font-bold rounded-xl hover:bg-indigo-700 shadow-xs flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-hidden"
              >
                <UserPlus className="w-3.5 h-3.5" /> Send Invitation
              </button>
            </div>
          </form>

          {/* Members List */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-neutral-700 dark:text-slate-300 uppercase tracking-wider">Active Workspace Members ({members.length})</h3>
            <div className="space-y-2">
              {members.map(mem => (
                <div key={mem.id} className="p-3.5 bg-white dark:bg-slate-900 border-2 border-neutral-200 dark:border-slate-800 rounded-xl flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 font-black flex items-center justify-center text-xs border border-indigo-200 dark:border-indigo-800">
                      {mem.email.substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-bold text-sm text-neutral-900 dark:text-white">{mem.email}</div>
                      <div className="text-[11px] text-neutral-500 dark:text-slate-400">Joined {new Date(mem.joinedAt).toLocaleDateString()}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <select
                      value={mem.role}
                      onChange={e => handleRoleChange(mem.userId, e.target.value as WorkspaceRole)}
                      disabled={mem.role === 'owner'}
                      aria-label="Change member role"
                      className={`text-xs font-bold px-2.5 py-1.5 rounded-lg border-2 focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                        mem.role === 'owner' ? 'bg-amber-100 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-800 cursor-not-allowed' : 'bg-white dark:bg-slate-950 border-neutral-300 dark:border-slate-700 text-neutral-800 dark:text-slate-200'
                      }`}
                    >
                      <option value="owner">Owner</option>
                      <option value="admin">Admin</option>
                      <option value="editor">Editor</option>
                      <option value="viewer">Viewer</option>
                    </select>

                    {mem.role !== 'owner' && (
                      <button
                        onClick={() => handleRemove(mem.userId)}
                        aria-label="Remove member"
                        className="p-2 text-neutral-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:outline-hidden"
                        title="Remove Member"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-neutral-100 dark:bg-slate-950 px-6 py-3 border-t border-neutral-200 dark:border-slate-800 flex items-center justify-between text-xs text-neutral-600 dark:text-slate-400">
          <span>Role permissions strictly enforced at DB level</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-neutral-900 dark:bg-slate-800 text-white font-bold rounded-xl hover:bg-neutral-800 dark:hover:bg-slate-700 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-hidden"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
