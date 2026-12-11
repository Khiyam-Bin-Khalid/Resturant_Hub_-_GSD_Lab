# Restaurant HUB: Cloud-Based Multi-Restaurant Digital Menu System

A central administrator manages restaurants, uploads menu images to cloud object storage and publishes them to
dedicated customer displays (`/display/REST001`, `/display/REST002`, …). Displays update **instantly** when a
menu is published (Server-Sent Events), with **10-second polling** as a fallback.

| Layer | Technology |
|---|---|
| Frontend | React 19 + Vite + Tailwind CSS v4 (menu-board black, orange & gold theme) |
| Backend / REST API | Node.js 22 + Express 5 **microservices** (API gateway + 5 services) |
| Cloud database | MongoDB Atlas (Mongoose) |
| Cloud object storage | Cloudinary (menu images) |
| Real-time updates | Server-Sent Events + polling fallback |
| Service communication | REST/JSON over HTTP · `/internal/*` endpoints with a shared service token |
| Containers | Docker (one image per service, multi-stage) + Docker Compose |
| Web server | Nginx reverse proxy (HTTP → HTTPS, SSE pass-through) → API gateway |

---

## 1. Architecture (microservices)

```mermaid
flowchart LR
  Admin[Admin browser<br/>React dashboard] -- HTTPS --> NGINX
  TV[Restaurant display<br/>/display/RESTxxx] -- HTTPS + SSE --> NGINX
  subgraph VM[Cloud VM · Docker network]
    NGINX[nginx :80/:443<br/>React build · /api proxy] --> GW[api-gateway :8000<br/>routing · edge auth]
    GW --> AUTH[auth-service :8001]
    GW --> REST[restaurant-service :8002]
    GW --> DISP[display-service :8003<br/>SSE hub]
    GW --> ACT[activity-service :8004]
    GW --> MON[monitoring-service :8005]
    REST -- notify --> DISP
    DISP -- display state / heartbeat --> REST
    AUTH & REST & DISP -- log events --> ACT
    MON -- health probes · stats --> REST & ACT & DISP & AUTH
  end
  AUTH --> DBA[(restaurant_hub_auth)]
  REST --> DBR[(restaurant_hub_restaurants)]
  ACT --> DBC[(restaurant_hub_activity)]
  REST -- upload / delete --> CDN[(Cloudinary<br/>restaurant-hub/menus/RESTxxx/vN/menu)]
  TV -- image over HTTPS CDN --> CDN
```

| Service | Port | Responsibility | Owns |
|---|---|---|---|
| **api-gateway** | 8000 | Single entry point: routes `/api/*` to services, checks the admin session at the edge, aggregated `/api/health` | — |
| **auth-service** | 8001 | Administrator sign-in, JWT session cookie, admin account bootstrap | DB `restaurant_hub_auth` (admins) |
| **restaurant-service** | 8002 | Restaurants, IDs, subscriptions, menu versions (draft → publish → rollback), Cloudinary images | DB `restaurant_hub_restaurants` (restaurants, menus, counters) + Cloudinary |
| **display-service** | 8003 | Public display API, live SSE connections, last-known-state cache | in-memory only |
| **activity-service** | 8004 | Activity / audit log | DB `restaurant_hub_activity` (activities) |
| **monitoring-service** | 8005 | Host CPU/memory, health checks of every service, Overview / Monitoring / Cloud pages (API composition) | — |

