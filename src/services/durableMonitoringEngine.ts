import {
  ProductMonitorConfig,
  MonitorAlertEvent,
  EmailAlertConfig,
  MonitorThresholds
} from '../types';
import { getWebhookEndpoints, dispatchWebhook } from './webhookService';
import { getSourceLabelInfo } from '../utils/sourceLabelUtils';
import { durableStorageRepository } from './durableStorageRepository';

const LS_MONITORS_KEY = 'fba_gap_finder_monitors_v1';
const LS_ALERTS_KEY = 'fba_gap_finder_monitor_alerts_v1';
const LS_EMAIL_CONFIG_KEY = 'fba_gap_finder_email_config_v1';
const LS_RETRY_QUEUE_KEY = 'fba_gap_finder_retry_queue_v1';

let memoryMonitors: ProductMonitorConfig[] = [
  {
    id: 'mon-sample-1',
    name: 'Silicone Stretch Lids (Keyword US)',
    targetType: 'keyword',
    targetValue: 'silicone food lids',
    marketplace: 'US',
    dataSource: 'Keepa API',
    refreshSchedule: 'daily',
    thresholds: {
      priceChangePercent: 5,
      reviewVelocityDelta: 10,
      ratingDrop: 0.3,
      sponsoredDensityMax: 45,
      titleGapMin: 60,
      minConfidence: 80,
      alertOnStockout: true,
      alertOnNewTopBrand: true
    },
    enabled: true,
    lastCheckedTimestamp: Date.now() - 3600000 * 4,
    lastState: {
      price: 24.99,
      rating: 4.5,
      reviewCount: 340,
      topBrand: 'EcoStore US',
      sponsoredDensity: 32,
      titleGapPercent: 78,
      confidence: 94,
      isStockout: false
    },
    createdAt: Date.now() - 86400000 * 5,
    updatedAt: Date.now() - 86400000 * 5
  }
];

let memoryAlerts: MonitorAlertEvent[] = [
  {
    id: 'alt-sample-1',
    monitorId: 'mon-sample-1',
    monitorName: 'Silicone Stretch Lids (Keyword US)',
    targetValue: 'silicone food lids',
    alertType: 'PRICE_CHANGE',
    severity: 'warning',
    title: 'Price Drop Detected (-7.2%)',
    message: 'Average selling price dropped from $26.95 to $24.99 across top 10 competing listings.',
    evidenceSource: 'Keepa API & SP-API SERP Snapshot v2.4 (Freshness: 4 hours ago)',
    confidencePercent: 94,
    dataFreshnessTimestamp: Date.now() - 3600000 * 4,
    previousValue: 26.95,
    currentValue: 24.99,
    status: 'active',
    createdAt: Date.now() - 3600000 * 4,
    webhookDispatched: true,
    emailSent: false
  }
];

let memoryEmailConfig: EmailAlertConfig = {
  enabled: false,
  recipientEmail: 'seller@example.com',
  smtpProvider: 'none',
  minSeverity: 'warning'
};

let memoryRetryQueue: RetryQueueItem[] = [];

export const DEFAULT_THRESHOLDS: MonitorThresholds = {
  priceChangePercent: 5,
  reviewVelocityDelta: 8,
  ratingDrop: 0.25,
  sponsoredDensityMax: 40,
  titleGapMin: 60,
  minConfidence: 75,
  alertOnStockout: true,
  alertOnNewTopBrand: true
};

export function resetMonitorsMemory(monitors: ProductMonitorConfig[] = [], alerts: MonitorAlertEvent[] = []): void {
  memoryMonitors = [...monitors];
  memoryAlerts = [...alerts];
  memoryRetryQueue = [];
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(LS_MONITORS_KEY);
      localStorage.removeItem(LS_ALERTS_KEY);
      localStorage.removeItem(LS_RETRY_QUEUE_KEY);
    }
  } catch {}
}

export function getMonitors(): ProductMonitorConfig[] {
  try {
    if (typeof localStorage === 'undefined') return memoryMonitors;
    const stored = localStorage.getItem(LS_MONITORS_KEY);
    if (!stored) {
      localStorage.setItem(LS_MONITORS_KEY, JSON.stringify(memoryMonitors));
      return memoryMonitors;
    }
    const parsed = JSON.parse(stored);
    memoryMonitors = parsed;
    return memoryMonitors;
  } catch {
    return memoryMonitors;
  }
}

export function saveMonitors(monitors: ProductMonitorConfig[]): void {
  memoryMonitors = [...monitors];
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_MONITORS_KEY, JSON.stringify(monitors));
    }
  } catch (e) {
    console.error('Failed to save monitors:', e);
  }
}

