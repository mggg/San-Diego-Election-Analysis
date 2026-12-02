// Run with `npm test` (node --test; Node 24+ runs TypeScript directly).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { safeNext, sameToken, tokenFor } from './auth.ts';

const ORIGIN = 'https://san-diego.districtr-ddri.org';

test('tokenFor is HMAC-SHA256(password, "site-auth-v1") as lowercase hex', async () => {
	const expected = createHmac('sha256', 'pw').update('site-auth-v1').digest('hex');
	assert.equal(await tokenFor('pw'), expected);
	assert.notEqual(await tokenFor('pw'), await tokenFor('pw2'));
});

test('sameToken accepts only an identical token', async () => {
	const t = await tokenFor('pw');
	const flip = (i: number) => t.slice(0, i) + (t[i] === '0' ? '1' : '0') + t.slice(i + 1);
	assert.equal(sameToken(t, t), true);
	assert.equal(sameToken(undefined, t), false); // no cookie
	assert.equal(sameToken('', t), false); // empty cookie
	assert.equal(sameToken(t.slice(0, -1), t), false); // shorter
	assert.equal(sameToken(t + '0', t), false); // longer
	assert.equal(sameToken(flip(0), t), false); // first char differs
	assert.equal(sameToken(flip(63), t), false); // last char differs
	assert.equal(sameToken('0'.repeat(64), t), false); // forged
});

test('safeNext keeps same-origin paths and queries', () => {
	assert.equal(safeNext(null, ORIGIN), '/');
	assert.equal(safeNext('/', ORIGIN), '/');
	assert.equal(safeNext('/data/manifest.json?a=1#frag', ORIGIN), '/data/manifest.json?a=1');
	assert.equal(safeNext('?x=1', ORIGIN), '/?x=1');
	assert.equal(safeNext('/%0d%0aSet-Cookie:x=1', ORIGIN), '/%0d%0aSet-Cookie:x=1');
	assert.equal(safeNext('/.//evil.com', ORIGIN), '/evil.com');
	assert.equal(safeNext('https://evil.com/x', ORIGIN), '/');
});

// Each of these was, or could be, an open redirect. The first two are the bypasses
// that commits 7667d4a and c42b2b9 fixed.
const HOSTILE = [
	'/\\evil.com',
	'/.//evil.com',
	'/a/..//evil.com',
	'//evil.com',
	'///evil.com',
	'\\\\evil.com',
	'/\t/evil.com',
	'/\n/evil.com',
	'https://evil.com/x',
	'http:evil.com',
	'javascript:alert(1)'
];

for (const origin of [ORIGIN, 'http://127.0.0.1:8787']) {
	test(`safeNext never leaves ${origin}`, () => {
		for (const next of HOSTILE) {
			const out = safeNext(next, origin);
			// What a browser does with the Location header: resolve it against the current page.
			assert.equal(new URL(out, origin).origin, origin, `${JSON.stringify(next)} -> ${out}`);
			assert.match(out, /^\/(?![/\\])/, `${JSON.stringify(next)} -> ${out}`);
		}
	});
}
