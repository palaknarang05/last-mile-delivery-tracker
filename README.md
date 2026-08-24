# Last-Mile Delivery Tracker

Full-stack delivery management platform: customers place orders with
auto-calculated charges, admins configure zones/rate cards and assign
delivery agents (manually or auto), and agents move orders through a
tracked status lifecycle with email notifications at every step.

**Stack:** Node.js + Express + MongoDB (Mongoose) backend, React (Vite) frontend,
JWT role-based auth (customer / agent / admin), Nodemailer for email.

---

## 1. Setup Guide

## Testing Credentials (Evaluator Notice)

To quickly test the role-based dashboards and status updates on the live deployment, please use these seeded accounts:

* **System Admin:** `admin@deliverytracker.com` / `Admin@123`
* **Delivery Agent:** `agent@deliverytracker.com` / `Agent@123`

*(Note: The mock email notification for "Delivered" orders will print directly to the backend server logs to prevent application crashes).*

### Prerequisites
- Node.js 18+
- A MongoDB connection string (MongoDB Atlas free tier works fine)
- (Optional) SMTP credentials for email notifications — Gmail App Password,
  Mailtrap, or Brevo free tier all work. If omitted, the app logs the
  email instead of sending it, so the app still works without SMTP.

### Backend
```bash
cd backend
cp .env.example .env      # fill in MONGO_URI, JWT_SECRET, SMTP_* (optional)
npm install
npm run seed               # creates admin user, 2 sample zones, B2B/B2C rate cards
npm run dev                # starts on http://localhost:5000
```
Seed creates:
- Admin login: `admin@deliverytracker.com` / `Admin@123`
- Agent login: `agent@deliverytracker.com` / `Agent@123`
- Zone North (pincodes 110001, 110002, 282001) and Zone South (560001, 560002)
- Sample B2B and B2C rate cards (edit these from the admin UI as needed)

### Frontend
```bash
cd frontend
cp .env.example .env       # set VITE_API_URL if backend isn't on localhost:5000
npm install
npm run dev                # starts on http://localhost:5173
```

### First-run flow
1. Log in as admin (seeded credentials above).
2. Admin tab **zones** — add/edit zones and their pincodes.
3. Admin tab **rateCards** — configure B2B/B2C base charge, intra/inter-zone
   rate per kg, COD surcharge (flat or %), min chargeable weight.
4. Admin tab **agents** — create agent accounts and assign them to a zone.
5. Register a customer account (`/register`), place an order — charge is
   quoted before confirming.
6. Admin **orders** tab — auto-assign or manually assign an agent.
7. Log in as the agent — move the order through the status lifecycle.
8. Customer can watch the tracking timeline on the order detail page, and
   reschedule if a delivery is marked Failed.

---

## 2. Serviceable Pincodes (seed data)

Zones/pincodes are fully admin-editable from the UI — this is just the seeded
starting dataset (run `npm run seed`). Use any pincode below to test order
creation; anything outside these is correctly rejected with "no zone
configured for pincode X". The customer order form also shows this list live
(fetched from `/api/zones`) so testers don't need this doc.

| Zone | Pincodes |
|---|---|
| Delhi NCR | 110001, 110002, 110003, 110005, 110006, 110011, 110017, 110019, 110024, 110025, 110037, 110044, 110058, 110062, 110070, 110085, 110092, 122001, 122002, 122018, 201301, 201310 |
| Mumbai Metro | 400001, 400004, 400008, 400012, 400020, 400028, 400037, 400050, 400058, 400064, 400070, 400076, 400080, 400092, 400097, 400103, 421201 |
| Bengaluru Urban | 560001, 560002, 560008, 560017, 560025, 560034, 560037, 560043, 560066, 560068, 560076, 560078, 560093, 560100, 560103 |
| Agra-Mathura Belt | 282001, 282002, 282004, 282005, 282006, 281001, 281004, 281006 |
| Chennai Metro | 600001, 600004, 600008, 600017, 600020, 600028, 600042, 600096 |

**Try it:** pickup `110001` → drop `110024` = intra-zone (both Delhi NCR).
Pickup `110001` → drop `400001` = inter-zone (Delhi NCR → Mumbai Metro),
higher rate applies automatically.

### Input constraints (enforced server-side, not just UI)

