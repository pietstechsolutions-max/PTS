// The camera app's own branding slot (logo, icon, background): same answer as the maker's server, with Piets pictures in it.
module.exports = async (req, res) => {
  const r = await fetch('https://paramontcms.invidtech.com/v1.0/user/customer-website/get', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {}),
  });
  const j = await r.json(); const logo = `https://${req.headers.host}/piets-logo.svg`;
  const swap = (o) => { for (const k of Object.keys(o || {})) {
    if (o[k] && typeof o[k] === 'object') swap(o[k]);
    else if (typeof o[k] === 'string' && /paramont/i.test(o[k]) && !/[\/:]/.test(o[k])) o[k] = 'Piets Cameras';
    else if (typeof o[k] === 'string' && /bg(img)?/i.test(k) && /\/nfs\//.test(o[k])) o[k] = '';
    else if (typeof o[k] === 'string' && (/\/nfs\//.test(o[k]) || /\.(png|jpe?g|svg|ico|gif)(\?|$)/i.test(o[k]))) o[k] = logo;
  } };
  swap(j.data);
  res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(j));
};
