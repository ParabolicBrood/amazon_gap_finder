// src/services/workspaceService.ts
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { Workspace, WorkspaceMembership, WorkspaceRole, WorkspaceComment, AuditLogEvent } from '../types';
import { sanitizeDisplayText } from '../utils/sanitizeText';
import { safeJsonParse } from './security/csvSanitizer';

const LS_ACTIVE_WORKSPACE_KEY = 'fba_gap_finder_active_workspace_id_v1';
const LS_WORKSPACES_KEY = 'fba_gap_finder_workspaces_v1';
const LS_MEMBERSHIPS_KEY = 'fba_gap_finder_memberships_v1';
const LS_COMMENTS_KEY = 'fba_gap_finder_comments_v1';
const LS_AUDIT_LOGS_KEY = 'fba_gap_finder_audit_logs_v1';

const DEFAULT_WORKSPACE: Workspace = {
  id: 'ws-default-1',
  name: 'Default Seller Workspace',
  slug: 'default-seller-workspace',
  ownerId: 'user-local-owner',
  createdAt: Date.now() - 86400000 * 30,
  updatedAt: Date.now()
};

const DEFAULT_MEMBERSHIP: WorkspaceMembership = {
  id: 'mem-default-1',
  workspaceId: 'ws-default-1',
  userId: 'user-local-owner',
  email: 'seller@example.com',
  role: 'owner',
  joinedAt: Date.now() - 86400000 * 30
};

let memoryWorkspaces: Workspace[] = [DEFAULT_WORKSPACE];
let memoryMemberships: WorkspaceMembership[] = [DEFAULT_MEMBERSHIP];
let memoryComments: WorkspaceComment[] = [
  {
    id: 'com-1',
    workspaceId: 'ws-default-1',
    targetId: 'niche-1',
    targetType: 'niche',
    authorId: 'user-local-owner',
    authorName: 'Seller Admin',
    content: 'Initial margin looks solid @sarah please verify FOB price with supplier.',
    mentions: ['sarah'],
    assignedToUserId: 'user-local-owner',
    createdAt: Date.now() - 3600000 * 5
  }
];
let memoryAuditLogs: AuditLogEvent[] = [
  {
    id: 'audit-1',
    workspaceId: 'ws-default-1',
    userId: 'user-local-owner',
    userEmail: 'seller@example.com',
    action: 'IMPORT',
    details: 'Imported 15 baseline Amazon FBA niches from CSV/Keepa baseline.',
    timestamp: Date.now() - 86400000 * 2
  },
  {
    id: 'audit-2',
    workspaceId: 'ws-default-1',
    userId: 'user-local-owner',
    userEmail: 'seller@example.com',
    action: 'VALIDATION_STATUS_CHANGE',
    details: 'Advanced niche "Silicone Food Lids" to Sourcing Verified stage.',
    previousValue: { status: 'Idea' },
    newValue: { status: 'Verified' },
    timestamp: Date.now() - 3600000 * 12
  }
];

export function resetWorkspaceMemory(): void {
  memoryWorkspaces = [DEFAULT_WORKSPACE];
  memoryMemberships = [DEFAULT_MEMBERSHIP];
  memoryComments = [];
  memoryAuditLogs = [];
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(LS_WORKSPACES_KEY);
      localStorage.removeItem(LS_MEMBERSHIPS_KEY);
      localStorage.removeItem(LS_COMMENTS_KEY);
      localStorage.removeItem(LS_AUDIT_LOGS_KEY);
      localStorage.removeItem(LS_ACTIVE_WORKSPACE_KEY);
    }
  } catch {}
}

export function getActiveWorkspaceId(): string {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_WORKSPACE.id;
    return localStorage.getItem(LS_ACTIVE_WORKSPACE_KEY) || DEFAULT_WORKSPACE.id;
  } catch {
    return DEFAULT_WORKSPACE.id;
  }
}

export function setActiveWorkspaceId(id: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_ACTIVE_WORKSPACE_KEY, id);
    }
  } catch {}
}

export async function getWorkspaces(userId?: string): Promise<Workspace[]> {
  try {
    if (!isSupabaseConfigured || !supabase) {
      if (typeof localStorage === 'undefined') {
        return memoryWorkspaces;
      }
      const stored = localStorage.getItem(LS_WORKSPACES_KEY);
      if (!stored) {
        localStorage.setItem(LS_WORKSPACES_KEY, JSON.stringify(memoryWorkspaces));
        return memoryWorkspaces;
      }
      return safeJsonParse(stored, memoryWorkspaces);
    }

    // Authenticated Supabase fetch joined with memberships
    const { data, error } = await supabase
      .from('workspaces')
      .select('*, workspace_memberships!inner(user_id)');

    if (error || !data || data.length === 0) {
      return memoryWorkspaces;
    }

    const workspaces: Workspace[] = data.map((row: any) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      ownerId: row.owner_id,
      createdAt: new Date(row.created_at).getTime(),
      updatedAt: new Date(row.updated_at).getTime()
    }));

    return workspaces;
  } catch (err) {
    console.error('Failed to fetch workspaces from Supabase:', err);
    return memoryWorkspaces;
  }
}

