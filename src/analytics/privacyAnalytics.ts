/**
 * Privacy-first, cookie-free visitor & action analytics using GoatCounter.
 * - Zero cookies, zero localStorage tracking IDs, zero PII.
 * - Automatically stays silent (no network requests or errors) until the site owner
 *   replaces `YOUR_GOATCOUNTER_CODE` in index.html with their real GoatCounter account code.
 */

declare global {
  interface Window {
    goatcounter?: {
      count: (vars?: {
        path?: string;
        title?: string;
        event?: boolean;
      }) => void;
    };
  }
}

export type StudioAnalyticsEvent =
  | 'unduh-mp4'
  | 'unduh-webm'
  | 'unduh-zip'
  | 'salin-naskah-vo'
  | 'batching-1-pekan';

export function detectDeviceCategory(): 'ios-safari' | 'android-chrome' | 'safari-desktop' | 'desktop' {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  const isTouchMac =
    navigator.platform === 'MacIntel' && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1;
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || isTouchMac;
  if (isIOS) return 'ios-safari';
  if (/Android/i.test(ua)) return 'android-chrome';
  if (/Safari/i.test(ua) && !/Chrome|Chromium|Edg/i.test(ua)) return 'safari-desktop';
  return 'desktop';
}

export function isIOSSafariDevice(): boolean {
  return detectDeviceCategory() === 'ios-safari';
}

let gcInitialized = false;

/**
 * Loads GoatCounter cookie-free script only if a real account code has been configured
 * in <meta name="lbp-goatcounter-code" content="..." /> in index.html.
 */
export function initPrivacyAnalytics(): void {
  if (gcInitialized || typeof document === 'undefined') return;
  gcInitialized = true;

  const meta = document.querySelector('meta[name="lbp-goatcounter-code"]');
  const code = meta?.getAttribute('content')?.trim() || '';
  if (!code || code === 'YOUR_GOATCOUNTER_CODE') {
    return;
  }

  const endpoint = `https://${encodeURIComponent(code)}.goatcounter.com/count`;
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://gc.zgo.at/count.js';
  script.setAttribute('data-goatcounter', endpoint);
  document.head.appendChild(script);
}

/**
 * Records an anonymous event with coarse device category (no cookies, no user data).
 */
export function trackStudioEvent(event: StudioAnalyticsEvent, detail?: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (window.self !== window.top) return;
    const device = detectDeviceCategory();
    const path = detail
      ? `event/${event}/${device}/${detail}`
      : `event/${event}/${device}`;
    if (window.goatcounter && typeof window.goatcounter.count === 'function') {
      window.goatcounter.count({
        path,
        title: `${event} (${device})`,
        event: true,
      });
    }
  } catch {
    // Never disrupt studio workflow if analytics is blocked by adblocker or offline
  }
}
