# Salsabyl Ahmed (248711, team leader): notification-service, review-service

> UniBite · CS425 Service-Oriented Computing. Real-time method: **HTTP short polling** (the notification bell).

## 1. Overview of my microservices

| Service | Port | Database | Purpose |
|---|---|---|---|
| **notification-service** | 4010 | `notifications_db` | In-app notifications: "Order accepted", "Being prepared", "Ready for pickup 🎉", "+12 points ⭐", "New offer". Other services create them through an internal endpoint (one student, or `"all"` for a broadcast). The bell in the navbar reads them with **short polling every 5 seconds** and shows a toast for anything new. |
| **review-service** | 4011 | `reviews_db` | Verified ratings: a student can review only their own **completed** order (checked with order-service), one review per order. Restaurant summary (average + star histogram), top-rated restaurants, best-rated dishes, restaurant replies, admin removal. |

## 2. Architecture diagram

```mermaid
flowchart LR
  FE[Next.js] -->|HTTPS /api| GW[API Gateway :4000]
  FE -. "short poll GET /notifications/unread?since= every 5 s" .-> GW
  GW --> NOT[notification-service :4010] --> DB1[(notifications_db)]
  GW --> REV[review-service :4011] --> DB2[(reviews_db)]
  ORD[order-service · Sally] -- "notifications/internal (status changes)" --> NOT
  LOY[loyalty-service · Safa] -- "notifications/internal (+points)" --> NOT
  PRO[promotion-service · Safa] -- "notifications/internal (new offer, all)" --> NOT
  REV -- "GET /orders/internal/:id (completed and the student's own?)" --> ORD
  RP["restaurant-service · Kenzi"] -- "GET /reviews/restaurant/:id/summary (profile)" --> REV
```

## 3. API endpoints

Responses use `{ "success": true, "data": …, "timestamp": … }`. `/internal/*` needs `x-internal-key` and is blocked by the gateway.

### notification-service

| Method | Path | Auth | Purpose | Request example | Response example (`data`) |
|---|---|---|---|---|---|
| GET | `/notifications/unread?since=` | user | **Short polling target.** Only what is new since the last answer, plus the unread counter | `?since=2026-12-20T23:10:00.000Z` | `{"count":11,"items":[{"id":"…","type":"promo","title":"New offer: 15 EGP off your lunch 🎁","body":"Use code LUNCH15","isRead":false}],"serverTime":"2026-12-20T23:20:32.700Z"}` |
| GET | `/notifications?page=1&limit=20` | user | Paginated history (limit max 50) | – | `{"page":1,"limit":20,"total":14,"items":[…]}` |
| PATCH | `/notifications/read-all` | user | Mark everything read (also broadcasts) | – | `{"ok":true}` |
| PATCH | `/notifications/:id/read` | user | Mark one read | – | `{"ok":true}` |
| POST | `/notifications/internal` | internal | Another service creates a notification | `{"userId":"…","type":"order_status","title":"Ready for pickup 🎉","body":"UB-1002 is waiting","orderId":"…"}` | the notification |
| GET | `/health` | public | Health check | – | `{"status":"ok","service":"notification-service"}` |

### review-service

| Method | Path | Auth | Purpose | Request example | Response example (`data`) |
|---|---|---|---|---|---|
| POST | `/reviews` | student | Review a completed order | `{"orderId":"…","rating":5,"comment":"Ready before my break!","itemRatings":[{"itemId":"…","name":"Fries","rating":5}]}` | `{"_id":"…","rating":5,"verified":true}` · **400** not picked up yet · **403** not their order · **409** already reviewed |
| GET | `/reviews/order/:orderId` | student | My review of an order | – | the review or `null` |
| GET | `/reviews/restaurant/:id` | public | All reviews of a restaurant | – | `[{"userName":"Demo Student","rating":5,"comment":"Ready before my break even started…"}]` |
| GET | `/reviews/restaurant/:id/summary` | public | Average + star histogram | – | `{"restaurantId":"…","count":1,"average":5,"distribution":{"1":0,"2":0,"3":0,"4":0,"5":1}}` |
| GET | `/reviews/top-rated` | public | Restaurants by average rating | – | `[{"restaurantId":"…","average":5,"count":1}]` |
| GET | `/reviews/top-items` | public | Best-rated dishes (from `itemRatings`) | – | `[{"itemId":"…","name":"Fries","restaurantId":"…","average":5,"count":1}]` |
| POST | `/reviews/:id/reply` | restaurant, admin | The restaurant answers a review | `{"reply":"Thank you!"}` | the review with `reply` |
| DELETE | `/reviews/:id` | admin | Remove a review | – | `{"deleted":true}` |

