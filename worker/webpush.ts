// ============================================================
// ANARA Web Push Engine (VAPID ES256 + RFC 8291 aes128gcm)
// Zero external dependencies — Pure Web Crypto API for Cloudflare Workers
// Works natively with Android Chrome (FCM) & iOS 16.4+ Safari PWA (APNs)
// ============================================================

export interface PushSubscriptionRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  orderNumber?: string;
}

function b64UrlEncode(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64UrlDecode(str: string): Uint8Array {
  const pad = '='.repeat((4 - (str.length % 4)) % 4);
  const b64 = (str + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((s, a) => s + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

async function hmacSha256(keyBytes: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', keyBytes as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, data as BufferSource);
  return new Uint8Array(sig);
}

async function hkdfExtractAndExpand(
  salt: Uint8Array,
  ikm: Uint8Array,
  info: Uint8Array,
  length: number
): Promise<Uint8Array> {
  const prk = await hmacSha256(salt.length ? salt : new Uint8Array(32), ikm);
  const t1 = await hmacSha256(prk, concatBytes(info, new Uint8Array([1])));
  return t1.slice(0, length);
}

async function createVapidJwt(audience: string, subject: string, privateJwk: JsonWebKey): Promise<string> {
  const header = b64UrlEncode(new TextEncoder().encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const payload = b64UrlEncode(new TextEncoder().encode(JSON.stringify({ aud: audience, exp, sub: subject })));
  const unsigned = `${header}.${payload}`;

  const key = await crypto.subtle.importKey(
    'jwk',
    privateJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    new TextEncoder().encode(unsigned)
  );
  return `${unsigned}.${b64UrlEncode(new Uint8Array(sigBuf))}`;
}

/**
 * Encrypts Web Push payload according to RFC 8291 (aes128gcm content encoding)
 */
async function encryptPayloadAes128Gcm(
  plaintextBytes: Uint8Array,
  clientPublicKeyB64: string,
  clientAuthB64: string
): Promise<Uint8Array> {
  const uaPublicBytes = b64UrlDecode(clientPublicKeyB64);
  const authSecret = b64UrlDecode(clientAuthB64);

  // Generate ephemeral server ECDH P-256 keypair
  const serverKeys = (await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  )) as CryptoKeyPair;

  const asPublicBytes = new Uint8Array(await crypto.subtle.exportKey('raw', serverKeys.publicKey));

  const uaPublicKey = await crypto.subtle.importKey(
    'raw',
    uaPublicBytes as BufferSource,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: uaPublicKey }, serverKeys.privateKey, 256)
  );

  // IKM = HKDF(salt=authSecret, ikm=ecdhSecret, info="WebPush: info\0" || ua_pub || as_pub, 32)
  const keyInfo = concatBytes(new TextEncoder().encode('WebPush: info\0'), uaPublicBytes, asPublicBytes);
  const ikm = await hkdfExtractAndExpand(authSecret, ecdhSecret, keyInfo, 32);

  // Random 16-byte salt
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);

  // CEK (16 bytes) & Nonce (12 bytes)
  const cek = await hkdfExtractAndExpand(salt, ikm, new TextEncoder().encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdfExtractAndExpand(salt, ikm, new TextEncoder().encode('Content-Encoding: nonce\0'), 12);

  // Pad plaintext with 0x02 delimiter byte (final record)
  const padded = concatBytes(plaintextBytes, new Uint8Array([2]));

  const aesKey = await crypto.subtle.importKey('raw', cek as BufferSource, { name: 'AES-GCM' }, false, ['encrypt']);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce as BufferSource, tagLength: 128 }, aesKey, padded as BufferSource)
  );

  // RFC 8188 Header: salt (16) || rs (4, big-endian 4096) || idlen (1 = 65) || keyid (65 bytes uncompressed P-256)
  const rs = new Uint8Array([0x00, 0x00, 0x10, 0x00]); // 4096
  const idlen = new Uint8Array([asPublicBytes.length]);
  return concatBytes(salt, rs, idlen, asPublicBytes, ciphertext);
}

export async function sendWebPush(
  sub: PushSubscriptionRow,
  payload: PushPayload,
  vapidPublicKey: string,
  vapidPrivateJwkJson: string
): Promise<{ ok: boolean; status: number; gone?: boolean; error?: string }> {
  try {
    const privateJwk = JSON.parse(vapidPrivateJwkJson) as JsonWebKey;
    const endpointUrl = new URL(sub.endpoint);
    const audience = `${endpointUrl.protocol}//${endpointUrl.host}`;
    const jwt = await createVapidJwt(audience, 'mailto:notifikasi@anara.id', privateJwk);

    const plaintext = new TextEncoder().encode(JSON.stringify(payload));
    const encrypted = await encryptPayloadAes128Gcm(plaintext, sub.p256dh, sub.auth);

    const res = await fetch(sub.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `vapid t=${jwt}, k=${vapidPublicKey}`,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: '86400',
        Urgency: 'high',
      },
      body: encrypted as unknown as BodyInit,
    });

    if (res.status === 404 || res.status === 410) {
      return { ok: false, status: res.status, gone: true };
    }
    if (!res.ok) {
      return { ok: false, status: res.status, error: await res.text().catch(() => '') };
    }
    return { ok: true, status: res.status };
  } catch (err) {
    return { ok: false, status: 0, error: String(err) };
  }
}
