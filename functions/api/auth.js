// Cloudflare Pages Function: /api/auth
// GET    -> returns current session user + public Google Client ID + invite info (?invite=...)
// POST   -> verifies Google ID token (GIS credential), checks D1 allowlist or invite token, sets HttpOnly cookie
// DELETE -> clears session cookie

function b64url(bytes) {
  const bin = typeof bytes === 'string' ? bytes : String.fromCharCode(...new Uint8Array(bytes));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function signSession(payload, secret) {
  const enc = new TextEncoder();
  const payloadB64 = b64url(JSON.stringify(payload));
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payloadB64));
  return `${payloadB64}.${b64url(sig)}`;
}

async function readSession(request, secret) {
  const cookie = request.headers.get('Cookie') || '';
  const match = cookie.match(/(?:^|;\s*)salber_session=([^;]+)/);
  if (!match || !secret) return null;
  const [payloadB64, sigB64] = decodeURIComponent(match[1]).split('.');
  if (!payloadB64 || !sigB64) return null;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const sigBytes = Uint8Array.from(atob(sigB64.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const ok = await crypto.subtle.verify('HMAC', key, sigBytes, enc.encode(payloadB64));
  if (!ok) return null;
  const data = JSON.parse(atob(payloadB64.replace(/-/g, '+').replace(/_/g, '/')));
  if (data.exp && Date.now() > data.exp) return null;
  return data;
}

const json = (data, status = 200, extraHeaders = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extraHeaders },
  });

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const inviteToken = url.searchParams.get('invite');
  const user = await readSession(request, env.SESSION_SECRET);

  let invite = null;
  if (inviteToken && env.DB) {
    const row = await env.DB.prepare(
      'SELECT name, email, role, invited_by, accepted_at, revoked FROM invites WHERE token = ?'
    ).bind(inviteToken).first();
    if (row && !row.revoked) {
      invite = { name: row.name, email: row.email, invitedBy: row.invited_by, accepted: Boolean(row.accepted_at) };
    }
  }

  return json({
    authenticated: Boolean(user),
    user,
    googleClientId: env.GOOGLE_CLIENT_ID || '',
    invite,
  });
}

export async function onRequestPost({ request, env }) {
  if (!env.GOOGLE_CLIENT_ID || !env.SESSION_SECRET || !env.DB) {
    return json({ error: 'Server auth is not configured yet (set GOOGLE_CLIENT_ID, SESSION_SECRET, and DB binding).' }, 503);
  }

  const body = await request.json().catch(() => ({}));
  const { credential, inviteToken } = body;
  if (!credential) return json({ error: 'Missing Google credential' }, 400);

  // Verify Google ID Token via Google tokeninfo endpoint
  const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
  if (!verifyRes.ok) return json({ error: 'Invalid Google sign-in token' }, 401);
  const info = await verifyRes.json();

  if (info.aud !== env.GOOGLE_CLIENT_ID || info.email_verified !== 'true') {
    return json({ error: 'Google token audience or email verification failed' }, 401);
  }

  const email = String(info.email || '').trim().toLowerCase();
  const displayName = info.given_name || info.name || email.split('@')[0];
  const avatar = info.picture || '';
  const adminEmail = String(env.ADMIN_EMAIL || 'waol76@gmail.com').trim().toLowerCase();

  // Ensure initial admin exists
  if (email === adminEmail) {
    await env.DB.prepare(
      'INSERT OR IGNORE INTO allowed_users (email, name, role, avatar, invited_by) VALUES (?, ?, ?, ?, ?)'
    ).bind(email, displayName, 'admin', avatar, 'system').run();
  }

  let member = await env.DB.prepare('SELECT email, name, role, avatar FROM allowed_users WHERE lower(email) = ?').bind(email).first();

  // If not yet in allowed_users, check invite token (or open pending invite for this email)
  if (!member) {
    const inv = inviteToken
      ? await env.DB.prepare('SELECT token, email, name, role, invited_by, revoked FROM invites WHERE token = ?').bind(inviteToken).first()
      : await env.DB.prepare('SELECT token, email, name, role, invited_by, revoked FROM invites WHERE lower(email) = ? AND revoked = 0 ORDER BY created_at DESC LIMIT 1').bind(email).first();

    if (inv && !inv.revoked && inv.email.trim().toLowerCase() === email) {
      await env.DB.prepare(
        'INSERT OR REPLACE INTO allowed_users (email, name, role, avatar, invited_by) VALUES (?, ?, ?, ?, ?)'
      ).bind(email, inv.name || displayName, inv.role || 'member', avatar, inv.invited_by).run();
      await env.DB.prepare("UPDATE invites SET accepted_at = datetime('now') WHERE token = ?").bind(inv.token).run();
      member = { email, name: inv.name || displayName, role: inv.role || 'member', avatar };
    }
  } else if (avatar && avatar !== member.avatar) {
    await env.DB.prepare('UPDATE allowed_users SET avatar = ? WHERE email = ?').bind(avatar, email).run();
    member.avatar = avatar;
  }

  if (!member) {
    return json({ error: 'This Google account is not on the family invite list yet. Ask Salvo to send you an invite!' }, 403);
  }

  const sessionPayload = {
    email: member.email,
    name: member.name,
    role: member.role,
    avatar: member.avatar || avatar,
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000, // 30 days
  };

  const token = await signSession(sessionPayload, env.SESSION_SECRET);
  const cookie = `salber_session=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${30 * 86400}`;

  return json({ authenticated: true, user: sessionPayload }, 200, { 'Set-Cookie': cookie });
}

export async function onRequestDelete() {
  return json(
    { ok: true },
    200,
    { 'Set-Cookie': 'salber_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' }
  );
}
