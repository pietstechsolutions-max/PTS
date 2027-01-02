// The camera app asks which web address an account belongs to, then jumps there. When the answer is the
// server this page already uses, answer "stay here". Anything else passes through unchanged. Nothing is saved.
const HOME = 'paramontcms.invidtech.com';
module.exports = async (req, res) => {
  const r = await fetch(`https://${HOME}/v1.0/user/dc-info/no-token/query`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {}),
  });
  const text = await r.text();
  res.statusCode = r.status; res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store');
  try { const j = JSON.parse(text); if (j.data && j.data.domain === HOME) j.data.domain = ''; res.end(JSON.stringify(j)); } catch { res.end(text); }
};
