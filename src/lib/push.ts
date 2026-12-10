import { api } from './api';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function getPushEnvironmentInfo() {
  const isIos = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true);
  const supported =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;
  const permission = typeof Notification !== 'undefined' ? Notification.permission : 'default';

  return { isIos, isStandalone, supported, permission };
}

export async function enableBackgroundPushNotifications(): Promise<{ ok: boolean; activeDevices?: number; message: string }> {
  const env = getPushEnvironmentInfo();

  if (env.isIos && !env.isStandalone) {
    return {
      ok: false,
      message:
        'Khusus iPhone/iPad (iOS): pasang dulu aplikasi ke Layar Utama (ketuk ikon Bagikan → Tambah ke Layar Utama), buka dari ikon ANARA, lalu ketuk Aktifkan Notifikasi HP.',
    };
  }

  if (!env.supported) {
    return {
      ok: false,
      message: 'Browser ini belum mendukung Web Push Notification. Gunakan Chrome Android, Safari iOS PWA, atau Edge/Chrome Desktop.',
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      ok: false,
      message: 'Izin notifikasi belum diberikan. Aktifkan izin notifikasi di pengaturan browser HP Anda.',
    };
  }

  const reg = await navigator.serviceWorker.ready;
  const keyRes = await api.getPushPublicKey();
  if (!keyRes.publicKey) {
    return { ok: false, message: 'Kunci VAPID server belum dikonfigurasi.' };
  }

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(keyRes.publicKey) as unknown as BufferSource,
    });
  }

  const subJson = sub.toJSON();
  if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) {
    return { ok: false, message: 'Gagal membaca kunci langganan perangkat.' };
  }

  const deviceInfo = `${env.isIos ? 'iOS PWA' : /Android/i.test(navigator.userAgent) ? 'Android' : 'Desktop'} · ${
    navigator.userAgent.slice(0, 60)
  }`;

  const saved = await api.subscribePush({
    endpoint: subJson.endpoint,
    keys: {
      p256dh: subJson.keys.p256dh,
      auth: subJson.keys.auth,
    },
    device_info: deviceInfo,
  });

  return {
    ok: true,
    activeDevices: saved.activeDevices,
    message:
      'Notifikasi HP aktif! Anda akan langsung menerima notifikasi order baru walaupun browser ditutup atau layar HP mati.',
  };
}