export async function createWorkspace(name: string, userId: string, userEmail: string): Promise<Workspace> {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const newWorkspace: Workspace = {
    id: `ws-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    name,
    slug: `${slug}-${Math.random().toString(36).substring(2, 4)}`,
    ownerId: userId,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };

  const newMembership: WorkspaceMembership = {
    id: `mem-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    workspaceId: newWorkspace.id,
    userId,
    email: userEmail,
    role: 'owner',
    joinedAt: Date.now()
  };

  if (!isSupabaseConfigured || !supabase) {
    memoryWorkspaces.push(newWorkspace);
    memoryMemberships.push(newMembership);
    saveWorkspacesToLocal(memoryWorkspaces, memoryMemberships);
    setActiveWorkspaceId(newWorkspace.id);
    return newWorkspace;
  }

  try {
    const { error: wsError } = await supabase.from('workspaces').insert({
      id: newWorkspace.id,
      name: newWorkspace.name,
      slug: newWorkspace.slug,
      owner_id: userId
    });

    if (wsError) throw wsError;

    await supabase.from('workspace_memberships').insert({
      id: newMembership.id,
      workspace_id: newWorkspace.id,
      user_id: userId,
      role: 'owner'
    });

    setActiveWorkspaceId(newWorkspace.id);
    return newWorkspace;
  } catch (err) {
    console.error('Error creating workspace in Supabase:', err);
    memoryWorkspaces.push(newWorkspace);
    memoryMemberships.push(newMembership);
    setActiveWorkspaceId(newWorkspace.id);
    return newWorkspace;
  }
}

function saveWorkspacesToLocal(workspaces: Workspace[], memberships: WorkspaceMembership[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_WORKSPACES_KEY, JSON.stringify(workspaces));
      localStorage.setItem(LS_MEMBERSHIPS_KEY, JSON.stringify(memberships));
    }
  } catch {}
}

export async function getWorkspaceMembers(workspaceId: string): Promise<WorkspaceMembership[]> {
  try {
    if (!isSupabaseConfigured || !supabase) {
      const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(LS_MEMBERSHIPS_KEY) : null;
      const members: WorkspaceMembership[] = safeJsonParse(stored, memoryMemberships);
      return members.filter(m => m.workspaceId === workspaceId);
    }

    const { data, error } = await supabase
      .from('workspace_memberships')
      .select('*')
      .eq('workspace_id', workspaceId);

    if (error || !data) {
      return memoryMemberships.filter(m => m.workspaceId === workspaceId);
    }

    return data.map((row: any) => ({
      id: row.id,
      workspaceId: row.workspace_id,
      userId: row.user_id,
      email: row.email || 'member@example.com',
      role: row.role as WorkspaceRole,
      joinedAt: new Date(row.created_at || Date.now()).getTime()
    }));
  } catch (err) {
    return memoryMemberships.filter(m => m.workspaceId === workspaceId);
  }
}

