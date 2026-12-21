# UniBite — campus pre-order & pickup platform

CS425 Team Project (Service-Oriented System). Students order from any campus restaurant during a lecture, choose a pickup slot that fits their timetable, track the order live, and collect it with a QR code. Pickup only, no delivery.

## 1. Architecture

```
Next.js (Vercel) ──HTTPS──► API Gateway (:4000) ──► auth-service (:4001)
      │  (WebSocket → order-service, SSE → menu-service: direct)
      │                                           ├─► restaurant-service (:4002)   Kenzi
      │                                           ├─► menu-service (:4003)         Kenzi     SSE
      │                                           ├─► cart-service (:4004)         Sally
      │                                           ├─► order-service (:4005)        Sally     WebSockets
      │                                           ├─► slot-service (:4006)         Reham     Long polling
      │                                           ├─► schedule-service (:4007)     Reham
      │                                           ├─► loyalty-service (:4008)      Safa      Webhook receiver
      │                                           ├─► promotion-service (:4009)    Safa      Webhook sender
      │                                           ├─► notification-service (:4010) Salsabyl  Short polling
      │                                           └─► review-service (:4011)       Salsabyl
```
Every service has its **own MongoDB database** (`users_db`, `restaurants_db`, `menu_db`, `cart_db`, `orders_db`, `slots_db`, `schedule_db`, `loyalty_db`, `promotions_db`, `notifications_db`, `reviews_db`). Services never read each other's databases, only each other's APIs. Internal endpoints (`/…/internal/…`) need the `x-internal-key` header and are blocked by the gateway.

Shared by the team (not graded individually): `apps/frontend` shell, `apps/api-gateway`, `apps/services/auth-service`.

## 2. Who owns what

| Member | Services | Real-time method | Feature | Doc |
|---|---|---|---|---|
| **Salsabyl Ahmed** (248711), team leader | notification-service, review-service | **HTTP short polling** | Notification bell every 5 s, verified reviews, top-rated | [M5](docs/M5-Salsabyl-Ahmed.md) |
| **Kenzi Wael** (248485) | restaurant-service, menu-service | **SSE** | Live menu, sold-out and crowd level | [M1](docs/M1-Kenzi-Wael.md) |
| **Sally Amr** (247723) | cart-service, order-service | **WebSockets** | Live order tracking, kitchen dashboard, group cart updates | [M2](docs/M2-Sally-Amr.md) |
| **Reham Abdallah** (249081) | slot-service, schedule-service | **Long polling** | Live slot availability, timetable-aware slot suggestion | [M3](docs/M3-Reham-Abdallah.md) |
| **Safa Abuabida** (249085) | loyalty-service, promotion-service | **Webhooks** | Signed inbound order webhooks → points; outbound offer webhooks | [M4](docs/M4-Safa-Abuabida.md) |


### Frontend pages (each member covers CSR, SSR, SSG and ISR)

| Member | CSR | SSR | SSG | ISR |
|---|---|---|---|---|
| Salsabyl | `notifications` | `restaurants/[id]/reviews` | `feedback-guidelines` | `top-rated` (120 s) |
| Kenzi | `restaurant/menu-manager` | `restaurants/[id]` | `campus-map` | `restaurants` (60 s) |
| Sally | `orders/[id]`, `cart`, `restaurant/orders` | `orders` | `help/how-to-order` | `popular-meals` (120 s) |
| Reham | `schedule`, `restaurant/slots` | `pickup/[restaurantId]` | `tips/break-planner` | `rush-hours` (300 s) |
| Safa | `wallet/redeem`, `admin/promotions` | `rewards` | `rewards-program` | `offers` (60 s) |

Every page prints a small "Rendering: …" footer with the method and the reason.

### NestJS building blocks (identical file names in every service)

| Block | File |
|---|---|
| Controller | `src/<feature>/<feature>.controller.ts` |
| Service | `src/<feature>/<feature>.service.ts` |
| Module | `src/<feature>/<feature>.module.ts` (+ `src/app.module.ts`) |
| DTO | `src/<feature>/dto/*.dto.ts` (class-validator) |
| Pipes | global `ValidationPipe` in `src/main.ts`; custom `src/common/parse-object-id.pipe.ts` |
| Interceptor | `src/common/response.interceptor.ts` (`{success,data,timestamp}` + request timing) |
| Guards | `src/common/jwt-auth.guard.ts`, `roles.guard.ts` (+ `roles.decorator.ts`), `internal-key.guard.ts` |

The `common/` files are copied into every service by `scripts/scaffold.js` so each service is self-contained and deployable alone.

## 3. Run locally

```bash
# backend: MongoDB + gateway + 11 services
docker compose up --build -d
# demo data (7 restaurants, 37 dishes, today's slots, 2 promo codes, demo student with a timetable)
npm install && npm run seed
# optional: one completed order (webhook points + review) and one order left "Preparing"
npm run demo
# frontend
cd apps/frontend && cp .env.example .env.local && npm install && npm run dev   # http://localhost:3000
```
Without Docker: start MongoDB, `npm install`, then in separate terminals `npm run dev --workspace=apps/services/<name>` (and `apps/api-gateway`).