**Principles**
- **Database per service**: a service only reads its own database; others ask it over HTTP.
- **Private internal API**: `/internal/*` routes are never routed by the gateway and require `INTERNAL_TOKEN`.
- **Zero trust**: the gateway checks the session, and each service checks it again (shared `JWT_SECRET`).
- **Graceful degradation**: if restaurant-service is down, screens keep their menu (display-service cache, then the
  browser's offline copy), sign-in and the activity log keep working, and `/api/health` names the failed service.
  If display-service is down, publishing still succeeds and screens catch up through 10-second polling.
- **Independent services**: every service is its own Express project (own `package.json`, lockfile, Dockerfile,
  `.env.example`) in the conventional layout below. Nothing is shared in code; services agree only on HTTP contracts.
- **Nginx serves the React build** (`client/Dockerfile`) and forwards `/api/*` to the gateway, so the gateway is a pure API gateway.

**Publishing flow:** upload → restaurant-service stores the image in Cloudinary as a *draft* → admin previews →
*publish* marks it active in `restaurant_hub_restaurants` → restaurant-service calls display-service
`POST /internal/displays/RESTxxx/notify` → display-service pushes the new state **only** to that restaurant's screens
→ the event is recorded by activity-service.

```
server/
├── package.json            orchestration scripts only (install:all, dev, seed, migrate)
├── scripts/                install-all.js, dev.js (run all), seed.js, migrate-to-microservices.js
└── services/
    ├── gateway/            api-gateway
    ├── auth-service/
    ├── restaurant-service/
    ├── display-service/
    ├── activity-service/
    └── monitoring-service/
```

Every service follows the same MVC-style layout, for example **restaurant-service**:

```
restaurant-service/
├── Dockerfile · .dockerignore · .env.example · package.json · package-lock.json
└── src/
    ├── server.js            connect DB, start HTTP server, graceful shutdown
    ├── app.js               Express app: global middleware, route mounting, error handlers
    ├── config/              env.js (validated settings), db.js (Mongoose), cloudinary.js
    ├── models/              restaurant.model.js, menu.model.js, counter.model.js   (Mongoose schemas)
    ├── routes/              restaurant.routes.js, menu.routes.js, internal.routes.js, health.routes.js
    ├── controllers/         restaurant, subscription, menu, internal, health   (HTTP in/out only)
    ├── services/            business logic: restaurant, menu, storage, displayState, stats,
    │                        display.client.js / activity.client.js (calls to other services)
    ├── middleware/          auth (requireAdmin), internal (service token), validate, upload (multer),
    │                        loadRestaurant, error (notFound + errorHandler)
    └── utils/               asyncHandler, httpError, serializers, restaurantId, serviceClient
```

Request path inside a service: **route → middleware → controller → service → model**.

| Service | models | routes | middleware |
|---|---|---|---|
| auth-service | admin | auth, health | rateLimit (login), validate, auth, error |
| restaurant-service | restaurant, menu, counter | restaurant, menu, internal, health | auth, internal, validate, upload, loadRestaurant, error |
| display-service | — (in-memory SSE hub + cache) | display, internal, health | rateLimit, sse, internal, error |
| activity-service | activity | activity, internal, health | auth, internal, validate, error |
| monitoring-service | — | dashboard (overview, monitoring, cloud), health | auth, error |
| gateway | — | proxy (from `config/routes.js`), health | auth, cors, proxy, error |

## 2. Database design (MongoDB)

| Collection (database) | Key fields |
|---|---|
| `restaurants` (restaurant_hub_restaurants) | `restaurantId` (REST001, unique), `name`, `subscriptionStatus` (active/paused), `activeMenu` → menus, `menuStatus` (active/inactive), `menuVersion`, `lastMenuUpdate`, `displayLastSeen` |
| `menus` (restaurant_hub_restaurants) | `restaurantId`, `version`, `status` (draft/active/archived), `imageUrl`, `storageKey` (Cloudinary object key), `bytes`, `width`, `height`, `uploadedAt`, `publishedAt` |
| `activities` (restaurant_hub_activity) | `restaurantId`, `event`, `details`, `result`, `createdAt` |
| `admins` (restaurant_hub_auth) | `email`, `passwordHash` (bcrypt), `lastLoginAt` |
| `counters` (restaurant_hub_restaurants) | `{ _id: "restaurant", seq }`: atomic `$inc` generates unique IDs |

## 3. REST API

All public endpoints go through the gateway on `:8000` (behind Nginx). The paths are the same as before the split.

| Method & path | Auth | Service | Purpose |
|---|---|---|---|
| `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me` | — / admin | auth | Administrator session (http-only cookie) |
| `GET /api/restaurants?search=&subscription=` | admin | restaurant | List / search restaurants |
| `GET /api/restaurants/next-id` | admin | restaurant | Preview next ID |
| `POST /api/restaurants` | admin | restaurant | Add restaurant (auto ID) |
| `GET /api/restaurants/:rid` | admin | restaurant | Detail, draft, version history |
| `PATCH /api/restaurants/:rid` · `DELETE /api/restaurants/:rid` | admin | restaurant | Rename / delete (also deletes cloud images) |
| `PATCH /api/restaurants/:rid/subscription` | admin | restaurant | `{status: "active" \| "paused"}` |
| `POST /api/restaurants/:rid/menus` | admin | restaurant | Upload image (multipart `image`, PNG/JPG/WebP ≤ 10 MB) → draft |
| `POST /api/restaurants/:rid/menus/:menuId/publish` | admin | restaurant | Publish draft / roll back to an older version |
| `DELETE /api/restaurants/:rid/menus/:menuId` | admin | restaurant | Discard draft |
| `GET /api/display/:rid` | public | display | Latest menu for a display (polling) |
| `GET /api/display/:rid/stream` | public | display | Server-Sent Events stream |
| `GET /api/health` | public | gateway | Health check (Docker / uptime monitors) |
| `GET /api/overview` · `/api/activity` · `/api/monitoring` · `/api/cloud` | admin | monitoring · activity | Dashboard data, live CPU/memory, service health |

---

## 4. Run locally (development)

```bash
# 1. Backend: all six services with one command
cd server
cp .env.example .env      # MongoDB, Cloudinary, admin credentials, JWT_SECRET, INTERNAL_TOKEN
npm run install:all       # npm install inside each service (each is its own project)
npm run migrate           # only once, when upgrading data from the old single database
npm run dev               # gateway :8000 + services :8001–8005 (restart on change)
npm run seed              # optional: 7 demo restaurants with menus from /seed/menus

# 2. Frontend (second terminal)
cd client
npm install
npm run dev               # http://localhost:5173  (proxies /api to the gateway on :8000)
```

A single service can also run alone: `cd server/services/auth-service && npm install && npm run dev`.
In development each service reads its own `.env` if present, otherwise the shared `server/.env`.
The admin account is created/updated by auth-service on start-up from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

## 5. Run with Docker

```bash
docker compose up -d --build
docker compose ps          # 6 services "healthy" + nginx (web)
# open http://localhost
```

Each image is built from its own folder: `server/services/<name>/Dockerfile` for the six services and
`client/Dockerfile` for the web image (React build + Nginx). Only Nginx publishes ports (80/443);
services listen on the private `restaurant-hub-backend` network. Scale a stateless service with e.g.
`docker compose up -d --scale activity-service=2` (remove its `container_name` first).

---

## 6. Deploy to a cloud VM (Azure example; AWS EC2 / GCP Compute Engine are equivalent)

1. **Create the VM**: Ubuntu 24.04 LTS, size B1s/B2s (free tier / student credits), SSH key authentication.
2. **Network security group (firewall)**: allow inbound **22** (your IP only), **80**, **443**. Deny everything else.
   Do *not* open 8000.
3. **Install Docker** on the VM:
   ```bash
   curl -fsSL https://get.docker.com | sudo sh
   sudo usermod -aG docker $USER && newgrp docker
   ```
4. **Copy the project** (e.g. `git clone` or `scp -r`), then create `server/.env` on the VM (never commit it):
   ```bash
   cp server/.env.example server/.env && nano server/.env
   ```
   Set `CLOUD_PROVIDER`, `VM_NAME`, `VM_DETAILS` to describe your VM (shown on the *Cloud resources* page).
5. **MongoDB Atlas → Network Access**: add the VM's public IP (remove `0.0.0.0/0` if present).
6. **Start**: `docker compose up -d --build`, then open `http://<VM-public-IP>`.

### Enable HTTPS (Let's Encrypt)
1. Point a domain at the VM IP (a free `yourname.duckdns.org` works).
2. Issue a certificate using the webroot already served by Nginx:
   ```bash
   sudo apt install -y certbot
   sudo certbot certonly --webroot -w ./nginx/acme -d your.domain
   sudo cp /etc/letsencrypt/live/your.domain/{fullchain,privkey}.pem nginx/certs/
   ```
3. `cp nginx/https.conf.example nginx/conf.d/restaurant-hub.conf`, set `server_name`, then `docker compose restart nginx`.
   Session cookies automatically become `Secure` over HTTPS.

### Monitoring
- **In-app**: *Monitoring* page shows live VM CPU and memory (sampled every 30 s, last 60 min), database and storage
  health with latency, availability %, and live display connections.
- **Cloud platform**: Azure Monitor → VM → *Metrics* (Percentage CPU, Available Memory), *Insights*, and an
  **availability test / alert** on `https://your.domain/api/health`. (AWS: CloudWatch + Route 53 health check.)
- **Containers**: `docker compose ps` (health of every service), `docker stats`, `docker compose logs -f restaurant-service`.
- **Services**: *Monitoring → Microservices* shows each service's health and latency; `GET /api/health` returns the same
  per service (HTTP 503 when any is down), ready for an external uptime monitor.

## 7. Security summary
- Admin passwords hashed with bcrypt; JWT in **http-only, SameSite** cookie; sign-in rate-limited (10 / 15 min).
- Helmet security headers + Content-Security-Policy; uploads type-checked by MIME **and** file signature, 10 MB limit.
- Secrets only in `server/.env` (git- and docker-ignored); no image contains credentials.
- Service-to-service endpoints (`/internal/*`) are not routed by the gateway and require `INTERNAL_TOKEN`.
- Sessions are verified at the gateway **and** in every service.
- Firewall allows 22 (restricted), 80, 443 only; Atlas restricted to the VM IP.

## 8. Demo script (matches the assignment)
1. Open the public URL → sign in.
2. *Restaurants → Add restaurant* → "ABC Restaurant" → ID **REST001** is assigned.
3. *Upload first menu* → choose `Menu image artwork/ABC/v1.png` → preview → **Publish menu**.
4. Open `/display/REST001` on another device (double-click or press **F** for full screen).
5. *Replace menu* → `v2.png` → compare → **Publish replacement**; the display switches by itself, no refresh needed.
6. Show *Cloud resources*, *Monitoring*, Azure portal (VM, metrics), MongoDB Atlas collections, Cloudinary media
   library (`restaurant-hub/menus/REST001/v1`, `v2`), the three per-service databases, and `docker compose ps`
   (six services + Nginx).
7. Resilience: `docker compose stop restaurant-service` → open displays keep showing their menu and *Monitoring*
   names the failed service; `docker compose start restaurant-service` → everything recovers.