export async function inviteMember(workspaceId: string, email: string, role: WorkspaceRole): Promise<boolean> {
  const newMembership: WorkspaceMembership = {
    id: `mem-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    workspaceId,
    userId: `user-invite-${Math.random().toString(36).substring(2, 8)}`,
    email,
    role,
    joinedAt: Date.now()
  };

  memoryMemberships.push(newMembership);
  saveWorkspacesToLocal(memoryWorkspaces, memoryMemberships);

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from('workspace_memberships').insert({
        id: newMembership.id,
        workspace_id: workspaceId,
        user_id: newMembership.userId,
        role
      });
    } catch (err) {
      console.error('Failed to sync member invite to Supabase:', err);
    }
  }
  return true;
}

export async function updateMemberRole(workspaceId: string, userId: string, newRole: WorkspaceRole): Promise<boolean> {
  memoryMemberships = memoryMemberships.map(m => {
    if (m.workspaceId === workspaceId && m.userId === userId) {
      return { ...m, role: newRole };
    }
    return m;
  });
  saveWorkspacesToLocal(memoryWorkspaces, memoryMemberships);

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase
        .from('workspace_memberships')
        .update({ role: newRole })
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId);
    } catch (err) {
      console.error('Failed to update member role in Supabase:', err);
    }
  }
  return true;
}

export async function removeMember(workspaceId: string, userId: string): Promise<boolean> {
  memoryMemberships = memoryMemberships.filter(m => !(m.workspaceId === workspaceId && m.userId === userId));
  saveWorkspacesToLocal(memoryWorkspaces, memoryMemberships);

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase
        .from('workspace_memberships')
        .delete()
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId);
    } catch (err) {
      console.error('Failed to remove member in Supabase:', err);
    }
  }
  return true;
}

// Comments & Assignments
export async function getWorkspaceComments(workspaceId: string, targetId: string): Promise<WorkspaceComment[]> {
  try {
    if (!isSupabaseConfigured || !supabase) {
      const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(LS_COMMENTS_KEY) : null;
      const comments: WorkspaceComment[] = safeJsonParse(stored, memoryComments);
      return comments.filter(c => c.workspaceId === workspaceId && c.targetId === targetId);
    }

    const { data, error } = await supabase
      .from('workspace_comments')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('target_id', targetId)
      .order('created_at', { ascending: true });

    if (error || !data) {
      return memoryComments.filter(c => c.workspaceId === workspaceId && c.targetId === targetId);
    }

    return data.map((row: any) => ({
      id: row.id,
      workspaceId: row.workspace_id,
      targetId: row.target_id,
      targetType: row.target_type,
      authorId: row.author_id,
      authorName: row.author_name,
      content: row.content,
      mentions: row.mentions || [],
      assignedToUserId: row.assigned_to_user_id,
      createdAt: new Date(row.created_at).getTime()
    }));
  } catch {
    return memoryComments.filter(c => c.workspaceId === workspaceId && c.targetId === targetId);
  }
}

export async function addComment(commentInput: Omit<WorkspaceComment, 'id' | 'createdAt'>): Promise<WorkspaceComment> {
  // Security: Sanitize comment content and authorName to prevent Stored XSS vectors
  const comment: WorkspaceComment = {
    ...commentInput,
    content: sanitizeDisplayText(commentInput.content),
    authorName: sanitizeDisplayText(commentInput.authorName),
    id: `com-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    createdAt: Date.now()
  };

  memoryComments.push(comment);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_COMMENTS_KEY, JSON.stringify(memoryComments));
    }
  } catch {}

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from('workspace_comments').insert({
        id: comment.id,
        workspace_id: comment.workspaceId,
        target_id: comment.targetId,
        target_type: comment.targetType,
        author_id: comment.authorId,
        author_name: comment.authorName,
        content: comment.content,
        mentions: comment.mentions || [],
        assigned_to_user_id: comment.assignedToUserId
      });
    } catch (err) {
      console.error('Failed to sync comment to Supabase:', err);
    }
  }

  return comment;
}

// Append-only Immutable Audit Logs
export async function getAuditLogs(workspaceId: string): Promise<AuditLogEvent[]> {
  try {
    if (!isSupabaseConfigured || !supabase) {
      const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(LS_AUDIT_LOGS_KEY) : null;
      const logs: AuditLogEvent[] = safeJsonParse(stored, memoryAuditLogs);
      return logs.filter(l => l.workspaceId === workspaceId).sort((a, b) => b.timestamp - a.timestamp);
    }

    const { data, error } = await supabase
      .from('audit_events')
      .select('*')
      .eq('workspace_id', workspaceId)
      .order('timestamp', { ascending: false });

    if (error || !data) {
      return memoryAuditLogs.filter(l => l.workspaceId === workspaceId).sort((a, b) => b.timestamp - a.timestamp);
    }

    return data.map((row: any) => ({
      id: row.id,
      workspaceId: row.workspace_id,
      userId: row.user_id,
      userEmail: row.user_email,
      action: row.action,
      details: row.details,
      previousValue: row.previous_value,
      newValue: row.new_value,
      timestamp: new Date(row.timestamp).getTime()
    }));
  } catch {
    return memoryAuditLogs.filter(l => l.workspaceId === workspaceId).sort((a, b) => b.timestamp - a.timestamp);
  }
}

export async function logAuditEvent(eventInput: Omit<AuditLogEvent, 'id' | 'timestamp'>): Promise<AuditLogEvent> {
  const event: AuditLogEvent = {
    ...eventInput,
    id: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    timestamp: Date.now()
  };

  memoryAuditLogs.unshift(event);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_AUDIT_LOGS_KEY, JSON.stringify(memoryAuditLogs));
    }
  } catch {}

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from('audit_events').insert({
        id: event.id,
        workspace_id: event.workspaceId,
        user_id: event.userId,
        user_email: event.userEmail,
        action: event.action,
        details: event.details,
        previous_value: event.previousValue || null,
        new_value: event.newValue || null,
        timestamp: new Date(event.timestamp).toISOString()
      });
    } catch (err) {
      console.error('Failed to log audit event to Supabase (append-only):', err);
    }
  }

  return event;
}

export function checkPermission(role: WorkspaceRole, requiredAction: 'read' | 'edit' | 'manage_team' | 'decision'): boolean {
  if (role === 'owner' || role === 'admin') return true;
  if (role === 'editor') {
    return requiredAction === 'read' || requiredAction === 'edit' || requiredAction === 'decision';
  }
  if (role === 'viewer') {
    return requiredAction === 'read';
  }
  return false;
}
