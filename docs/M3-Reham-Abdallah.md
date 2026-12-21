# Reham Abdallah (249081): slot-service, schedule-service

> UniBite · CS425 Service-Oriented Computing. Real-time method: **HTTP long polling** (live pickup-slot availability).

## 1. Overview of my microservices

| Service | Port | Database | Purpose |
|---|---|---|---|
| **slot-service** | 4006 | `slots_db` | Pickup time slots per restaurant and day (for example 12:10–12:20, 5 orders max). Restaurants generate slots, students hold a slot for 3 minutes while they check out, order-service reserves it atomically (a slot can never be overbooked), and cancelled or expired holds give the place back. Availability is pushed to the cart page with **long polling**. It also computes the "rush hours" statistics. |
| **schedule-service** | 4007 | `schedule_db` | The student's lecture timetable. It finds the **next break** between two lectures and **suggests the best pickup slot**: one that starts after the walk to the restaurant and after the kitchen's ready time, and ends before the next lecture. |

## 2. Architecture diagram

```mermaid
flowchart LR
  FE[Next.js] -->|HTTPS /api| GW[API Gateway :4000]
  GW --> SLOT[slot-service :4006] --> DB1[(slots_db)]
  GW --> SCH[schedule-service :4007] --> DB2[(schedule_db)]
  FE -. "long poll GET /slots/wait (held up to 25 s)" .-> GW
  SCH -- "GET /restaurants/:id (ETA)" --> REST[restaurant-service · Kenzi]
  SCH -- "GET /slots (availability)" --> SLOT
  ORD[order-service · Sally] -- "slots/internal/reserve · release" --> SLOT
```

## 3. API endpoints

Responses use `{ "success": true, "data": …, "timestamp": … }`. `/internal/*` needs the `x-internal-key` header and is blocked by the gateway.

### slot-service

| Method | Path | Auth | Purpose | Request example | Response example (`data`) |
|---|---|---|---|---|---|
| GET | `/slots?restaurantId=&date=` | public | Slots of one restaurant for a day (today if no date) | – | `[{"id":"6b28…","startTime":"08:00","endTime":"08:10","date":"2026-12-21","capacity":5,"booked":1,"available":4}]` |
| GET | `/slots/wait?restaurantId=&date=&version=` | public | **Long polling.** Answers at once if `version` is old, otherwise holds the request until availability changes (max 25 s) | `?restaurantId=6b28…&version=1797807446594` | `{"version":1797807446595,"slots":[…]}` or **204 No Content** after 25 s |
| GET | `/slots/stats/rush` | public | Occupancy per time of day, all restaurants | – | `[{"time":"08:00","booked":1,"capacity":35,"occupancy":3}]` |
| POST | `/slots/generate` | restaurant, admin | Create the day's slots (idempotent) | `{"restaurantId":"6b28…","date":"2026-12-21","from":"08:00","to":"18:00","stepMinutes":10,"capacity":5}` | `{"created":60}` |
| POST | `/slots/hold` | student | Hold a slot for 3 minutes during checkout | `{"slotId":"6b28…"}` | `{"reservationId":"…","heldUntil":"…","date":"2026-12-21","startTime":"12:10"}` · **409** if full |
| POST | `/slots/internal/reserve` | internal | order-service books a slot atomically | `{"slotId":"…","restaurantId":"…","userId":"…","orderId":"…"}` | `{"reservationId":"…","date":"…","startTime":"12:10","endTime":"12:20"}` |
| POST | `/slots/internal/confirm` | internal | Turn a hold into a booking | `{"reservationId":"…","orderId":"…"}` | `{"ok":true}` |
| POST | `/slots/internal/release` | internal | Give the place back (cancel / no-show / failed order) | `{"orderId":"…"}` | `{"released":true}` |
| GET | `/health` | public | Health check | – | `{"status":"ok","service":"slot-service"}` |

Bad ids are refused by the custom pipe: `GET /slots/wait?restaurantId=abc` → **400** `"Invalid id: abc"`.

### schedule-service (student only)

