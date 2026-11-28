// Cloudflare Pages Middleware — verifies HMAC-SHA256 session cookie on all protected routes.
// Public allowlist: /login/, /api/auth, /robots.txt, /assets/

const PUBLIC_PREFIXES = ['/login', '/api/auth', '/robots.txt', '/assets/', '/favicon'];

async function verifySessionCookie(cookieHeader, secret) {
  if (!cookieHeader || !secret) return null;
  const match = cookieHeader.match(/(?:^|;\s*)salber_session=([^;]+)/);
  if (!match) return null;
  const raw = decodeURIComponent(match[1]);
  const [payloadB64, sigB64] = raw.split('.');
  if (!payloadB64 || !sigB64) return null;

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );

  const sigBytes = Uint8Array.from(atob(sigB64.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const ok = await crypto.subtle.verify('HMAC', key, sigBytes, enc.encode(payloadB64));
  if (!ok) return null;

  try {
    const json = atob(payloadB64.replace(/-/g, '+').replace(/_/g, '/'));
    const data = JSON.parse(json);
    if (data.exp && Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const path = url.pathname;

  // Allow public auth & static assets
  if (PUBLIC_PREFIXES.some(p => path === p || path.startsWith(p))) {
    return next();
  }

  // If SESSION_SECRET is not configured yet (e.g., initial preview deploy), pass through cleanly
  if (!env.SESSION_SECRET) {
    return next();
  }

  const user = await verifySessionCookie(request.headers.get('Cookie'), env.SESSION_SECRET);
  if (!user) {
    if (path.startsWith('/api/')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const nextTarget = encodeURIComponent(path + url.search);
    return Response.redirect(`${url.origin}/login/?next=${nextTarget}`, 302);
  }

  context.data.user = user;
  return next();
}
