import { fail, redirect } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { SITE_PASSWORD } from '$app/env/private';
import { AUTH_COOKIE, sameToken, tokenFor } from '../../lib/authToken';
import type { Actions } from './$types';

export const actions = {
	default: async ({ request, cookies, url }) => {
		// Every attempt counts against the sender's IP (LOGIN_LIMIT in wrangler.jsonc), so the
		// password can't be guessed at speed. Cloudflare sets cf-connecting-ip; clients can't.
		const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
		if (!(await env.LOGIN_LIMIT.limit({ key: ip })).success) return fail(429, { tooMany: true });

		const password = (await request.formData()).get('password');
		if (
			!SITE_PASSWORD ||
			typeof password !== 'string' ||
			!sameToken(await tokenFor(password), await tokenFor(SITE_PASSWORD))
		) {
			return fail(401, { wrong: true });
		}
		cookies.set(AUTH_COOKIE, await tokenFor(SITE_PASSWORD), {
			path: '/', httpOnly: true, sameSite: 'lax', maxAge: 60 * 60 * 24 * 30
		});
		// Resolve ?next= against our own origin and keep only its path, so it can't send
		// readers to another site via browser quirks like "/\evil.com". Leading slashes are
		// collapsed because dot segments ("/.//evil.com") resolve to the path "//evil.com",
		// which a browser reads as another host.
		const next = URL.parse(url.searchParams.get('next') ?? '/', url.origin);
		redirect(
			303,
			next?.origin === url.origin ? '/' + next.pathname.replace(/^\/+/, '') + next.search : '/'
		);
	}
} satisfies Actions;
