/**
 * Writes design/chat-prototype.html: a clickable prototype of the chat and the
 * function tree, with made-up comments. It is the real app screen
 * (cli/app-page.js), only nothing is saved.
 * Also writes design/shared-example.html, one such file. Run by build.js.
 */
const page = require('../cli/app-page.js');
const C = require('../cli/chat.js');

const say = (who, at, text, more) => ({ kind: 'say', who, at: '2026-03-' + at, text, ...more });
const version = (name, at) => ({ kind: 'version', name, at: '2026-03-' + at });
const vote = (yes, no, think) => ({ reactions: [[yes, ':white_check_mark:'], [no, ':x:'], [think, ':thinking_face:']].flatMap(([who, emoji]) => (who || []).map((w) => ({ who: w, emoji }))) });
const DATA = {
  file: 'Checkout redesign', folder: 'Shop 2026', me: 'Dee',
  functions: [{ id: '1', name: 'Checkout', parent: '' }, { id: '2', name: 'Card form', parent: '1' }, { id: '3', name: 'Promo code', parent: '1' }, { id: '4', name: 'Onboarding', parent: '' }, { id: '5', name: 'Welcome screen', parent: '4' }, { id: '7', name: 'Receipt', parent: '' }],
  threads: [
    { id: 'a', fn: '2', frame: 'Card form', resolved: '2026-03-04 16:35', items: [version('v1 First design', '04 14:00'), say('Amy', '04 14:32', 'I cannot find the CVV field. It is so far below the rest.'), say('Ben', '04 14:36', 'Same here, I scrolled past it.'), say('Dee', '04 16:20', 'I moved it beside the expiry date. OK like this?', vote(['Amy', 'Ben', 'Chloe'])), say('Dee', '04 16:34', 'Decision: CVV sits beside the expiry date, because two of three reviewers missed it at the bottom.')] },
    { id: 'b', fn: '2', frame: 'Card form, mobile', items: [version('v2 CVV beside expiry', '04 16:40'), say('Ben', '04 16:45', 'On my phone this row is too narrow now. v1 was better there.', vote(['Chloe'], ['Dan'])), say('Dee', '05 08:40', 'What if we stack the fields on mobile only?', vote(['Ben', 'Chloe'], [], ['Dan']))] },
    { id: 'h', fn: '2', frame: 'Card form', resolved: '2026-03-05 10:20', items: [version('v3 Stacked on mobile', '05 10:00'), say('Chloe', '05 10:12', 'Please make the error text red.')] },
    { id: 'c', fn: '3', frame: 'Order summary', resolved: '2026-03-05 11:15', items: [say('Dan', '04 14:40', 'Do we still need promo codes at launch?', vote([], ['Amy', 'Chloe'])), say('Dee', '04 15:05', 'Only 2 % of people use one. I would drop it.'), say('Dan', '05 10:50', 'Fine with me. Legal agrees too.', { was: 'Fine with me, but let me ask legal.', edited: '2026-03-05 11:10' }), say('Dee', '05 10:55', 'Please do. I will wait.'), say('Dee', '05 11:14', 'Decision: No promo codes at launch. We look at it again after three months.')] },
    { id: 'd', fn: '5', frame: 'Welcome', items: [say('Chloe', '05 09:10', 'Can the first screen say what the app does? I had to guess.', vote(['Amy', 'Ben'])), say('Dee', '05 09:40', 'AI update: Added one sentence under the title: "Pay your team in two taps."', vote(['Chloe']))] },
    { id: 'e', fn: '', frame: 'Card form', items: [say('Amy', '05 13:02', 'Can we show the card logos, so I know which cards work?', vote(['Ben'], [], ['Dee']))] },
    { id: 'f', fn: '', frame: 'Order summary', items: [say('Chloe', '05 13:20', 'Can we show the total here too?', vote(['Amy'])), say('Dan', '05 13:31', 'Yes, with tax included.')] },
    { id: 'k', fn: '1', frame: 'Checkout overview', items: [say('Ben', '05 11:30', 'Are three steps too many for one payment?')] },
    { id: 'l', fn: '7', frame: 'Receipt', items: [say('Dan', '05 12:10', 'Can people download this as a PDF?', vote(['Amy']))] },
    { id: 'g', fn: '', frame: 'Sign up', items: [say('Dan', '05 14:05', 'Is the phone number really needed?', { gone: true })] },
    { id: 'i', fn: '', frame: 'Welcome', resolved: '2026-03-05 15:10', items: [say('Ben', '05 14:20', 'Typo: "Wellcome".')] },
    { id: 'j', fn: '', frame: 'Card form, mobile', items: [say('Amy', '05 14:32', 'The Pay button hides behind the keyboard.', vote(['Ben', 'Chloe']))] }
  ]
};