| Method | Path | Purpose | Request example | Response example (`data`) |
|---|---|---|---|---|
| PUT | `/schedule` | Save my timetable | `{"walkMinutes":4,"lectures":[{"courseName":"CS425 Service-Oriented Computing","day":0,"start":"09:00","end":"10:30","building":"Engineering Block"}]}` | the saved timetable |
| GET | `/schedule` | Read my timetable | – | `{"userId":"…","walkMinutes":4,"lectures":[…]}` |
| GET | `/schedule/next-break?now=&day=` | Next free gap today (`now`/`day` optional, for testing) | `?now=10:20&day=0` | `{"date":"2026-12-21","now":"10:20","break":{"from":"10:30","to":"12:00","afterLecture":"CS425 Service-Oriented Computing","minutes":90},"walkMinutes":4}` |
| GET | `/schedule/suggest-slot?restaurantId=` | Best pickup slot for that break | `?restaurantId=6b28…&now=10:20&day=0` | `{"break":{…},"restaurant":{"name":"Campus Grill","etaMinutes":8},"window":{"earliest":"10:34","latest":"11:55"},"suggested":{"startTime":"10:40",…},"alternatives":[…]}` |

## 4. Database schemas

| Database · collection | Fields |
|---|---|
| `slots_db.slots` | `restaurantId`, `date` (YYYY-MM-DD), `startTime`, `endTime` (HH:mm), `capacity` (min 1), `booked` (min 0), timestamps · **unique index** `{restaurantId, date, startTime}` |
| `slots_db.reservations` | `slotId` (idx), `restaurantId`, `userId`, `orderId` (idx), `status` (held / confirmed / released), `heldUntil` |
| `schedule_db.timetables` | `userId` (unique), `lectures [{courseName, day 0–6, start, end, building}]`, `walkMinutes` (default 5), timestamps |

## 5. Real-time feature: long polling

- **Method:** HTTP long polling on `GET /slots/wait` (`apps/services/slot-service/src/slots/slots.controller.ts` → `SlotsService.waitForChange`).
- **How it works:** every restaurant + day has a **version number**. Any change in availability (hold, reserve, release, expired hold, generate) increases it and emits an event on an in-process `EventEmitter`. The browser sends the last version it saw:
  - if it is not the current version, the server answers **immediately** with the new list;
  - if it is current, the server **keeps the request open** and answers as soon as something changes;
  - after **25 s** with no change it returns **204**, and the browser simply asks again.
- **Why long polling:** slot availability changes rarely (a few times per minute at lunch), but when it changes the student must see it at once, or two students pick the last place. Long polling gives near-instant updates with plain HTTP (works through the gateway and on any host) and far fewer requests than short polling. WebSockets would be heavier than needed for a one-way, low-frequency signal.
- **Frontend:** `apps/frontend/components/SlotPicker.tsx` runs the loop with an `AbortController` (stopped when you leave the page) and backs off after an error. The green **Live availability** badge shows it is connected.

```mermaid
sequenceDiagram
  participant A as Student A (cart)
  participant S as slot-service
  participant B as Student B (cart)
  A->>S: GET /slots/wait?version=7
  Note over S: no change: request held open
  B->>S: POST /slots/hold {slotId 12:10}
  S->>S: booked+1, version 8, emit change
  S-->>A: 200 {version 8, slots: 12:10 has 4 left}
  A->>S: GET /slots/wait?version=8 (next round)
  Note over S: 25 s, nothing changes
  S-->>A: 204, client asks again
```

- **How to test:** open `/cart` with a Campus Grill dish in two windows (two students, or the same student twice). Hold or order a slot in one: the other window's slot counter drops within a second without refreshing. In DevTools → Network, the `/slots/wait` request stays *pending* until something changes, or ends with 204 after 25 s.

## 6. Next.js pages and rendering

| Page | Method | Reason |
|---|---|---|
| `/schedule` | **CSR** | Private and interactive: add or remove lectures, next break, suggested slot, with the user's token. |
| `/restaurant/slots` | **CSR** | Restaurant staff generate slots and watch bookings fill up. |
| `/pickup/[restaurantId]` | **SSR** (`force-dynamic`) | Today's slots of one restaurant must be current on first paint. |
| `/tips/break-planner` | **SSG** | Static tips for planning a break, built once. |
| `/rush-hours` | **ISR** (`revalidate = 300`) | Busy times from `/slots/stats/rush`, the same for everyone, can be 5 minutes old. |

