# Sally Amr (247723): cart-service, order-service

> UniBite · CS425 Service-Oriented Computing. Real-time method: **WebSockets (Socket.IO)**.

## 1. Overview of my microservices

| Service | Port | Database | Purpose |
|---|---|---|---|
| **cart-service** | 4004 | `cart_db` | The student's tray (one restaurant per tray) and **group orders**: an organizer opens a group with a 4-letter code, friends join and add their own dishes, the organizer locks it and places one order for everyone. Groups expire automatically (TTL index). |
| **order-service** | 4005 | `orders_db` | The heart of the system. Places the order (validates prices/stock with menu-service, reserves the pickup slot in slot-service, applies promo codes and points), runs the status flow **Pending → Accepted → Preparing → Ready → Completed** (or Cancelled / NoShow), produces the **QR token + order number** used at the counter, the pre-order ETA, popular-meal stats, reorder, and pushes every change **live over WebSockets** to the student and the kitchen dashboard. On *Completed* it fires a signed webhook to loyalty-service. |

## 2. Architecture diagram

```mermaid
flowchart LR
  FE[Next.js] -->|HTTPS /api| GW[API Gateway :4000]
  FE <-. "WebSocket /orders namespace (direct)" .-> ORD
  GW --> CART[cart-service :4004] --> DB1[(cart_db)]
  GW --> ORD[order-service :4005] --> DB2[(orders_db)]
  CART -- "menu/internal/validate" --> MENU[menu-service · Kenzi]
  CART -- "orders/internal/group-update" --> ORD
  ORD -- "validate · decrement · restock" --> MENU
  ORD -- "restaurant + load" --> REST[restaurant-service · Kenzi]
  ORD -- "slots/internal/reserve · release" --> SLOT[slot-service · Reham]
  ORD -- "notifications/internal" --> NOTIF[notification-service · Salsabyl]
  ORD -- "promotions/internal/apply" --> PROMO[promotion-service · Safa]
  ORD -- "loyalty/internal/redeem + signed webhook" --> LOY[loyalty-service · Safa]
  ORD -- "cart/internal/*" --> CART
```

## 3. API endpoints

Responses use `{ "success": true, "data": …, "timestamp": … }`. `/internal/*` needs `x-internal-key` and is blocked by the gateway.

### cart-service

| Method | Path | Purpose | Request example | Response example (`data`) |
|---|---|---|---|---|
| GET | `/cart` | My tray | – | `{"restaurantId":"…","items":[{"itemId":"…","name":"Fries","price":25,"qty":2,"emoji":"🍟"}],"total":50}` |
| POST | `/cart/items` | Add a dish (`replace:true` starts a new tray if it holds another restaurant) | `{"itemId":"…","qty":1}` | updated cart · **409** if another restaurant |
| PATCH | `/cart/items/:itemId` | Change quantity (0 removes) | `{"qty":3}` | updated cart |
| DELETE | `/cart` | Empty the tray | – | empty cart |
| POST | `/cart/group` | Start a group order | `{"restaurantId":"…"}` | `{"code":"XK7P","ownerName":"Demo Student","status":"open","members":[…]}` |
| GET | `/cart/group/:code` | View a group | – | group |
| POST | `/cart/group/:code/join` | Join with the code | – | group (all members get `group:update` over WS) |
| POST | `/cart/group/:code/items` | Set *my* dishes in the group | `{"items":[{"itemId":"…","qty":1}]}` | group |
| POST | `/cart/group/:code/lock` | Organizer locks before ordering | – | `{"status":"locked"}` |
| GET / POST / DELETE | `/cart/internal/group/:code`, `/cart/internal/group/:code/ordered`, `/cart/internal/user/:userId` | Used by order-service | – | group / ok |

### order-service

| Method | Path | Purpose | Request example | Response example (`data`) |
|---|---|---|---|---|
| POST | `/orders` | Place an order (student) | `{"restaurantId":"…","slotId":"…","items":[{"itemId":"…","qty":2}],"promoCode":"WELCOME10"}` | `{"id":"…","orderNumber":"UB-1001-47","status":"Pending","subtotal":135,"discount":13.5,"total":121.5,"pickupTime":"08:00","qrToken":"…","etaMinutes":7}` |
| GET | `/orders/my` | My orders | – | `[{…order}]` |
| GET | `/orders/eta?restaurantId=&items=2` | ETA **before** ordering | – | `{"restaurantId":"…","crowdLevel":"low","etaMinutes":8}` |
| GET | `/orders/stats/popular` | Most ordered dishes (ISR page) | – | `[{"name":"Fries","emoji":"🍟","restaurantName":"Campus Grill","sold":2}]` |
| GET | `/orders/stats/summary` | Admin numbers | – | `{"byStatus":[{"_id":"Preparing","count":1},{"_id":"Completed","count":1}],"revenue":{"total":121.5,"orders":1}}` |
| GET | `/orders/restaurant/:restaurantId` | Kitchen queue (staff) | `?all=true` for history | `[{…order}]` |
| POST | `/orders/verify-qr` | Scan QR / type number at pickup → Completed | `{"qrToken":"UB-1001-47"}` | order with `status:"Completed"` |
| GET | `/orders/:id` | One order (owner, its restaurant or admin) | – | order |
| PATCH | `/orders/:id/status` | Move the order (staff) | `{"status":"Preparing"}` | order (WS `order:status` pushed) |
| POST | `/orders/:id/reorder` | Lines of an old order (front end refills the tray) | – | `{"restaurantId":"…","items":[{"itemId":"…","qty":1,"name":"Fries"}]}` |
| POST | `/orders/:id/cancel` | Student cancels while Pending | – | order `Cancelled` (slot + stock released) |
| GET / POST | `/orders/internal/:id`, `/orders/internal/group-update` | For review-service / cart-service | – | order / ok |

