/**
 * A pretend Figma for tests: people comment, reply, react, resolve, edit and
 * delete, and the app reads it through the same requests as the real one.
 * Nothing here talks to the internet. Made-up data only.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Config } = require('../cli/config.js');

const TOKEN = 'figd_made-up-token-for-tests', KEY = 'DEMOfileKEY0123456789';
const LINK = 'https://www.figma.com/design/' + KEY + '/Checkout-redesign?node-id=0-1';

function fakeFigma() {
  const w = { files: {}, calls: [], scopes: ['read', 'content', 'meta', 'me'], tokenOwner: 'Dee', fail: 0, retryAfter: 0, offline: false, broken: null, nextId: 1000, now: Date.parse('2026-03-04T14:00:00Z') };
  const answer = (status, body) => ({ status, json: async () => { if (body === undefined) throw new SyntaxError('cut off'); return JSON.parse(JSON.stringify(body)); }, headers: { get: (n) => (n === 'retry-after' && w.retryAfter ? String(w.retryAfter) : null) } });
  const file = (key) => w.files[key] || (w.files[key] = { comments: [], frames: {} });
  const find = (id, key) => file(key || KEY).comments.find((c) => c.id === String(id));
  const user = (handle) => ({ id: 'u-' + handle, handle, img_url: 'https://pictures.example/' + encodeURIComponent(handle) });
  const iso = () => new Date(w.now).toISOString();

  /* what people do in Figma. Each takes a minute */
  w.wait = (minutes) => { w.now += minutes * 60000; };
  w.comment = (who, message, o) => {
    o = o || {}; w.wait(1);
    const id = String(++w.nextId), f = file(o.file || KEY);
    if (o.frame && !f.frames[o.frame]) f.frames[o.frame] = { name: o.name || 'Frame', page: o.page || 'Page 1', section: o.section, heading: o.heading, x: Object.keys(f.frames).length * 1000 };
    f.comments.push({ id, uuid: 'x' + id, file_key: o.file || KEY, parent_id: o.to ? String(o.to) : '', user: user(who), created_at: iso(), resolved_at: null, message, client_meta: o.to ? null : o.frame ? { node_id: o.frame, node_offset: { x: 1, y: 2 } } : { x: o.x == null ? 1e6 : o.x, y: 5 }, order_id: o.to ? null : id, reactions: [] });
    return id;
  };
  w.reply = (who, to, message, o) => w.comment(who, message, { ...o, to });
  w.resolve = (id, key) => { w.wait(1); find(id, key).resolved_at = iso(); };
  w.reopen = (id, key) => { w.wait(1); find(id, key).resolved_at = null; };
  w.edit = (id, message, key) => { w.wait(1); find(id, key).message = message; };
  w.remove = (id, key) => { w.wait(1); const f = file(key || KEY); f.comments = f.comments.filter((c) => c.id !== String(id)); };
  w.react = (who, id, emoji, key) => { find(id, key).reactions.push({ user: user(who), emoji, created_at: iso() }); };

  w.fetch = async (url, opts) => {
    opts = opts || {};
    const u = new URL(url), method = opts.method || 'GET';
    w.calls.push({ method, url: String(url), headers: { ...opts.headers }, redirect: opts.redirect });
    if (w.offline) throw new TypeError('fetch failed', { cause: { code: 'ENOTFOUND' } });
    if (u.origin !== 'https://api.figma.com') throw new Error('Not allowed to call ' + u.origin);
    if ((opts.headers || {})['X-Figma-Token'] !== TOKEN) return answer(401, {});
    if (w.fail) return answer(w.fail, {});
    if (w.broken) return answer(200, w.broken.body);
    if (u.pathname === '/v1/me') return w.scopes.includes('me') ? answer(200, { id: '1', handle: w.tokenOwner, email: 'made-up@example.com', img_url: '' }) : answer(403, {});
    const m = /^\/v1\/files\/([A-Za-z0-9]+)(?:\/(comments|meta)(?:\/(\d+)\/reactions)?)?$/.exec(u.pathname);
    if (!m || !w.files[m[1]]) return answer(404, {});
    const f = w.files[m[1]];
    if (m[3]) {
      if (!w.scopes.includes('write')) return answer(403, {});
      const c = f.comments.find((x) => x.id === m[3]);
      if (!c) return answer(404, {});
      if (method === 'POST') { w.react(w.tokenOwner, c.id, JSON.parse(opts.body).emoji, m[1]); return answer(200, {}); }
      if (method === 'DELETE') { c.reactions = c.reactions.filter((r) => !(r.user.handle === w.tokenOwner && r.emoji === u.searchParams.get('emoji'))); return answer(200, {}); }
    }
    if (method !== 'GET') return answer(405, {});
    if (m[2] === 'comments') return answer(200, { comments: f.comments });
    if (m[2] === 'meta') return w.scopes.includes('meta') ? answer(200, { file: { name: f.name || '', folder_name: f.folder || '', editorType: 'figma' } }) : answer(403, {});
    if (!w.scopes.includes('content')) return answer(403, {});
    if (w.namesFail) return answer(w.namesFail, {});
    /* the file as a tree: page > section > artboard > a big and a small text */
    const ids = (u.searchParams.get('ids') || '').split(',').filter(Boolean), pages = {}, box = (x) => ({ x, y: 0, width: 400, height: 800 });
    Object.entries(f.frames).forEach(([id, a]) => {
      const page = pages[a.page] || (pages[a.page] = { id: 'p' + a.page, name: a.page, type: 'CANVAS', children: [] });
      if (ids.length && !ids.includes(id)) return;
      let into = page;
      if (a.section) { into = page.children.find((n) => n.name === a.section); if (!into) page.children.push(into = { id: 's' + a.section, name: a.section, type: 'SECTION', absoluteBoundingBox: box(a.x), children: [] }); }
      into.children.push({ id, name: a.name, type: 'FRAME', absoluteBoundingBox: box(a.x), children: a.heading ? [{ type: 'FRAME', children: [{ type: 'TEXT', characters: 'Small print', style: { fontSize: 11 } }, { type: 'TEXT', characters: a.heading, style: { fontSize: 32 } }] }] : [] });
    });
    return answer(200, { name: 'Made up', document: { id: '0:0', type: 'DOCUMENT', children: Object.values(pages) } });
  };
  return w;
}

const tempFolder = (name) => fs.mkdtempSync(path.join(os.tmpdir(), 'designtrace-' + (name || 'home') + '-'));
const freshConfig = () => new Config(tempFolder());

/** A browser, more or less: talks to the real app over real HTTP. */
function browser(appUrl) {
  const base = new URL(appUrl), key = base.searchParams.get('k');
  const get = (p, o) => fetch(base.origin + p + (p.includes('?') ? '&' : '?') + 'k=' + key, { redirect: 'manual', ...o });
  const post = async (p, body) => (await get(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  return { base, key, get, post, state: async () => (await get('/api/state')).json(), data: async (file) => (await get('/api/data?file=' + (file || KEY))).json() };
}

module.exports = { TOKEN, KEY, LINK, fakeFigma, freshConfig, tempFolder, browser };