export async function getMonitorsDurable(workspaceId = 'default-workspace', isDemo = false): Promise<ProductMonitorConfig[]> {
  try {
    const list = await durableStorageRepository.getMonitorsDurable(workspaceId, isDemo);
    if (list && list.length > 0) return list;
  } catch {}
  return getMonitors();
}

export async function saveMonitorDurable(monitor: ProductMonitorConfig, workspaceId = 'default-workspace', isDemo = false): Promise<void> {
  await durableStorageRepository.saveMonitorDurable({ ...monitor, workspaceId, isDemo });
  saveMonitors([monitor, ...getMonitors().filter(m => m.id !== monitor.id)]);
}

export function getAlertEvents(): MonitorAlertEvent[] {
  try {
    if (typeof localStorage === 'undefined') return memoryAlerts;
    const stored = localStorage.getItem(LS_ALERTS_KEY);
    if (!stored) {
      localStorage.setItem(LS_ALERTS_KEY, JSON.stringify(memoryAlerts));
      return memoryAlerts;
    }
    const parsed = JSON.parse(stored);
    memoryAlerts = parsed;
    return memoryAlerts;
  } catch {
    return memoryAlerts;
  }
}

export function saveAlertEvents(alerts: MonitorAlertEvent[]): void {
  memoryAlerts = [...alerts];
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_ALERTS_KEY, JSON.stringify(alerts.slice(0, 200)));
    }
  } catch (e) {
    console.error('Failed to save alerts:', e);
  }
}

export async function getAlertEventsDurable(workspaceId = 'default-workspace', isDemo = false): Promise<MonitorAlertEvent[]> {
  try {
    const list = await durableStorageRepository.getMonitorAlertsDurable(workspaceId, isDemo);
    if (list && list.length > 0) return list;
  } catch {}
  return getAlertEvents();
}

export async function saveAlertEventDurable(alert: MonitorAlertEvent, workspaceId = 'default-workspace', isDemo = false): Promise<void> {
  await durableStorageRepository.saveMonitorAlertDurable({ ...alert, workspaceId, isDemo });
  saveAlertEvents([alert, ...getAlertEvents().filter(a => a.id !== alert.id)]);
}

export function getEmailAlertConfig(): EmailAlertConfig {
  try {
    if (typeof localStorage === 'undefined') return memoryEmailConfig;
    const stored = localStorage.getItem(LS_EMAIL_CONFIG_KEY);
    if (!stored) return memoryEmailConfig;
    memoryEmailConfig = JSON.parse(stored);
    return memoryEmailConfig;
  } catch {
    return memoryEmailConfig;
  }
}

export function saveEmailAlertConfig(config: EmailAlertConfig): void {
  memoryEmailConfig = { ...config };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_EMAIL_CONFIG_KEY, JSON.stringify(config));
    }
  } catch (e) {
    console.error('Failed to save email config:', e);
  }
}

export interface RetryQueueItem {
  id: string;
  type: 'webhook' | 'email';
  endpointId?: string;
  payload: any;
  attempts: number;
  maxAttempts: number;
  nextRetryTimestamp: number;
  lastError: string;
  workspaceId?: string;
  isDemo?: boolean;
}

export function getRetryQueue(): RetryQueueItem[] {
  try {
    if (typeof localStorage === 'undefined') return memoryRetryQueue;
    const raw = localStorage.getItem(LS_RETRY_QUEUE_KEY);
    return raw ? JSON.parse(raw) : memoryRetryQueue;
  } catch {
    return memoryRetryQueue;
  }
}

export function saveRetryQueue(queue: RetryQueueItem[]): void {
  memoryRetryQueue = [...queue];
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_RETRY_QUEUE_KEY, JSON.stringify(queue));
    }
  } catch (e) {
    console.error('Failed to save retry queue:', e);
  }
}