/** A second Figma file, so that a search over all files has something to find. */
const OTHER = { file: 'Team settings', folder: 'Account', me: 'Dee', functions: [{ id: '1', name: 'Members', parent: '' }, { id: '2', name: 'Invite', parent: '1' }],
  threads: [{ id: 'a', fn: '2', frame: 'Invite by email', resolved: '2026-03-02 16:00', items: [version('v1 One address at a time', '01 09:00'), say('Amy', '02 09:30', 'Can I paste ten addresses at once?', vote(['Ben', 'Dan']))] }, { id: 'b', fn: '1', frame: 'Member list', items: [say('Dan', '03 11:00', 'On my phone the menu covers the names.', vote([], [], ['Dee']))] }, { id: 'c', fn: '', frame: 'Member list', items: [say('Chloe', '03 15:45', 'Who may remove a member? Only the owner?')] }] };

/** More files, as in a real team: in folders, some busy and some quiet. */
const small = (file, folder, list) => ({ file, folder, me: 'Dee', functions: [...new Set(list.map((x) => x[0]).filter(Boolean))].map((name, i) => ({ id: String(i + 1), name, parent: '' })),
  threads: list.map(([fn, frame, who, at, text, resolved], i, all) => ({ id: 'abc'[i], fn: fn ? String([...new Set(all.map((x) => x[0]).filter(Boolean))].indexOf(fn) + 1) : '', frame, ...(resolved ? { resolved: '2026-03-' + resolved } : {}), items: [say(who, at, text)] })) });
const MORE = [
  small('Mobile app v4', 'Shop 2026', [['Product page', 'Product page', 'Ben', '05 12:40', 'Can the photos be larger on a small phone?'], ['Search', 'Search results', 'Amy', '04 17:10', 'I expected the filter on top.', '05 09:00']]),
  small('Gift cards', 'Shop 2026', [['', 'Frame 7', 'Chloe', '02 10:15', 'Is this the old blue?']]),
  small('Sign in', 'Account', [['Password', 'Forgot password', 'Dan', '04 09:20', 'How long is the link in the email valid?'], ['Sign in', 'Sign in', 'Amy', '03 14:05', 'Can I see what I type?', '04 08:30']]),
  small('Profile', 'Account', [['Photo', 'Change photo', 'Ben', '01 16:30', 'What if I have no photo?', '02 11:00']]),
  small('Components', 'Design system', [['Buttons', 'Buttons', 'Chloe', '03 10:00', 'Do we still need the small one?'], ['Colours', 'Colours', 'Dan', '02 13:45', 'Is the grey text strong enough to read?', '03 09:00']]),
  small('Icons', 'Design system', [['', 'Frame 3', 'Amy', '01 09:10', 'The bin looks like a cup.']]),
  small('Old website', 'Archive', [['Home', 'Home', 'Ben', '01 08:20', 'Why did we drop the big picture?', '01 15:00']]),
  small('Ideas and sketches', '', [['', 'Frame 1', 'Dee', '02 18:00', 'Keep this one for later.']])
], FILES = [DATA, OTHER, ...MORE];

