// Pure sign-in helpers, kept free of SvelteKit imports so auth.test.ts can run them under
// plain `node --test`. The cookie handling that uses them is in server/session.ts.

/**
 * The cookie value that proves a reader knows the password: an HMAC of a fixed
 * label, keyed by the password, so the password itself never sits in a cookie.
 * Changing SITE_PASSWORD changes the token, which signs everyone out. So does bumping
 * the 'site-auth-v1' label, without changing the password.
 *
 * The token never expires on the server. The cookie's maxAge only tells the browser
 * when to drop it, so a copied cookie works until the password or label changes.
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

/**
 * Where to send a reader after sign-in: ?next= resolved against our own origin, keeping
 * only its path and query, so browser quirks like "/\evil.com" can't send readers to
 * another site. Leading slashes are collapsed because dot segments ("/.//evil.com")
 * resolve to the path "//evil.com", which a browser reads as another host.
 */
export function safeNext(next: string | null, origin: string): string {
	const url = URL.parse(next ?? '/', origin);
	return url?.origin === origin ? '/' + url.pathname.replace(/^\/+/, '') + url.search : '/';
}
