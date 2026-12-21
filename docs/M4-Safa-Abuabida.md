# Safa Abuabida (249085): loyalty-service, promotion-service

> UniBite · CS425 Service-Oriented Computing. Real-time method: **Webhooks** (signed, retried, idempotent), both **receiving** (loyalty) and **sending** (promotion).

## 1. Overview of my microservices

| Service | Port | Database | Purpose |
|---|---|---|---|
| **loyalty-service** | 4008 | `loyalty_db` | Points and tiers. When an order is picked up, order-service calls my **webhook**; I check the HMAC signature, ignore duplicates, and give the student points (1 point per 10 EGP × tier bonus). Tiers: Bronze → Silver at 200 lifetime points (×1.25) → Gold at 500 (×1.5). A no-show costs 10 points. **100 points = 10 EGP** off at checkout. Every webhook received is logged for the admin. |
| **promotion-service** | 4009 | `promotions_db` | Offers and promo codes (percent or fixed amount, dates, usage limit, optional restaurant). Checks and consumes codes for order-service. When the admin creates an offer it **sends outbound webhooks** to subscribed URLs (signed, 3 attempts with back-off, every delivery recorded) and broadcasts a "New offer" notification to all students. |

## 2. Architecture diagram

```mermaid
flowchart LR
  FE[Next.js] -->|HTTPS /api| GW[API Gateway :4000]
  GW --> LOY[loyalty-service :4008] --> DB1[(loyalty_db)]
  GW --> PRO[promotion-service :4009] --> DB2[(promotions_db)]
  ORD[order-service · Sally] == "webhook order.completed / order.noshow (HMAC, X-Event-Id)" ==> LOY
  ORD -- "loyalty/internal/redeem (points at checkout)" --> LOY
  ORD -- "promotions/internal/apply (commit code)" --> PRO
  LOY -- "notifications/internal (+points)" --> NOT[notification-service · Salsabyl]
  PRO -- "notifications/internal (new offer, all)" --> NOT
  REST[restaurant-service · Kenzi] -- "GET /promotions/active (profile)" --> PRO
  PRO == "webhook promotion.created (HMAC, 3 retries)" ==> EXT[External subscriber URL]
```

## 3. API endpoints

Responses use `{ "success": true, "data": …, "timestamp": … }`. `/internal/*` needs `x-internal-key` and is blocked by the gateway. Webhook receivers are public but **protected by the HMAC signature** instead of a JWT.

### loyalty-service

| Method | Path | Auth | Purpose | Request example | Response example (`data`) |
|---|---|---|---|---|---|
| GET | `/loyalty/me` | student | My points, tier and next tier | – | `{"points":12,"lifetimePoints":12,"tier":"bronze","next":{"tier":"silver","at":200},"multiplier":1}` |
| GET | `/loyalty/transactions` | student | Points history | – | `[{"type":"earn","points":12,"orderId":"…","note":"Order completed (121.5 EGP)","createdAt":"…"}]` |
| GET | `/loyalty/redeem/preview?points=100` | student | How much a number of points is worth | `?points=100` | `{"points":100,"discount":10}` · **400** if not a multiple of 100 |
| POST | `/loyalty/webhooks/order-completed` | HMAC | **Webhook receiver**: award points | headers `X-Signature: sha256=…`, `X-Event-Id: order.completed:<orderId>`, `X-Event-Type`; body `{"userId":"…","orderId":"…","total":121.5}` | `{"awarded":12}` · `{"duplicate":true}` on a repeat · **401** bad signature |
| POST | `/loyalty/webhooks/order-noshow` | HMAC | **Webhook receiver**: no-show penalty | same headers, body `{"userId":"…","orderId":"…"}` | `{"penalty":10}` |
| GET | `/loyalty/admin/webhook-logs` | admin | Every webhook received and what it did | – | `[{"eventId":"order.completed:…","signatureValid":true,"result":"+12 points"}]` |
| POST | `/loyalty/internal/redeem` | internal | order-service spends points at checkout (`commit:false` = check only) | `{"userId":"…","points":100,"commit":true,"orderId":"…"}` | `{"discount":10,"points":100}` |
| GET | `/health` | public | Health check | – | `{"status":"ok","service":"loyalty-service"}` |

### promotion-service

