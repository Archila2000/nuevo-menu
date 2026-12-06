# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A static site for **Café del Cedro**, a Colombian coffee shop: the digital menu ("carta", `index.html`) plus a delivery ordering system ("domicilios"). Product images sit as flat files in the root. All customer-facing text is in Spanish — keep new content in Spanish. Remote: `github.com/Archila2000/nuevo-menu`.

## How to Run

No build step, dependencies, linter, or tests. Open the HTML files directly in a browser, or serve the folder:

```bash
npx serve .
# or
python -m http.server 8080
```

## Carta (`index.html`)

Single file with inline CSS/HTML/JS. Palette via CSS custom properties (`--cafe-dark`, `--cream`, …), font Ibarra Real Nova. Four `<section class="menu-section">` blocks with grids `#grid-bebidas`, `#grid-cocina`, `#grid-cafe`, `#grid-vinos`. The `products[]` array is the source of truth; `renderCards()` appends each item to `#grid-<section>` and inserts a group heading when `group` changes. Cards are built with `textContent` (no HTML injection). Each item:

```js
{ section: 'bebidas' | 'cocina' | 'cafe' | 'vinos', group: 'Cafés', name: '…',
  price: '$X.000', img: 'file.jpg' /* or URL, '' = logo placeholder */, imgPos: '50% 30%' /* optional */, desc: '…' }
```

## Domicilios (delivery ordering)

See `DOMICILIOS.md` (Spanish, user-facing setup guide).

- `domicilios.html` — customer store: cart, checkout, order tracking (`#tienda`, `#mis-pedidos`).
- `cafe.html` — staff panel: orders board with sound alerts, courier view, product CRUD, settings (`#pedidos`, `#reparto`, `#productos`, `#ajustes`). Requires Firebase Auth login in cloud mode.
- `domicilios.js` — shared core exposed as `window.Cedro`: helpers, `CARTA_BASE` (delivery copy of the menu, prices as numbers — keep in sync with `index.html` when prices change), defaults `DEF`, hours logic, data layer (`conectar`, `store`).
- `domicilios.css` — shared styles (same palette as the carta).
- `firebase-config.js` — `window.FIREBASE_CONFIG` (null until configured). `firestore.rules` — security rules (staff email allowlist in `esDelCafe()`).

Three modes (`Cedro.estado.modo`): `nube` (Firebase configured; Firestore compat SDK loaded from gstatic), `local` (no config + file/localhost; localStorage with `cdc_` prefix, synced across tabs), `whatsapp` (no config + real domain; checkout opens wa.me with the order text). Collections: `productos/{id}`, `pedidos/{id}`, `config/tienda`. Customers can only `get` their own orders by random id; listing/updating orders is staff-only.

All dynamic values go through `esc()` before `innerHTML`.