// Links look like real ones: file, frame, comment. The file does not exist.
FILES.flatMap((f) => f.threads).forEach((x, i) => { x.link = 'https://www.figma.com/design/MadeUpExampleFile/?node-id=1-' + (i + 2) + '#' + (1001 + i); });

// Every message and version needs a name of its own and a moment, as in the app.
FILES.forEach((f, n) => { f.key = 'demo' + (n + 1); f.threads.forEach((x) => x.items.forEach((m, i) => { x.node = x.frame; m.id = x.id + i; m.utc = m.at.replace(' ', 'T'); if (m.edited) m.editedUtc = m.edited.replace(' ', 'T'); })); });

/** What Figma sends while the prototype is open, one press at a time. */
const came = (id, who, at, text) => ({ ...say(who, at, text), id, utc: '2026-03-' + at.replace(' ', 'T') }), thread = (id, fn, frame, m) => ({ id, fn, frame, node: frame, link: 'https://www.figma.com/design/MadeUpExampleFile/?node-id=2-1#2001', items: [m] });
const STEPS = [
  { button: 'Someone comments', thread: thread('n1', '2', 'Card form', came('n1a', 'Amy', '05 15:20', 'Can the card number get spaces while I type?')), tell: 'Amy pinned a comment on the artboard "Card form", so it went to that function.' },
  { button: 'Someone replies', on: 'b', say: came('n2a', 'Ben', '05 15:24', 'Stacked works for me. Much easier to tap.'), tell: 'Ben replied. The thread moved to the top of the list.' },
  { button: 'Comment on a new artboard', functions: [{ id: '6', name: 'Gift card', parent: '1' }], thread: thread('n3', '6', 'Gift card', came('n3a', 'Chloe', '05 15:31', 'Can I use two gift cards for one order?')), tell: 'Nobody had commented on "Gift card" before. The function appeared by itself.' },
  { button: 'Comment on "Frame 12"', thread: thread('n4', '', 'Frame 12', came('n4a', 'Dan', '05 15:36', 'Which of these two do we build first?')), tell: 'The artboard has no real name, so this one is under Ungrouped. You can leave it there.' },
  { button: 'Comment in another file', file: 'demo3', thread: thread('n5', '1', 'Product page', came('n5a', 'Amy', '05 15:38', 'The price is hard to find. Can it sit under the name?')), tell: 'Amy commented in "Mobile app v4". See the pink dot? Press the title.' },
  { button: 'Someone resolves a thread', on: 'b', resolved: '2026-03-05 15:40', tell: 'A thread was resolved in Figma. Its state changed here too.' }
];

module.exports.prototype = () => page.demo(FILES, STEPS);
module.exports.example = () => C.sharePage(DATA, { fn: '1' }, { ...page.share, now: '2026-03-05 15:00' });
/** One thread that shows every kind of bubble, for the design system page. */
module.exports.thread = () => { const one = { id: 'x', fn: '2', frame: 'Card form', resolved: '2026-03-05 11:30', items: [version('v1 First design', '04 14:00'), say('Dan', '04 14:20', 'Can the labels sit above the fields?', { gone: true }), say('Amy', '04 14:32', 'I cannot find the CVV field.', vote(['Ben'], ['Dan'], ['Chloe'])), say('Ben', '04 14:36', 'Same here.', { was: 'I can see it fine.', edited: '2026-03-04 15:10' }), say('Ben', '04 15:12', 'Twice.'), say('Dee', '04 16:20', 'I will move it beside the expiry date.'), say('Dee', '05 10:20', 'AI update: Moved the CVV field beside the expiry date.'), version('v2 CVV beside expiry', '05 10:10'), say('Dee', '05 11:14', 'Decision: CVV sits beside the expiry date.', vote(['Amy', 'Ben']))] }; return C.flow({ ...DATA, threads: [one, ...DATA.threads] }, [one]); };
