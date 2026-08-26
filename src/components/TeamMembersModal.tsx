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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl border-2 border-neutral-900 w-full max-w-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-neutral-900 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-400 text-neutral-950 rounded-xl font-black">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight">Team Members & Permissions</h2>
              <p className="text-xs text-neutral-400">Configure workspace roles (Owner, Admin, Editor, Viewer)</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto max-h-[70vh]">
          {successMsg && (
            <div className="p-3 bg-emerald-50 border-2 border-emerald-300 text-emerald-900 rounded-xl text-xs font-bold flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600" /> {successMsg}
            </div>
          )}

          {/* Invite Form */}
          <form onSubmit={handleInvite} className="p-4 bg-neutral-50 border-2 border-neutral-300 rounded-xl space-y-3">
            <h3 className="text-xs font-bold text-neutral-900 uppercase tracking-wider flex items-center gap-1.5">
              <UserPlus className="w-4 h-4 text-indigo-600" /> Invite Team Member
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="email"
                value={inviteEmail}
                onChange={e => setInviteEmail(e.target.value)}
                placeholder="colleague@brand.com"
                className="sm:col-span-2 px-3 py-2 text-sm border-2 border-neutral-300 rounded-lg focus:outline-hidden focus:border-indigo-600"
                required
              />
              <select
                value={inviteRole}
                onChange={e => setInviteRole(e.target.value as WorkspaceRole)}
                className="px-3 py-2 text-sm border-2 border-neutral-300 rounded-lg bg-white font-bold"
              >
                <option value="admin">Admin</option>
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 bg-indigo-600 text-white text-xs font-bold rounded-xl hover:bg-indigo-700 shadow-xs flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" /> Send Invitation
              </button>
            </div>
          </form>

          {/* Members List */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-neutral-700 uppercase tracking-wider">Active Workspace Members ({members.length})</h3>
            <div className="space-y-2">
              {members.map(mem => (
                <div key={mem.id} className="p-3.5 bg-white border-2 border-neutral-200 rounded-xl flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-800 font-black flex items-center justify-center text-xs border border-indigo-200">
                      {mem.email.substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-bold text-sm text-neutral-900">{mem.email}</div>
                      <div className="text-[11px] text-neutral-500">Joined {new Date(mem.joinedAt).toLocaleDateString()}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <select
                      value={mem.role}
                      onChange={e => handleRoleChange(mem.userId, e.target.value as WorkspaceRole)}
                      disabled={mem.role === 'owner'}
                      className={`text-xs font-bold px-2.5 py-1.5 rounded-lg border-2 ${
                        mem.role === 'owner' ? 'bg-amber-100 text-amber-900 border-amber-300 cursor-not-allowed' : 'bg-white border-neutral-300 text-neutral-800'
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
                        className="p-2 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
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
        <div className="bg-neutral-100 px-6 py-3 border-t border-neutral-200 flex items-center justify-between text-xs text-neutral-600">
          <span>Role permissions strictly enforced at DB level</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-neutral-900 text-white font-bold rounded-xl hover:bg-neutral-800"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
