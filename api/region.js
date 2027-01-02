// The camera app asks which web address an account belongs to and may jump there. Answer: stay on this page.
// Same as signing in on paramontcms.invidtech.com directly. The email or phone in the question is not read or saved.
module.exports = (req, res) => {
  res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify({ basic: { code: 200, msg: 'ok' }, data: { domain: '' } }));
};
