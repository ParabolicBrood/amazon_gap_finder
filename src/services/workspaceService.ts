// src/services/workspaceService.ts
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { Workspace, WorkspaceMembership, WorkspaceRole, WorkspaceComment, AuditLogEvent } from '../types';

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
      const stored = localStorage.getItem(LS_WORKSPACES_KEY);
      if (!stored) {
        localStorage.setItem(LS_WORKSPACES_KEY, JSON.stringify(memoryWorkspaces));
        return memoryWorkspaces;
      }
      return JSON.parse(stored);
    }

    // Authenticated Supabase fetch joined with memberships
    const { data, error } = await supabase
      .from('workspaces')
      .select('*, workspace_memberships!inner(user_id)');

    if (error) {
      throw error;
    }

    if (!data || data.length === 0) {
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
    // If Supabase is configured and user is authenticated, do not silently fallback if it's a critical auth/workspace fetch error unless offline
    const session = await supabase?.auth.getSession().catch(() => null);
    if (session?.data?.session) {
      console.error('Authenticated workspace fetch failed from Supabase:', err);
      throw err;
    }
    return memoryWorkspaces;
  }
}

export async function createWorkspace(name: string, userId: string, userEmail: string): Promise<Workspace> {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const uniqueSlug = `${slug}-${Math.random().toString(36).substring(2, 6)}`;
  
  const newWorkspace: Workspace = {
    id: `ws-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    name,
    slug: uniqueSlug,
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

  const { data: sessionData } = await supabase.auth.getSession();
  if (sessionData?.session) {
    // Authenticated write: invoke secure RPC for atomic creation
    const { data, error } = await supabase.rpc('create_workspace_secure', {
      p_name: name,
      p_slug: uniqueSlug
    });

    if (error || !data) {
      throw new Error(`Failed to create workspace atomically in Supabase: ${error?.message || 'Unknown error'}`);
    }

    const created: Workspace = {
      id: data.id,
      name: data.name,
      slug: data.slug,
      ownerId: data.owner_id,
      createdAt: new Date(data.created_at).getTime(),
      updatedAt: new Date(data.updated_at).getTime()
    };
    setActiveWorkspaceId(created.id);
    return created;
  }

  // Fallback if not authenticated session yet
  memoryWorkspaces.push(newWorkspace);
  memoryMemberships.push(newMembership);
  setActiveWorkspaceId(newWorkspace.id);
  return newWorkspace;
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
      const stored = localStorage.getItem(LS_MEMBERSHIPS_KEY);
      const members: WorkspaceMembership[] = stored ? JSON.parse(stored) : memoryMemberships;
      return members.filter(m => m.workspaceId === workspaceId);
    }

    const { data, error } = await supabase
      .from('workspace_memberships')
      .select('*, profiles(email)')
      .eq('workspace_id', workspaceId);

    if (error) {
      throw error;
    }

    if (!data) {
      return memoryMemberships.filter(m => m.workspaceId === workspaceId);
    }

    return data.map((row: any) => ({
      id: row.id,
      workspaceId: row.workspace_id,
      userId: row.user_id,
      email: row.profiles?.email || row.email || 'member@example.com',
      role: row.role as WorkspaceRole,
      joinedAt: new Date(row.joined_at || row.created_at || Date.now()).getTime()
    }));
  } catch (err) {
    const session = await supabase?.auth.getSession().catch(() => null);
    if (session?.data?.session) {
      throw err; // No silent fallback for authenticated writes/reads if strict enforcement requested
    }
    return memoryMemberships.filter(m => m.workspaceId === workspaceId);
  }
}

export async function inviteMember(workspaceId: string, email: string, role: WorkspaceRole): Promise<{ token?: string; success: boolean }> {
  if (isSupabaseConfigured && supabase) {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData?.session) {
      const { data, error } = await supabase.rpc('invite_workspace_member_secure', {
        p_workspace_id: workspaceId,
        p_email: email,
        p_role: role
      });
      if (error) {
        throw new Error(`Failed to invite member securely: ${error.message}`);
      }
      return { token: data, success: true };
    }
  }

  // Local memory fallback if unauthenticated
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
  return { success: true };
}

export async function acceptInvitation(token: string): Promise<boolean> {
  if (isSupabaseConfigured && supabase) {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData?.session) {
      throw new Error('Authentication required to accept invitation');
    }
    const { error } = await supabase.rpc('accept_workspace_invitation', {
      p_token: token
    });
    if (error) {
      throw new Error(`Failed to accept invitation: ${error.message}`);
    }
    return true;
  }
  throw new Error('Supabase configuration required for invitation acceptance');
}

export async function updateMemberRole(workspaceId: string, userId: string, newRole: WorkspaceRole): Promise<boolean> {
  if (isSupabaseConfigured && supabase) {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData?.session) {
      const { error } = await supabase.rpc('update_member_role_secure', {
        p_workspace_id: workspaceId,
        p_target_user_id: userId,
        p_new_role: newRole
      });
      if (error) {
        throw new Error(`Failed to update member role: ${error.message}`);
      }
      return true;
    }
  }

  memoryMemberships = memoryMemberships.map(m => {
    if (m.workspaceId === workspaceId && m.userId === userId) {
      return { ...m, role: newRole };
    }
    return m;
  });
  saveWorkspacesToLocal(memoryWorkspaces, memoryMemberships);
  return true;
}

export async function removeMember(workspaceId: string, userId: string): Promise<boolean> {
  if (isSupabaseConfigured && supabase) {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData?.session) {
      const { error } = await supabase.rpc('remove_member_secure', {
        p_workspace_id: workspaceId,
        p_target_user_id: userId
      });
      if (error) {
        throw new Error(`Failed to remove member: ${error.message}`);
      }
      return true;
    }
  }

  memoryMemberships = memoryMemberships.filter(m => !(m.workspaceId === workspaceId && m.userId === userId));
  saveWorkspacesToLocal(memoryWorkspaces, memoryMemberships);
  return true;
}

export async function transferOwnership(workspaceId: string, newOwnerId: string): Promise<boolean> {
  if (isSupabaseConfigured && supabase) {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData?.session) {
      const { error } = await supabase.rpc('transfer_workspace_ownership', {
        p_workspace_id: workspaceId,
        p_new_owner_id: newOwnerId
      });
      if (error) {
        throw new Error(`Failed to transfer workspace ownership: ${error.message}`);
      }
      return true;
    }
  }
  throw new Error('Supabase session required for ownership transfer');
}

// Comments & Assignments
export async function getWorkspaceComments(workspaceId: string, targetId: string): Promise<WorkspaceComment[]> {
  try {
    if (!isSupabaseConfigured || !supabase) {
      const stored = localStorage.getItem(LS_COMMENTS_KEY);
      const comments: WorkspaceComment[] = stored ? JSON.parse(stored) : memoryComments;
      return comments.filter(c => c.workspaceId === workspaceId && c.targetId === targetId);
    }

    const { data, error } = await supabase
      .from('workspace_comments')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('target_id', targetId)
      .order('created_at', { ascending: true });

    if (error) {
      throw error;
    }

    if (!data) {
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
  } catch (err) {
    const session = await supabase?.auth.getSession().catch(() => null);
    if (session?.data?.session) {
      throw err;
    }
    return memoryComments.filter(c => c.workspaceId === workspaceId && c.targetId === targetId);
  }
}

export async function addComment(commentInput: Omit<WorkspaceComment, 'id' | 'createdAt'>): Promise<WorkspaceComment> {
  const comment: WorkspaceComment = {
    ...commentInput,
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
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData?.session) {
      const { error } = await supabase.from('workspace_comments').insert({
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
      if (error) {
        throw new Error(`Failed to add comment: ${error.message}`);
      }
    }
  }

  return comment;
}

export async function updateComment(commentId: string, workspaceId: string, newContent: string): Promise<boolean> {
  memoryComments = memoryComments.map(c => c.id === commentId ? { ...c, content: newContent } : c);
  if (isSupabaseConfigured && supabase) {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData?.session) {
      const { error } = await supabase
        .from('workspace_comments')
        .update({ content: newContent })
        .eq('id', commentId)
        .eq('workspace_id', workspaceId);
      if (error) {
        throw new Error(`Failed to update comment (restricted to author or admin/owner): ${error.message}`);
      }
      return true;
    }
  }
  return true;
}

export async function deleteComment(commentId: string, workspaceId: string): Promise<boolean> {
  memoryComments = memoryComments.filter(c => c.id !== commentId);
  if (isSupabaseConfigured && supabase) {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData?.session) {
      const { error } = await supabase
        .from('workspace_comments')
        .delete()
        .eq('id', commentId)
        .eq('workspace_id', workspaceId);
      if (error) {
        throw new Error(`Failed to delete comment (restricted to author or admin/owner): ${error.message}`);
      }
      return true;
    }
  }
  return true;
}

// Append-only Immutable Audit Logs
export async function getAuditLogs(workspaceId: string): Promise<AuditLogEvent[]> {
  try {
    if (!isSupabaseConfigured || !supabase) {
      const stored = localStorage.getItem(LS_AUDIT_LOGS_KEY);
      const logs: AuditLogEvent[] = stored ? JSON.parse(stored) : memoryAuditLogs;
      return logs.filter(l => l.workspaceId === workspaceId).sort((a, b) => b.timestamp - a.timestamp);
    }

    const { data, error } = await supabase
      .from('audit_events')
      .select('*')
      .eq('workspace_id', workspaceId)
      .order('timestamp', { ascending: false });

    if (error) {
      throw error;
    }

    if (!data) {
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
  } catch (err) {
    const session = await supabase?.auth.getSession().catch(() => null);
    if (session?.data?.session) {
      throw err;
    }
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
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData?.session) {
      const { error } = await supabase.from('audit_events').insert({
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
      if (error) {
        throw new Error(`Failed to append immutable audit log event: ${error.message}`);
      }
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
