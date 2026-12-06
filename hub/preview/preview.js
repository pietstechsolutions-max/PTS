// Piets Client Hub - click-through preview. There is no server here: the answers below were recorded from the real hub
// running on example data. Looking around works; saving is switched off on purpose and says so.
(function () {
  var DATA = window.HUB_PREVIEW_DATA, who = '', pending = 'client', CODE = '246810', paidWith = null;
  var IDS = { '6315550100': 'client', 'demo@example.com': 'client', '6315550103': 'late', 'sam@example.com': 'late', '6315550104': 'paused', 'pat@example.com': 'paused',
    '6315550001': 'owner', 'office@example.com': 'owner', '6315550002': 'tech', 'tech@example.com': 'tech', '6315550211': 'new', 'nina@example.com': 'new' };
  var SAVE = { ok: false, preview: true, status: 0, error: 'Preview only. On the real hub this is saved. The example data here stays the same.' };
  var copy = function (o) { return JSON.parse(JSON.stringify(o)); };
  var good = function (o) { o = copy(o || {}); o.ok = true; o.status = 200; return o; };
  var bad = function (status, error) { return { ok: false, status: status, error: error }; };
  function answer(path, body) {
    var post = body !== undefined, m;
    if (!post && path === '/public') return good(DATA.public);
    if (post && path === '/auth/start') {
      var key = String(body.identifier || '').trim().toLowerCase(), digits = key.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
      if (!key) return bad(400, 'Type your mobile number or email.');
      pending = IDS[key] || IDS[digits] || 'client';
      return good({ sent_to: body.identifier, practice_code: CODE });
    }
    if (post && path === '/auth/signup') {
      if (!String(body.first_name || '').trim()) return bad(400, 'Type your first name.');
      if (!String(body.phone || '').trim() && !String(body.email || '').trim()) return bad(400, 'Type a mobile number or an email. That is how you sign in.');
      if (!body.agree) return bad(400, 'Please tick the box so we can send your sign-in codes.');
      pending = 'new'; return good({ sent_to: body.phone || body.email, practice_code: CODE });
    }
    if (post && path === '/auth/verify') { if (String(body.code || '').trim() !== CODE) return bad(401, 'That code is not right, or it ran out. Ask for a new one.'); who = pending; return good({ office: who === 'owner' || who === 'tech' }); }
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
      return good({ practice: true, method: chosen.method, fee_cents: chosen.fee_cents, total_cents: chosen.total_cents, url: 'https://preview.invalid/hub/practice-pay/preview-' + m[1] + '?method=' + chosen.method });
    }
    if (post) return SAVE;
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
