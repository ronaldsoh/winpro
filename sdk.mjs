const ORIGIN = 'https://winpro.com.sg';
const CATEGORIES = new Set(['news', 'incidents', 'vulnerabilities', 'threats', 'reports', 'ransomware', 'regulation', 'guidance']);
const FILTERS = new Set(['country', 'category', 'month', 'language', 'search', 'page', 'incident_page', 'cursor']);
export class WinProApiError extends Error {
  constructor(message, { status = 0, code = 'request_failed', retryAfter = null } = {}) {
    super(message); this.name = 'WinProApiError'; this.status = status; this.code = code; this.retryAfter = retryAfter;
  }
}
function country(value, all = true) {
  if (typeof value !== 'string' || !new RegExp(all ? '^(?:[A-Z]{2}|ALL)$' : '^[A-Z]{2}$').test(value)) throw new TypeError('Use an uppercase ISO alpha-2 country, XK, or ALL where supported.');
  return value;
}
export class WinProClient {
  #fetch; #ready;
  constructor({ fetch: fetcher = globalThis.fetch } = {}) {
    if (typeof fetcher !== 'function') throw new TypeError('A Fetch-compatible function is required.');
    this.#fetch = fetcher;
  }
  async #request(path, options = {}) {
    const response = await this.#fetch(new URL(path, ORIGIN), {
      ...options, signal: AbortSignal.timeout(20000),
      headers: { Accept: 'application/json, text/event-stream', 'User-Agent': 'WinPro-Cybersecurity-Client/1.1.0 (+https://winpro.com.sg/developers/client/)', ...(options.body ? { 'Content-Type': 'application/json' } : {}) }
    });
    if (response.status === 202 || response.status === 204) return null;
    let body;
    try { body = await response.json(); } catch { throw new WinProApiError('The service did not return JSON. Retain the last successful result.', { status: response.status }); }
    if (!response.ok) throw new WinProApiError(body.message || body.detail || 'The public data request failed.', { status: response.status, code: body.code || 'http_error', retryAfter: response.headers.get('Retry-After') });
    return body;
  }
  updates(filters = { country: 'SG' }) {
    for (const key of Object.keys(filters)) if (!FILTERS.has(key)) throw new TypeError(`Unknown filter: ${key}`);
    if ('country' in filters) country(filters.country);
    if ('category' in filters && !CATEGORIES.has(filters.category)) throw new TypeError('Use a documented category such as news or incidents.');
    if ('month' in filters && !/^\d{4}-(?:0[1-9]|1[0-2])$/.test(filters.month)) throw new TypeError('Month must be YYYY-MM.');
    if ('search' in filters && (typeof filters.search !== 'string' || filters.search.length > 200)) throw new TypeError('Search must be text up to 200 characters.');
    for (const key of ['page', 'incident_page']) if (key in filters && (!Number.isInteger(filters[key]) || filters[key] < 1 || filters[key] > 1000)) throw new TypeError(`${key} must be an integer from 1 to 1000.`);
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
    return this.#request('/wp-json/wpafm/v1/archive?' + query);
  }
  async *pages(filters = { country: 'SG' }, { maxPages = 10 } = {}) {
    if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > 1000) throw new TypeError('maxPages must be 1 to 1000.');
    let next = filters; const seen = new Set();
    for (let i = 0; i < maxPages; i++) {
      const result = await this.updates(next); yield result;
      if (!result.next_cursor) return;
      if (seen.has(result.next_cursor)) throw new WinProApiError('The server repeated a continuation cursor. Stop and restart the search.');
      seen.add(result.next_cursor); next = { cursor: result.next_cursor };
    }
  }
  incident(id) {
    if (!Number.isSafeInteger(id) || id < 1) throw new TypeError('Use a positive incident ID from the incidents array.');
    return this.#request('/wp-json/wpafm/v1/archive/incident/' + id);
  }
  async #rpc(method, params, id = 1) {
    const result = await this.#request('/cybersecurity-api/archive/mcp', { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', ...(id === undefined ? {} : { id }), method, params }) });
    if (result?.error) throw new WinProApiError(result.error.message, { code: String(result.error.code) });
    return result?.result;
  }
  async #tool(name, args) {
    if (!this.#ready) this.#ready = (async () => {
      await this.#rpc('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'winpro-cybersecurity-client', version: '1.1.0' } });
      await this.#request('/cybersecurity-api/archive/mcp', { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} }) });
    })().catch(error => { this.#ready = null; throw error; });
    await this.#ready;
    const result = await this.#rpc('tools/call', { name, arguments: args });
    let data = result?.structuredContent;
    if (!data) { try { data = JSON.parse(result?.content?.find(item => item.type === 'text')?.text || 'null'); } catch {} }
    if (result?.isError || data?.error) throw new WinProApiError(data?.error?.message || 'The read-only tool failed.', { code: data?.error?.code || 'tool_error' });
    if (!data || typeof data !== 'object') throw new WinProApiError('The tool returned no structured result.');
    return data;
  }
  summary(code) { return this.#tool('country_summary', { country: country(code) }); }
  claims(code, { search, page } = {}) {
    country(code, false);
    if (search !== undefined && (typeof search !== 'string' || search.length > 200)) throw new TypeError('Search must be text up to 200 characters.');
    if (page !== undefined && (!Number.isInteger(page) || page < 1 || page > 1000)) throw new TypeError('page must be 1 to 1000.');
    return this.#tool('list_ransomware_claims', { country: code, ...(search === undefined ? {} : { search }), ...(page === undefined ? {} : { page }) });
  }
}
