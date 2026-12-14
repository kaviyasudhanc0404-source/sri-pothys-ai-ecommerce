<div align="center">

<img src="docs/screenshots/banner.webp" alt="Sri Pothys: heritage silk, re-imagined by AI" width="100%">

### A full-stack storefront for a 26-year-old silk house, with an AI stylist that reads your outfit.

[**Visit the live store**](https://sri-pothys-silks-readymades.vercel.app) &nbsp;·&nbsp; [The AI Stylist](#the-ai-stylist) &nbsp;·&nbsp; [Architecture](#architecture) &nbsp;·&nbsp; [Engineering notes](#engineering-notes) &nbsp;·&nbsp; [Run it locally](#run-it-locally)

<sub>The API runs on Render's free tier, so the first request after a quiet spell can take about 50 seconds while it wakes. The site shows a banner and retries on its own.</sub>

</div>

<br>

| **26** | **38** | **2** | **6** | **0** |
|:---:|:---:|:---:|:---:|:---:|
| styles in the catalogue | REST endpoints | AI models: vision + language | backend runtime dependencies | customer photos stored |

## The story

Sri Pothys Silks & Readymades has sold sarees, lehengas and family wear from North Street, Swamimalai since 2000. This project takes the store online without losing the counter experience: the help you get from someone who knows the shelf.

Two AI features carry that idea. The **AI Stylist** looks at a photo of an outfit and picks pieces from the live catalogue, giving a reason for each. **Pothys AI**, the shopping assistant, answers questions about sizes, shipping and returns, and recommends real products as tappable cards. Around them is a complete store: catalogue, bag, checkout, accounts, order tracking and an admin console. The whole thing runs on free hosting tiers.

## The AI Stylist

<img src="docs/screenshots/ai-stylist.webp" alt="AI Stylist: an uploaded bridal photo, the model's reading of it, and the products it picked" width="100%">

This is a real run. The model read a bridal photo as *bridal glam* (ivory, blush pink and gold), suggested champagne and rose-gold tones, and ranked the catalogue's lehengas first.

- **In the browser:** the photo is downscaled to 1024 px and a colour palette is sampled locally before anything is uploaded.
- **On the server:** a Groq vision model gets the photo plus a compact catalogue (up to 80 items). It must answer in JSON, and its picks are checked against real product IDs.
- **Ranking:** a deterministic score (audience, occasion, colour harmony, budget) ranks the whole catalogue, and the model's picks are boosted on top. Shoppers always get up to 12 picks, even when the model returns fewer.
- **Guardrails:** the prompt forbids comments on body, age or identity. Photos are never stored. With no key, or with the model down, it falls back to colour matching.

## Pothys AI, the shopping assistant

<img src="docs/screenshots/assistant.webp" alt="Pothys AI recommending silk sarees in the chat panel on laptop and phone" width="100%">

The assistant gets the store's policies and a live catalogue summary in its context. Any product it names is matched back to the catalogue (tolerant of dashes and spacing) and shown as a card. Without an AI key it still answers shipping, returns, payment and store questions offline.

## The storefront

<img src="docs/screenshots/shop.webp" alt="Trending now rail and a product page" width="100%">

| Shoppers | Store owner |
|---|---|
| Search palette (`⌘K` or `/`) and filters for audience, occasion, colour, price and stock, all kept in the URL so links can be shared | Overview: 12-month revenue, orders, low-stock alerts |
| Product pages with sizes, reviews (one per customer), wishlist, share, *complete the look* and buy-now | Product editor with live image preview |
| Bag with a free-shipping meter, saved addresses, pay on delivery (cash, UPI or card) | Order status pipeline; cancelling restocks automatically |
| Order history with a status timeline and self-service cancellation | Customer roles and access, analytics |

<img src="docs/screenshots/themes.webp" alt="Home page split diagonally between the dark and light themes" width="100%">

<img src="docs/screenshots/mobile.webp" alt="Four phone screens: home, trending, product and shop" width="100%">

<img src="docs/screenshots/admin.webp" alt="Admin overview and analytics, shown with demo data" width="100%">

<img src="docs/screenshots/sign-in.webp" alt="Sign-in page with a bridal portrait" width="100%">

## Architecture

```mermaid
flowchart LR
    shopper(["Shopper / Admin"]) --> web["<b>Vercel</b><br/>React 18 SPA<br/>Vite · TypeScript · Tailwind"]
    web -- "REST /api · JWT" --> api["<b>Render</b><br/>Express 4 API<br/>auth · catalogue · orders · AI"]
    api -- "Mongoose" --> db[("<b>MongoDB Atlas</b><br/>products · users · orders")]
    api -- "fetch · JSON mode" --> groq["<b>Groq</b><br/>vision + language models"]
    web -. "/images/looks · WebP" .-> shopper
```

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as Express API
    participant D as MongoDB
    participant G as Groq vision model
    B->>B: Downscale photo to 1024 px, sample palette
    B->>A: POST /api/ai/stylist {image, palette, preferences}
    A->>D: Load in-stock catalogue
    A->>G: Photo + compact catalogue, JSON reply required
    G-->>A: Style, colours, occasion, picks with reasons
    A->>A: Keep only real product IDs, rank and merge
    A-->>B: Reading + up to 12 picks
    Note over A,G: No key or model outage → colour-matching fallback
```

| Layer | Built with |
|---|---|
| Web app | React 18, TypeScript (strict), Vite 7, Tailwind CSS with HSL design tokens, Framer Motion, TanStack Query, React Router 6 |
| API | Node 20, Express 4, Mongoose 7, JWT, bcrypt. That's 6 runtime dependencies in all; Groq is called with plain `fetch`, no SDK |
| AI | Groq vision and language models, discovered at runtime with retries and timeouts |
| Data | MongoDB Atlas |
| Hosting | Vercel (web), Render (API) |
| Quality | ESLint, Vitest, TypeScript `strict` with `noUnused*` |

## Engineering notes

The decisions behind the screenshots:

1. **The server owns the money.** Prices, names and images are read from the database at checkout, never trusted from the browser. Stock is reserved atomically per item and rolled back if any line falls short. Cancelling an order restocks it.
2. **Built to survive free tiers.** The API opens its port before MongoDB connects, so Render's health check passes. While the database is unreachable it returns `503` with proper CORS headers, so the browser doesn't misreport it as a CORS failure. The web app retries during cold starts and shows a "waking up" banner.
3. **AI that degrades, never breaks.** Models are discovered at runtime, so a retired model doesn't take the feature down. Both AI features have offline fallbacks, and the Groq key never reaches the browser.
4. **The catalogue lives in code.** `data/catalog.js` defines the collection and dated *drops*. On start-up the API adds each drop once (tracked in the `catalogdrops` collection) and updates product photos. It never re-adds a product an admin deleted and never replaces an image an admin pasted.
5. **Defence in depth.** Rate limits (sign-in: 40 per 15 minutes; AI: 20 per minute), security headers, a strict Content Security Policy on Vercel, whitelisted product fields, escaped search input and bcrypt-hashed passwords.
6. **A UI that recovers.** Routes are lazy-loaded. An error boundary turns crashes into a recovery screen, and after a new deploy it reloads once when the browser asks for old JavaScript chunks.
7. **Fast by default.** Model photos are 3:4 WebP (most under 200 KB) cached for a week, hashed assets are cached as immutable, catalogue data is cached with TanStack Query, and the theme is applied before first paint.

## Run it locally

Requires Node 20+ and a MongoDB connection string (a free Atlas cluster is enough). A Groq key is optional.

```bash
# 1 · API
cd Dressingshop_backend
cp .env.example .env          # fill in MONGODB_URI and JWT_SECRET (GROQ_API_KEY optional)
npm install
npm run seed                  # loads the catalogue into an empty database
npm run create-admin          # creates the admin from the ADMIN_* variables
npm run dev                   # http://localhost:5000/api/health

# 2 · Web app (second terminal)
cd Dressingshop_frontend
npm install
npm run dev                   # http://localhost:8080
```

| Variable (API) | Required | Purpose |
|---|:---:|---|
| `MONGODB_URI` | ✓ | Atlas connection string. On Render, allow `0.0.0.0/0` in Atlas Network Access. |
| `JWT_SECRET` | ✓ | Long random string that signs sessions. |
| `GROQ_API_KEY` | | Turns on the AI features (`API_KEY` also works). Without it, both features use their fallbacks. |
| `GROQ_MODEL`, `GROQ_VISION_MODEL` | | Optional model overrides, tried before the defaults found at runtime. |
| `CORS_ORIGIN` | | Extra allowed origins. The production site, Vercel previews and localhost are always allowed. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, … | | Used only by `npm run create-admin`. |

The web app needs no variables. Set `VITE_API_URL` only to point it at a different API.

| Command | Where | Does |
|---|---|---|
| `npm run dev` · `npm start` | API | Start with reload · start for production |
| `npm run seed` | API | Load the catalogue into an **empty** database (`-- --reset` wipes products first; never run that on live data) |
| `npm run create-admin` | API | Create the admin, or update that account in place if it already exists |
| `npm run dev` · `build` · `preview` | Web | Develop · production build · preview the build |
| `npm run lint` · `npm test` | Web | ESLint · Vitest unit tests |

**Deploying:** create a Vercel project with root `Dressingshop_frontend` (Vite preset; `vercel.json` adds the SPA rewrite, CSP and caching). Create a Render web service with root `Dressingshop_backend`, build command `npm install` and start command `npm start`. Check `GET /api/health`: it should return `{"status":"OK","database":"connected","ai":"configured"}`.

<details>
<summary><b>API reference</b>: 38 endpoints</summary>

<br>

| Area | Endpoints |
|---|---|
| Health | `GET /api/health` |
| Auth | `POST /auth/register` · `POST /auth/login` · `GET` `PUT /auth/profile` |
| Products | `GET /products` · `GET /products/:id` · `POST /products/:id/reviews` · admin: `POST /products` · `PUT` `DELETE /products/:id` |
| Orders | `POST /orders` · `GET /orders/user/orders` · `GET /orders/:id` · `PUT /orders/:id/cancel` · admin: `GET /orders` · `PUT /orders/:id/status` |
| Bag | `GET` `POST` `DELETE /users/cart` · `PUT` `DELETE /users/cart/:itemId` |
| Wishlist | `GET` `POST /users/wishlist` · `DELETE /users/wishlist/:productId` |
| Addresses | `GET` `POST /users/addresses` · `PUT` `DELETE /users/addresses/:addressId` |
| Preferences | `PUT /users/preferences` |
| AI | `POST /ai/stylist` · `POST /chatbot/message` |
| Admin | `GET /admin/dashboard` · `GET /admin/analytics` · `GET /admin/users` · `PUT` `DELETE /admin/users/:id` |
| Newsletter | `POST /newsletter` |

All paths except health are under `/api`. Admin routes need an admin JWT; bag, wishlist, addresses and orders need a signed-in user.
</details>

<details>
<summary><b>Project layout</b></summary>

<br>

```text
Dressingshop_frontend/            React app (Vercel)
├─ src/pages/                     14 routes: home, shop, product, AI stylist, bag, checkout, orders, admin, …
├─ src/components/                Chatbot, product cards, layout, UI primitives
├─ src/services/                  API client (cold-start retries), catalogue normalisation
├─ src/lib/                       pricing, address validation, in-browser image tools
└─ public/images/looks/           24 model photos + sign-in portrait (WebP); credits.html

Dressingshop_backend/             Express API (Render)
├─ routes/ · controllers/         auth, products, orders, users, admin, AI stylist, chatbot
├─ data/catalog.js                the catalogue and its dated drops
├─ utils/                         Groq client, catalogue sync, ranking helpers
└─ models/                        Product, User, Order, CatalogDrop

docs/screenshots/                 images used in this README
```
</details>

## Credits

Product and banner photos come from Wikimedia Commons under CC0, CC BY and CC BY-SA licences. Several were recoloured to match each product's colour. Authors and licences are listed on the store's [photo credits page](https://sri-pothys-silks-readymades.vercel.app/credits.html). The admin screenshot uses demo data.

<div align="center">
<br>
<sub>Built by <a href="https://github.com/kaviyasudhanc0404-source">KAVIYASUDHAN</a> for Sri Pothys Silks & Readymades, Swamimalai.</sub>
</div>
