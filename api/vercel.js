import {createHash} from 'node:crypto';
import {api} from '../api.mjs';

// Demo storage is per-instance and temporary; use a shared database for durable data.
const records = new Map();
const bucket = {
  async get(key) { const value = records.get(key); return value === undefined ? null : {text: async () => value, etag: createHash('sha256').update(value).digest('hex')}; },
  async put(key, value, options = {}) {
    const current = await this.get(key), condition = options.onlyIf;
    if (condition?.etagMatches && current?.etag !== condition.etagMatches) return null;
    if (condition?.etagDoesNotMatch === '*' && current) return null;
    records.set(key, String(value));
    return {etag: createHash('sha256').update(String(value)).digest('hex')};
  },
  async delete(key) { records.delete(key); },
  async list({prefix = '', limit = 1000, cursor} = {}) {
    const keys = [...records.keys()].filter(key => key.startsWith(prefix)).sort();
    const start = cursor ? Number(cursor) : 0;
    return {objects: keys.slice(start, start + limit).map(key => ({key})), truncated: start + limit < keys.length, cursor: String(start + limit)};
  },
};

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const route = url.searchParams.get('__route');
    if (!route) return new Response('Not found', {status: 404});
    url.pathname = `/api/${route}`;
    url.searchParams.delete('__route');
    // Disable staff mutations on this public demo until durable authentication is configured.
    if (url.pathname.startsWith('/api/staff/')) return Response.json({error: 'Staff editing is disabled on this demo.'}, {status: 403});
    const env = {...process.env, BUCKET: bucket};
    return api(new Request(url, request), env);
  },
};

