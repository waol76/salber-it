// Cloudflare Pages Function: /api/planner
// Shared family state for votes, ideas, comments, checklist, and trip status (backed by Cloudflare D1).

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: 'DB binding not configured' }, 503);
  const url = new URL(request.url);
  const tripId = url.searchParams.get('trip') || 'summer-2027';

  const [votes, ideas, comments, checklist, meta] = await Promise.all([
    env.DB.prepare('SELECT option_id, user_email, user_name, rank, updated_at FROM planner_votes WHERE trip_id = ?').bind(tripId).all(),
    env.DB.prepare('SELECT id, option_id, category, title, note, url, author_email, author_name, upvotes_json, created_at FROM planner_ideas WHERE trip_id = ? ORDER BY created_at DESC').bind(tripId).all(),
    env.DB.prepare('SELECT id, option_id, author_email, author_name, body, created_at FROM planner_comments WHERE trip_id = ? ORDER BY created_at DESC').bind(tripId).all(),
    env.DB.prepare('SELECT id, label_it, label_en, done, updated_by FROM planner_checklist WHERE trip_id = ? ORDER BY id ASC').bind(tripId).all(),
    env.DB.prepare('SELECT status, winner_option_id, stops_json FROM planner_meta WHERE trip_id = ?').bind(tripId).first(),
  ]);

  let stops = null;
  try { stops = meta?.stops_json ? JSON.parse(meta.stops_json) : null; } catch {}

  return json({
    tripId,
    meta: meta ? { status: meta.status, winner_option_id: meta.winner_option_id } : { status: 'voting', winner_option_id: null },
    stops,
    votes: votes.results || [],
    ideas: (ideas.results || []).map(row => ({ ...row, upvotes: JSON.parse(row.upvotes_json || '[]') })),
    comments: comments.results || [],
    checklist: checklist.results || [],
  });
}

export async function onRequestPost({ request, env, data }) {
  if (!env.DB) return json({ error: 'DB binding not configured' }, 503);
  const user = data?.user;
  if (!user) return json({ error: 'Unauthorized' }, 401);

  const body = await request.json().catch(() => ({}));
  const tripId = String(body.tripId || 'summer-2027');
  const action = body.action;

  if (action === 'vote') {
    const { optionId, rank } = body;
    if (!optionId) return json({ error: 'Missing optionId' }, 400);
    if (!rank) {
      await env.DB.prepare('DELETE FROM planner_votes WHERE trip_id = ? AND option_id = ? AND user_email = ?')
        .bind(tripId, optionId, user.email).run();
    } else {
      // Only one 'top' pick per user per trip
      if (rank === 'top') {
        await env.DB.prepare("UPDATE planner_votes SET rank = 'like' WHERE trip_id = ? AND user_email = ? AND rank = 'top'")
          .bind(tripId, user.email).run();
      }
      await env.DB.prepare(
        "INSERT OR REPLACE INTO planner_votes (trip_id, option_id, user_email, user_name, rank, updated_at) VALUES (?, ?, ?, ?, ?, datetime('now'))"
      ).bind(tripId, optionId, user.email, user.name, rank).run();
    }
    return json({ ok: true });
  }

  if (action === 'addIdea') {
    const title = String(body.title || '').trim();
    if (!title) return json({ error: 'Idea title required' }, 400);
    const id = 'idea_' + crypto.randomUUID().slice(0, 8);
    await env.DB.prepare(
      'INSERT INTO planner_ideas (id, trip_id, option_id, category, title, note, url, author_email, author_name, upvotes_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(
      id, tripId, String(body.optionId || 'general'), String(body.category || 'experience'),
      title, String(body.note || '').trim(), String(body.url || '').trim(),
      user.email, user.name, JSON.stringify([user.email])
    ).run();
    return json({ ok: true, id }, 201);
  }

  if (action === 'upvoteIdea') {
    const row = await env.DB.prepare('SELECT upvotes_json FROM planner_ideas WHERE id = ?').bind(body.id).first();
    if (!row) return json({ error: 'Not found' }, 404);
    const set = new Set(JSON.parse(row.upvotes_json || '[]'));
    if (set.has(user.email)) set.delete(user.email);
    else set.add(user.email);
    await env.DB.prepare('UPDATE planner_ideas SET upvotes_json = ? WHERE id = ?').bind(JSON.stringify([...set]), body.id).run();
    return json({ ok: true, upvotes: [...set] });
  }

  if (action === 'deleteIdea') {
    const row = await env.DB.prepare('SELECT author_email FROM planner_ideas WHERE id = ?').bind(body.id).first();
    if (!row) return json({ error: 'Not found' }, 404);
    if (row.author_email !== user.email && user.role !== 'admin') return json({ error: 'Forbidden' }, 403);
    await env.DB.prepare('DELETE FROM planner_ideas WHERE id = ?').bind(body.id).run();
    return json({ ok: true });
  }

  if (action === 'addComment') {
    const text = String(body.body || '').trim();
    if (!text) return json({ error: 'Comment text required' }, 400);
    const id = 'cmt_' + crypto.randomUUID().slice(0, 8);
    await env.DB.prepare(
      'INSERT INTO planner_comments (id, trip_id, option_id, author_email, author_name, body) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(id, tripId, String(body.optionId || 'general'), user.email, user.name, text).run();
    return json({ ok: true, id }, 201);
  }

  if (action === 'toggleCheck') {
    await env.DB.prepare(
      "INSERT OR REPLACE INTO planner_checklist (id, trip_id, label_it, label_en, done, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, datetime('now'))"
    ).bind(body.id, tripId, String(body.labelIt || ''), String(body.labelEn || ''), body.done ? 1 : 0, user.name).run();
    return json({ ok: true });
  }

  if (action === 'setDecision') {
    if (user.role !== 'admin') return json({ error: 'Admin only' }, 403);
    const existing = await env.DB.prepare('SELECT stops_json FROM planner_meta WHERE trip_id = ?').bind(tripId).first();
    await env.DB.prepare(
      "INSERT OR REPLACE INTO planner_meta (trip_id, status, winner_option_id, stops_json, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, datetime('now'))"
    ).bind(tripId, body.winnerOptionId ? 'confirmed' : 'voting', body.winnerOptionId || null, existing?.stops_json || null, user.name).run();
    return json({ ok: true });
  }

  if (action === 'saveStops') {
    if (!Array.isArray(body.stops)) return json({ error: 'stops array required' }, 400);
    const existing = await env.DB.prepare('SELECT status, winner_option_id FROM planner_meta WHERE trip_id = ?').bind(tripId).first();
    await env.DB.prepare(
      "INSERT OR REPLACE INTO planner_meta (trip_id, status, winner_option_id, stops_json, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, datetime('now'))"
    ).bind(
      tripId,
      existing?.status || 'confirmed',
      existing?.winner_option_id || tripId,
      JSON.stringify(body.stops),
      user.name
    ).run();
    return json({ ok: true });
  }

  return json({ error: 'Unknown action' }, 400);
}
