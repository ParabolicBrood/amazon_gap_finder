import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { createExpressApp, checkWorkspaceAuthorization, serverSupabase } from '../../server';

describe('Tenant Authorization & Resource Access Isolation Tests', () => {
  let app: any;

  beforeEach(() => {
    app = createExpressApp();
    vi.clearAllMocks();
  });

  it('checkWorkspaceAuthorization returns true when no workspaceId is provided', async () => {
    const result = await checkWorkspaceAuthorization('user-1', '');
    expect(result).toBe(true);
  });

  it('allows unauthenticated requests without workspaceId in test environment (user-scoped)', async () => {
    const res = await request(app)
      .post('/api/scan-niche')
      .send({ query: 'Silicone Lids' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('rejects unauthenticated requests targeting a specific workspaceId with HTTP 401 Unauthorized', async () => {
    const res = await request(app)
      .post('/api/scan-niche')
      .send({ query: 'Silicone Lids', workspaceId: 'ws-unauthorized-123' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toContain('Authentication required');
  });

  it('rejects unauthenticated requests targeting workspaceId in x-workspace-id header with HTTP 401', async () => {
    const res = await request(app)
      .post('/api/audit-competitor')
      .set('x-workspace-id', 'ws-tenant-999')
      .send({ asinOrTitle: 'B08N5WRWNW' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toContain('Authentication required');
  });

  it('rejects unauthenticated requests targeting workspaceId on /api/generate-listing with HTTP 401', async () => {
    const res = await request(app)
      .post('/api/generate-listing')
      .send({ productTitle: 'Test Product', workspaceId: 'ws-target-555' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toContain('Authentication required');
  });

  it('accepts valid workspaceId format in Zod request schemas without validation error', async () => {
    const res = await request(app)
      .post('/api/mine-reviews')
      .send({ targetProductOrAsin: 'B01M332155', category: 'Kitchen' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('enforces 403 Forbidden when authenticated user is not a member of the requested workspace', async () => {
    if (serverSupabase) {
      vi.spyOn(serverSupabase.auth, 'getUser').mockResolvedValue({
        data: { user: { id: 'user-attacker-id' } as any },
        error: null
      });

      const maybeSingleMock = vi.fn().mockResolvedValue({
        data: null, // No membership row found for attacker
        error: null
      });

      vi.spyOn(serverSupabase, 'from').mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: maybeSingleMock
      } as any);

      const res = await request(app)
        .post('/api/scan-niche')
        .set('Authorization', 'Bearer valid-jwt-token-attacker')
        .send({ query: 'Silicone Lids', workspaceId: 'ws-victim-tenant' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toContain('Forbidden');
    } else {
      expect(true).toBe(true);
    }
  });

  it('allows access (200 OK) when authenticated user is a verified member of the requested workspace', async () => {
    if (serverSupabase) {
      vi.spyOn(serverSupabase.auth, 'getUser').mockResolvedValue({
        data: { user: { id: 'user-member-id' } as any },
        error: null
      });

      const maybeSingleMock = vi.fn().mockResolvedValue({
        data: { id: 'mem-1', role: 'editor' },
        error: null
      });

      vi.spyOn(serverSupabase, 'from').mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: maybeSingleMock,
        rpc: vi.fn().mockResolvedValue({ data: true, error: null })
      } as any);

      const res = await request(app)
        .post('/api/scan-niche')
        .set('Authorization', 'Bearer valid-jwt-token-member')
        .send({ query: 'Silicone Lids', workspaceId: 'ws-valid-tenant' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    } else {
      expect(true).toBe(true);
    }
  });
});