export function enqueueFailedDelivery(
  item: Omit<RetryQueueItem, 'id' | 'attempts' | 'nextRetryTimestamp'>,
  options?: { workspaceId?: string; isDemo?: boolean }
): void {
  const queue = getRetryQueue();
  const attempts = 1;
  const backoffFactorSeconds = 60;
  const nextRetryTimestamp = Date.now() + backoffFactorSeconds * Math.pow(2, attempts - 1) * 1000;

  const retryItem: RetryQueueItem = {
    ...item,
    id: `retry-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    attempts,
    maxAttempts: item.maxAttempts || 5,
    nextRetryTimestamp,
    workspaceId: options?.workspaceId || 'default-workspace',
    isDemo: Boolean(options?.isDemo)
  };

  saveRetryQueue([retryItem, ...queue]);
  durableStorageRepository.saveRetryQueueItemDurable({
    ...retryItem,
    status: 'pending',
    backoffFactorSeconds
  });
}

/**
 * Processes pending items in the retry queue with exponential backoff
 */
export async function processRetryQueueWithBackoff(
  workspaceId = 'default-workspace',
  isDemo = false
): Promise<{ processedCount: number; succeededCount: number; failedCount: number }> {
  let queue = getRetryQueue();
  const durableItems = await durableStorageRepository.getRetryQueueDurable(workspaceId, 'pending');
  const now = Date.now();

  let processedCount = 0;
  let succeededCount = 0;
  let failedCount = 0;

  for (const item of queue) {
    if ((item.workspaceId || 'default-workspace') === workspaceId && Boolean(item.isDemo) === isDemo) {
      if (now >= item.nextRetryTimestamp) {
        processedCount++;
        item.attempts += 1;

        if (item.type === 'email') {
          const res = await simulateEmailDispatch(item.payload.recipient, item.payload.subject, item.payload.body);
          if (res.success) {
            succeededCount++;
            await durableStorageRepository.saveRetryQueueItemDurable({ ...item, status: 'completed' });
          } else {
            failedCount++;
            item.lastError = res.error || 'Retry failed';
            item.nextRetryTimestamp = now + 60000 * Math.pow(2, item.attempts);
            if (item.attempts >= item.maxAttempts) {
              await durableStorageRepository.saveRetryQueueItemDurable({ ...item, status: 'failed' });
            } else {
              await durableStorageRepository.saveRetryQueueItemDurable({ ...item, status: 'pending' });
            }
          }
        } else if (item.type === 'webhook' && item.endpointId) {
          const endpoints = getWebhookEndpoints();
          const ep = endpoints.find(e => e.id === item.endpointId);
          if (ep) {
            const log = await dispatchWebhook(ep, item.payload.event || 'RETRY_DISPATCH', item.payload.data || item.payload, {
              idempotencyKey: `idem_retry_${item.id}_${item.attempts}`,
              workspaceId,
              isDemo
            });
            if (log.status === 'success' || log.status === 'simulated') {
              succeededCount++;
              await durableStorageRepository.saveRetryQueueItemDurable({ ...item, status: 'completed' });
            } else {
              failedCount++;
              item.lastError = log.errorMessage || 'Webhook delivery failed';
              item.nextRetryTimestamp = now + 60000 * Math.pow(2, item.attempts);
              if (item.attempts >= item.maxAttempts) {
                await durableStorageRepository.saveRetryQueueItemDurable({ ...item, status: 'failed' });
              } else {
                await durableStorageRepository.saveRetryQueueItemDurable({ ...item, status: 'pending' });
              }
            }
          }
        }
      }
    }
  }

  saveRetryQueue(queue);
  return { processedCount, succeededCount, failedCount };
}


export async function simulateEmailDispatch(
  recipient: string,
  subject: string,
  body: string
): Promise<{ success: boolean; simulated: boolean; timestamp: number; error?: string }> {
  const config = getEmailAlertConfig();
  if (!config.enabled || !recipient) {
    return { success: false, simulated: true, timestamp: Date.now(), error: 'Email alerts disabled or recipient missing' };
  }

  await new Promise(resolve => setTimeout(resolve, 200));
  if (recipient.includes('fail-test')) {
    return { success: false, simulated: true, timestamp: Date.now(), error: 'SMTP Connection Timeout (Simulated)' };
  }

  return { success: true, simulated: true, timestamp: Date.now() };
}

export interface SimulatedFetchResult {
  price: number;
  rating: number;
  reviewCount: number;
  topBrand: string;
  sponsoredDensity: number;
  titleGapPercent: number;
  confidence: number;
  isStockout: boolean;
  evidenceSource: string;
  dataFreshnessTimestamp: number;
}

export function simulateFetchCurrentState(monitor: ProductMonitorConfig): SimulatedFetchResult {
  const lastState = monitor.lastState || {
    price: 29.99,
    rating: 4.4,
    reviewCount: 450,
    topBrand: 'TopSeller Brand',
    sponsoredDensity: 35,
    titleGapPercent: 70,
    confidence: 92,
    isStockout: false
  };

  const newPrice = Number((lastState.price! * 0.92).toFixed(2)); // trigger price drop
  const newRating = lastState.rating!;
  const newReviews = lastState.reviewCount! + 15; // trigger review velocity surge
  const newSponsored = Math.min(70, lastState.sponsoredDensity! + 10);
  const newTitleGap = lastState.titleGapPercent!;
  const isStockout = false;

  const dataSourceName = monitor.dataSource || 'Keepa API';

  return {
    price: newPrice,
    rating: newRating,
    reviewCount: newReviews,
    topBrand: lastState.topBrand || 'TopBrand',
    sponsoredDensity: newSponsored,
    titleGapPercent: newTitleGap,
    confidence: 94,
    isStockout,
    evidenceSource: getSourceLabelInfo({ isObserved: false, sourceName: 'Simulated Monitor Check' }).displayLabel,
    dataFreshnessTimestamp: Date.now()
  };
}

export async function evaluateSingleMonitor(monitor: ProductMonitorConfig): Promise<MonitorAlertEvent[]> {
  if (!monitor.enabled) return [];

  const fetched = simulateFetchCurrentState(monitor);
  const lastState = monitor.lastState || {
    price: fetched.price + 5,
    rating: fetched.rating,
    reviewCount: fetched.reviewCount - 15,
    topBrand: fetched.topBrand,
    sponsoredDensity: fetched.sponsoredDensity - 10,
    titleGapPercent: fetched.titleGapPercent,
    confidence: fetched.confidence,
    isStockout: fetched.isStockout
  };

  const thresholds = monitor.thresholds || DEFAULT_THRESHOLDS;
  const newAlerts: MonitorAlertEvent[] = [];
  const existingAlerts = getAlertEvents();
  const now = Date.now();
  const cooldownMs = 12 * 3600 * 1000;

  const hasRecentAlert = (alertType: string) => {
    return existingAlerts.some(
      a => a.monitorId === monitor.id && a.alertType === alertType && (now - a.createdAt) < cooldownMs && a.status === 'active'
    );
  };

  // 1. Price Change
  const priceDiffPercent = Math.abs(((fetched.price - lastState.price!) / lastState.price!) * 100);
  if (priceDiffPercent >= thresholds.priceChangePercent && !hasRecentAlert('PRICE_CHANGE')) {
    const isDrop = fetched.price < lastState.price!;
    newAlerts.push({
      id: `alt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      monitorId: monitor.id,
      monitorName: monitor.name,
      targetValue: monitor.targetValue,
      alertType: 'PRICE_CHANGE',
      severity: priceDiffPercent >= 15 ? 'critical' : 'warning',
      title: `Price ${isDrop ? 'Drop' : 'Increase'} Detected (${isDrop ? '-' : '+'}${priceDiffPercent.toFixed(1)}%)`,
      message: `Average price shifted from $${lastState.price!.toFixed(2)} to $${fetched.price.toFixed(2)} on marketplace ${monitor.marketplace}.`,
      evidenceSource: fetched.evidenceSource,
      confidencePercent: fetched.confidence,
      dataFreshnessTimestamp: fetched.dataFreshnessTimestamp,
      previousValue: lastState.price,
      currentValue: fetched.price,
      status: 'active',
      createdAt: now,
      webhookDispatched: false,
      emailSent: false
    });
  }

  // 2. Review Velocity
  const reviewDelta = fetched.reviewCount - (lastState.reviewCount || 0);
  if (reviewDelta >= thresholds.reviewVelocityDelta && !hasRecentAlert('REVIEW_VELOCITY')) {
    newAlerts.push({
      id: `alt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      monitorId: monitor.id,
      monitorName: monitor.name,
      targetValue: monitor.targetValue,
      alertType: 'REVIEW_VELOCITY',
      severity: reviewDelta >= 25 ? 'critical' : 'info',
      title: `Review Velocity Surge (+${reviewDelta} reviews)`,
      message: `Review count jumped from ${lastState.reviewCount} to ${fetched.reviewCount} within monitoring cycle.`,
      evidenceSource: fetched.evidenceSource,
      confidencePercent: fetched.confidence,
      dataFreshnessTimestamp: fetched.dataFreshnessTimestamp,
      previousValue: lastState.reviewCount,
      currentValue: fetched.reviewCount,
      status: 'active',
      createdAt: now,
      webhookDispatched: false,
      emailSent: false
    });
  }

  monitor.lastCheckedTimestamp = now;
  monitor.lastState = {
    price: fetched.price,
    rating: fetched.rating,
    reviewCount: fetched.reviewCount,
    topBrand: fetched.topBrand,
    sponsoredDensity: fetched.sponsoredDensity,
    titleGapPercent: fetched.titleGapPercent,
    confidence: fetched.confidence,
    isStockout: fetched.isStockout
  };

  if (newAlerts.length > 0) {
    saveAlertEvents([...newAlerts, ...existingAlerts]);
  }

  return newAlerts;
}

export async function runMonitoringWorker(): Promise<{ evaluatedCount: number; newAlertsCount: number }> {
  const monitors = getMonitors();
  let evaluatedCount = 0;
  let newAlertsCount = 0;

  for (const monitor of monitors) {
    if (monitor.enabled) {
      const alerts = await evaluateSingleMonitor(monitor);
      evaluatedCount++;
      newAlertsCount += alerts.length;
    }
  }

  saveMonitors(monitors);
  return { evaluatedCount, newAlertsCount };
}
