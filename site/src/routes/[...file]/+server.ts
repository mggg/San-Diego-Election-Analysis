import { error } from '@sveltejs/kit';
import { version } from '$app/env';
import type { RequestHandler } from './$types';

/*
 * The report's private files: the page docs/index.html, its data/, and its figures in
 * assets/. They're compiled into the Worker rather than copied to static/, because
 * Cloudflare serves static/ without running hooks.server.ts, and that would skip the
 * password check. Setting assets.run_worker_first doesn't change that: adapter-cloudflare's
 * worker still serves every static/ file before SvelteKit runs. Only docs/{css,js,fonts}
 * are public (see "static" in package.json). Figures must be PNGs; nothing else is served.
 */
const files = {
	...import.meta.glob(['../../../../docs/index.html', '../../../../docs/data/**/*.json'], {
		query: '?raw',
		import: 'default'
	}),
	// ?inline gives a base64 data: URL, since ?raw would mangle binary files.
	...import.meta.glob('../../../../docs/assets/*.png', { query: '?inline', import: 'default' })
} as Record<string, () => Promise<string>>;

const byPath = new Map(
	Object.entries(files).map(([key, load]) => [key.slice(key.indexOf('/docs/') + 6), load])
);

const TYPES: Record<string, string> = {
	html: 'text/html; charset=utf-8',
	json: 'application/json',
	png: 'image/png'
};

// The files change only on deploy, so a reader's browser keeps them and revalidates against
// the build version, getting an empty 304 until the next deploy. Weak, because Cloudflare
// weakens strong ETags when it compresses a response.
const CACHE = { etag: `W/"${version}"`, 'cache-control': 'private, no-cache' };

// Uint8Array.fromBase64 is ~100x faster than the per-byte fallback, which only Node 24 needs.
const fromBase64 = (b64: string) =>
	Uint8Array.fromBase64?.(b64) ?? Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

export const GET: RequestHandler = async ({ params, request }) => {
	const path = params.file || 'index.html';
	const load = byPath.get(path);
	if (!load) error(404);
	if (request.headers.get('if-none-match') === CACHE.etag) {
		return new Response(null, { status: 304, headers: CACHE });
	}

	const ext = path.slice(path.lastIndexOf('.') + 1);
	const content = await load();
	const body = ext === 'png' ? fromBase64(content.slice(content.indexOf(',') + 1)) : content;
	return new Response(body, { headers: { ...CACHE, 'content-type': TYPES[ext] } });
};
