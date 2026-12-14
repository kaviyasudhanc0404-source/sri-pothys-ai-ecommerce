# Sri Pothys Silks & Readymades

Online store for Sri Pothys Silks & Readymades (Swamimalai, since 2000), with an AI Stylist that reads an outfit photo and recommends pieces from the live catalogue, and an AI shopping assistant.

| Part | Folder | Hosting |
|---|---|---|
| Web app (React 18 + Vite + TypeScript + Tailwind) | `Dressingshop_frontend/` | Vercel: https://sri-pothys-silks-readymades.vercel.app |
| API (Node 18+, Express 4, MongoDB/Mongoose) | `Dressingshop_backend/` | Render: https://sri-pothys-ai-ecommerce.onrender.com |

## Features

- **Shop**: catalogue with search, audience (women/men/kids), occasion, colour, price and stock filters that live in the URL (shareable links), quick view, and a ⌘K / `/` search palette.
- **Product pages**: size and quantity, add to bag, buy now, wishlist, share, customer reviews (one per customer), "complete the look".
- **Bag and checkout**: free-shipping meter (free from ₹999, otherwise ₹99), saved addresses, and pay on delivery (cash, UPI or card). The server always recalculates prices and reserves stock, so totals can't be tampered with.
- **Accounts**: sign up and sign in, profile, address book, notification preferences, order history with a status timeline, and cancellation before an order ships.
- **AI Stylist** (`/ai-stylist`): upload a photo or use the camera. The photo is resized in the browser and sent once to the API, which asks a Groq vision model to identify the garments, colours and occasion and pick products. Photos are not stored. If the AI is unavailable, it falls back to colour matching.
- **AI assistant**: a floating chat that answers store questions (shipping, returns, payment, address) and recommends real catalogue items as tappable cards.
- **Admin** (`/admin`): overview with 12-month revenue, low-stock alerts, product editor with image preview, order status management (cancelling returns stock), customer roles and access, analytics.
- **Design**: dark "midnight silk" and light "ivory silk" themes, responsive from 360px phones (bottom dock) to wide laptops.

## Run locally

```bash
# API
cd Dressingshop_backend
cp .env.example .env        # then fill in the values (see below)
npm install
npm run dev                 # http://localhost:5000/api/health

# Web app (second terminal)
cd Dressingshop_frontend
npm install
npm run dev                 # http://localhost:8080 (talks to http://localhost:5000/api)
```

## Environment variables

### Render (backend)

| Variable | Required | Notes |
|---|---|---|
| `MONGODB_URI` | yes | Atlas connection string. In Atlas → Network Access, allow `0.0.0.0/0` (Render has no fixed IP). |
| `JWT_SECRET` | yes | Long random string. Changing it signs everyone out. |
| `GROQ_API_KEY` | for AI | From https://console.groq.com/keys. `API_KEY` is also accepted. Without a key, the chat answers basic questions offline and the Stylist uses colour matching. |
| `GROQ_MODEL`, `GROQ_VISION_MODEL` | no | Comma-separated model overrides. By default the server finds available models itself (text: `openai/gpt-oss-120b`, vision: `qwen/qwen3.8-27b`). |
| `CORS_ORIGIN` | no | Extra allowed origins, comma-separated. The production Vercel URL, its preview URLs and localhost are always allowed. |
| `NODE_ENV` | no | `production` on Render. |

### Vercel (frontend)

None are required: production builds call the Render API above. Set `VITE_API_URL` only to point the site at a different backend (with or without `/api`).

## Scripts

| Where | Command | What it does |
|---|---|---|
| backend | `npm start` / `npm run dev` | Start the API (dev mode reloads on change). |
| backend | `npm run seed` | Loads 12 demo products **only into an empty catalogue**. `npm run seed -- --reset` deletes every product first. Never use `--reset` on the live database. |
| backend | `npm run create-admin` | Creates the admin from the `ADMIN_*` variables, or promotes and updates that account if it already exists (keeps its orders). |
| frontend | `npm run dev` / `build` / `preview` | Vite dev server, production build, preview the build. |
| frontend | `npm run lint` / `npm test` | ESLint; Vitest unit tests (pricing, address validation, catalogue normalisation). TypeScript runs in `strict` mode. |

### Catalogue and product photos

The store's own catalogue lives in `Dressingshop_backend/data/catalog.js`: the launch collection plus later drops (for example `2026-12-trending`: Paithani sarees, casual kurtis, bridal lehengas and menswear). `npm run seed` loads all of it into an empty database. On every start-up the API (`utils/catalogSync.js`):

- adds each drop to the live store **once** (recorded in the `catalogdrops` collection), skipping names that already exist, so a product you delete later stays deleted;
- points catalogue products, saved bags and past orders at the current photos, but never replaces an image an admin pasted as an `https://` link.

Photos are model shots in `Dressingshop_frontend/public/images/looks/`, served by Vercel and cached for a week. They come from Wikimedia Commons (several were recoloured to match the product's colour); licences and authors are at `/credits.html`, linked in the footer. To add a new product or drop, add it to `data/catalog.js` with its photo in `public/images/looks/` (3:4, about 900×1200 WebP). To use your own photo for one product, open **Admin → Products → Edit** and paste an `https://` link or a `/images/...` path.

## How the pieces fit

- `Dressingshop_frontend/src/services/api.ts`: every request goes through `apiRequest`, which adds the auth token, retries while Render's free tier wakes up (about 50s), and shows a "server waking up" banner.
- Catalogue data is cached with TanStack Query (`src/hooks/useCatalog.ts`). Bag and wishlist are stored on the server (`src/context/`).
- `Dressingshop_backend/server.js`: the API starts listening before connecting to MongoDB and retries the connection. While the database is unreachable it returns `503` with proper CORS headers instead of crashing, so a database outage no longer appears in browsers as a CORS error.
- AI: `utils/groq.js` (model discovery, retries, timeouts), `routes/stylistRoutes.js` (vision), `routes/chatbotRoutes.js` (assistant). The Groq key never reaches the browser.
- Security: rate limits on auth (40 per 15 minutes) and AI (20 per minute), security headers, a strict CSP on Vercel (`vercel.json`), escaped search input, and whitelisted product fields.

## Health check

`GET /api/health` returns `{"status":"OK","database":"connected","ai":"configured"}` when everything is wired up.
