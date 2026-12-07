// Piets Client Hub - job 4 (Dec 7 2026): simple network changes from the hub, only where the maker has an official way.
// Wi-Fi name, Wi-Fi password, guest Wi-Fi on or off, restart. Nothing deeper.
//   TP-Link Omada: the Omada Open API (client id and secret made in the controller under Settings, Platform Integration, Open API).
//   Ubiquiti UniFi: the UniFi Network API with an API key (Network 10 and newer).
//   Netgear and the rest: no official way found. The hub keeps the details and a button to the maker's own portal.
// NOT RUN AGAINST A REAL CONTROLLER YET. Written to the published formats. The owner turns live changes on in Settings only after
// trying them on one of his own sites, and every device needs its own "Allow changes from the hub" first.
export const BRANDS = {
  omada: { name: 'TP-Link Omada', api: true, portal: 'https://omada.tplinkcloud.com' },
  unifi: { name: 'Ubiquiti UniFi', api: true, portal: 'https://unifi.ui.com' },
  netgear: { name: 'Netgear', api: false, portal: 'https://insight.netgear.com' },
  other: { name: 'Other', api: false, portal: '' }
};
export const ssidProblem = (v) => { const s = String(v || ''); return !s.trim() ? 'Type a Wi-Fi name.' : new TextEncoder().encode(s).length > 32 ? 'Wi-Fi names are 32 characters at most.' : ''; };
export const passProblem = (v) => { const s = String(v || ''); return s.length < 8 ? 'Wi-Fi passwords need 8 or more characters.' : s.length > 63 ? 'Wi-Fi passwords are 63 characters at most.' : /[^\x20-\x7e]/.test(s) ? 'Use plain letters, numbers and symbols only.' : ''; };

async function call(url, opt) {
  const r = await fetch(url, { ...opt, headers: { 'content-type': 'application/json', accept: 'application/json', ...(opt.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`The controller answered ${r.status}`);
  return j;
}
// ---------- TP-Link Omada (Open API) ----------
async function omadaToken(k) {
  const j = await call(`${k.base}/openapi/authorize/token?grant_type=client_credentials`, { method: 'POST', body: JSON.stringify({ omadacId: k.omadacId, client_id: k.clientId, client_secret: k.clientSecret }) });
  if (j.errorCode !== 0 || !j.result?.accessToken) throw new Error('Omada sign-in was refused (' + (j.msg || j.errorCode) + ')');
  return j.result.accessToken;
}
async function omada(k, what, value) {
  const token = await omadaToken(k); const h = { authorization: 'AccessToken=' + token };
  const site = `${k.base}/openapi/v1/${k.omadacId}/sites/${k.siteId}`;
  if (what === 'restart') { const j = await call(`${site}/devices/${encodeURIComponent(k.deviceMac)}/reboot`, { method: 'POST', headers: h, body: '{}' }); if (j.errorCode !== 0) throw new Error('Omada: ' + (j.msg || j.errorCode)); return; }
  const ssidId = what === 'guest' ? k.guestSsidId : k.ssidId;
  const cur = await call(`${site}/wireless-network/wlans/${k.wlanId}/ssids/${ssidId}`, { headers: h });
  if (cur.errorCode !== 0 || !cur.result) throw new Error('Omada: could not read the Wi-Fi settings');
  const s = cur.result; const body = { name: s.name, band: s.band, guestNetEnable: s.guestNetEnable, security: s.security, broadcast: s.broadcast, vlanEnable: s.vlanEnable, vlanId: s.vlanId, mloEnable: s.mloEnable, pmfMode: s.pmfMode, enable11r: s.enable11r, hidePwd: s.hidePwd, pskSetting: s.pskSetting };
  if (what === 'name') body.name = value;
  if (what === 'password') body.pskSetting = { ...(s.pskSetting || {}), securityKey: value };
  if (what === 'guest') body.broadcast = !!value;
  const j = await call(`${site}/wireless-network/wlans/${k.wlanId}/ssids/${ssidId}/update-basic-config`, { method: 'PATCH', headers: h, body: JSON.stringify(body) });
  if (j.errorCode !== 0) throw new Error('Omada: ' + (j.msg || j.errorCode));
}
// ---------- Ubiquiti UniFi (Network API with an API key) ----------
async function unifi(k, what, value) {
  const h = { 'x-api-key': k.apiKey }; const site = `${k.base}/v1/sites/${k.siteId}`;
  if (what === 'restart') { await call(`${site}/devices/${k.deviceId}/actions`, { method: 'POST', headers: h, body: JSON.stringify({ action: 'RESTART' }) }); return; }
  const id = what === 'guest' ? k.guestId : k.wifiId;
  const cur = await call(`${site}/wifi/broadcasts/${id}`, { headers: h });
  const { id: _id, metadata, ...body } = cur;
  if (what === 'name') body.name = value;
  if (what === 'password') body.securityConfiguration = { ...(body.securityConfiguration || {}), passphrase: value };
  if (what === 'guest') body.enabled = !!value;
  await call(`${site}/wifi/broadcasts/${id}`, { method: 'PUT', headers: h, body: JSON.stringify(body) });
}
/** One change on one device. Practice mode touches nothing and says so. */
export async function change(brand, conn, what, value, { practice = false } = {}) {
  if (practice) return { ok: true, practice: true };
  if (!BRANDS[brand]?.api) return { ok: false, error: 'This brand has no official way to change it from the hub. Use its own app or portal.' };
  try { if (brand === 'omada') await omada(conn, what, value); else await unifi(conn, what, value); return { ok: true }; }
  catch (e) { return { ok: false, error: String(e.message || e).slice(0, 160) }; }
}
