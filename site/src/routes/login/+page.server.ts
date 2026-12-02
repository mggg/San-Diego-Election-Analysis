import { fail, redirect } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { safeNext } from '../../lib/auth';
import { signIn } from '../../lib/server/session';
import type { Actions } from './$types';

// A plain form needs no client-side SvelteKit runtime.
export const csr = false;

export const actions = {
	default: async ({ request, cookies, url }) => {
		// Every attempt counts against the sender's IP (LOGIN_LIMIT in wrangler.jsonc), so the
		// password can't be guessed at speed. Cloudflare sets cf-connecting-ip; clients can't.
		const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
		if (!(await env.LOGIN_LIMIT.limit({ key: ip })).success) return fail(429, { tooMany: true });

		let password;
		try {
			password = (await request.formData()).get('password');
		} catch {
			// Bodies that pass SvelteKit's content-type check but aren't form data, like text/plain.
			return fail(400);
		}
		if (typeof password !== 'string' || !(await signIn(cookies, password))) {
			return fail(401, { wrong: true });
		}
		// ?next= is kept because the form posts back to this same URL (it has no action=).
		redirect(303, safeNext(url.searchParams.get('next'), url.origin));
	}
} satisfies Actions;
