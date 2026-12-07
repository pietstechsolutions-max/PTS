// Piets Client Hub - click-through preview. There is no server here: the answers below were recorded from the real hub
// running on example data. Looking around works; saving is switched off on purpose and says so.
(function () {
  var DATA = window.HUB_PREVIEW_DATA, who = '', pending = 'client', CODE = '246810', paidWith = null, remembered = {}, stepUntil = 0, remember = false, cards = {};
  var STUCK = ' Stuck? Call or text 631-871-5957.';
  // the new sign-in (Dec 7 2026): password, then one code on a device the hub does not know yet. The preview keeps it all in this tab.
  var mask = function (u) {
    var out = []; if (!u) return out;
    if (u.phone) { var end = u.phone.replace(/\D/g, '').slice(-4); out.push({ channel: 'sms', name: 'Text Me', to: '•••-•••-' + end }, { channel: 'call', name: 'Call Me', to: '•••-•••-' + end }); }
    if (u.email) out.push({ channel: 'email', name: 'Email Me', to: u.email[0] + '•••@' + u.email.split('@')[1] });
    return out;
  };
  var waysOf = function (k) { var p = DATA.people[k]; return mask(p && p['/me'] && p['/me'].user); };
  var isOffice = function (k) { return k === 'owner' || k === 'tech'; };
  var stepped = function () { return Date.now() < stepUntil; };
  var savedOf = function () { var b = who.replace('-paid', ''); if (b in cards) return cards[b] || null; var d = DATA.people[b] && DATA.people[b]['/account/card']; return d ? d.saved : null; };
  var needCode = function (k) { return { ok: false, status: 428, need_code: true, error: 'For your safety, enter a quick code first.', ways: waysOf(k) }; };
  var EASY = ['password', 'password1', 'password123', '12345678', '123456789', 'qwerty123', 'iloveyou', '11111111', 'abc12345'];
  var pwProblem = function (v) { v = String(v || ''); return v.length < 8 ? 'Use 8 or more characters.' : EASY.indexOf(v.toLowerCase()) >= 0 ? 'That one is too easy to guess. Try a few words together, like BlueTruck9am.' : ''; };
  var IDS = { '6315550100': 'client', 'demo@example.com': 'client', '6315550103': 'late', 'sam@example.com': 'late', '6315550104': 'paused', 'pat@example.com': 'paused',
    '6315550001': 'owner', 'office@example.com': 'owner', '6315550002': 'tech', 'tech@example.com': 'tech', '6315550211': 'new', 'nina@example.com': 'new' };
  var SAVE = { ok: false, preview: true, status: 0, error: 'Preview only. On the real hub this is saved. The example data here stays the same.' };
  var copy = function (o) { return JSON.parse(JSON.stringify(o)); };
  var good = function (o) { o = copy(o || {}); o.ok = true; o.status = 200; return o; };
  var bad = function (status, error) { return { ok: false, status: status, error: error }; };
  // ---------- demo review: this part works for real in this tab (kept in memory only; nothing is sent to anyone) ----------
  var RV = DATA.review || { demos: {}, kinds: {}, whats: [], note_states: {}, state_names: {} }, rvSeq = 9000, rvReady = false;
  var nowIso = function () { return new Date().toISOString(); };
  var CLOSED = 'This review is closed. Call or text 631-871-5957 and we will open it again.';
  function rvAll() {
    if (!rvReady) { // the recorded review had hours left on its clock: keep it that way whenever this preview is opened
      rvReady = true; var shift = Date.now() - new Date(DATA.made).getTime();
      Object.keys(RV.demos).forEach(function (id) { var d = RV.demos[id].d; if (d.open_until) d.open_until = new Date(new Date(d.open_until).getTime() + shift).toISOString(); });
    }
    return Object.keys(RV.demos).map(function (id) { return RV.demos[id]; }).sort(function (a, b) { return b.d.id - a.d.id; });
  }
  var rvState = function (d) { return d.blocked ? 'blocked' : !d.open_until ? 'closed' : new Date(d.open_until).getTime() > Date.now() ? 'open' : 'ended'; };
  var rvSent = function (m, n) { return !!(m.d.sent_at && n.created_at <= m.d.sent_at); };
  var rvLive = function (m) { return m.notes.filter(function (n) { return n.state !== 'removed'; }); };
  function rvMeta(m, client) {
    var d = m.d, st = rvState(d), live = rvLive(m);
    var out = { id: d.id, title: d.title, version: d.version, state: st, state_name: RV.state_names[st], open_until: d.open_until, blocked: !!d.blocked, sent_at: d.sent_at, created_at: d.created_at,
      notes: live.length, notes_new: live.filter(function (n) { return n.state === 'new' && rvSent(m, n); }).length };
    if (!client) { out.user_id = d.user_id; out.has_next = !!m.next_html; out.next_note = d.next_note; out.next_at = d.next_at; } // the client never learns that a new version is waiting
    return out;
  }
  function rvClientView(m) {
    var open = rvState(m.d) === 'open';
    return good({ demo: rvMeta(m, true), closed: !open, page: '', page_html: open ? m.html : '', kinds: RV.kinds, whats: RV.whats, notes: !open ? [] : rvLive(m).map(function (n) {
      var sent = rvSent(m, n);
      return { id: n.id, kind: n.kind, kind_name: RV.kinds[n.kind] || n.kind, what: n.what, spot: n.spot, excerpt: n.excerpt, body: n.body, created_at: n.created_at, status: n.state === 'done' ? 'Done' : sent ? 'Submitted' : 'Draft', mine: n.state === 'new' && !sent };
    }) });
  }
  function rvOfficeView(m) {
    return good({ demo: rvMeta(m), client: m.client, page: '', next_page: '', page_html: m.html, next_html: m.next_html || '', kinds: RV.kinds, whats: RV.whats, notes: rvLive(m).map(function (n) {
      return { id: n.id, version: n.version, kind: n.kind, kind_name: RV.kinds[n.kind] || n.kind, what: n.what, spot: n.spot, excerpt: n.excerpt, body: n.body, state: n.state, state_name: RV.note_states[n.state] || n.state, created_at: n.created_at, sent: rvSent(m, n) };
    }) });
  }
  /** The same rules as the real hub (hub/review.js). Gives nothing back when the address is not about a demo. */
  function rvAnswer(path, body, base) {
    var post = body !== undefined, office = base === 'owner' || base === 'tech', owner = base === 'owner', all = rvAll(), m, x;
    if (!office) {
      if (!post && path === '/demos') return good({ demos: all.filter(function (d) { return d.persona === base; }).map(function (d) { return rvMeta(d, true); }) });
      if (!(x = /^\/demos\/(\d+)(\/notes(?:\/(\d+)\/remove)?|\/send)?$/.exec(path))) return;
      m = RV.demos[x[1]]; if (!m || m.persona !== base) return bad(404, 'Not found.');
      if (!post) return x[2] ? bad(404, 'Not found.') : rvClientView(m);
      if (!x[2]) return bad(404, 'Not found.');
      if (rvState(m.d) !== 'open') return bad(403, CLOSED);
      if (x[2] === '/send') {
        var fresh = rvLive(m).filter(function (n) { return n.state === 'new' && !rvSent(m, n); });
        if (!fresh.length) return bad(400, 'Add at least one note first.');
        m.d.sent_at = nowIso(); return good({ count: fresh.length });
      }
      if (x[3]) {
        var mine = m.notes.filter(function (n) { return n.id === Number(x[3]) && n.state === 'new' && !rvSent(m, n); })[0];
        if (!mine) return bad(404, 'That note is already with Piets.');
        mine.state = 'removed'; return good();
      }
      var kind = RV.kinds[body.kind] ? body.kind : '', text = String(body.body || '').trim().slice(0, 1000), s = kind === 'spot' && body.spot && typeof body.spot === 'object' ? body.spot : null;
      if (!kind) return bad(400, 'Pick what kind of note this is.');
      if (text.length < 3) return bad(400, 'Tell us a little more. A few words is enough.');
      var edge = function (v) { return Math.max(0, Math.min(1000, Math.round(Number(v) || 0))); };
      m.notes.push({ id: ++rvSeq, version: m.d.version, kind: kind, what: kind === 'spot' ? (RV.whats.indexOf(body.what) >= 0 ? body.what : 'Something Else') : '',
        spot: s ? { sel: String(s.sel || '').slice(0, 300), x: edge(s.x), y: edge(s.y), tag: String(s.tag || '').slice(0, 12) } : null,
        excerpt: kind === 'spot' ? String(body.excerpt || '').replace(/\s+/g, ' ').trim().slice(0, 160) : '', body: text, state: 'new', created_at: nowIso() });
      return good({ id: rvSeq });
    }
    if (!post && path === '/office/demos-waiting') {
      return good({ demos: all.filter(function (d) { return d.d.sent_at && rvMeta(d).notes_new; }).map(function (d) { return { id: d.d.id, title: d.d.title, first_name: d.client.first_name, last_name: d.client.last_name, notes_new: rvMeta(d).notes_new }; }) });
    }
    if (!post && (x = /^\/office\/clients\/(\d+)\/demos$/.exec(path))) return good({ demos: all.filter(function (d) { return d.client.id === Number(x[1]); }).map(function (d) { return rvMeta(d); }) });
    if (post && (x = /^\/office\/demo-notes\/(\d+)$/.exec(path))) {
      if (!owner) return bad(403, 'Only the owner can do that.');
      if (['approved', 'declined', 'done', 'new'].indexOf(body.state) < 0) return bad(400, 'Pick approve, decline or done.');
      for (var i = 0; i < all.length; i++) { var hit = rvLive(all[i]).filter(function (n) { return n.id === Number(x[1]); })[0]; if (hit) { hit.state = body.state; return good({ demo_id: all[i].d.id }); } }
      return bad(404, 'Not found.');
    }
    if (!(x = /^\/office\/demos\/(\d+)(\/open|\/block|\/decide)?$/.exec(path))) return; // adding a page needs the real hub: that stays "Preview only"
    m = RV.demos[x[1]]; if (!m) return bad(404, 'Not found.');
    if (!post) return x[2] ? bad(404, 'Not found.') : rvOfficeView(m);
    if (!x[2]) return bad(404, 'Not found.');
    if (!owner) return bad(403, 'Only the owner can do that.');
    if (x[2] === '/open') {
      var hours = Math.min(168, Math.max(1, Math.round(Number(body.hours) || 24))), from = rvState(m.d) === 'open' ? new Date(m.d.open_until).getTime() : Date.now();
      m.d.open_until = new Date(from + hours * 3600000).toISOString(); m.d.blocked = false; return good({ open_until: m.d.open_until });
    }
    if (x[2] === '/block') { m.d.blocked = !!body.on; return good(); }
    if (!m.next_html) return bad(400, 'No new version is waiting.');
    if (body.use) { m.html = m.next_html; m.d.version += 1; m.notes.forEach(function (n) { if (n.state === 'approved') n.state = 'done'; }); }
    m.next_html = ''; m.d.next_note = ''; m.d.next_at = null; return good();
  }
  function answer(path, body) {
    var post = body !== undefined, m;
    if (!post && path === '/public') return good(DATA.public);
    if (post && path === '/auth/login') {
      var key = String(body.identifier || '').trim().toLowerCase(), digits = key.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
      if (!key) return bad(400, 'Type the mobile number or email you use with Piets.' + STUCK);
      if (String(body.password || '').length < 8) return bad(401, 'That number, email or password is not right. First time here, or forgot it? Tap First Time or Forgot Password.' + STUCK);
      pending = IDS[key] || IDS[digits] || 'client';
      if (remembered[pending] && !isOffice(pending)) { who = pending; return good({ office: false }); }
      return good({ need_code: true, ways: waysOf(pending), office: isOffice(pending) });
    }
    if (post && (path === '/auth/code/send' || path === '/step/send')) {
      var k2 = path === '/step/send' ? who.replace('-paid', '') : pending, w = waysOf(k2).filter(function (x) { return x.channel === body.channel; })[0] || waysOf(k2)[0];
      return good({ channel: w ? w.channel : 'sms', sent_to: w ? w.to : '', practice_code: CODE });
    }
    if (post && path === '/auth/code/check') {
      if (String(body.code || '').trim() !== CODE) return bad(401, 'That code is not right, or it ran out. Ask for a new one.' + STUCK);
      who = pending; if (body.remember && !isOffice(who)) remembered[who] = true; stepUntil = Date.now() + 300000; return good({ office: isOffice(who) });
    }
    if (post && path === '/step/check') { if (String(body.code || '').trim() !== CODE) return bad(401, 'That code is not right, or it ran out. Ask for a new one.' + STUCK); stepUntil = Date.now() + 300000; return good(); }
    if (post && path === '/auth/reset/start') {
      var rk = String(body.identifier || '').trim().toLowerCase(), rd = rk.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
      if (!rk) return bad(400, 'Type the mobile number or email you use with Piets.' + STUCK);
      pending = IDS[rk] || IDS[rd] || 'client'; var rw = waysOf(pending).filter(function (x) { return x.channel === body.channel; })[0] || waysOf(pending)[0];
      return good({ sent_to: rw ? rw.to : '', practice_code: CODE });
    }
    if (post && path === '/auth/reset/finish') {
      var prob = pwProblem(body.password); if (prob) return bad(400, prob + STUCK);
      if (String(body.code || '').trim() !== CODE) return bad(401, 'That code is not right, or it ran out. Ask for a new one.' + STUCK);
      who = pending; if (body.remember && !isOffice(who)) remembered[who] = true; stepUntil = Date.now() + 300000; return good({ office: isOffice(who) });
    }
    if (post && path === '/auth/signup') {
      if (!String(body.first_name || '').trim()) return bad(400, 'Please tell us your first name.' + STUCK);
      if (!String(body.phone || '').trim() && !String(body.email || '').trim()) return bad(400, 'Give a mobile number or an email. That is how you sign in.' + STUCK);
      var sp = pwProblem(body.password); if (sp) return bad(400, sp + STUCK);
      if (!body.agree) return bad(400, 'Please tick the box so we may send you codes and account notices.' + STUCK);
      pending = 'new'; return good({ channel: 'sms', sent_to: waysOf('new')[0].to, practice_code: CODE, ways: waysOf('new') });
    }
    if (!post && /^\/auth\/invite\?t=/.test(path)) return good({ first_name: 'Nina', ways: waysOf('new') });
    if (post && path === '/auth/invite') { pending = 'new'; var iw = waysOf('new').filter(function (x) { return x.channel === body.channel; })[0] || waysOf('new')[0]; return good({ channel: iw.channel, sent_to: iw.to, practice_code: CODE }); }
    if (post && path === '/auth/signout') { who = ''; return good(); }
    var mine = DATA.people[who], q = path.indexOf('?') >= 0 ? path.slice(path.indexOf('?') + 1) : '', bare = path.split('?')[0];
    var pick = function (inv, method) { return (inv.ways || []).filter(function (w) { return w.method === (method === 'ach' ? 'ach' : 'card'); })[0]; };
    if ((m = /^\/practice\/pay\/preview-(\d+)$/.exec(bare))) {
      var inv = mine && mine['/invoices/' + m[1]];
      if (!inv) return bad(404, 'Not found.');
      var way = pick(inv, post ? body.method : (/method=(\w+)/.exec(q) || [])[1]) || pick(inv, 'card');
      if (!post) return good({ invoice: { number: inv.invoice.number, title: inv.invoice.title, left_cents: inv.invoice.left_cents, state: inv.invoice.state }, way: way || { method: 'card', name: 'Card', fee_cents: 0, total_cents: inv.invoice.left_cents } });
      if (DATA.people[who + '-paid']) { paidWith = { id: m[1], way: way }; who = who + '-paid'; }
      return good({ invoice_id: Number(m[1]) });
    }
    if (!mine) return bad(401, 'Please sign in.');
    if (post && (m = /^\/invoices\/(\d+)\/pay$/.exec(path))) {
      var bill = mine['/invoices/' + m[1]], chosen = bill && pick(bill, body.method);
      if (!chosen) return bad(400, 'Pick card or bank transfer.');
      var cardInfo = mine['/account/card'] || {};
      return good({ practice: true, box: 'practice', method: chosen.method, fee_cents: chosen.fee_cents, total_cents: chosen.total_cents, url: 'https://preview.invalid/hub/practice-pay/preview-' + m[1] + '?method=' + chosen.method,
        saved: chosen.method === 'card' ? savedOf() : null, consent: cardInfo.consent || '', can_save: true, holder: (mine['/me'] && mine['/me'].user && mine['/me'].user.name) || '' });
    }
    var base0 = who.replace('-paid', '');
    // job 6: Square's box is a stand-in here; paying marks the bill paid the same way the practice checkout does
    if (post && (m = /^\/invoices\/(\d+)\/pay\/now$/.exec(path))) {
      var bill2 = mine['/invoices/' + m[1]], way2 = bill2 && pick(bill2, body.method);
      if (!way2) return bad(400, 'That way to pay is not open.');
      if (body.save_card && !body.consent) return bad(400, 'Tick the box to agree before we save the card.');
      if (body.use_saved && !savedOf()) return bad(400, 'There is no saved card.');
      var keep = body.save_card ? (cards[base0] = { brand: 'Visa', last4: '1111', exp: '12/2030', since: new Date().toISOString() }) : null;
      if (DATA.people[who + '-paid']) { paidWith = { id: m[1], way: way2 }; who = who + '-paid'; }
      return good({ paid: true, practice: true, saved: keep });
    }
    if (post && path === '/step/ready') return stepped() ? good() : needCode(base0);
    if (!post && path === '/account/card' && mine[path]) { var ci = JSON.parse(JSON.stringify(mine[path])); ci.saved = savedOf(); return good(ci); }
    if (post && (path === '/account/card' || path === '/account/card/remove')) {
      if (!stepped()) return needCode(base0);
      if (path === '/account/card/remove') { cards[base0] = false; return good(); }
      if (!body.consent) return bad(400, 'Tick the box to agree before we save the card.');
      cards[base0] = { brand: 'Visa', last4: '1111', exp: '12/2030', since: new Date().toISOString() }; return good({ saved: cards[base0] });
    }
    // the few risky things ask for one more code first, the same as the real hub
    if (post && (m = /^\/(office\/)?devices\/(\d+)\/reveal$/.exec(path))) {
      if (!stepped()) return needCode(base0);
      var shown = m[1] ? DATA.people.owner && DATA.people.owner['/office/devices/' + m[2] + '/reveal'] : mine['/devices/' + m[2] + '/reveal'];
      return shown ? good(shown) : bad(404, 'Not found.');
    }
    if (post && (m = /^\/(office\/)?devices\/(\d+)\/wifi$/.exec(path))) {
      if (!stepped()) return needCode(base0);
      var wifi = m[1] ? DATA.people.owner && DATA.people.owner['/office/devices/' + m[2] + '/wifi'] : mine['/devices/' + m[2] + '/wifi'];
      return wifi ? good(wifi) : bad(404, 'Not found.');
    }
    if (post && (m = /^\/devices\/(\d+)\/wifi\/change$/.exec(path))) { // the preview never reaches a device: it says what would happen
      if (!stepped()) return needCode(base0);
      var said = { name: 'Wi-Fi name changed to "' + String(body.value || '') + '"', password: 'Wi-Fi password changed', guest: 'guest Wi-Fi turned ' + (body.value ? 'on' : 'off'), restart: 'network restarted' }[body.what];
      if (!said) return bad(400, 'Pick what to change.');
      if (body.what === 'password' && String(body.value || '').length < 8) return bad(400, 'Wi-Fi passwords need 8 or more characters.');
      if (body.what === 'name' && !String(body.value || '').trim()) return bad(400, 'Type a Wi-Fi name.');
      return good({ practice: true, said: said });
    }
    if (post && (path === '/account/password' || path === '/account/contact')) return stepped() ? SAVE : needCode(base0);
    if (!post && bare === '/office/square/customers' && DATA.people.owner) { // the owner's Square list: example people, searched in this tab
      var words = decodeURIComponent((/q=([^&]*)/.exec(q) || [])[1] || '').toLowerCase().split(/\s+/).filter(Boolean), all2 = DATA.people.owner['/office/square/customers?q='].customers;
      return good({ customers: all2.filter(function (x) { var t = [x.first_name, x.last_name, x.company, x.phone, x.email].join(' ').toLowerCase(); return words.every(function (w) { return t.indexOf(w) >= 0; }); }) });
    }
    var base = base0, rv = rvAnswer(bare, body, base);
    if (rv) return rv;
    if (post) return SAVE;
    if (path === '/home' && mine[path]) { var home = good(mine[path]); home.demos = rvAll().filter(function (d) { return d.persona === base; }).map(function (d) { return rvMeta(d, true); }); return home; }
    // the "after paying" pictures were recorded with a card: show the way this viewer actually picked
    if (paidWith && who.slice(-5) === '-paid' && path === '/invoices/' + paidWith.id && mine[path] && paidWith.way) {
      var out = good(mine[path]), last = out.invoice.payments[out.invoice.payments.length - 1];
      if (last) { last.method = paidWith.way.method === 'ach' ? 'Bank transfer (practice)' : 'Card (practice)'; last.fee_cents = paidWith.way.fee_cents; }
      return out;
    }
    return mine[path] ? good(mine[path]) : bad(404, 'This page is not part of the preview.');
  }
  window.HUB_PREVIEW = {
    api: function (path, body) { return new Promise(function (done) { setTimeout(function () { done(answer(path, body)); }, 70); }); },
    who: function () { return who.replace('-paid', ''); },
    as: function (k) { who = DATA.people[k] ? k : ''; paidWith = null; },
    list: [['', 'Signed out: the sign-in page'], ['client', 'A client'], ['late', 'A client who is late on a bill'], ['paused', 'A client whose account is paused'], ['new', 'A brand-new client'], ['owner', 'The office: the owner'], ['tech', 'The office: a tech']]
  };
})();
