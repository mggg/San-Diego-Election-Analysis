export const AUTH_COOKIE = 'site_auth';

/**
 * The cookie value that proves a reader knows the password: an HMAC of a fixed
 * label, keyed by the password, so the password itself never sits in a cookie.
 * Changing SITE_PASSWORD changes the token, which signs everyone out.
 */
export async function tokenFor(password: string): Promise<string> {
	const enc = new TextEncoder();
	const key = await crypto.subtle.importKey(
		'raw', enc.encode(password), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
	);
	const mac = await crypto.subtle.sign('HMAC', key, enc.encode('site-auth-v1'));
	return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Compares two tokens in constant time, so response timing can't reveal how much matched. */
export function sameToken(a: string | undefined, b: string): boolean {
	if (a?.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < b.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return diff === 0;
}