Demo accounts after seeding: `admin@unibite.edu / Admin@123`, `student@unibite.edu / Student@123`, `campus.grill@unibite.edu / Rest@123` (also `engineering.cafe@…`, `green.bowl@…`, `slice.point@…`, `shawarma.corner@…`, `sweet.tooth@…`, `juice.lab@…`). Promo codes: `WELCOME10`, `LUNCH15`.

## 4. Try the real-time features

| Method | How to see it |
|---|---|
| SSE (Kenzi) | `curl -N "http://localhost:4003/menu/stream?restaurantId=<id>"`, then set a dish's stock to 0 in `/restaurant/menu-manager`. Open the restaurant page in another tab: the dish turns "Sold out" without a refresh. |
| WebSockets (Sally) | Student places an order; restaurant tab `/restaurant/orders` receives it instantly; move it to *Preparing → Ready* and watch `/orders/<id>` update. |
| Long polling (Reham) | `curl "http://localhost:4000/api/slots/wait?restaurantId=<id>&version=<v>"` hangs until someone books or cancels a slot (or returns 204 after 25 s). The slot grid in `/cart` does the same loop. |
| Webhooks (Safa) | Mark an order *Completed* (restaurant dashboard → "Confirm pickup"). order-service sends a signed webhook; see the row in `/admin/promotions` → "Incoming order webhooks" and the new points in the wallet. Replaying the same event is ignored (idempotent). Add a `webhook.site` URL as a subscriber and publish an offer to see the outbound webhook. |
| Short polling (Salsabyl) | Network tab shows `GET /notifications/unread` every 5 s; change an order status and the bell + toast appear. |

**Timetable demo at any hour:** `GET /schedule/suggest-slot?restaurantId=<id>&now=11:00&day=1`.

## 5. Deployment (live)

| Part | URL | Platform |
|---|---|---|
| Frontend | https://unibite-alpha.vercel.app | Vercel (root directory `apps/frontend`; env `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_ORDER_WS_URL`, `NEXT_PUBLIC_MENU_URL`) |
| API Gateway | https://unibite-api-gateway.onrender.com (`/health/all` shows every service) | Render |
| Services | `https://unibite-<service>.onrender.com`, e.g. `https://unibite-menu-service.onrender.com` | Render (free web services: always-on Node servers, needed for WebSockets, SSE and long polling, which Vercel serverless functions cannot hold open) |
| Databases | one MongoDB Atlas cluster, one database per service | MongoDB Atlas (M0) |


- `render.yaml` is a Render Blueprint. The environment group `unibite-shared` holds the generated secrets (`JWT_SECRET`, `INTERNAL_KEY`, `WEBHOOK_SECRET`, identical in every service), `TZ_NAME`, `CORS_ORIGIN` and every `*_SERVICE_URL`. Only `MONGO_URI` and `ADMIN_PASSWORD` are typed in.
- One Atlas URI serves all services: each service sets its own database name (`dbName`, default `<service>_db`, override with `MONGO_DB`), so every service still owns a separate database.
- `CORS_ORIGIN` accepts `*` for one sub-domain part (`https://unibite*.vercel.app`), so Vercel preview URLs work too (`src/common/cors.ts`).
- Environment variable **names** (never commit values): `MONGO_URI`, `MONGO_DB`, `JWT_SECRET`, `INTERNAL_KEY`, `WEBHOOK_SECRET`, `CORS_ORIGIN`, `TZ_NAME`, `PORT`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `*_SERVICE_URL` for each service.

Order: GitHub → Atlas → Render Blueprint → `npm run seed` against the deployed gateway → Vercel. Free Render services sleep after 15 idle minutes and share 750 instance-hours a month: the first request after a quiet period wakes them up (`/health/all` wakes all of them at once).

## 6. Differences from the blueprint document
- Points are redeemed at checkout (`redeemPoints` on `POST /orders`), `GET /loyalty/redeem/preview` is the calculator. There is no separate voucher endpoint.
- `slot-service` exposes `internal/reserve` (hold + confirm in one atomic step, used by order-service) besides the student-facing `POST /slots/hold`.
- Promotions support `percent` and `fixed` types.

## 7. Status
All 12 backend workspaces compile and the Next.js app builds for production. The whole system runs end to end: ordering, WebSocket tracking, SSE sold-out/restock, long-polling slots, signed webhook → points (bad signature 401, duplicate ignored), short-polling notifications and reviews; `npm run demo` reproduces the main flow.

## 8. Docs per member
`docs/M1-Kenzi-Wael.md`, `docs/M2-Sally-Amr.md`, `docs/M3-Reham-Abdallah.md`, `docs/M4-Safa-Abuabida.md`, `docs/M5-Salsabyl-Ahmed.md`: the 10 required sections each, with screenshots from `docs/screenshots/`.
