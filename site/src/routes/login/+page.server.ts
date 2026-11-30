import { fail, redirect } from '@sveltejs/kit';
import { SITE_PASSWORD } from '$app/env/private';
import { AUTH_COOKIE, tokenFor } from '../../lib/authToken';
import type { Actions } from './$types';

export const actions = {
	default: async ({ request, cookies, url }) => {
		const password = (await request.formData()).get('password');
		if (!SITE_PASSWORD || password !== SITE_PASSWORD) return fail(401, { wrong: true });
		cookies.set(AUTH_COOKIE, await tokenFor(SITE_PASSWORD), {
			path: '/', httpOnly: true, sameSite: 'lax', maxAge: 60 * 60 * 24 * 30
		});
		const next = url.searchParams.get('next');
		// Only same-site paths, so ?next= can't be used to bounce users to another site.
		redirect(303, next?.startsWith('/') && !next.startsWith('//') ? next : '/');
	}
} satisfies Actions;
