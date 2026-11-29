import { env } from '$env/dynamic/private';

// Security headers for HTML pages (the CSP itself comes from kit.csp in vite.config.js).
const SECURITY_HEADERS = {
	// Pop-ups/openers from other sites get no handle on this window (window.opener is null).
	'Cross-Origin-Opener-Policy': 'same-origin',
	'Referrer-Policy': 'strict-origin-when-cross-origin',
	'X-Content-Type-Options': 'nosniff',
	'X-Frame-Options': 'DENY'
};

// Request headers that describe the hop to this server, not the request itself.
const HOP_HEADERS = ['host', 'connection', 'keep-alive', 'transfer-encoding', 'upgrade'];

/**
 * Forwards /api/* to the backend, keeping the browser's calls same-origin.
 * In `vite dev` this never runs for browser requests: Vite's server.proxy answers them first.
 * @param {import('@sveltejs/kit').RequestEvent} event
 */
async function proxyToBackend(event) {
	const backend = env.BACKEND_URL ?? 'http://localhost:5000';
	const target = new URL(event.url.pathname + event.url.search, backend);

	const headers = new Headers(event.request.headers);
	for (const name of HOP_HEADERS) headers.delete(name);
	headers.set('x-forwarded-for', event.getClientAddress());
	headers.set('x-forwarded-proto', event.url.protocol.slice(0, -1));
	headers.set('x-forwarded-host', event.url.host);

	const hasBody = !['GET', 'HEAD'].includes(event.request.method);
	let res;
	try {
		res = await fetch(target, {
			method: event.request.method,
			headers,
			body: hasBody ? event.request.body : undefined,
			// @ts-expect-error Node's fetch needs this to stream a request body.
			duplex: hasBody ? 'half' : undefined,
			redirect: 'manual',
			signal: AbortSignal.timeout(60_000)
		});
	} catch (err) {
		console.error(`[api proxy] ${event.request.method} ${target}:`, err);
		return new Response('Bad Gateway', { status: 502 });
	}

	// fetch() has already decompressed the body, so these would no longer be true.
	const resHeaders = new Headers(res.headers);
	resHeaders.delete('content-encoding');
	resHeaders.delete('content-length');
	return new Response(res.body, { status: res.status, statusText: res.statusText, headers: resHeaders });
}

/** @type {import('@sveltejs/kit').Handle} */
export async function handle({ event, resolve }) {
	if (event.url.pathname.startsWith('/api/')) return proxyToBackend(event);

	const response = await resolve(event);
	if (response.headers.get('content-type')?.startsWith('text/html')) {
		for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(name, value);
		response.headers.set('Cache-Control', 'no-cache');
	}
	return response;
}
