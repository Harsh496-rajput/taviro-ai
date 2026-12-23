const publicConfig = require('./auth-public.json');

// This fallback is the public project configuration already shipped by the web app.
// Never substitute a secret/service-role key here. Request tokens are verified remotely.
function authConfig(env) {
  const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL || publicConfig.url;
  const key = env.SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || publicConfig.key;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) || !key.startsWith('sb_publishable_')) {
    throw Error('Invalid authentication configuration');
  }
  return { url: url.replace(/\/$/, ''), key };
}

function quota(limit, windowMs, now = Date.now) {
  const buckets = new Map();
  return (key) => {
    const time = now();
    for (const [id, value] of buckets) if (value.reset <= time) buckets.delete(id);
    const previous = buckets.get(key);
    if (!previous && buckets.size >= 10000) return 60;
    const value = previous || { count: 0, reset: time + windowMs };
    buckets.set(key, value);
    if (value.count >= limit) return Math.max(1, Math.ceil((value.reset - time) / 1000));
    value.count++;
    return 0;
  };
}

function createGuard({ env = process.env, request = fetch, now = Date.now } = {}) {
  const authBudget = quota(120, 60000, now);
  const minute = quota(10, 60000, now);
  const hour = quota(100, 3600000, now);
  const total = quota(300, 3600000, now);
  function limited(res, seconds) {
    res.setHeader('Retry-After', String(seconds));
    return res.status(429).json({ error: 'Request limit reached. Please try again later.' });
  }
  return async (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    const header = req.headers.authorization;
    const token = typeof header === 'string' && header.match(/^Bearer ([A-Za-z0-9._~-]{20,8192})$/);
    if (!token) return res.status(401).json({ error: 'Sign in to use Taviro AI.' });
    const authWait = authBudget('all');
    if (authWait) return limited(res, authWait);
    let user;
    try {
      const { url, key } = authConfig(env);
      const response = await request(url + '/auth/v1/user', {
        headers: { apikey: key, Authorization: 'Bearer ' + token[1] },
        redirect: 'error', signal: AbortSignal.timeout(8000),
      });
      if (response.status === 401 || response.status === 403) {
        return res.status(401).json({ error: 'Session expired. Please sign in again.' });
      }
      if (!response.ok) throw Error('Authentication unavailable');
      user = await response.json();
      if (typeof user.id !== 'string' || !user.id || user.is_anonymous === true) {
        return res.status(401).json({ error: 'A signed-in account is required.' });
      }
    } catch {
      return res.status(503).json({ error: 'Unable to verify your session. Please try again.' });
    }
    const wait = minute(user.id) || hour(user.id) || total('all');
    if (wait) return limited(res, wait);
    req.userId = user.id;
    return next();
  };
}
module.exports = { createGuard, quota, authConfig };
