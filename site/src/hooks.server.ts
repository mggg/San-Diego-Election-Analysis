import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { passwordSet, signedIn } from './lib/server/session';

// Local dev servers have no TLS, so they're the only hosts allowed plain HTTP.
const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);

export const handle: Handle = async ({ event, resolve }) => {
	const { protocol, hostname, pathname, search } = event.url;
	// Never show the login form, or take the password, over plain HTTP. (Kit's redirect()
	// refuses other origins, and https://… counts as one.)
	if (protocol === 'http:' && !LOCAL.has(hostname)) {
		return Response.redirect(event.url.href.replace(/^http:/, 'https:'), 308);
	}
	if (!passwordSet) return new Response('SITE_PASSWORD not set', { status: 500 });

	// The login page (and its form action) is the only public route. Remote-function requests
	// take event.url.pathname from a client header, so they can't pass as it.
	if (!(await signedIn(event.cookies)) && (pathname !== '/login' || event.isRemoteRequest)) {
		redirect(303, `/login?next=${encodeURIComponent(pathname + search)}`);
	}
	const res = await resolve(event);
	// Auth-dependent responses: never let the CDN cache one session's page and serve it to
	// another. The report's files set their own private, revalidated caching ([...file]).
	if (!res.headers.has('cache-control')) res.headers.set('cache-control', 'private, no-store');
	if (protocol === 'https:') res.headers.set('strict-transport-security', 'max-age=31536000');
	return res;
};
