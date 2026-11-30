import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { SITE_PASSWORD } from '$app/env/private';
import { AUTH_COOKIE, sameToken, tokenFor } from './lib/authToken';

export const handle: Handle = async ({ event, resolve }) => {
	const secret = SITE_PASSWORD;
	if (!secret) return new Response('SITE_PASSWORD not set', { status: 500 });

	const { pathname, search } = event.url;
	const authed = sameToken(event.cookies.get(AUTH_COOKIE), await tokenFor(secret));
	// The login page (and its form action) is the only public route.
	if (!authed && pathname !== '/login') {
		redirect(303, `/login?next=${encodeURIComponent(pathname + search)}`);
	}
	const res = await resolve(event);
	// Auth-dependent response: never let the CDN cache one session's page and serve it to another.
	res.headers.set('cache-control', 'private, no-store');
	return res;
};
