import type { Cookies } from '@sveltejs/kit';
import { SITE_PASSWORD } from '$app/env/private';
import { sameToken, tokenFor } from '../auth';

const COOKIE = 'site_auth';

/** When false, hooks.server.ts refuses every request, so nothing below runs without a password. */
export const passwordSet = Boolean(SITE_PASSWORD);

// SITE_PASSWORD is fixed for the life of an isolate, so its token is computed once.
let expected: Promise<string> | undefined;
const expectedToken = () => (expected ??= tokenFor(SITE_PASSWORD!));

export async function signedIn(cookies: Cookies): Promise<boolean> {
	return sameToken(cookies.get(COOKIE), await expectedToken());
}

/** Sets the sign-in cookie and returns true if `password` is right. */
export async function signIn(cookies: Cookies, password: string): Promise<boolean> {
	const token = await expectedToken();
	// An empty password would reach tokenFor(''), and WebCrypto refuses a zero-length key.
	if (!password || !sameToken(await tokenFor(password), token)) return false;
	cookies.set(COOKIE, token, {
		path: '/', httpOnly: true, sameSite: 'lax', maxAge: 60 * 60 * 24 * 30
	});
	return true;
}