| Field | Rule |
|---|---|
| Pincode (pickup/drop, zone config) | Exactly 6 digits, first digit 1-9 (`^[1-9][0-9]{5}$`) |
| Length / breadth / height | 1–200 cm |
| Actual weight | 0.01–100 kg |
| Rate card: base charge, COD surcharge | ≥ 0 |
| Rate card: intra/inter-zone rate per kg | > 0 |
| Rate card: min chargeable weight | > 0 |
| Reschedule date | Cannot be in the past |
| Order cancel | Only while status is `Created` (not yet picked up) |
| Pickup vs drop address | Cannot be identical (same line1+city+pincode) — same pincode with a different address is a normal intra-zone order |

These are Mongoose schema validators plus explicit route-level checks (the
route checks run *before* the rate engine computes anything, so a bad number
can't produce a priced-but-invalid quote) — not just HTML `min`/`max`
attributes, which a client can bypass by hand-crafting a request.

---

## 3. Database Schema

**User** — `name, email, password (bcrypt-hashed), phone, role (customer|agent|admin), zone (ref Zone, agents only), isAvailable (agents only), currentLocation {lat,lng} (agents only)`

**Zone** — `name, pincodes[] (admin-configured area coverage), isActive`

**RateCard** — one active document per `orderType (B2B|B2C)`:
`baseCharge, intraZoneRatePerKg, interZoneRatePerKg, codSurchargeType (flat|percent), codSurchargeValue, minChargeableWeight`

**Order** — the core entity:
- `orderNumber` (generated, unique)
- `customer` (ref User), `createdBy` (ref User — customer or admin-on-behalf)
- `pickupAddress` / `dropAddress` — `{ line1, city, pincode, zone (ref Zone) }`
- `package` — `{ length, breadth, height, actualWeight, volumetricWeight, chargeableWeight }`
- `orderType (B2B|B2C)`, `paymentType (Prepaid|COD)`
- `charge` — `{ isIntraZone, ratePerKgApplied, baseCharge, weightCharge, codSurcharge, total }` (full breakdown, not just the total, so every order is auditable against the rate card that produced it)
- `status` — current lifecycle stage
- `assignedAgent` (ref User), `assignmentMode (auto|manual)`
- `failedDeliveryReason`, `rescheduledDate`
- `trackingHistory[]` — **append-only** array of `{ status, timestamp, actor (ref User), actorRole, note }`. This is the immutable audit trail: every status change (including admin overrides) is pushed here and never edited or removed.

Relationships: `Order.pickupAddress.zone` / `dropAddress.zone` → `Zone`;
`Order.assignedAgent` → `User(role=agent)`; rate lookups join `Order.orderType`
→ `RateCard.orderType` at calculation time (not stored redundantly, so a rate
card edit doesn't retroactively change historical orders — the computed
breakdown is snapshotted onto the order at creation time).

---

## 4. Rate Calculation Logic

Implemented in `backend/utils/rateEngine.js`, fully admin-configurable —
nothing is hardcoded except the industry-standard volumetric divisor (5000):

1. **Zone detection**: look up each address's pincode against `Zone.pincodes`
   to find its zone. Unconfigured pincodes are rejected with a clear error
   rather than silently guessing.
2. **Volumetric weight**: `(L × B × H in cm) / 5000`.
3. **Chargeable weight**: `max(actualWeight, volumetricWeight, rateCard.minChargeableWeight)`.
4. **Rate lookup**: fetch the active `RateCard` for the order's `orderType`.
   If pickup zone === drop zone, apply `intraZoneRatePerKg`; otherwise
   `interZoneRatePerKg`.
5. **Weight charge**: `chargeableWeight × rate`.
6. **COD surcharge**: only if `paymentType === 'COD'` — either a flat amount
   or a percentage of `(baseCharge + weightCharge)`, per the rate card.
7. **Total**: `baseCharge + weightCharge + codSurcharge`.

A `POST /api/orders/quote` endpoint runs this same logic without persisting
anything, so the frontend can show the customer the full breakdown and total
*before* they confirm the order (per the spec requirement).

---

## 5. API Documentation

Base URL: `http://localhost:5000/api`. All routes except `/auth/register`
and `/auth/login` require `Authorization: Bearer <token>`.

### Auth
| Method | Route | Role | Description |
|---|---|---|---|
| POST | `/auth/register` | public | Customer self-registration |
| POST | `/auth/login` | public | Returns JWT + user |
| GET | `/auth/me` | any | Current user |
| POST | `/auth/create-user` | admin | Create agent/admin/customer accounts |

### Zones
| Method | Route | Role |
|---|---|---|
| GET | `/zones` | any |
| POST | `/zones` | admin |
| PUT | `/zones/:id` | admin |
| DELETE | `/zones/:id` | admin |

### Rate Cards
| Method | Route | Role |
|---|---|---|
| GET | `/rate-cards` | any |
| PUT | `/rate-cards/:orderType` | admin — upserts B2B or B2C card |

### Users
| Method | Route | Role |
|---|---|---|
| GET | `/users/agents?zone=` | admin |
| PATCH | `/users/me/availability` | agent |
| PATCH | `/users/me/location` | agent — `{ lat, lng }` for nearest-agent assignment |

### Orders
| Method | Route | Role | Description |
|---|---|---|---|
| POST | `/orders/quote` | customer, admin | Charge preview, no persistence |
| POST | `/orders` | customer, admin | Create order (`customerId` required if admin) |
| GET | `/orders?status=&zone=&agent=&search=` | any | Role-scoped list (customer sees own, agent sees assigned, admin sees all + filters + order#/customer search) |
| GET | `/orders/:id` | owner/assigned agent/admin | Full order incl. tracking timeline |
| POST | `/orders/:id/assign` | admin | `{ mode: 'auto' }` or `{ mode: 'manual', agentId }` |
| PATCH | `/orders/:id/status` | agent, admin | `{ status, note, failedReason }` — agent moves limited to valid transitions; admin can override |
| POST | `/orders/:id/cancel` | customer, admin | Only while `Created` (not yet picked up) |
| POST | `/orders/:id/reschedule` | customer, admin | Only on `Failed` orders — sets new date, re-runs auto-assignment |

### Status lifecycle
```
Created → Picked Up → In Transit → Out for Delivery → Delivered
   ↓          ↓              ↓              ↓
Cancelled   Failed ────→ Rescheduled ──→ Picked Up (reattempt)
```
Enforced server-side in `orders.js` (`VALID_TRANSITIONS`); admin status
updates are logged as `[ADMIN OVERRIDE]` in the tracking history rather
than silently bypassing the audit trail.

### Concurrency safety

`Order` uses Mongoose `optimisticConcurrency`: every `save()` checks the
document's version hasn't moved since it was read. If two requests race to
modify the same order — an admin double-clicking "Auto-assign", or an admin
override landing at the same moment an agent updates status — the losing
write throws a `VersionError`, which the assign/status/cancel/reschedule
routes catch and turn into a `409` ("this order was just updated by
someone else, refresh and try again") instead of silently overwriting the
other write or crashing with a generic 500.

`validateModifiedOnly: true` is set on the same `save()` calls, for the
reverse reason: those saves only ever touch `status`/`trackingHistory`/
`assignedAgent`, never `package` or address fields, so only what actually
changed gets re-validated. Without this, updating an order's status would
re-check *every* field every time — including on orders that predate a
validation rule (e.g. a package dimension floor added later), which would
then be permanently stuck unable to ever change status again over data
nobody is even touching.

### Map-assisted address entry

Pickup/drop addresses can be set by typing, or via "Pick on map" — a
Leaflet + OpenStreetMap picker (`components/MapPicker.jsx`) that reverse-
geocodes a clicked point through Nominatim (OSM's free geocoding API, no
key required) and auto-fills line1/city/pincode. If Nominatim can't resolve
a postcode for a point, the field is left blank for manual entry rather
than guessing. Nominatim's usage policy caps this at light/dev traffic —
swap in a paid geocoder (Mapbox, Google, Maptiler) before real production
volume.

---

## 6. Notes on Deliverables

- System design write-up: [`docs/design-writeup.md`](docs/design-writeup.md) (≤800 words)
- `.env.example` provided for both backend and frontend — copy to `.env` and fill in.
- No `node_modules`, build artifacts, or `.env` files are committed (see `.gitignore`).
- Email/SMS: both implemented in `utils/notify.js`. Email via Nodemailer
  (any free-tier SMTP). SMS via a provider-agnostic HTTP call (works with
  Fast2SMS free tier, Twilio trial, etc — set `SMS_API_URL`/`SMS_API_KEY`).
  Both fail silently (logged, not thrown) if left unconfigured, so the app
  still runs fully without either.
- Beyond the base spec: order cancellation (customer, pre-pickup only),
  live-polling order tracking (auto-refreshes while in transit, stops at a
  terminal state), admin order search + CSV export, and 5 realistic
  zone/pincode datasets seeded out of the box (60+ pincodes across Delhi
  NCR, Mumbai, Bengaluru, Agra-Mathura, Chennai) — all admin-editable.
