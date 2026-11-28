/* Shared Family Auth, Invite Drawer, and Planner Data Client
   Uses Cloudflare Pages Functions (/api/*) when deployed on Cloudflare + D1,
   and falls back cleanly to localStorage in static/local preview mode. */

(function () {
  const LS_USER = 'salber-preview-user';
  const LS_INVITES = 'salber-preview-invites';
  const LS_MEMBERS = 'salber-preview-members';
  const LS_PLANNER = 'salber-preview-planner-v4';

  const DEFAULT_MEMBERS = [
    { email: 'waol76@gmail.com', name: 'Salvo', role: 'admin', joined_at: '2026-11-28' },
  ];

  const DEFAULT_PLANNER = {
    'japan-2027': {
      meta: { status: 'confirmed', winner_option_id: 'japan-2027' },
      votes: [
        { option_id: 'mod-fuji', user_email: 'waol76@gmail.com', user_name: 'Salvo', rank: 'top' },
        { option_id: 'mod-machiya', user_email: 'waol76@gmail.com', user_name: 'Salvo', rank: 'like' },
        { option_id: 'mod-hiroshima', user_email: 'waol76@gmail.com', user_name: 'Salvo', rank: 'like' }
      ],
      ideas: [
        {
          id: 'jp_seed1', option_id: 'tokyo', category: 'food',
          title: 'Ramen alley & izakaya evening in Shinjuku Omoide Yokocho',
          note: 'Great first evening after landing at Narita — casual, lively, and easy to split tables for 8.',
          url: '', author_email: 'waol76@gmail.com', author_name: 'Salvo',
          upvotes: ['waol76@gmail.com'], created_at: '2026-11-28'
        },
        {
          id: 'jp_seed2', option_id: 'fuji', category: 'experience',
          title: 'Overnight 8th-station mountain hut & sunrise at Mount Fuji summit',
          note: 'Peak climbing window is late July / early August. Non-climbers can unwind at Lake Kawaguchiko onsen.',
          url: 'https://www.fujisan-climb.jp/en/', author_email: 'waol76@gmail.com', author_name: 'Salvo',
          upvotes: ['waol76@gmail.com'], created_at: '2026-11-28'
        },
        {
          id: 'jp_seed3', option_id: 'kyoto', category: 'stay',
          title: 'Rent a traditional wooden Machiya (or two adjacent) for all 8 in Kyoto',
          note: 'Book early for mid-August Obon week — awesome to have shared living space for the whole extended crew.',
          url: '', author_email: 'waol76@gmail.com', author_name: 'Salvo',
          upvotes: ['waol76@gmail.com'], created_at: '2026-11-28'
        },
        {
          id: 'jp_seed4', option_id: 'takayama', category: 'experience',
          title: 'Cool alpine days in Kamikochi valley + e-bikes through Hida rice fields',
          note: '12–23 °C at 1,500m — the best mid-trip escape from August city humidity.',
          url: '', author_email: 'waol76@gmail.com', author_name: 'Salvo',
          upvotes: ['waol76@gmail.com'], created_at: '2026-11-28'
        }
      ],
      comments: [
        {
          id: 'jp_cmt1', option_id: 'general',
          author_email: 'waol76@gmail.com', author_name: 'Salvo',
          body: 'Refundable flights for all 8 of us are locked in: 23 Jul AGP → NRT, returning 20 Aug KIX → AGP (27 nights in Japan!). Vote on the open choices below and drop everyone’s wish-list spots.',
          created_at: '2026-11-28'
        }
      ],
      checklist: [
        { id: 'jp_chk_1', label_it: 'Voli per 8: 23 Lug AGP→NRT / 20 Ago KIX→AGP (rimborsabili)', label_en: 'Flights for 8: 23 Jul AGP→NRT / 20 Aug KIX→AGP (refundable)', done: 1 },
        { id: 'jp_chk_2', label_it: 'Voli interni NRT→Sapporo (≥4h margine) e Sapporo→Haneda + HiAce/2 auto + Patente Internazionale 1949', label_en: 'Domestic flights NRT→Sapporo (4h+ buffer) & CTS→HND + HiAce/2 cars + 1949 IDP', done: 0 },
        { id: 'jp_chk_3', label_it: 'Prenotare per primi: Kyoto Obon (12–17 ago), Shirakawa-go, Koyasan e Kawayu Onsen per 8', label_en: 'Book earliest for 8: Obon Kyoto (12–17 Aug), Shirakawa-go, Koyasan & Kawayu Onsen', done: 0 },
        { id: 'jp_chk_4', label_it: 'Bloccare rifugio all’8ª stazione del Fuji + pass Yoshida (apertura primaverile)', label_en: 'Reserve Mount Fuji 8th-station hut & Yoshida trail pass (spring opening)', done: 0 },
        { id: 'jp_chk_5', label_it: 'Riservare bus Seichi Junrei (o van privato per 8) Koyasan → Kawayu del 18 ago', label_en: 'Reserve Seichi Junrei bus (or private van for 8) Koyasan → Kawayu on 18 Aug', done: 0 },
        { id: 'jp_chk_6', label_it: 'Posti Shinkansen Obon (30 giorni prima), Takkyubin Kyoto→KIX il 17 ago, eSIM e Suica', label_en: 'Obon Shinkansen seats (30 days out), Kyoto→KIX luggage forwarding on 17 Aug, eSIM & Suica', done: 0 }
      ]
    },
    'future-trips': {
      meta: { status: 'brainstorming', winner_option_id: null },
      votes: [
        { option_id: 'safari', user_email: 'waol76@gmail.com', user_name: 'Salvo', rank: 'top' },
        { option_id: 'peru', user_email: 'waol76@gmail.com', user_name: 'Salvo', rank: 'like' }
      ],
      ideas: [],
      comments: [
        {
          id: 'fut_cmt1', option_id: 'general',
          author_email: 'waol76@gmail.com', author_name: 'Salvo',
          body: 'Japan 2027 is our active plan — use this space to pitch brand-new destinations for our future holidays and vote on where the extended family should head next!',
          created_at: '2026-11-28'
        }
      ],
      checklist: []
    }
  };

  let apiAvailable = null;

  async function probeApi() {
    if (apiAvailable !== null) return apiAvailable;
    try {
      const r = await fetch('/api/auth', { credentials: 'include' });
      const ct = r.headers.get('content-type') || '';
      apiAvailable = r.ok && ct.includes('application/json');
    } catch {
      apiAvailable = false;
    }
    return apiAvailable;
  }

  function getLang() {
    try {
      const q = new URLSearchParams(location.search).get('lang');
      if (q === 'it' || q === 'en') return q;
      const s = localStorage.getItem('salber-lang');
      if (s === 'it' || s === 'en') return s;
    } catch {}
    return 'it';
  }

  function setLang(l) {
    try { localStorage.setItem('salber-lang', l); } catch {}
  }

  function getLocalUser() {
    try {
      const raw = localStorage.getItem(LS_USER);
      if (raw) return JSON.parse(raw);
    } catch {}
    return { email: 'waol76@gmail.com', name: 'Salvo', role: 'admin', avatar: '', preview: true };
  }

  function setLocalUser(u) {
    try { localStorage.setItem(LS_USER, JSON.stringify(u)); } catch {}
  }

  async function getSession() {
    const live = await probeApi();
    if (live) {
      const r = await fetch('/api/auth', { credentials: 'include' });
      const data = await r.json();
      return { live: true, ...data };
    }
    return { live: false, authenticated: true, user: getLocalUser(), googleClientId: '' };
  }

  async function signOut() {
    const live = await probeApi();
    if (live) {
      await fetch('/api/auth', { method: 'DELETE', credentials: 'include' });
    } else {
      try { localStorage.removeItem(LS_USER); } catch {}
    }
    location.href = '/login/';
  }

  /* ---------- Invites API (live D1 or local preview) ---------- */
  async function listInvites() {
    if (await probeApi()) {
      const r = await fetch('/api/invites', { credentials: 'include' });
      if (!r.ok) throw new Error('Could not load invites');
      return r.json();
    }
    const members = JSON.parse(localStorage.getItem(LS_MEMBERS) || 'null') || DEFAULT_MEMBERS;
    const invites = JSON.parse(localStorage.getItem(LS_INVITES) || '[]');
    return { members, invites, preview: true };
  }

  async function createInvite({ name, email, role, sendEmail }) {
    if (await probeApi()) {
      const r = await fetch('/api/invites', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, role, sendEmail }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Invite failed');
      return d;
    }
    const token = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    const invites = JSON.parse(localStorage.getItem(LS_INVITES) || '[]');
    const inv = { token, name, email: email.toLowerCase(), role, invited_by: getLocalUser().name, created_at: new Date().toISOString().slice(0, 10), accepted_at: null };
    invites.unshift(inv);
    localStorage.setItem(LS_INVITES, JSON.stringify(invites));
    return { ok: true, token, inviteUrl: `${location.origin}/login/?invite=${token}`, emailed: false, invite: inv, preview: true };
  }

  async function revokeInvite({ token, email }) {
    if (await probeApi()) {
      await fetch('/api/invites', {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, email }),
      });
      return;
    }
    if (token) {
      const invites = JSON.parse(localStorage.getItem(LS_INVITES) || '[]').filter(i => i.token !== token);
      localStorage.setItem(LS_INVITES, JSON.stringify(invites));
    }
    if (email) {
      const members = (JSON.parse(localStorage.getItem(LS_MEMBERS) || 'null') || DEFAULT_MEMBERS).filter(m => m.email !== email);
      localStorage.setItem(LS_MEMBERS, JSON.stringify(members));
    }
  }

  /* ---------- Planner API (live D1 or local preview) ---------- */
  function readLocalStore() {
    try {
      const raw = localStorage.getItem(LS_PLANNER);
      if (raw) return JSON.parse(raw);
    } catch {}
    return JSON.parse(JSON.stringify(DEFAULT_PLANNER));
  }

  function writeLocalStore(store) {
    try { localStorage.setItem(LS_PLANNER, JSON.stringify(store)); } catch {}
  }

  async function loadPlanner(tripId = 'japan-2027') {
    if (await probeApi()) {
      const r = await fetch(`/api/planner?trip=${encodeURIComponent(tripId)}`, { credentials: 'include' });
      if (r.ok) {
        const d = await r.json();
        if (!d.checklist || !d.checklist.length) d.checklist = DEFAULT_PLANNER[tripId]?.checklist || [];
        return { live: true, ...d };
      }
    }
    const store = readLocalStore();
    if (!store[tripId]) {
      store[tripId] = JSON.parse(JSON.stringify(DEFAULT_PLANNER[tripId] || DEFAULT_PLANNER['japan-2027']));
    }
    return { live: false, tripId, ...store[tripId] };
  }

  async function mutatePlanner(payload) {
    const tripId = payload.tripId || 'japan-2027';
    if (await probeApi()) {
      const r = await fetch('/api/planner', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return r.json();
    }
    const store = readLocalStore();
    const state = store[tripId] || (store[tripId] = JSON.parse(JSON.stringify(DEFAULT_PLANNER[tripId] || DEFAULT_PLANNER['japan-2027'])));
    const user = getLocalUser();

    if (payload.action === 'vote') {
      state.votes = state.votes.filter(v => !(v.option_id === payload.optionId && v.user_email === user.email));
      if (payload.rank === 'top') {
        state.votes.forEach(v => { if (v.user_email === user.email && v.rank === 'top') v.rank = 'like'; });
      }
      if (payload.rank) {
        state.votes.push({ option_id: payload.optionId, user_email: user.email, user_name: user.name, rank: payload.rank });
      }
    } else if (payload.action === 'addIdea') {
      state.ideas.unshift({
        id: 'idea_' + Math.random().toString(36).slice(2, 9),
        option_id: payload.optionId || 'general',
        category: payload.category || 'experience',
        title: payload.title,
        note: payload.note || '',
        url: payload.url || '',
        author_email: user.email,
        author_name: user.name,
        upvotes: [user.email],
        created_at: new Date().toISOString().slice(0, 10),
      });
    } else if (payload.action === 'upvoteIdea') {
      const item = state.ideas.find(i => i.id === payload.id);
      if (item) {
        const s = new Set(item.upvotes || []);
        if (s.has(user.email)) s.delete(user.email); else s.add(user.email);
        item.upvotes = [...s];
      }
    } else if (payload.action === 'deleteIdea') {
      state.ideas = state.ideas.filter(i => i.id !== payload.id);
    } else if (payload.action === 'addComment') {
      state.comments.unshift({
        id: 'cmt_' + Math.random().toString(36).slice(2, 9),
        option_id: payload.optionId || 'general',
        author_email: user.email,
        author_name: user.name,
        body: payload.body,
        created_at: new Date().toISOString().slice(0, 10),
      });
    } else if (payload.action === 'toggleCheck') {
      const row = state.checklist.find(c => c.id === payload.id);
      if (row) row.done = payload.done ? 1 : 0;
    } else if (payload.action === 'setDecision') {
      state.meta = { status: payload.winnerOptionId ? 'confirmed' : 'voting', winner_option_id: payload.winnerOptionId || null };
    } else if (payload.action === 'saveStops') {
      state.stops = Array.isArray(payload.stops) ? payload.stops : null;
    }
    writeLocalStore(store);
    return { ok: true, preview: true };
  }

  /* ---------- Reusable In-App Family Invite Modal ---------- */
  function mountInviteModal() {
    if (document.getElementById('salber-invite-modal')) return;
    const style = document.createElement('style');
    style.textContent = `
      dialog.inv-modal{padding:0;border:0;border-radius:20px;max-width:560px;width:calc(100vw - 32px);background:#FAF7F2;color:#171614;box-shadow:0 30px 90px rgba(10,12,11,.45);font-family:"Plus Jakarta Sans",sans-serif}
      dialog.inv-modal::backdrop{background:rgba(13,15,14,.72);backdrop-filter:blur(8px)}
      .inv-head{display:flex;justify-content:space-between;align-items:flex-start;padding:24px 26px 16px;border-bottom:1px solid rgba(23,22,20,.1)}
      .inv-eyebrow{font-family:"IBM Plex Mono",monospace;font-size:.66rem;letter-spacing:.16em;text-transform:uppercase;color:#B8824A;margin:0 0 6px}
      .inv-head h3{font-family:"Cormorant Garamond",Georgia,serif;font-size:2rem;font-weight:500;margin:0;line-height:1}
      .inv-close{padding:6px 12px;border-radius:999px;border:1px solid rgba(23,22,20,.15);font-family:"IBM Plex Mono",monospace;font-size:.68rem;text-transform:uppercase;cursor:pointer;background:none}
      .inv-body{padding:20px 26px 26px;display:grid;gap:18px;max-height:76vh;overflow-y:auto}
      .inv-form{display:grid;gap:10px;background:#F5F0E8;padding:16px;border-radius:14px;border:1px solid rgba(23,22,20,.08)}
      .inv-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      @media(max-width:520px){.inv-row{grid-template-columns:1fr}}
      .inv-form input,.inv-form select{width:100%;padding:10px 12px;border-radius:8px;border:1px solid rgba(23,22,20,.18);background:#FAF7F2;font:inherit;font-size:.9rem;color:#171614}
      .inv-submit{padding:11px 18px;border-radius:999px;background:#171614;color:#FAF7F2;font-family:"IBM Plex Mono",monospace;font-size:.7rem;letter-spacing:.12em;text-transform:uppercase;cursor:pointer;border:0;justify-self:start}
      .inv-submit:hover{background:#B8824A}
      .inv-result{padding:14px;border-radius:12px;background:#E9F1EC;border:1px solid #B7D4C1;display:grid;gap:10px;font-size:.88rem}
      .inv-linkbox{font-family:"IBM Plex Mono",monospace;font-size:.74rem;padding:8px 10px;background:#fff;border-radius:6px;border:1px solid rgba(23,22,20,.12);word-break:break-all}
      .inv-share-row{display:flex;gap:8px;flex-wrap:wrap}
      .inv-chip{padding:7px 12px;border-radius:999px;border:1px solid rgba(23,22,20,.18);background:#FAF7F2;font-family:"IBM Plex Mono",monospace;font-size:.66rem;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;text-decoration:none;color:#171614}
      .inv-chip:hover{background:#171614;color:#FAF7F2}
      .inv-list{display:grid;gap:8px}
      .inv-list h4{font-family:"IBM Plex Mono",monospace;font-size:.68rem;letter-spacing:.14em;text-transform:uppercase;color:#655F56;margin:4px 0}
      .inv-item{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:10px;border:1px solid rgba(23,22,20,.1);background:#fff;font-size:.86rem}
      .inv-item small{display:block;font-family:"IBM Plex Mono",monospace;font-size:.68rem;color:#655F56}
      .inv-badge{font-family:"IBM Plex Mono",monospace;font-size:.62rem;text-transform:uppercase;padding:3px 8px;border-radius:999px;background:#EDE6DA;color:#655F56}
      .inv-revoke{font-family:"IBM Plex Mono",monospace;font-size:.64rem;color:#A13D2D;cursor:pointer;border:0;background:none;text-decoration:underline}
    `;
    document.head.appendChild(style);

    const dlg = document.createElement('dialog');
    dlg.id = 'salber-invite-modal';
    dlg.className = 'inv-modal';
    dlg.innerHTML = `
      <div class="inv-head">
        <div>
          <p class="inv-eyebrow">SALBER · ACCESS &amp; INVITES</p>
          <h3 id="inv-title">Invite Family</h3>
        </div>
        <button type="button" class="inv-close" id="inv-close">Close</button>
      </div>
      <div class="inv-body">
        <form class="inv-form" id="inv-form">
          <div class="inv-row">
            <input type="text" id="inv-name" placeholder="Name (e.g. Elena)" required>
            <input type="email" id="inv-email" placeholder="Google email (name@gmail.com)" required>
          </div>
          <div class="inv-row">
            <select id="inv-role">
              <option value="member">Family Member (View, Vote, Ideas)</option>
              <option value="admin">Admin (Can also invite &amp; lock trip)</option>
            </select>
            <button type="submit" class="inv-submit" id="inv-btn">Generate Invite Link →</button>
          </div>
        </form>
        <div class="inv-result" id="inv-result" hidden></div>
        <div class="inv-list" id="inv-members"></div>
        <div class="inv-list" id="inv-pending"></div>
      </div>
    `;
    document.body.appendChild(dlg);

    dlg.querySelector('#inv-close').onclick = () => dlg.close();
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

    async function refreshList() {
      const esc = s => String(s || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
      const data = await listInvites();
      const L = getLang();
      dlg.querySelector('#inv-title').textContent = L === 'it' ? 'Invita la Famiglia' : 'Invite Family';
      dlg.querySelector('#inv-members').innerHTML =
        `<h4>${L === 'it' ? 'Membri attivi' : 'Active Members'} (${data.members.length})</h4>` +
        data.members.map(m => `
          <div class="inv-item">
            <div><strong>${esc(m.name)}</strong><small>${esc(m.email)}</small></div>
            <div style="display:flex;gap:8px;align-items:center">
              <span class="inv-badge">${esc(m.role)}</span>
              ${m.role !== 'admin' ? `<button type="button" class="inv-revoke" data-rm-email="${esc(m.email)}">${L === 'it' ? 'Rimuovi' : 'Revoke'}</button>` : ''}
            </div>
          </div>`).join('');

      const pending = (data.invites || []).filter(i => !i.accepted_at);
      dlg.querySelector('#inv-pending').innerHTML = pending.length ? (
        `<h4>${L === 'it' ? 'Inviti in attesa' : 'Pending Invites'} (${pending.length})</h4>` +
        pending.map(i => {
          const url = `${location.origin}/login/?invite=${encodeURIComponent(i.token)}`;
          return `
          <div class="inv-item">
            <div><strong>${esc(i.name)}</strong><small>${esc(i.email)}</small></div>
            <div style="display:flex;gap:8px;align-items:center">
              <button type="button" class="inv-chip" data-copy="${esc(url)}">${L === 'it' ? 'Copia link' : 'Copy Link'}</button>
              <button type="button" class="inv-revoke" data-rm-tok="${esc(i.token)}">${L === 'it' ? 'Annulla' : 'Revoke'}</button>
            </div>
          </div>`;
        }).join('')
      ) : '';

      dlg.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => {
        navigator.clipboard?.writeText(b.dataset.copy);
        b.textContent = L === 'it' ? 'Copiato ✓' : 'Copied ✓';
      });
      dlg.querySelectorAll('[data-rm-tok]').forEach(b => b.onclick = async () => {
        await revokeInvite({ token: b.dataset.rmTok });
        refreshList();
      });
      dlg.querySelectorAll('[data-rm-email]').forEach(b => b.onclick = async () => {
        await revokeInvite({ email: b.dataset.rmEmail });
        refreshList();
      });
    }

    dlg.querySelector('#inv-form').addEventListener('submit', async e => {
      e.preventDefault();
      const name = dlg.querySelector('#inv-name').value.trim();
      const email = dlg.querySelector('#inv-email').value.trim();
      const role = dlg.querySelector('#inv-role').value;
      const res = await createInvite({ name, email, role, sendEmail: true });
      const box = dlg.querySelector('#inv-result');
      const waText = encodeURIComponent(`Hi ${name}! Join our private Salber family travel site & vote on our next trip using your Google account (${email}): ${res.inviteUrl}`);
      const mailSubject = encodeURIComponent(`You're invited to Salber Travel House`);
      box.hidden = false;
      box.innerHTML = `
        <div><strong>Invite ready for ${name}</strong> ${res.emailed ? '— Email sent automatically ✓' : '— Share this personal link:'}</div>
        <div class="inv-linkbox">${res.inviteUrl}</div>
        <div class="inv-share-row">
          <button type="button" class="inv-chip" id="inv-copy-now">Copy Link</button>
          <a class="inv-chip" target="_blank" rel="noopener" href="https://wa.me/?text=${waText}">Share on WhatsApp</a>
          <a class="inv-chip" href="mailto:${encodeURIComponent(email)}?subject=${mailSubject}&body=${waText}">Send via Email</a>
        </div>`;
      box.querySelector('#inv-copy-now').onclick = (ev) => {
        navigator.clipboard?.writeText(res.inviteUrl);
        ev.target.textContent = 'Copied ✓';
      };
      dlg.querySelector('#inv-name').value = '';
      dlg.querySelector('#inv-email').value = '';
      refreshList();
    });

    window.SalberApp.openInviteModal = async () => {
      await refreshList();
      dlg.showModal();
    };
  }

  window.SalberApp = {
    getLang, setLang, getSession, signOut, getLocalUser, setLocalUser,
    listInvites, createInvite, revokeInvite,
    loadPlanner, mutatePlanner, mountInviteModal,
    openInviteModal: () => { mountInviteModal(); window.SalberApp.openInviteModal(); }
  };
})();
