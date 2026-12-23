/**
 * Privacy-first, zero-cookie analytics module.
 * Consent defaults to DENIED until the visitor explicitly opts in.
 * No third-party scripts, cookies, or PII are transmitted.
 */

export type AnalyticsEventName =
  | 'page_view'
  | 'configurator_step'
  | 'estimate_generated'
  | 'contact_submitted'
  | 'newsletter_subscribed'
  | 'audit_upload_started';

export interface AnalyticsEventPayload {
  [key: string]: string | number | boolean | undefined;
}

const CONSENT_STORAGE_KEY = 'md_analytics_consent';
const BUFFER_LIMIT = 50;

interface QueuedEvent {
  event: AnalyticsEventName;
  payload: AnalyticsEventPayload;
  timestamp: string;
}

const memoryBuffer: QueuedEvent[] = [];

export function getAnalyticsConsent(): 'granted' | 'denied' {
  if (typeof window === 'undefined') return 'denied';
  try {
    const stored = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return stored === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

export function setAnalyticsConsent(consent: 'granted' | 'denied'): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, consent);
  } catch {
    // Storage unavailable (private mode); remain non-persistent
  }
  if (consent === 'denied') {
    memoryBuffer.length = 0;
  }
}

export function trackEvent(
  event: AnalyticsEventName,
  payload: AnalyticsEventPayload = {},
): void {
  if (typeof window === 'undefined') return;
  if (getAnalyticsConsent() !== 'granted') return;

  const entry: QueuedEvent = {
    event,
    payload,
    timestamp: new Date().toISOString(),
  };

  if (memoryBuffer.length >= BUFFER_LIMIT) {
    memoryBuffer.shift();
  }
  memoryBuffer.push(entry);

  window.dispatchEvent(new CustomEvent('md:analytics', { detail: entry }));
}

export function getRecentAnalyticsEvents(): readonly QueuedEvent[] {
  return memoryBuffer;
}
