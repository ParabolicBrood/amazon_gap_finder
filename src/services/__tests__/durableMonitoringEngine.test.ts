import { describe, it, expect, beforeEach } from 'vitest';
import {
  getMonitors,
  saveMonitors,
  getAlertEvents,
  saveAlertEvents,
  evaluateSingleMonitor,
  simulateFetchCurrentState,
  enqueueFailedDelivery,
  getRetryQueue,
  simulateEmailDispatch,
  getEmailAlertConfig,
  saveEmailAlertConfig,
  resetMonitorsMemory
} from '../durableMonitoringEngine';
import { ProductMonitorConfig } from '../../types';

describe('Durable Monitoring & Change Detection Engine', () => {
  beforeEach(() => {
    resetMonitorsMemory();
  });

  it('initializes and persists monitors correctly', () => {
    const mockMonitor: ProductMonitorConfig = {
      id: 'mon-test-1',
      name: 'Test Keyword Monitor',
      targetType: 'keyword',
      targetValue: 'test keyword',
      marketplace: 'US',
      dataSource: 'Keepa API',
      refreshSchedule: 'daily',
      thresholds: {
        priceChangePercent: 5,
        reviewVelocityDelta: 5,
        ratingDrop: 0.3,
        sponsoredDensityMax: 40,
        titleGapMin: 50,
        minConfidence: 75,
        alertOnStockout: true,
        alertOnNewTopBrand: true
      },
      enabled: true,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    saveMonitors([mockMonitor]);
    const loaded = getMonitors();
    expect(loaded.length).toBe(1);
    expect(loaded[0].name).toBe('Test Keyword Monitor');
  });

  it('simulates fetch current state with valid evidence source and confidence', () => {
    const monitor: ProductMonitorConfig = {
      id: 'mon-test-2',
      name: 'ASIN Test',
      targetType: 'asin',
      targetValue: 'B08TEST123',
      marketplace: 'US',
      dataSource: 'SP-API',
      refreshSchedule: 'hourly',
      thresholds: {
        priceChangePercent: 5,
        reviewVelocityDelta: 5,
        ratingDrop: 0.3,
        sponsoredDensityMax: 40,
        titleGapMin: 50,
        minConfidence: 75,
        alertOnStockout: true,
        alertOnNewTopBrand: true
      },
      enabled: true,
      lastState: {
        price: 25.00,
        rating: 4.5,
        reviewCount: 100,
        topBrand: 'BrandA',
        sponsoredDensity: 30,
        titleGapPercent: 70,
        confidence: 90,
        isStockout: false
      },
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    const fetched = simulateFetchCurrentState(monitor);
    expect(fetched).toBeDefined();
    expect(fetched.evidenceSource).toContain('Modeled estimate');
    expect(fetched.confidence).toBeGreaterThanOrEqual(90);
    expect(typeof fetched.price).toBe('number');
  });

  it('enforces cooldowns and deduplicates alerts for the same monitor within 12 hours', async () => {
    const monitor: ProductMonitorConfig = {
      id: 'mon-test-3',
      name: 'Cooldown Test Monitor',
      targetType: 'keyword',
      targetValue: 'cooldown keyword',
      marketplace: 'US',
      dataSource: 'Keepa API',
      refreshSchedule: 'daily',
      thresholds: {
        priceChangePercent: 1, // very low threshold to trigger easily
        reviewVelocityDelta: 1,
        ratingDrop: 0.1,
        sponsoredDensityMax: 10,
        titleGapMin: 90,
        minConfidence: 50,
        alertOnStockout: true,
        alertOnNewTopBrand: true
      },
      enabled: true,
      lastState: {
        price: 50.00,
        rating: 4.8,
        reviewCount: 50,
        topBrand: 'BrandX',
        sponsoredDensity: 20,
        titleGapPercent: 80,
        confidence: 95,
        isStockout: false
      },
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    saveMonitors([monitor]);

    // First evaluation should trigger alerts
    const alerts1 = await evaluateSingleMonitor(monitor);
    expect(alerts1.length).toBeGreaterThan(0);

    // Second evaluation immediately after should respect cooldown and produce 0 new alerts of the same type
    const alerts2 = await evaluateSingleMonitor(monitor);
    expect(alerts2.length).toBe(0);
  });

  it('handles failed delivery retry queue correctly', () => {
    const initialQueue = getRetryQueue();
    expect(initialQueue.length).toBe(0);

    enqueueFailedDelivery({
      type: 'webhook',
      endpointId: 'wh-failed',
      payload: { event: 'TEST_FAIL', data: {} },
      maxAttempts: 3,
      lastError: 'HTTP 504 Gateway Timeout'
    });

    const queueAfter = getRetryQueue();
    expect(queueAfter.length).toBe(1);
    expect(queueAfter[0].attempts).toBe(1);
    expect(queueAfter[0].lastError).toContain('Gateway Timeout');
  });

  it('simulates email dispatch successfully when configured', async () => {
    saveEmailAlertConfig({
      enabled: true,
      recipientEmail: 'seller@testdomain.com',
      smtpProvider: 'sendgrid',
      minSeverity: 'warning'
    });

    const config = getEmailAlertConfig();
    expect(config.enabled).toBe(true);

    const res = await simulateEmailDispatch('seller@testdomain.com', 'Test Subject', 'Test Body');
    expect(res.success).toBe(true);
    expect(res.simulated).toBe(true);
  });
});
