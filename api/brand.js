// The camera app's own branding slot (logo, icon, background): same answer as the maker's server, with Piets pictures in it.
module.exports = async (req, res) => {
  const r = await fetch('https://paramontcms.invidtech.com/v1.0/user/customer-website/get', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {}),
  });
  const j = await r.json(); const logo = `https://${req.headers.host}/piets-logo.svg`;
  const d = j.data || {};
  for (const k of Object.keys(d)) {
    if (typeof d[k] !== 'string' || !/customer_websetting/.test(d[k])) continue;
    d[k] = /bg/i.test(k) ? '' : logo;
  }
  res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(j));
};
