# Design system

One source: [`cli/theme.js`](../cli/theme.js) (it ships inside the app). It holds
the colours, the type, every shared component and the icon.

- See it: open [`system.html`](system.html) in a browser.
- Use it: the app screen, the guide and the icons are all made from it. Before
  adding a colour or a component to a page, look for it there. If it is missing,
  add it to `cli/theme.js`, not to the page.
- Icons: `node scripts/icons.js` draws `design/icons/` again (it needs Chrome).
- Pages: `node scripts/build.js` writes `docs/guide.html`, `system.html`, `chat-prototype.html` and
  `shared-example.html` again.
- Dead ends: `node scripts/dead-ends.js` presses every control on every page, at phone and desktop
  size (it needs Chrome). Every page needs a way back and, apart from that, a next step. Run it after changing a screen.
- Chat bubbles: drawn by [`cli/chat.js`](../cli/chat.js), rules in `system.html` under Chat.
  The words come from Figma; people only correct the sorting, vote, and name, move or remove versions.

The rules in short: calm dark greys as on the React Aria site, about 10 % pop.
Pink means on or active, yellow is the one main action, cyan and violet only
decorate or number. Text on a pop colour is ink. Controls are 36 px high with
12 px inside.