## 4. Database schemas

| Database · collection | Fields |
|---|---|
| `notifications_db.notifications` | `userId` (indexed; `"all"` = broadcast), `type` (order_status / promo / points / system), `title` (required), `body`, `orderId`, `isRead` (bool), `readBy [userId]` (who read a broadcast), timestamps · index `createdAt: -1` |
| `reviews_db.reviews` | `userId`, `userName`, `restaurantId` (indexed), `orderId` (**unique**: one review per order), `rating` (1–5), `itemRatings [{itemId, name, rating}]`, `comment`, `verified` (bool), `reply`, timestamps |

## 5. Real-time feature: HTTP short polling

- **Method:** the browser asks `GET /notifications/unread?since=<serverTime>` **every 5 seconds** (`apps/frontend/components/NotificationBell.tsx`, SWR `refreshInterval: 5000`, also refreshed when the tab gets focus).
- **How it stays cheap:** each answer carries `serverTime`; the next request sends it back as `since`, so the server returns **only new notifications** plus the unread count (one indexed query). Broadcasts (`userId:"all"`) are stored once, and `readBy` remembers who read them, so an offer to 5,000 students is one document, not 5,000.
- **Why short polling:** a notification is not urgent to the second (5 s is fine), it comes from many different services, and the bell is on every page. Plain repeated HTTP requests are the simplest thing that works through the gateway and on free hosting, need no open connection per student, and survive sleeping servers and network changes. The truly instant parts of the app already use SSE (menu), WebSockets (orders) and long polling (slots).
- **Code:** `apps/services/notification-service/src/notifications/notifications.service.ts` → `unread()`; client `apps/frontend/components/NotificationBell.tsx` (badge count, toast for new items, link to the order).

```mermaid
sequenceDiagram
  participant B as Bell (every page)
  participant N as notification-service
  participant O as order-service (Sally)
  B->>N: GET /notifications/unread
  N-->>B: {count: 0, items: [], serverTime: T1}
  O->>N: POST /notifications/internal "Being prepared 👩‍🍳"
  Note over B: up to 5 s later
  B->>N: GET /notifications/unread?since=T1
  N-->>B: {count: 1, items: ["Being prepared"], serverTime: T2}
  B->>B: badge = 1, toast appears
```

- **How to test:** sign in as the student and open DevTools → Network: a `GET /notifications/unread` request leaves every 5 s. In another window, as `campus.grill@unibite.edu`, move the student's order to *Preparing*: within 5 s the badge goes up and a toast appears. As admin, create an offer: every student's bell gets "New offer".

## 6. Next.js pages and rendering

| Page | Method | Reason |
|---|---|---|
| `/notifications` | **CSR** | Private list with "mark read" / "mark all as read", refreshed by the same polling. |
| `/restaurants/[id]/reviews` | **SSR** (`force-dynamic`) | Public reviews and histogram, always current and readable by search engines. |
| `/feedback-guidelines` | **SSG** | Static review rules, built once. |
| `/top-rated` | **ISR** (`revalidate = 120`) | Ranking from `/reviews/top-rated`, the same for everyone, can be 2 minutes old. |

The bell itself (`NotificationBell.tsx`) is a client component inside the shared navbar.

## 7. NestJS building blocks (file names)

