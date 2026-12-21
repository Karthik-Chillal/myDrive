import process from 'node:process';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const { action } = req.query;
  if (req.method !== 'POST') return res.status(405).end();
  if (!['login', 'register', 'refresh', 'logout'].includes(action))
    return res.status(404).end();
  if (req.headers.origin !== 'https://' + req.headers.host)
    return res.status(403).end();

  try {
    const url = new URL(process.env.VITE_API_URL);
    if (url.protocol !== 'https:') throw new Error('Invalid API origin');
    url.pathname = url.pathname.replace(/\/$/, '') + '/auth/' + action;
    const headers = { 'Content-Type': 'application/json' };
    const sessionAction = action === 'refresh' || action === 'logout';
    if (sessionAction && req.cookies.jwt)
      headers.Cookie = 'jwt=' + encodeURIComponent(req.cookies.jwt);
    if (action === 'logout' && req.headers.authorization)
      headers.Authorization = req.headers.authorization;

    const result = await fetch(url, {
      method: 'POST',
      headers,
      redirect: 'error',
      body: JSON.stringify(sessionAction ? {} : req.body),
    });
    const cookie = result.headers.get('set-cookie');
    if (
      cookie?.startsWith('jwt=') &&
      (action === 'logout' || action === 'login')
    ) {
      // Preserve Render's expiry, including the deletion date on logout.
      const [pair, ...attributes] = cookie.split(';');
      const expiry = attributes.filter((value) =>
        /^\s*(expires|max-age)=/i.test(value)
      );
      res.setHeader(
        'Set-Cookie',
        [
          pair,
          ...expiry,
          ' Path=/api/auth',
          ' HttpOnly',
          ' Secure',
          ' SameSite=Lax',
        ].join(';')
      );
    }
    if (result.status === 204) return res.status(204).end();
    const data = await result.json();
    return res.status(result.status).json(data);
  } catch {
    return res
      .status(502)
      .json({ error: 'Authentication service unavailable. Please try again.' });
  }
}
