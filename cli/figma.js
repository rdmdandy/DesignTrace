/**
 * The only file that talks to the internet, and only to https://api.figma.com.
 * It reads comments and the names of files, folders, pages and artboards. It writes one thing, and only after the
 * person switched voting on: the emoji of their own vote.
 */
const API = 'https://api.figma.com';
const KEY = /^[A-Za-z0-9]{10,80}$/;

const WHY = {
  401: 'Figma does not accept the token. It may have expired. Make a new one in Settings.',
  403: 'Figma refused. The token may have expired, may lack a permission, or your account cannot open this file.',
  404: 'Figma cannot find this file. It may have been moved or deleted, or your account cannot open it.',
  429: 'Figma asked us to slow down. DesignTrace waits and tries again.'
};

/** One question to Figma. The token travels in a header, so it is never followed to another address. */
async function ask(fetchImpl, token, path, opts) {
  let res;
  try {
    res = await fetchImpl(API + path, { redirect: 'error', signal: AbortSignal.timeout(60000), ...opts, headers: { 'X-Figma-Token': token, ...(opts && opts.headers) } });
  } catch (e) {
    const err = new Error('Figma cannot be reached. Is this computer offline?');
    err.offline = true;
    throw err;
  }
  if (res.status >= 200 && res.status < 300) {
    try { return await res.json(); } catch (e) {
      if (opts && opts.method) return {};
      throw new Error('Figma sent an answer that was cut off. Nothing was changed.');
    }
  }
  const err = new Error(WHY[res.status] || 'Figma answered with error ' + res.status + '. DesignTrace tries again.');
  err.status = res.status;
  err.retryAfter = Number(res.headers && res.headers.get && res.headers.get('retry-after')) || 0;
  throw err;
}

const file = (key) => { if (!KEY.test(key)) throw new Error('That is not a Figma file.'); return '/v1/files/' + key; };

/** Every comment of a file. An answer without a list is an error: it must never look like "all comments were deleted". */
async function comments(fetchImpl, token, key) {
  const got = await ask(fetchImpl, token, file(key) + '/comments');
  if (!got || !Array.isArray(got.comments)) throw new Error('Figma sent an answer without comments. Nothing was changed.');
  return got.comments.filter((c) => c && c.id != null);
}

/** What the file is called now, and the folder it is in. Needs file_metadata:read. */
async function about(fetchImpl, token, key) {
  const got = (await ask(fetchImpl, token, file(key) + '/meta')).file || {}, line = (v) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  return { name: line(got.name), folder: line(got.folder_name) };
}

/**
 * Where artboards are: the names above them (page, sections), their own name, and their biggest text.
 * One question for up to 40 of them. People with a View seat get only about 20 of these a month,
 * so the answers are kept in the record and never asked again.
 * loose: comments beside every artboard, [{ id, x, y }]. They get the nearest one.
 */
async function places(fetchImpl, token, key, ids, loose) {
  const out = {}, some = ids.slice(0, 40), base = file(key);
  if (some.length) {
    const got = await ask(fetchImpl, token, base + '?depth=6&ids=' + encodeURIComponent(some.join(',')));
    if (!got.document) throw new Error('Figma sent an answer without the file.');
    walk(got.document, [], (n, above) => { if (some.includes(n.id)) out[n.id] = { above, frame: String(n.name || ''), heading: heading(n) }; });
    some.forEach((id) => { if (!out[id]) out[id] = { gone: true }; });
  }
  if (loose.length) {
    const got = await ask(fetchImpl, token, base + '?depth=2'), all = [];
    ((got.document && got.document.children) || []).forEach((page) => (page.children || []).forEach((n) => { if (n.absoluteBoundingBox && /^(FRAME|SECTION|COMPONENT|COMPONENT_SET|INSTANCE)$/.test(n.type)) all.push([page, n, n.absoluteBoundingBox]); }));
    loose.forEach((c) => {
      let best = null, far = 1500;                         /* further away than this, it is about nothing in particular */
      all.forEach(([page, n, b]) => { const by = Math.hypot(Math.max(b.x - c.x, 0, c.x - b.x - b.width), Math.max(b.y - c.y, 0, c.y - b.y - b.height)); if (by < far) { far = by; best = { above: [String(page.name || '')], frame: String(n.name || ''), near: true }; } });
      out['c' + c.id] = best || { gone: true };
    });
  }
  return out;
}
function walk(n, above, each) { each(n, above); const next = n.type === 'CANVAS' || n.type === 'SECTION' ? above.concat(String(n.name || '')) : above; (n.children || []).forEach((k) => walk(k, next, each)); }
function heading(n) {
  let best = null;
  (function look(x) {
    if (x.visible === false) return;
    const text = x.type === 'TEXT' && String(x.characters || '').replace(/\s+/g, ' ').trim(), size = (x.style && x.style.fontSize) || 0, y = x.absoluteBoundingBox ? x.absoluteBoundingBox.y : 0;
    if (text && text.length > 2 && text.length <= 50 && /\p{L}{2}/u.test(text) && (!best || size > best.size || (size === best.size && y < best.y))) best = { text, size, y };
    (x.children || []).forEach(look);
  })(n);
  return best ? best.text : '';
}

/** Is the token good, and whose is it? The name is '' when the token may not tell. */
async function me(fetchImpl, token) {
  try { return String((await ask(fetchImpl, token, '/v1/me')).handle || ''); }
  catch (e) {
    if (e.status === 403) return '';                      /* the token has no "current user" permission: fine */
    if (e.status === 401) throw new Error('Figma does not accept this token. Copy it again, or make a new one.');
    throw e;
  }
}

const reactions = (key, comment) => { if (!/^\d{1,40}$/.test(comment)) throw new Error('That is not a Figma comment.'); return file(key) + '/comments/' + comment + '/reactions'; };
const react = (fetchImpl, token, key, comment, emoji) => ask(fetchImpl, token, reactions(key, comment), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ emoji }) });
const unreact = (fetchImpl, token, key, comment, emoji) => ask(fetchImpl, token, reactions(key, comment) + '?emoji=' + encodeURIComponent(emoji), { method: 'DELETE' });

module.exports = { API, KEY, ask, comments, about, places, me, react, unreact };
