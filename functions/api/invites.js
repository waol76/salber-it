// Cloudflare Pages Function: /api/invites
// Admin-only endpoints to view family members, create invite links (+ optional email via Resend), and revoke access.

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

function requireAdmin(context) {
  const user = context.data?.user;
  if (!user || user.role !== 'admin') return null;
  return user;
}

export async function onRequestGet(context) {
  const admin = requireAdmin(context);
  if (!admin) return json({ error: 'Admin access required' }, 403);
  const { DB } = context.env;
  if (!DB) return json({ error: 'DB binding not configured' }, 503);

  const users = await DB.prepare('SELECT email, name, role, avatar, joined_at FROM allowed_users ORDER BY joined_at ASC').all();
  const invites = await DB.prepare('SELECT token, email, name, role, invited_by, created_at, accepted_at, revoked FROM invites WHERE revoked = 0 ORDER BY created_at DESC').all();

  return json({
    members: users.results || [],
    invites: invites.results || [],
  });
}

export async function onRequestPost(context) {
  const admin = requireAdmin(context);
  if (!admin) return json({ error: 'Admin access required' }, 403);
  const { env, request } = context;
  if (!env.DB) return json({ error: 'DB binding not configured' }, 503);

  const body = await request.json().catch(() => ({}));
  const email = String(body.email || '').trim().toLowerCase();
  const name = String(body.name || '').trim();
  const role = body.role === 'admin' ? 'admin' : 'member';
  const sendEmail = Boolean(body.sendEmail);

  if (!email || !email.includes('@') || !name) {
    return json({ error: 'Valid name and Google email are required' }, 400);
  }

  const rand = crypto.getRandomValues(new Uint8Array(18));
  const token = Array.from(rand, b => b.toString(16).padStart(2, '0')).join('');

  await env.DB.prepare(
    'INSERT INTO invites (token, email, name, role, invited_by) VALUES (?, ?, ?, ?, ?)'
  ).bind(token, email, name, role, admin.name || admin.email).run();

  const origin = new URL(request.url).origin;
  const inviteUrl = `${origin}/login/?invite=${token}`;

  let emailed = false;
  if (sendEmail && env.RESEND_API_KEY) {
    const from = env.INVITE_FROM_EMAIL || 'Salber Family <invites@salber.it>';
    const mailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: `${admin.name || 'Salvo'} invited you to Salber Travel House`,
        html: `<div style="font-family:Georgia,serif;max-width:520px;margin:24px auto;color:#171614;line-height:1.6">
          <p style="font-family:monospace;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#B8824A">SALBER · FAMILY ARCHIVE &amp; PLANNER</p>
          <h2 style="font-weight:500;font-size:28px;margin:8px 0 14px">Hi ${name}, you're invited!</h2>
          <p>${admin.name || 'Salvo'} invited you to view our private family travel journals and vote on upcoming trips together.</p>
          <p style="margin:24px 0"><a href="${inviteUrl}" style="display:inline-block;padding:12px 22px;background:#171614;color:#FAF7F2;text-decoration:none;border-radius:999px;font-family:monospace;font-size:12px;letter-spacing:1px;text-transform:uppercase">Sign in with Google →</a></p>
          <p style="font-size:13px;color:#655F56">Sign in using your Google account (${email}).</p>
        </div>`,
      }),
    }).catch(() => null);
    emailed = Boolean(mailRes && mailRes.ok);
  }

  return json({ ok: true, token, inviteUrl, emailed, invite: { token, email, name, role, invited_by: admin.name } }, 201);
}

export async function onRequestDelete(context) {
  const admin = requireAdmin(context);
  if (!admin) return json({ error: 'Admin access required' }, 403);
  const { DB } = context.env;
  if (!DB) return json({ error: 'DB binding not configured' }, 503);

  const body = await context.request.json().catch(() => ({}));
  if (body.token) {
    await DB.prepare('UPDATE invites SET revoked = 1 WHERE token = ?').bind(body.token).run();
  }
  if (body.email && body.email.toLowerCase() !== admin.email.toLowerCase()) {
    await DB.prepare('DELETE FROM allowed_users WHERE lower(email) = ?').bind(body.email.toLowerCase()).run();
  }
  return json({ ok: true });
}