| Method | Path | Auth | Purpose | Request example | Response example (`data`) |
|---|---|---|---|---|---|
| GET | `/promotions/active` | public | Offers running now | – | `[{"title":"Welcome: 10% off","code":"WELCOME10","type":"percent","value":10,"endsAt":"…"}]` |
| POST | `/promotions/apply` | student | Check a code on a subtotal (does not consume it) | `{"code":"WELCOME10","subtotal":120,"restaurantId":"…"}` | `{"code":"WELCOME10","title":"Welcome: 10% off","discount":12}` · **400** invalid / expired / limit reached |
| GET | `/promotions` | admin | All offers | – | `[…]` |
| POST | `/promotions` | admin | Create an offer → **sends webhooks** + broadcast notification | `{"title":"15 EGP off your lunch","code":"LUNCH15","type":"fixed","value":15,"startsAt":"…","endsAt":"…"}` | the offer · **409** if the code exists |
| PATCH | `/promotions/:id/active` | admin | Switch an offer on/off | `{"active":false}` | the offer |
| POST | `/promotions/webhooks/subscriptions` | admin | Subscribe a URL to events | `{"url":"https://webhook.site/…","secret":"my-secret-123","events":["promotion.created"]}` | the subscription (secret generated if empty) |
| GET | `/promotions/webhooks/subscriptions` | admin | List subscribers | – | `[{"url":"…","events":["promotion.created"],"failureCount":0}]` |
| DELETE | `/promotions/webhooks/subscriptions/:id` | admin | Remove a subscriber | – | `{"deleted":true}` |
| GET | `/promotions/webhooks/deliveries` | admin | Delivery log (status, attempts, last error) | – | `[{"event":"promotion.created","status":"delivered","attempts":1}]` |
| POST | `/promotions/internal/apply` | internal | order-service checks and **consumes** a code (`commit:true`) | `{"code":"WELCOME10","subtotal":120,"commit":true}` | `{"code":"WELCOME10","discount":12}` |

## 4. Database schemas

| Database · collection | Fields |
|---|---|
| `loyalty_db.accounts` | `userId` (unique), `points`, `lifetimePoints`, `tier` (bronze / silver / gold), timestamps |
| `loyalty_db.pointtransactions` | `userId` (idx), `type` (earn / redeem / penalty), `points`, `orderId`, `eventId` (**unique, sparse**: this is what makes the webhook idempotent), `note`, timestamps |
| `loyalty_db.webhooklogs` | `eventId`, `eventType`, `source`, `signatureValid`, `payload`, `result`, timestamps |
| `promotions_db.promotions` | `title`, `description`, `type` (percent / fixed), `value` (min 1), `code` (uppercase, unique, sparse), `restaurantId`, `startsAt`, `endsAt`, `usageLimit` (0 = unlimited), `usedCount`, `active`, timestamps |
| `promotions_db.webhooksubscriptions` | `url`, `secret`, `events [string]`, `active`, `failureCount`, timestamps |
| `promotions_db.webhookdeliveries` | `subscriptionId`, `url`, `event`, `eventId`, `attempts`, `status` (pending / delivered / failed), `lastError`, timestamps |

## 5. Real-time feature: webhooks

- **Method:** server-to-server **webhooks**. An event happens in one service and is pushed as an HTTP POST to another, with no one polling.
- **Receiving (loyalty-service, `src/loyalty/loyalty.service.ts` → `receive`)**:
  1. `main.ts` keeps the **raw body** (`rawBody: true`) because the signature is computed on the exact bytes.
  2. Check `X-Signature = "sha256=" + HMAC-SHA256(rawBody, WEBHOOK_SECRET)` with `timingSafeEqual`; a wrong signature is logged and refused with **401**.
  3. **Idempotency:** `X-Event-Id` (e.g. `order.completed:<orderId>`) is stored on the transaction with a unique index. A retry of the same event returns `{"duplicate":true}` and gives no extra points.
  4. Apply the effect (points or penalty), update the tier, write a log row, and notify the student through Salsabyl's notification-service.
- **Sending (promotion-service, `dispatch`)**: on `promotion.created` every active subscriber gets a POST with the same signature scheme (its own secret), `X-Event-Id` and `X-Event-Type`; **3 attempts** with exponential back-off (0.5 s, 1 s); the result of each delivery is saved and shown to the admin.
- **Why webhooks:** points and offers are *events between services*, not something a browser waits for. A webhook reacts the moment the order is picked up, without the loyalty service polling order-service, and lets outside systems (a campus app, a Slack bot) subscribe to offers without any code change.

```mermaid
sequenceDiagram
  participant K as Kitchen (scans QR)
  participant O as order-service (Sally)
  participant L as loyalty-service
  participant N as notification-service (Salsabyl)
  K->>O: verify-qr → status Completed
  O->>L: POST /loyalty/webhooks/order-completed (X-Signature, X-Event-Id)
  L->>L: check HMAC, check eventId not seen
  L-->>O: 200 {awarded: 12}
  L->>N: +12 points ⭐ (bell shows it within 5 s)
  O->>L: same event again (retry)
  L-->>O: 200 {duplicate: true} (no double points)
```

- **How to test:**
  1. Place and complete an order (or run `npm run demo`), then open `/rewards`: points went up and the history shows the order.
  2. As admin open `/admin/promotions`: add a subscriber URL (for example from webhook.site), create an offer, and watch the delivery row become *delivered* (or *failed* after 3 attempts for a bad URL). The loyalty webhook log is on the same page.
  3. Signature check: `curl -X POST http://localhost:4000/api/loyalty/webhooks/order-completed -H "Content-Type: application/json" -H "X-Signature: sha256=wrong" -H "X-Event-Id: test-1" -d '{"userId":"x","total":100}'` → **401**.

## 6. Next.js pages and rendering

