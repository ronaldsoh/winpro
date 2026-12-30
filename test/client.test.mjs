import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WinProClient, WinProApiError } from '../sdk.mjs';
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
test('updates safely encodes literal search text without adding query fields', async () => {
  let url; const c = new WinProClient({ fetch: async u => { url = new URL(u); return json({ stories: [] }); } });
  await c.updates({ country: 'SG', search: 'A&B?category=guidance' });
  assert.equal(url.searchParams.get('search'), 'A&B?category=guidance'); assert.equal(url.searchParams.get('category'), null);
});
test('invalid filters are rejected before any network request', () => {
  const c = new WinProClient({ fetch: () => { throw Error('network must not run'); } });
  assert.throws(() => c.updates({ country: '../../admin' }), TypeError);
  assert.throws(() => c.updates({ category: 'write' }), TypeError);
  assert.throws(() => c.incident(0), TypeError);
});
test('cursor iteration is bounded and sends the returned cursor unchanged', async () => {
  const urls = []; const c = new WinProClient({ fetch: async u => { urls.push(new URL(u)); return json({ stories: [], next_cursor: urls.length === 1 ? 'opaque.token' : null }); } });
  const pages = []; for await (const page of c.pages({ country: 'MY' })) pages.push(page);
  assert.equal(pages.length, 2); assert.equal(urls[1].searchParams.get('cursor'), 'opaque.token'); assert.equal(urls[1].searchParams.has('country'), false);
});
test('rate limits expose Retry-After without automatic retry', async () => {
  let calls = 0; const c = new WinProClient({ fetch: async () => { calls++; return json({ code: 'rate_limited', message: 'Pause' }, 429, { 'Retry-After': '20' }); } });
  await assert.rejects(c.updates(), e => e instanceof WinProApiError && e.status === 429 && e.retryAfter === '20'); assert.equal(calls, 1);
});
test('MCP tool initialization and structured results work without credentials', async () => {
  const methods = []; const c = new WinProClient({ fetch: async (url, opts) => { const q = JSON.parse(opts.body); methods.push(q.method); if (q.method.startsWith('notifications/')) return new Response(null, { status: 202 }); return json({ jsonrpc: '2.0', id: 1, result: q.method === 'initialize' ? { protocolVersion: '2025-11-25' } : { isError: false, structuredContent: { country: 'SG', counts: { news: 2 } } } }); } });
  const result = await c.summary('SG'); assert.equal(result.counts.news, 2); assert.deepEqual(methods, ['initialize', 'notifications/initialized', 'tools/call']);
});
test('known-tool execution errors become actionable client errors', async () => {
  const c = new WinProClient({ fetch: async (url, opts) => { const q = JSON.parse(opts.body); if (q.method.startsWith('notifications/')) return new Response(null, { status: 202 }); return json({ jsonrpc: '2.0', id: 1, result: q.method === 'initialize' ? {} : { isError: true, structuredContent: { error: { code: 'unknown_country', message: 'Choose a known country', retryable: false } } } }); } });
  await assert.rejects(c.summary('ZZ'), e => e.code === 'unknown_country');
});
