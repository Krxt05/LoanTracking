// ─────────────────────────────────────────────────────────────
// services/pushService.ts — จัดการ Service Worker (Offline Cache + Update) และ Web Push Notification
// ─────────────────────────────────────────────────────────────

const VAPID_PUBLIC_KEY =
  'BIvApW9EtSWYjN351JzFxIhm3IaVxWKKrMD7NBIAvu-ABEW7DGuPw1rV7H9JP5IBBxrKI0OL5mrWXWgBg-k5D14';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean(nav.standalone)
  );
}

let swRegistrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;
let waitingWorkerRef: ServiceWorker | null = null;
let reloadingForSw = false;
const updateListeners = new Set<() => void>();

function notifyUpdateAvailable(worker: ServiceWorker) {
  waitingWorkerRef = worker;
  for (const listener of updateListeners) {
    listener();
  }
}

export function onServiceWorkerUpdateAvailable(callback: () => void): () => void {
  updateListeners.add(callback);
  if (waitingWorkerRef) {
    callback();
  }
  return () => {
    updateListeners.delete(callback);
  };
}

/** สั่งเปิดใช้งาน Service Worker เวอร์ชันใหม่ที่รออยู่แล้วรีโหลดหน้าแอปอย่างสะอาด */
export function applyServiceWorkerUpdate(): void {
  if (!('serviceWorker' in navigator)) return;

  if (!waitingWorkerRef) {
    window.location.reload();
    return;
  }

  navigator.serviceWorker.addEventListener(
    'controllerchange',
    () => {
      if (reloadingForSw) return;
      reloadingForSw = true;
      window.location.reload();
    },
    { once: true }
  );

  waitingWorkerRef.postMessage({ type: 'SKIP_WAITING' });
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  if (swRegistrationPromise) return swRegistrationPromise;

  swRegistrationPromise = (async () => {
    try {
      // updateViaCache: 'none' บังคับให้ iOS Safari เช็คไฟล์ /sw.js จากเซิร์ฟเวอร์ตรงเสมอ ไม่ติด HTTP cache เก่า
      const reg = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
        updateViaCache: 'none',
      });

      if (reg.waiting && navigator.serviceWorker.controller) {
        notifyUpdateAvailable(reg.waiting);
      }

      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (
            installing.state === 'installed' &&
            navigator.serviceWorker.controller
          ) {
            notifyUpdateAvailable(installing);
          }
        });
      });

      // เช็คอัปเดตเวอร์ชันใหม่เมื่อสลับแอปกลับมาจาก Messenger (จำกัดความถี่ทุก 5 นาที)
      let lastCheckMs = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (
          document.visibilityState === 'visible' &&
          navigator.onLine &&
          Date.now() - lastCheckMs > 300_000
        ) {
          lastCheckMs = Date.now();
          reg.update().catch(() => {});
        }
      });

      return reg;
    } catch (err) {
      console.error('Service Worker registration failed:', err);
      swRegistrationPromise = null;
      return null;
    }
  })();

  return swRegistrationPromise;
}

export function getNotificationPermission(): NotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'denied';
  return Notification.permission;
}

export async function subscribeToPush(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return null;

    const reg = await navigator.serviceWorker.ready;
    let subscription = await reg.pushManager.getSubscription();
    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
    }

    await fetch('/api/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(subscription),
    });

    return subscription;
  } catch (err) {
    console.error('Push subscription failed:', err);
    return null;
  }
}

export async function unsubscribeFromPush(): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    const subscription = await reg.pushManager.getSubscription();
    if (!subscription) return false;

    const endpoint = subscription.endpoint;
    await subscription.unsubscribe();
    await fetch('/api/subscribe', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint }),
    });
    return true;
  } catch (err) {
    console.error('Unsubscribe failed:', err);
    return false;
  }
}

export async function sendTestNotification(title: string, body: string): Promise<void> {
  if (getNotificationPermission() !== 'granted') return;
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification(title, {
    body,
    icon: '/icon.png',
    badge: '/icon.png',
    vibrate: [200, 100, 200],
  } as NotificationOptions);
}
