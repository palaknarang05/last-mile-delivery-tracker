# Last-Mile Delivery Tracker

Full-stack delivery management platform: customers place orders with
auto-calculated charges, admins configure zones/rate cards and assign
delivery agents (manually or auto), and agents move orders through a
tracked status lifecycle with email notifications at every step.

**Stack:** Node.js + Express + MongoDB (Mongoose) backend, React (Vite) frontend,
JWT role-based auth (customer / agent / admin), Nodemailer for email.

---

## 1. Setup Guide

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

## 2. Database Schema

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

## 3. Rate Calculation Logic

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

## 4. API Documentation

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
| GET | `/orders?status=&zone=&agent=` | any | Role-scoped list (customer sees own, agent sees assigned, admin sees all + filters) |
| GET | `/orders/:id` | owner/assigned agent/admin | Full order incl. tracking timeline |
| POST | `/orders/:id/assign` | admin | `{ mode: 'auto' }` or `{ mode: 'manual', agentId }` |
| PATCH | `/orders/:id/status` | agent, admin | `{ status, note, failedReason }` — agent moves limited to valid transitions; admin can override |
| POST | `/orders/:id/reschedule` | customer, admin | Only on `Failed` orders — sets new date, re-runs auto-assignment |

### Status lifecycle
```
Created → Picked Up → In Transit → Out for Delivery → Delivered
             ↓              ↓              ↓
           Failed ────→ Rescheduled ──→ Picked Up (reattempt)
```
Enforced server-side in `orders.js` (`VALID_TRANSITIONS`); admin status
updates are logged as `[ADMIN OVERRIDE]` in the tracking history rather
than silently bypassing the audit trail.

---

## 5. Notes on Deliverables

- System design write-up: [`docs/design-writeup.md`](docs/design-writeup.md) (≤800 words)
- `.env.example` provided for both backend and frontend — copy to `.env` and fill in.
- No `node_modules`, build artifacts, or `.env` files are committed (see `.gitignore`).
- Email/SMS: implemented email via Nodemailer (works with any free-tier SMTP).
  SMS was left out of scope for this submission — the notification hook in
  `utils/notify.js` is the natural place to add a free-tier SMS provider
  (e.g. Twilio trial, Fast2SMS) if needed later.
