// As respostas das Pages Functions não recebem as regras estáticas de _headers.
const headers = {
  'Content-Security-Policy': "frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
  'X-Frame-Options': 'SAMEORIGIN',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), microphone=()'
};

export async function onRequest({request, next}) {
  const {pathname} = new URL(request.url);
  if (pathname !== '/sitemap.xml' && pathname !== '/obras' && !pathname.startsWith('/obras/')) {
    return next();
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, {
      status: 405,
      headers: {...headers, Allow: 'GET, HEAD', 'Cache-Control': 'no-store'}
    });
  }
  const result = await next();
  // Redirecionamentos têm cabeçalhos imutáveis. Preservar status, Location e cache.
  const response = new Response(request.method === 'HEAD' ? null : result.body, result);
  for (const [name, value] of Object.entries(headers)) {
    if (!response.headers.has(name)) response.headers.set(name, value);
  }
  return response;
}
