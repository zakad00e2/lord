export function deploymentConfig(env = process.env) {
  let origin = env.COMMERCE_API_ORIGIN;
  if (origin) {
    const url = new URL(origin);
    if (url.protocol !== 'https:' || url.origin !== origin) {
      throw new Error('COMMERCE_API_ORIGIN must be an HTTPS origin without credentials, path or trailing slash.');
    }
  }
  return {
    rewrites: [
      ...['store', 'admin'].map(scope => ({
        source: `/api/${scope}/:path*`,
        destination: origin ? `${origin}/api/${scope}/:path*` : '/api/commerce-unavailable',
      })),
      { source: '/((?!api/).*)', destination: '/index.html' },
    ],
  };
}
