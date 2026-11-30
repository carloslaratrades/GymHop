// GymHop rest alerts: schedules one Web Push notification per phone when rest ends.
// Each phone gets its own Durable Object, which holds its push subscription and an alarm.
const ALLOWED_ORIGIN = 'https://carloslaratrades.github.io';
const SUBJECT = 'https://carloslaratrades.github.io/GymHop/';
const te = new TextEncoder();
const b64u = (buf) => { let s = ''; new Uint8Array(buf).forEach((b) => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };

function cors(resp) {
  const r = new Response(resp.body, resp);
  r.headers.set('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
  r.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  r.headers.set('Access-Control-Allow-Headers', 'content-type');
  return r;
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return cors(new Response(null, { status: 204 }));
    const url = new URL(req.url);
    if (url.pathname === '/vapid') {
      const keys = env.TIMER.get(env.TIMER.idFromName('__keys__'));
      return cors(await keys.fetch('https://do/public-key'));
    }
    if (req.method === 'POST' && (url.pathname === '/schedule' || url.pathname === '/cancel')) {
      let body; try { body = await req.json(); } catch (e) { return cors(new Response('Bad JSON', { status: 400 })); }
      const endpoint = (body.sub && body.sub.endpoint) || body.endpoint;
      if (typeof endpoint !== 'string' || !/^https:\/\//.test(endpoint) || endpoint.length > 1000) return cors(new Response('Bad subscription', { status: 400 }));
      const stub = env.TIMER.get(env.TIMER.idFromName('sub:' + endpoint));
      return cors(await stub.fetch('https://do' + url.pathname, { method: 'POST', body: JSON.stringify(body) }));
    }
    return cors(new Response('GymHop rest alerts are running.', { status: 200 }));
  }
};

export class Timer {
  constructor(state, env) { this.state = state; this.env = env; }

  async fetch(req) {
    const path = new URL(req.url).pathname;
    if (path === '/public-key') return Response.json({ publicKey: (await this.keys()).pub });
    if (path === '/private-key') return Response.json(await this.keys());
    const body = await req.json();
    if (path === '/schedule') {
      const now = Date.now();
      const at = Math.min(Math.max(Number(body.at) || 0, now + 1000), now + 60 * 60 * 1000);
      await this.state.storage.put('sub', body.sub);
      await this.state.storage.put('title', String(body.title || 'Rest is over').slice(0, 80));
      await this.state.storage.setAlarm(at);
      return Response.json({ ok: true, at });
    }
    if (path === '/cancel') { await this.state.storage.deleteAlarm(); return Response.json({ ok: true }); }
    return new Response('Not found', { status: 404 });
  }

  // Only the special "__keys__" object creates and stores the VAPID key pair.
  async keys() {
    let k = await this.state.storage.get('vapid');
    if (!k) {
      const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      k = { jwk: await crypto.subtle.exportKey('jwk', pair.privateKey), pub: b64u(await crypto.subtle.exportKey('raw', pair.publicKey)) };
      await this.state.storage.put('vapid', k);
    }
    return k;
  }

  async alarm() {
    const sub = await this.state.storage.get('sub');
    if (!sub || !sub.endpoint) return;
    const keysStub = this.env.TIMER.get(this.env.TIMER.idFromName('__keys__'));
    const k = await (await keysStub.fetch('https://do/private-key')).json();
    const status = await sendPush(sub.endpoint, k);
    if (status === 404 || status === 410) await this.state.storage.deleteAll(); // phone unsubscribed
  }
}

async function sendPush(endpoint, k) {
  const enc = (o) => b64u(te.encode(JSON.stringify(o)));
  const unsigned = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SUBJECT });
  const key = await crypto.subtle.importKey('jwk', k.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(unsigned));
  const res = await fetch(endpoint, { method: 'POST', headers: { TTL: '120', Urgency: 'high', Authorization: `vapid t=${unsigned}.${b64u(sig)}, k=${k.pub}`, 'Content-Length': '0' } });
  return res.status;
}
