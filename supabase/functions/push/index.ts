// Stundenliste: Edge Function „push“ – verschickt die Push-Benachrichtigungen aus der Warteschlange.
//
// Einrichten (einmalig, im Supabase-Dashboard):
//   Edge Functions → „Deploy a new function“ → „Via Editor“ → Name: push → diesen Inhalt einfügen → „Deploy“.
//   Danach bei der Funktion unter „Details“ / „Settings“ „Verify JWT“ (bzw. „Enforce JWT verification“) AUSschalten.
//   Die Datenbank ruft die Funktion jede Minute auf (pg_cron), wenn etwas zu senden ist.
//
// Die Funktion braucht keine eigenen Geheimnisse: SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY stellt Supabase
// automatisch bereit. Die Schlüssel für Web Push (VAPID) erzeugt sie beim ersten Aufruf selbst und legt sie in der
// Datenbank ab. Wer die Funktion von außen aufruft, kann nur bewirken, dass bereits wartende Nachrichten gesendet werden.
//
// Nur Web-Standards (fetch, WebCrypto), keine Bibliotheken: Web Push nach RFC 8291 (aes128gcm) und RFC 8292 (VAPID).

const SB_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SB_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
// Kontakt für die Push-Dienste (Pflichtangabe in VAPID). Keine private Adresse nötig.
const CONTACT = 'https://ninostursa.github.io/stundenliste/';

const enc = new TextEncoder();

function b64u(buf: ArrayBuffer | Uint8Array): string {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64u(s: string): Uint8Array {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

async function rpc(name: string, args: unknown) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(`${name}: ${r.status} ${await r.text()}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

// ---------------------------------------------------------------- VAPID (RFC 8292)
async function makeVapid() {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
  const pub = b64u(await crypto.subtle.exportKey('raw', kp.publicKey));
  const priv = await crypto.subtle.exportKey('jwk', kp.privateKey);
  return { pub, priv };
}
async function vapidHeader(endpoint: string, pub: string, privJwk: JsonWebKey): Promise<string> {
  const key = await crypto.subtle.importKey('jwk', privJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u(enc.encode(JSON.stringify({
    aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: CONTACT,
  })));
  // WebCrypto liefert die Signatur schon im JOSE-Format (r || s, 64 Byte)
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${head}.${claims}`));
  return `vapid t=${head}.${claims}.${b64u(sig)}, k=${pub}`;
}

// ---------------------------------------------------------------- Verschlüsselung (RFC 8291, aes128gcm)
async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, bytes: number): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bytes * 8));
}
async function encrypt(p256dh: string, authSecret: string, plaintext: Uint8Array): Promise<Uint8Array> {
  const uaPub = unb64u(p256dh), auth = unb64u(authSecret);
  const ua = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const as = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: ua }, as.privateKey, 256));
  const ikm = await hkdf(auth, shared, concat(enc.encode('WebPush: info\0'), uaPub, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  // ein einziger Datensatz: Inhalt + Trennbyte 0x02
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(plaintext, new Uint8Array([2]))));
  const header = new Uint8Array(16 + 4 + 1 + asPub.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = asPub.length;
  header.set(asPub, 21);
  return concat(header, ct);
}

type Item = { id: number; endpoint: string; p256dh: string; auth: string; payload: unknown };

async function sendOne(it: Item, pub: string, priv: JsonWebKey): Promise<number> {
  try {
    const body = await encrypt(it.p256dh, it.auth, enc.encode(JSON.stringify(it.payload)));
    const r = await fetch(it.endpoint, {
      method: 'POST',
      headers: {
        Authorization: await vapidHeader(it.endpoint, pub, priv),
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: '86400',
        Urgency: 'normal',
      },
      body,
    });
    await r.body?.cancel();
    return r.status;
  } catch (e) {
    console.error('push failed', it.id, String(e));
    return 0;
  }
}

export async function run() {
  const data = await rpc('push_claim', { p_limit: 200 });
  if (!data.vapid_public) {
    // erster Aufruf: Schlüssel erzeugen (gilt ein gleichzeitig gespeicherter, wird der verwendet)
    const v = await makeVapid();
    const k = await rpc('push_set_vapid', { p_public: v.pub, p_private: v.priv });
    data.vapid_public = k.vapid_public;
    data.vapid_private = k.vapid_private;
  }
  const items: Item[] = data.items ?? [];
  const results: { id: number; status: number }[] = [];
  for (let i = 0; i < items.length; i += 10) {
    const batch = items.slice(i, i + 10);
    const st = await Promise.all(batch.map((it) => sendOne(it, data.vapid_public, data.vapid_private)));
    batch.forEach((it, k) => results.push({ id: it.id, status: st[k] }));
  }
  if (results.length) await rpc('push_result', { p_results: results });
  return { sent: results.filter((r) => r.status >= 200 && r.status < 300).length, total: results.length };
}

Deno.serve(async () => {
  try {
    return Response.json(await run());
  } catch (e) {
    console.error(String(e));
    return Response.json({ error: String(e) }, { status: 500 });
  }
});