| Block | notification-service | review-service |
|---|---|---|
| Controller | `src/notifications/notifications.controller.ts` | `src/reviews/reviews.controller.ts` |
| Service | `src/notifications/notifications.service.ts` | `src/reviews/reviews.service.ts` (aggregations for summary, top-rated, top-items) |
| Module | `src/notifications/notifications.module.ts`, `src/app.module.ts` | `src/reviews/reviews.module.ts`, `src/app.module.ts` |
| DTO | `src/notifications/dto/notification.dto.ts` (CreateNotificationDto) | `src/reviews/dto/review.dto.ts` (CreateReviewDto with nested ItemRatingDto, ReplyDto) |
| Pipes | global `ValidationPipe` (`src/main.ts`); custom `src/common/parse-object-id.pipe.ts` on `:id`; built-in `DefaultValuePipe` + `ParseIntPipe` on `page` / `limit` | global `ValidationPipe`; `ParseObjectIdPipe` on every id |
| Interceptor | `src/common/response.interceptor.ts` | same |
| Guard | `src/common/jwt-auth.guard.ts` on user routes, `internal-key.guard.ts` on `/internal` | JWT + `roles.guard.ts` (`@Roles('student')` create, `@Roles('restaurant','admin')` reply, `@Roles('admin')` delete) |
| Schema | `src/notifications/schemas/notification.schema.ts` | `src/reviews/schemas/review.schema.ts` |

## 8. Integration with teammates' services

| Call | Direction | Teammate | Why | If it is down |
|---|---|---|---|---|
| `GET /orders/internal/:id` | review → order | **Sally** | Only a completed order that belongs to the student can be reviewed. | The review is refused with a clear 400 (403 if it is not their order), nothing is saved. |
| `POST /notifications/internal` | order → notification | **Sally** | "Accepted", "Being prepared", "Ready for pickup". | Best-effort: the order still goes through. |
| `POST /notifications/internal` | loyalty → notification | **Safa** | "+12 points ⭐, you are BRONZE…" after the webhook. | Best-effort. |
| `POST /notifications/internal` (`userId:"all"`) | promotion → notification | **Safa** | "New offer" broadcast. | Best-effort. |
| `GET /reviews/restaurant/:id/summary` | restaurant-service → review | **Kenzi** | Kenzi's `GET /restaurants/:id/profile` adds my rating summary to the restaurant. | Kenzi's 3 s timeout returns the profile with `rating.available: false`; the page shows "New". |
| `GET /reviews/top-rated` | Kenzi's pages → review | **Kenzi** | Rating on every restaurant card. | The card shows "New" instead of a rating. |

As team leader I also own the shared repository (branches, merges) and the end-to-end test of the whole system.

## 9. Deployment

| Service | URL | Platform |
|---|---|---|
| notification-service | `https://unibite-notification-service.onrender.com` | Render |
| review-service | `https://unibite-review-service.onrender.com` | Render |
| Frontend (shared) | `https://unibite-alpha.vercel.app` | Vercel (Next.js, Hobby) |
| API Gateway (shared) | `https://unibite-api-gateway.onrender.com` (health: `/health/all`) | Render |
| auth-service (shared) | `https://unibite-auth-service.onrender.com` | Render |
| Databases | `notifications_db`, `reviews_db` on MongoDB Atlas | MongoDB Atlas |

**Environment variable names:** `PORT`, `MONGO_URI`, `JWT_SECRET`, `INTERNAL_KEY`, `CORS_ORIGIN`, `TZ_NAME`, `ORDER_SERVICE_URL` (review-service). Services that send notifications need `NOTIFICATION_SERVICE_URL`; the gateway needs `NOTIFICATION_SERVICE_URL` and `REVIEW_SERVICE_URL`.

## 10. Run and test locally

```bash
docker compose up --build -d      # MongoDB + gateway + all services (in the background)
npm install && npm run seed && npm run demo
cd apps/frontend && cp .env.example .env.local && npm install && npm run dev
```

`npm run demo` completes an order and leaves a 5-star review, so `/top-rated`, the restaurant rating and the bell all have data right away.

| Feature | Screenshot |
|---|---|
| CSR notifications page + bell (short polling) | ![](screenshots/09-notifications-shortpolling.jpg) |
| SSR verified reviews with histogram | ![](screenshots/10-reviews-ssr.jpg) |
