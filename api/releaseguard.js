// Only public health and commit data. No forwarding of cookies, keys or arbitrary URLs.
const upstream = 'https://releaseguard-ops-av791.coolberet129.chatgpt.site';
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).end();
  const view = req.query.view;
  if (view !== 'fleet' && view !== 'commit') return res.status(404).end();
  try {
    const result = await fetch(upstream + '/api/' + view, {
      redirect: 'error', signal: AbortSignal.timeout(14500),
      headers: {Accept: 'application/json'}
    });
    if (!result.ok) throw Error();
    const data = await result.json();
    const expected = view === 'fleet' ? ['home', 'lab', 'repo'] : ['commits'];
    if (!expected.every(k => Array.isArray(data[k]))) throw Error();
    return res.status(200).json(data);
  } catch {
    return res.status(502).json({error: 'ReleaseGuard feed unavailable'});
  }
};
