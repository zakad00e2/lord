export async function submitSignup(input, env = process.env, send = fetch) {
  if (env.STORE_OPEN === 'true') return { status: 409, body: { open: true } };
  const email = typeof input === 'string' ? input.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@<>]+@[^\s@<>.]+(?:\.[^\s@<>.]+)+$/.test(email)) {
    return { status: 400, body: { error: 'invalid_email' } };
  }
  if (!env.WAITLIST_SHEET_URL || !env.WAITLIST_SHEET_SECRET) return { status: 503, body: { error: 'signup_unavailable' } };
  try {
    const response = await send(env.WAITLIST_SHEET_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, secret: env.WAITLIST_SHEET_SECRET }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error('Sheet rejected signup');
    const result = await response.json();
    if (result.error === 'duplicate_email') return { status: 422, body: { error: 'duplicate_email' } };
    if (result.ok !== true) throw new Error('Sheet rejected signup');
    return { status: 200, body: { ok: true } };
  } catch {
    return { status: 503, body: { error: 'signup_unavailable' } };
  }
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'POST') return response.status(405).json({ error: 'method_not_allowed' });
  const result = await submitSignup(request.body?.email);
  return response.status(result.status).json(result.body);
}