**WebSocket API** (Socket.IO, namespace `/orders`, auth `{ token }` = the JWT):

| Client emits | Server emits | Room |
|---|---|---|
| `join` `"order:<id>"` | `order:status` (full order) | student tracking one order |
| `join` `"restaurant:<id>"` (only that restaurant's staff or admin) | `order:new`, `order:status` | kitchen dashboard |
| `join` `"group:<code>"` | `group:update` | everyone in a group order |

## 4. Database schemas

| Database · collection | Fields |
|---|---|
| `cart_db.carts` | `userId` (unique), `restaurantId`, `items [{itemId, name, price, qty, notes, emoji}]`, timestamps |
| `cart_db.groupcarts` | `code` (unique, 4 letters), `ownerId`, `ownerName`, `restaurantId`, `members [{userId, name, items[…]}]`, `status` (open/locked/ordered), `expiresAt` (**TTL index**, auto-delete) |
| `orders_db.orders` | `orderNumber` (unique, e.g. UB-1001-47), `userId` (idx), `userName`, `restaurantId` (idx), `restaurantName`, `items [{itemId,name,price,qty,emoji}]`, `subtotal`, `discount`, `pointsDiscount`, `pointsUsed`, `total`, `pickupDate`, `pickupTime`, `slotId`, `reservationId`, `status` (enum Pending/Accepted/Preparing/Ready/Completed/Cancelled/NoShow, idx), `statusHistory [{status, at}]`, `qrToken`, `etaMinutes`, `groupCode`, `promoCode`, `paymentMethod` (cash_on_pickup), `readyAt`, timestamps |

## 5. Real-time feature: WebSockets

- **Method:** WebSockets with Socket.IO (`@WebSocketGateway({ namespace: 'orders' })` in `apps/services/order-service/src/orders/orders.gateway.ts`). The JWT is checked in `handleConnection`; a restaurant can only join its own room.
- **Why WebSockets:** order tracking is **two-sided and frequent**: the kitchen receives new orders instantly (with a sound) and every status change must reach the student *and* the kitchen screen at once; group orders need everyone's tray to update together. A persistent full-duplex connection with rooms fits this better than polling.
- **Event flow:**
```mermaid
sequenceDiagram
  participant St as Student (orders/[id])
  participant O as order-service
  participant K as Kitchen (restaurant/orders)
  St->>O: connect /orders {token} → emit join "order:ID"
  K->>O: connect /orders {token} → emit join "restaurant:R"
  St->>O: POST /api/orders
  O-->>K: order:new (beep, card in "Pending")
  K->>O: PATCH /api/orders/ID/status {Preparing}
  O-->>St: order:status (stepper moves, toast)
  O-->>K: order:status (card moves column)
  K->>O: POST /api/orders/verify-qr → Completed
  O->>O: signed webhook → loyalty-service (Safa)
```
- **How to test:** open `/restaurant/orders` as `campus.grill@unibite.edu` in one window and, as `student@unibite.edu`, place an order in another. The order appears in *Pending* instantly. Click *Accepted → Preparing → Ready*: the student's `/orders/<id>` page moves the stepper live (green **Live** badge = socket connected). Type the order number in "Hand over an order" → *Completed*.

## 6. Next.js pages and rendering

| Page | Method | Reason |
|---|---|---|
| `/orders/[id]` | **CSR** | Live page: the WebSocket pushes every status change into the browser; it also shows a countdown to pickup and the QR code. |
| `/cart` | **CSR** | Private, interactive: quantities, promo, points, slot picking with the user's token. |
| `/restaurant/orders` | **CSR** | Live kitchen Kanban fed by the socket. |
| `/orders` | **SSR** | Personal list read with the user's cookie on every request (active vs past, "Order again"). |
| `/help/how-to-order` | **SSG** | Static guide, built once. |
| `/popular-meals` | **ISR** (`revalidate = 120`) | Ranking from `/orders/stats/popular`, can be 2 minutes old. |

## 7. NestJS building blocks (file names)

| Block | cart-service | order-service |
|---|---|---|
| Controller | `src/cart/cart.controller.ts` | `src/orders/orders.controller.ts` (+ WebSocket gateway `src/orders/orders.gateway.ts`) |
| Service | `src/cart/cart.service.ts` | `src/orders/orders.service.ts`, `src/orders/webhook.client.ts` (HMAC-signed webhooks with retries) |
| Module | `src/cart/cart.module.ts`, `src/app.module.ts` | `src/orders/orders.module.ts`, `src/app.module.ts` (+ `ScheduleModule` for the no-show job) |
| DTO | `src/cart/dto/cart.dto.ts` (AddItemDto, UpdateQtyDto, CreateGroupDto, SetGroupItemsDto) | `src/orders/dto/order.dto.ts` (CreateOrderDto, OrderItemDto, UpdateStatusDto, VerifyQrDto, GroupUpdateDto) |
| Pipes | global `ValidationPipe` (`src/main.ts`); custom `src/common/parse-object-id.pipe.ts` on `:itemId` | global `ValidationPipe`; `ParseObjectIdPipe` on all ids; built-in `DefaultValuePipe` + `ParseIntPipe` on `eta?items=` |
| Interceptor | `src/common/response.interceptor.ts` | same |
| Guard | `src/common/jwt-auth.guard.ts`, `roles.guard.ts` (`@Roles('student')`), `internal-key.guard.ts` | JWT + roles (student / restaurant / admin), `InternalKeyGuard`; socket auth in the gateway |
| Schema | `src/cart/schemas/cart.schema.ts` | `src/orders/schemas/order.schema.ts` |

## 8. Integration with teammates' services

order-service is the most connected service in the system:

| Call | Teammate | Why | If it is down |
|---|---|---|---|
| `POST /menu/internal/validate`, `/decrement`, `/restock` | **Kenzi** (menu) | Real prices and stock; stock is taken on order and returned on cancel. | Order is refused with a clear message (no half orders). |
| `GET /restaurants/:id`, `POST /restaurants/internal/:id/load` | **Kenzi** (restaurant) | ETA, open/closed, live crowd level. | Order refused if the restaurant cannot be read; load update is best-effort. |
| `POST /slots/internal/reserve`, `/release` | **Reham** (slot) | Atomically books the pickup slot; released on cancel/no-show. | Order refused (slot full / unavailable). If a later step fails, the slot is released (compensation). |
| `POST /notifications/internal` | **Salsabyl** (notification) | "Order accepted / ready" notifications for the bell. | best-effort (`internalSafe`). |
| `POST /promotions/internal/apply` | **Safa** (promotion) | Validates + commits promo codes. | Order refused if the code is invalid. |
| `POST /loyalty/internal/redeem` + webhook `POST /loyalty/webhooks/order-completed` | **Safa** (loyalty) | Points as discount at checkout; points earned after pickup. | Webhook retried 3× with backoff; idempotent on `X-Event-Id`. |
| cart-service → `POST /orders/internal/group-update` | (mine) | Broadcast group cart changes over the socket. | best-effort. |
| review-service (**Salsabyl**) → `GET /orders/internal/:id` | incoming | Only completed orders can be reviewed. | – |

## 9. Deployment

| Service | URL | Platform |
|---|---|---|
| cart-service | `https://unibite-cart-service.onrender.com` | Render (always-on Node server) |
| order-service | `https://unibite-order-service.onrender.com` | Render (supports WebSockets; Vercel serverless does not) |
| Frontend (shared) | `https://unibite-alpha.vercel.app` | Vercel (Next.js, Hobby) |
| API Gateway (shared) | `https://unibite-api-gateway.onrender.com` (health: `/health/all`) | Render |
| auth-service (shared) | `https://unibite-auth-service.onrender.com` | Render |
| Databases | `cart_db`, `orders_db` on MongoDB Atlas | MongoDB Atlas |

**Environment variable names:** `PORT`, `MONGO_URI`, `JWT_SECRET`, `INTERNAL_KEY`, `WEBHOOK_SECRET`, `CORS_ORIGIN`, `TZ_NAME`, `MENU_SERVICE_URL`, `RESTAURANT_SERVICE_URL`, `SLOT_SERVICE_URL`, `NOTIFICATION_SERVICE_URL`, `PROMOTION_SERVICE_URL`, `LOYALTY_SERVICE_URL`, `CART_SERVICE_URL`, `ORDER_SERVICE_URL`. Frontend: `NEXT_PUBLIC_ORDER_WS_URL` (socket goes straight to order-service).

## 10. Run and test locally

```bash
docker compose up --build -d      # MongoDB + gateway + all services (in the background)
npm install && npm run seed && npm run demo
cd apps/frontend && cp .env.example .env.local && npm install && npm run dev
```

| Feature | Screenshot |
|---|---|
| CSR cart with tray, pickup slots, promo and points | ![](screenshots/04-cart-slots-longpolling.jpg) |
| CSR live order tracking (WebSocket), countdown and QR ticket | ![](screenshots/05-order-tracking-websocket.jpg) |
| SSR "My orders" (active / past, Order again) | ![](screenshots/06-my-orders-ssr.jpg) |
| CSR kitchen Kanban fed by the socket | ![](screenshots/11-kitchen-dashboard-websocket.jpg) |
