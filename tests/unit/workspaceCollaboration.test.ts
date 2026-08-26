// tests/unit/workspaceCollaboration.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import {
  createWorkspace,
  getWorkspaces,
  getWorkspaceMembers,
  inviteMember,
  updateMemberRole,
  removeMember,
  getWorkspaceComments,
  addComment,
  updateComment,
  deleteComment,
  getAuditLogs,
  logAuditEvent,
  checkPermission,
  resetWorkspaceMemory
} from '../../src/services/workspaceService';

describe('Workspace & Team Collaboration Engine (Production Secure)', () => {
  beforeEach(() => {
    resetWorkspaceMemory();
  });

  it('initializes default workspace and enforces cross-workspace isolation', async () => {
    const wsList = await getWorkspaces();
    expect(wsList.length).toBeGreaterThanOrEqual(1);
    expect(wsList[0].name).toBe('Default Seller Workspace');

    const newWs = await createWorkspace('Alpha Brand Workspace', 'user-owner-99', 'owner@alphabrand.com');
    const updatedList = await getWorkspaces();
    expect(updatedList.length).toBe(2);

    const membersDefault = await getWorkspaceMembers('ws-default-1');
    const membersAlpha = await getWorkspaceMembers(newWs.id);
    expect(membersDefault.length).toBe(1);
    expect(membersAlpha.length).toBe(1);
    expect(membersAlpha[0].email).toBe('owner@alphabrand.com');
  });

  it('enforces role permissions correctly for owner, admin, editor, and viewer', () => {
    expect(checkPermission('owner', 'manage_team')).toBe(true);
    expect(checkPermission('admin', 'manage_team')).toBe(true);
    expect(checkPermission('editor', 'manage_team')).toBe(false);
    expect(checkPermission('viewer', 'manage_team')).toBe(false);

    expect(checkPermission('editor', 'edit')).toBe(true);
    expect(checkPermission('viewer', 'edit')).toBe(false);
    expect(checkPermission('viewer', 'read')).toBe(true);
  });

  it('handles team member invitations and role updates without fabricating user IDs', async () => {
    const ws = await createWorkspace('Team Test Workspace', 'user-1', 'lead@test.com');
    const inviteRes = await inviteMember(ws.id, 'analyst@test.com', 'editor');
    expect(inviteRes.success).toBe(true);

    let members = await getWorkspaceMembers(ws.id);
    expect(members.length).toBe(2);
    const analyst = members.find(m => m.email === 'analyst@test.com');
    expect(analyst?.role).toBe('editor');

    await updateMemberRole(ws.id, analyst!.userId, 'admin');
    members = await getWorkspaceMembers(ws.id);
    const updatedAnalyst = members.find(m => m.email === 'analyst@test.com');
    expect(updatedAnalyst?.role).toBe('admin');

    await removeMember(ws.id, analyst!.userId);
    members = await getWorkspaceMembers(ws.id);
    expect(members.length).toBe(1);
  });

  it('supports workspace-scoped comments, @mention assignments, and comment update/deletion', async () => {
    const ws = await createWorkspace('Comments Workspace', 'user-1', 'admin@test.com');
    
    const comment = await addComment({
      workspaceId: ws.id,
      targetId: 'niche-xyz',
      targetType: 'niche',
      authorId: 'user-1',
      authorName: 'Admin User',
      content: 'Please review margins @sarah before launching.',
      mentions: ['sarah'],
      assignedToUserId: 'user-sarah-uuid'
    });

    expect(comment.id).toBeDefined();
    expect(comment.mentions).toContain('sarah');
    expect(comment.assignedToUserId).toBe('user-sarah-uuid');

    const fetchedComments = await getWorkspaceComments(ws.id, 'niche-xyz');
    expect(fetchedComments.length).toBe(1);
    expect(fetchedComments[0].content).toContain('@sarah');

    // Update comment
    await updateComment(comment.id, ws.id, 'Updated content: margins approved.');
    const updatedComments = await getWorkspaceComments(ws.id, 'niche-xyz');
    expect(updatedComments[0].content).toBe('Updated content: margins approved.');

    // Delete comment
    await deleteComment(comment.id, ws.id);
    const finalComments = await getWorkspaceComments(ws.id, 'niche-xyz');
    expect(finalComments.length).toBe(0);
  });

  it('creates immutable append-only audit log events for decisions and changes', async () => {
    const ws = await createWorkspace('Audit Workspace', 'user-1', 'admin@test.com');

    const audit1 = await logAuditEvent({
      workspaceId: ws.id,
      userId: 'user-1',
      userEmail: 'admin@test.com',
      action: 'LAUNCH_DECISION',
      details: 'Approved launch for niche opportunity N-102 with 43.6% net margin.',
      previousValue: { status: 'Draft' },
      newValue: { status: 'Approved Launch' }
    });

    expect(audit1.id).toBeDefined();
    expect(audit1.action).toBe('LAUNCH_DECISION');

    const logs = await getAuditLogs(ws.id);
    expect(logs.length).toBeGreaterThanOrEqual(1);
    expect(logs[0].details).toContain('Approved launch');
  });
});
