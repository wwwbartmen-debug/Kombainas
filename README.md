# Kombainas

Multi-tenant SaaS MVP for German auto workshops. The demo tenant is `tenant_demo_de`, prices are in **EUR**, and VAT is **19% MwSt.**

The app serves a workshop dashboard and a JSON API from one Node.js process. If `MONGODB_URI` is set, data is stored in MongoDB. If it is not set, the server starts with an in-memory demo store pre-populated with the three German demo orders so you can try the product immediately.

## Features

- Work orders with labor and part line items
- Server-side totals: item totals, subtotal, 19% MwSt., grand total
- Search by order number, client, license plate, VIN, make, or model
- Status workflow: `pending`, `in_progress`, `completed`, `invoiced`, `cancelled`
- Tenant billing snapshot and dashboard KPIs
- Printable order / invoice summary
- Idempotent MongoDB seed for the German demo tenant

## Requirements

- Node.js 18+
- MongoDB only if you want persistent storage (`MONGODB_URI`)

## Setup

```bash
cp .env.example .env
npm install
```

### Run without MongoDB (quick demo)

Leave `MONGODB_URI` unset:

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000). Startup logs will say that the in-memory demo store is in use.

The production start command is `npm start`. The server reads `PORT` from the environment and binds `0.0.0.0`. On a hosted demo without `MONGODB_URI`, orders live in memory and reset when the process restarts.

### Run with MongoDB

```bash
# .env
MONGODB_URI=mongodb://127.0.0.1:27017/kombainas

npm run seed
npm start
```

`npm run seed` is idempotent: it upserts tenant billing and the three demo orders for `tenant_demo_de`. When `MONGODB_URI` is set, the app also runs that same seed on startup and uses MongoDB only.

Development reload:

```bash
npm run dev
```

## Demo data

| Order | Client | Vehicle | Status |
| --- | --- | --- | --- |
| DE-2026-1001 | Autohaus Weber GmbH | Volkswagen Passat · B-KW 4021 | in_progress |
| DE-2026-1002 | Lukas Hartmann | BMW 5er · M-LH 884 | completed |
| DE-2026-1003 | Kurier Rhein Logistik | Ford Transit · D-RL 119 | pending |

Stripe customer and subscription IDs in the seed are placeholders, not live Stripe objects.

## API

All `/api` routes require a signed-in viewer. The workshop tenant is bound on the server; a client `X-Tenant-Id` header cannot switch workshops. The local demo uses `tenant_demo_de`.

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Storage mode and tax settings |
| GET | `/api/billing` | Tenant plan and subscription snapshot |
| GET | `/api/stats` | Order counts, EUR totals, plan badge data |
| GET | `/api/orders?q=&status=` | List / search / filter work orders |
| GET | `/api/orders/:id` | Get one work order |
| POST | `/api/orders` | Create a work order |
| PUT | `/api/orders/:id` | Replace a work order |
| PATCH | `/api/orders/:id` | Partial update, including status |
| DELETE | `/api/orders/:id` | Delete a work order |

The API always recalculates money fields. Client-supplied `total`, `subtotal`, `taxAmount`, and `grandTotal` are ignored.

Example:

```bash
curl -s http://localhost:3000/api/orders \
  -H 'X-Tenant-Id: tenant_demo_de'
```

## Tests

```bash
npm test
```

Tests cover VAT / money rounding, order validation, and API CRUD flows against the in-memory store.

## Project layout

```
public/              Workshop dashboard UI
scripts/seed-demo.mjs
src/constants.js     Tenant, EUR, 19% MwSt., order statuses
src/money.js         Shared rounding and VAT helpers
src/models.js        Shared Mongoose models
src/store/           MongoDB store and in-memory fallback
src/app.js           Express API
tests/               Automated tests
```
