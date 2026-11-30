import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/*
 * The report's private files: the page docs/index.html, its data/, and its figures in
 * assets/. They're compiled into the Worker rather than copied to static/, because
 * Cloudflare serves static/ without running hooks.server.ts, and that would skip the
 * password check. Only docs/{css,js,fonts} are public (see "static" in package.json).
 *
 * ponytail: the whole report is bundled into the Worker (~0.3 MB gzipped today). Move
 * data/ to R2 if it gets near the Worker size limit (3 MB free / 10 MB paid, compressed).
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

export const GET: RequestHandler = async ({ params }) => {
	const path = params.file || 'index.html';
	const load = byPath.get(path);
	if (!load) error(404);

	const ext = path.slice(path.lastIndexOf('.') + 1);
	const content = await load();
	const body =
		ext === 'png' ? Uint8Array.from(atob(content.split(',')[1]), (c) => c.charCodeAt(0)) : content;
	return new Response(body, { headers: { 'content-type': TYPES[ext] } });
};
