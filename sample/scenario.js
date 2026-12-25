/**
 * Synthetic data in the exact shape of the Figma REST API. No real people or files.
 *
 * The story (all times UTC, 4 March 2026):
 *   14:00  design presentation of v1
 *   14:30  stakeholders leave comments          -> sync 1 at 14:45
 *   16:20+ designer replies, edits, resolves    -> sync 2 at 17:00
 *   next morning: one comment was deleted        -> sync 3 at 09:00
 */
const FILE_KEY = 'DEMOfileKEY0123456789';

const user = (handle) => ({ handle, id: handle.toLowerCase() });
const at = (hhmm, day = '04') => `2026-03-${day}T${hhmm}:00.000Z`;
const pin = (nodeId) => ({ node_id: nodeId, node_offset: { x: 10, y: 10 } });

const c1 = { id: '1001', parent_id: '', user: user('Amy'), created_at: at('14:32'), resolved_at: null, message: 'CVV field is hard to find', client_meta: pin('10:1'), order_id: '1', reactions: [] };
const c2 = { id: '1002', parent_id: '', user: user('Ben'), created_at: at('14:35'), resolved_at: null, message: 'Can we show card brand logos?', client_meta: pin('10:1'), order_id: '2', reactions: [] };
const c3 = { id: '1003', parent_id: '', user: user('Chloe'), created_at: at('14:38'), resolved_at: null, message: 'Wallet list should show the balance', client_meta: pin('20:5'), order_id: '3', reactions: [] };
const c4 = { id: '1004', parent_id: '', user: user('Dan'), created_at: at('14:40'), resolved_at: null, message: 'Do we still need promo codes at launch?', client_meta: { x: 400, y: 120 }, order_id: '4', reactions: [] };

const r1 = { id: '1005', parent_id: '1001', user: user('Dee (designer)'), created_at: at('16:20'), resolved_at: null, message: 'Moved CVV beside the expiry date in v2', client_meta: null, order_id: null, reactions: [{ user: user('Ben'), emoji: ':+1:', created_at: at('16:25') }] };
const r2 = { id: '1006', parent_id: '1001', user: user('Amy'), created_at: at('16:30'), resolved_at: null, message: 'Agreed, much clearer', client_meta: null, order_id: null, reactions: [] };
const r3 = { id: '1007', parent_id: '1004', user: user('Dan'), created_at: at('16:50'), resolved_at: null, message: 'Decision: drop promo codes for launch', client_meta: null, order_id: null, reactions: [] };
const c5 = { id: '1008', parent_id: '', user: user('Ben'), created_at: at('16:45'), resolved_at: null, message: 'The v1 layout was better on mobile', client_meta: pin('10:1'), order_id: '5', reactions: [] };
const r4 = { id: '1009', parent_id: '1008', user: user('Dee (designer)'), created_at: at('08:40', '05'), resolved_at: null, message: 'v3: v1 layout on mobile, v2 on desktop', client_meta: null, order_id: null, reactions: [] };

const frames = { '10:1': 'Card form', '20:5': 'Wallet' };
const versions = [
  { id: 'v-a', created_at: at('13:50'), label: 'v1 for review', description: '', user: user('Dee (designer)') },
  { id: 'v-auto', created_at: at('15:10'), label: null, description: null, user: user('Dee (designer)') },
  { id: 'v-b', created_at: at('16:15'), label: 'v2 after review', description: '', user: user('Dee (designer)') }
];

const syncs = [
  { now: at('14:45'), figma: { comments: [c1, c2, c3, c4], versions: versions.slice(0, 1), frames } },
  {
    now: at('17:00'),
    figma: {
      comments: [
        { ...c1, resolved_at: at('16:35') },
        { ...c2, message: 'Can we show card brand logos? Visa and Mastercard only' },
        c3, { ...c4, resolved_at: at('16:55') }, r1, r2, r3, c5
      ],
      versions, frames
    }
  },
  {
    now: at('09:00', '05'),
    figma: {
      comments: [
        { ...c1, resolved_at: at('16:35') },
        { ...c2, message: 'Can we show card brand logos? Visa and Mastercard only' },
        { ...c4, resolved_at: at('16:55') }, r1, r2, r3, c5, r4
      ],
      versions, frames
    }
  }
];

/**
 * What the designer types into the sheet between syncs. Columns are 0-based.
 * resync() re-plans from the sheet alone (no Figma call), like pressing "Sync now" offline.
 */
const filing = [
  (wb) => {
    wb.edit('Inbox', 0, '1001', { 5: 'Checkout / Payment / Card form', 6: 'v1' });
    wb.edit('Inbox', 0, '1002', { 5: 'Checkout/Payment/Card form', 6: 'v1' });
    wb.edit('Inbox', 0, '1003', { 5: 'Checkout / Payment / Wallet', 6: 'v1' });
    wb.edit('Inbox', 0, '1004', { 5: 'Checkout / Payment / Promo code' });
  },
  (wb, resync) => {
    wb.edit('Inbox', 0, '1001', { 7: 'v2', 8: 'CVV sits beside expiry: fewer missed fields' });
    wb.edit('Inbox', 0, '1008', { 6: 'v1', 7: 'v3' });
    wb.edit('Functions', 0, 'Checkout / Payment / Promo code', { 3: '2026-03-04' });
    wb.edit('Functions', 0, 'Checkout / Payment / Card form', { 1: 'Focus' });
    resync(); // the v2 and v3 rows appear in the Versions tab; now describe them
    wb.edit('Versions', 1, 'v2', { 3: 'CVV moved beside expiry' });
    wb.edit('Versions', 1, 'v3', { 3: 'v1 layout on mobile, v2 on desktop' });
  },
  () => {}
];

module.exports = { FILE_KEY, syncs, filing, settings: { fileKey: FILE_KEY, timeZone: 'UTC', bucket: 'day' } };