## 7. NestJS building blocks (file names)

| Block | slot-service | schedule-service |
|---|---|---|
| Controller | `src/slots/slots.controller.ts` | `src/timetable/timetable.controller.ts` |
| Service | `src/slots/slots.service.ts` (+ `@Cron` that frees expired holds every minute) | `src/timetable/timetable.service.ts` |
| Module | `src/slots/slots.module.ts`, `src/app.module.ts` (+ `ScheduleModule`) | `src/timetable/timetable.module.ts`, `src/app.module.ts` |
| DTO | `src/slots/dto/slot.dto.ts` (GenerateSlotsDto, HoldDto, ReserveDto, ConfirmDto, ReleaseDto) | `src/timetable/dto/timetable.dto.ts` (SaveTimetableDto, LectureDto with nested validation) |
| Pipes | global `ValidationPipe` (`src/main.ts`); custom `src/common/parse-object-id.pipe.ts` on `restaurantId` | global `ValidationPipe`; custom `ParseObjectIdPipe` on `restaurantId` |
| Interceptor | `src/common/response.interceptor.ts` | same |
| Guard | `src/common/jwt-auth.guard.ts`, `roles.guard.ts` (`@Roles('restaurant','admin')`, `@Roles('student')`), `internal-key.guard.ts` | JWT + `@Roles('student')` on the whole controller |
| Schema | `src/slots/schemas/slot.schema.ts` (Slot + Reservation) | `src/timetable/schemas/timetable.schema.ts` |

## 8. Integration with teammates' services

| Call | Direction | Teammate | Why | If it is down |
|---|---|---|---|---|
| `GET /restaurants/:id` | schedule → restaurant | **Kenzi** | The kitchen's ready time (ETA) decides the earliest slot. | `suggest-slot` returns an error, the cart still works without a suggestion. |
| `POST /slots/internal/reserve`, `/confirm`, `/release` | order → slot | **Sally** | Every order books exactly one place; cancel / no-show / failure gives it back. | Order is refused (no order without a slot). |

## 9. Deployment

| Service | URL | Platform |
|---|---|---|
| slot-service | `https://unibite-slot-service.onrender.com` | Render (long-lived requests need a real server; serverless would cut them) |
| schedule-service | `https://unibite-schedule-service.onrender.com` | Render |
| Frontend (shared) | `https://unibite-alpha.vercel.app` | Vercel (Next.js, Hobby) |
| API Gateway (shared) | `https://unibite-api-gateway.onrender.com` (health: `/health/all`) | Render |
| auth-service (shared) | `https://unibite-auth-service.onrender.com` | Render |
| Databases | `slots_db`, `schedule_db` on MongoDB Atlas | MongoDB Atlas |

**Environment variable names:** `PORT`, `MONGO_URI`, `JWT_SECRET`, `INTERNAL_KEY`, `CORS_ORIGIN`, `TZ_NAME`, `RESTAURANT_SERVICE_URL`, `SLOT_SERVICE_URL` (schedule-service). The gateway needs `SLOT_SERVICE_URL` and `SCHEDULE_SERVICE_URL`. The gateway's proxy timeout is 60 s (`apps/api-gateway/src/main.ts`), above the 25 s long-poll window.

## 10. Run and test locally

```bash
docker compose up --build -d      # MongoDB + gateway + all services (in the background)
npm install && npm run seed && npm run demo
cd apps/frontend && cp .env.example .env.local && npm install && npm run dev
```

Quick API checks (student token from `POST /api/auth/login`):

```bash
curl "http://localhost:4000/api/slots?restaurantId=<id>"
curl -i "http://localhost:4000/api/slots/wait?restaurantId=<id>&version=<current>"   # waits, then 204 after 25 s
curl -H "Authorization: Bearer <token>" "http://localhost:4000/api/schedule/suggest-slot?restaurantId=<id>&now=10:20&day=0"
```

| Feature | Screenshot |
|---|---|
| Cart: pickup slots updated by long polling ("Live availability") + "Suggest a time from my timetable" | ![](screenshots/04-cart-slots-longpolling.jpg) |
| CSR timetable with next break | ![](screenshots/08-schedule.jpg) |
| CSR restaurant slot manager | ![](screenshots/13-restaurant-slots.jpg) |