| Page | Method | Reason |
|---|---|---|
| `/wallet/redeem` | **CSR** | Private and interactive: choose points, live preview of the discount, history. |
| `/admin/promotions` | **CSR** | Admin dashboard: create offers, manage webhook subscribers, see deliveries and loyalty webhook logs. |
| `/rewards` | **SSR** (`force-dynamic`) | My points and tier read with my cookie on every request (they change after each pickup). |
| `/rewards-program` | **SSG** | Static explanation of points and tiers, built once. |
| `/offers` | **ISR** (`revalidate = 60`) | Public list of active offers, the same for everyone, refreshed every minute. |

## 7. NestJS building blocks (file names)

| Block | loyalty-service | promotion-service |
|---|---|---|
| Controller | `src/loyalty/loyalty.controller.ts` | `src/promotions/promotions.controller.ts` |
| Service | `src/loyalty/loyalty.service.ts` (webhook receiver, points, tiers) | `src/promotions/promotions.service.ts` (codes, outbound webhook `dispatch` with retries) |
| Module | `src/loyalty/loyalty.module.ts`, `src/app.module.ts` | `src/promotions/promotions.module.ts`, `src/app.module.ts` |
| DTO | `src/loyalty/dto/loyalty.dto.ts` (InternalRedeemDto) | `src/promotions/dto/promotion.dto.ts` (CreatePromotionDto, ApplyDto, InternalApplyDto, CreateSubscriptionDto) |
| Pipes | global `ValidationPipe` (`src/main.ts`); built-in `ParseIntPipe` on `redeem/preview?points=` | global `ValidationPipe`; custom `src/common/parse-object-id.pipe.ts` on `:id` |
| Interceptor | `src/common/response.interceptor.ts` | same |
| Guard | `src/common/jwt-auth.guard.ts`, `roles.guard.ts` (`@Roles('student')`, `@Roles('admin')`), `internal-key.guard.ts`; HMAC check for webhooks | JWT + `@Roles('admin')` / `@Roles('student')`, `InternalKeyGuard` |
| Schema | `src/loyalty/schemas/loyalty.schema.ts` (Account, PointTransaction, WebhookLog) | `src/promotions/schemas/promotion.schema.ts` (Promotion, WebhookSubscription, WebhookDelivery) |

## 8. Integration with teammates' services

| Call | Direction | Teammate | Why | If it is down |
|---|---|---|---|---|
| Webhook `order.completed` / `order.noshow` | order → loyalty | **Sally** | Points after pickup, penalty after no-show. | order-service retries 3×; the same `X-Event-Id` is ignored if it arrives twice. |
| `POST /loyalty/internal/redeem` | order → loyalty | **Sally** | Pay part of an order with points. | The order is refused if points cannot be spent. |
| `POST /promotions/internal/apply` | order → promotion | **Sally** | Validate and consume the promo code. | The order is refused if the code is invalid. |
| `POST /notifications/internal` | loyalty → notification | **Salsabyl** | "+12 points ⭐, you are BRONZE with 12 points". | Best-effort (`internalSafe`). |
| `POST /notifications/internal` (`userId:"all"`) | promotion → notification | **Salsabyl** | "New offer" in every student's bell. | Best-effort. |
| `GET /promotions/active` | restaurant → promotion | **Kenzi** | Kenzi's `GET /restaurants/:id/profile` shows my active offers under the restaurant header. | Kenzi's 3 s timeout returns the profile with `promotions.available: false`. |

## 9. Deployment

| Service | URL | Platform |
|---|---|---|
| loyalty-service | `https://unibite-loyalty-service.onrender.com` | Render |
| promotion-service | `https://unibite-promotion-service.onrender.com` | Render |
| Frontend (shared) | `https://unibite-alpha.vercel.app` | Vercel (Next.js, Hobby) |
| API Gateway (shared) | `https://unibite-api-gateway.onrender.com` (health: `/health/all`) | Render |
| auth-service (shared) | `https://unibite-auth-service.onrender.com` | Render |
| Databases | `loyalty_db`, `promotions_db` on MongoDB Atlas | MongoDB Atlas |

**Environment variable names:** `PORT`, `MONGO_URI`, `JWT_SECRET`, `INTERNAL_KEY`, `WEBHOOK_SECRET` (must be the **same value** in order-service and loyalty-service), `CORS_ORIGIN`, `TZ_NAME`, `NOTIFICATION_SERVICE_URL`. order-service needs `LOYALTY_SERVICE_URL` (where it sends the webhook) and `PROMOTION_SERVICE_URL`.

## 10. Run and test locally

```bash
docker compose up --build -d      # MongoDB + gateway + all services (in the background)
npm install && npm run seed && npm run demo
cd apps/frontend && cp .env.example .env.local && npm install && npm run dev
```

`npm run demo` completes an order with code WELCOME10, so the webhook gives the demo student points you can see right away on `/rewards`.

| Feature | Screenshot |
|---|---|
| SSR rewards: points, tier progress and history (filled by the webhook) | ![](screenshots/07-rewards-ssr.jpg) |
| CSR admin: offers, outbound webhook subscribers, deliveries and loyalty webhook log | ![](screenshots/14-admin-promotions-webhooks.jpg) |
