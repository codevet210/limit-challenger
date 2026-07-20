# Fleet Maintenance API

REST API and React frontend for managing a vehicle fleet, offices, mechanics, and maintenance history.

Built with **Python / Django / DRF** and **Next.js 16 / React 19 / MUI / React Query**.

## Stack

- Backend: Django 5.2, Django REST Framework, SimpleJWT, SQLite, Faker
- Frontend: Next.js 16, React 19, Material UI, Axios, TanStack Query

## Getting started

### Backend

```bash
cd backend
python -m venv .venv

# Windows (Git Bash) / macOS / Linux
source .venv/Scripts/activate   # Windows Git Bash
# source .venv/bin/activate     # macOS / Linux

pip install -r requirements.txt
python manage.py migrate
python manage.py seed_data --clear
python manage.py runserver 0.0.0.0:8000
```

API base URL: `http://localhost:8000/api/`

### Seed data

```bash
python manage.py seed_data --clear
```

Defaults: 5 offices, 12 mechanics, 40 vehicles, ~120 maintenance records.
Also creates demo login: **`demo` / `demo1234`**.

Optional flags: `--offices`, `--mechanics`, `--vehicles`, `--records`, `--clear`.

### Authentication (JWT)

All fleet API endpoints require a Bearer access token.

```http
POST /api/auth/token/
{"username": "demo", "password": "demo1234"}
```

```http
POST /api/auth/token/refresh/
{"refresh": "<refresh_token>"}
```

```http
GET /api/auth/me/
Authorization: Bearer <access_token>
```

The frontend stores tokens in `localStorage`, attaches them to requests, and refreshes on 401.

### Frontend

```bash
cd frontend
npm install
# NEXT_PUBLIC_API_BASE_URL defaults to http://localhost:8000/api
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

#### Frontend features

- **Login** — JWT sign-in with demo credentials
- **Vehicles** — search filters synced to URL query params + CRUD + detail view (office, history, assign)
- **Offices** — CRUD + **office summary** endpoint table
- **Mechanics** — CRUD + workload ranking
- **Needs service** — vehicles needing maintenance endpoint
- Loading / empty / error states, toast feedback, protected routes
- Duplicate VIN/plate check before create/update

## Running tests

```bash
cd backend
source .venv/Scripts/activate
python manage.py test fleet
```

## API overview

### CRUD

| Resource | Endpoints |
|----------|-----------|
| Offices | `GET/POST /api/offices/`, `GET/PUT/PATCH/DELETE /api/offices/{id}/` |
| Mechanics | `GET/POST /api/mechanics/`, `GET/PUT/PATCH/DELETE /api/mechanics/{id}/` |
| Vehicles | `GET/POST /api/vehicles/`, `GET/PUT/PATCH/DELETE /api/vehicles/{id}/` |
| Maintenance records | `GET/POST /api/maintenance-records/`, `GET/PUT/PATCH/DELETE /api/maintenance-records/{id}/` |

List endpoints are paginated (`page`, page size 10).

### Custom endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/auth/token/` | Obtain JWT access + refresh |
| `POST` | `/api/auth/token/refresh/` | Refresh access token |
| `GET` | `/api/auth/me/` | Current authenticated user |
| `GET` | `/api/offices/summary/` | Active vehicle count, last-12-month maintenance cost, last maintenance date per office |
| `GET` | `/api/vehicles/search/` | Filter by `office`, `active`, `make`, `model`, `maintenance_date_from`, `maintenance_date_to`, `mechanic_certification_number` |
| `GET` | `/api/vehicles/{id}/details/` | Vehicle + office + full maintenance history with nested mechanics |
| `GET` | `/api/vehicles/{id}/maintenance-history/` | History newest → oldest (paginated) |
| `POST` | `/api/vehicles/{id}/assign/` | Body: `{"office": <id>}` — updates office only |
| `GET` | `/api/mechanics/workload/` | Current-year record count + cost, busiest first |
| `GET` | `/api/vehicles/needing-maintenance/` | Active vehicles never maintained or last service > 365 days ago |
| `POST` | `/api/vehicles/check-duplicates/` | Body: `{"vin", "license_plate"}` → `{"conflicts": [...]}` |

#### Search example

```http
GET /api/vehicles/search/?office=1&active=true&make=Ford&maintenance_date_from=2025-01-01&mechanic_certification_number=CERT-0001
```

#### Duplicate check example

```http
POST /api/vehicles/check-duplicates/
Content-Type: application/json

{"vin": "1HGCM82633A004352", "license_plate": "ABC-123"}
```

```json
{"conflicts": ["vin", "license_plate"]}
```

Optional `exclude_id` ignores a vehicle (useful when editing).

## Domain rules

- **VIN** is globally unique.
- **License plate** is unique among **active** vehicles only (inactive vehicles may reuse a plate).
- Mechanic **certification number** is unique.
- Offices use `PROTECT` on vehicle assignment (cannot delete an office that still has vehicles).
- Mechanics use `PROTECT` on maintenance records; deleting a vehicle cascades its maintenance history.

## Assumptions

1. **JWT authentication is required** for all fleet endpoints (bonus requirement implemented).
2. **“Last 12 months”** for office summary means a rolling 365-day window from today, not a calendar year.
3. **“Current year”** for mechanic workload means the calendar year (`YYYY-01-01` → today).
4. **“More than 365 days ago”** for needing-maintenance uses a strict `< today - 365 days` comparison.
5. License-plate conflicts in duplicate-check follow the same rule as persistence: only **active** vehicles conflict.
6. Vehicle search `make` / `model` filters are case-insensitive exact matches.
7. Assign-vehicle records only the new office FK (no transfer history table), matching the brief.
8. SQLite is acceptable for local development and evaluation; indexes are still defined for the query patterns used by custom endpoints.

## Tradeoffs

| Choice | Why |
|--------|-----|
| Custom `@action` endpoints on viewsets | Keeps related routes next to each resource without a large urls.py |
| Manual search filtering (no django-filter) | Avoids an extra dependency; filters are few and explicit |
| `select_related` / `prefetch_related` on details | Keeps vehicle details at ~2 queries even with hundreds of history rows |
| Paginated history endpoint + full history on details | History list stays light for UI paging; details still satisfy “complete history” |
| Strip DRF auto-`UniqueValidator` on license plate | DRF’s conditional unique mapping incorrectly blocked inactive plate reuse; custom `validate()` enforces the real rule |
| Plain JSON arrays for summary/workload | Matches the challenge examples and avoids pointless pagination for small result sets |
| Seed command with deterministic Faker seed | Repeatable demo data for manual testing |
| URL-synced vehicle search filters | Shareable/filterable UX; matches evaluation criteria for query-param filters |
| Office summary as the “extra” surface (+ needing-maintenance page) | Summary shows aggregation value; needing-maintenance supports a real ops workflow |
| SimpleJWT + localStorage tokens | Fast bonus auth without custom user model; refresh interceptor keeps sessions usable |

## Project layout

```text
backend_focused/
├── README.md
├── backend/
│   ├── manage.py
│   ├── requirements.txt
│   ├── server/
│   └── fleet/                # models, API, seed, tests
└── frontend/
    ├── app/                  # Next.js routes (vehicles, offices, mechanics, needs service)
    ├── components/
    └── lib/                  # axios client + API helpers
```

## Evaluation notes

- **Backend**: CRUD + all required custom endpoints, annotated aggregations, eager loading where it matters.
- **Tests**: model constraints and high-value API behavior (`python manage.py test fleet`).
- **Frontend**: CRUD + vehicle search (URL filters) + office summary / needing-maintenance / workload views, with loading/empty/error handling.
