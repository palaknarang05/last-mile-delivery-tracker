# Last-Mile Delivery Tracker

A full-stack delivery management platform. Customers can place orders and get auto-calculated shipping charges. Admins can configure delivery zones, set pricing, and assign orders. Delivery agents can track and update order statuses in real-time.

**Tech Stack:** Node.js, Express, MongoDB (Mongoose), React (Vite), and JWT for authentication.

---

## Live Deployment & Demo

* **Live Frontend:** https://last-mile-delivery-tracker-pink.vercel.app
* **Live API (Backend):** https://last-mile-delivery-tracker-l2y8.onrender.com
* **Source Code:** https://github.com/palaknarang05/last-mile-delivery-tracker

### Evaluator Quick Access
To test the live application instantly, you can use the "Quick Login" buttons on the authentication page or manually enter these seeded credentials:
* **System Admin:** `admin@deliverytracker.com` / `Admin@123`
* **Delivery Agent:** `agent@deliverytracker.com` / `Agent@123`

*(Note: Mock email notifications for "Delivered" orders will print directly to the backend server logs to prevent application crashes when SMTP is unconfigured).*

---

## Local Setup Guide

### Prerequisites
* Node.js 18+
* MongoDB connection string (Atlas free tier works)

### Backend Setup
1. Open a terminal and go to the backend folder:
   `cd backend`
2. Create a `.env` file and add your database and JWT secrets (copy from `.env.example`).
3. Install dependencies:
   `npm install`
4. Seed the database with the admin, agent, and test zones:
   `npm run seed`
5. Start the server:
   `npm run dev`

### Frontend Setup
1. Open a new terminal and go to the frontend folder:
   `cd frontend`
2. Create a `.env` file and point it to your backend:
   `VITE_API_URL=http://localhost:5001/api`
3. Install dependencies:
   `npm install`
4. Start the frontend:
   `npm run dev`

---

## How to Use the App

1. **Admin Control:** Log in as the Admin to manage zones, set pricing (rate cards), and view all orders.
2. **Customer Flow:** Register a new Customer account to place an order. The app will auto-calculate shipping based on the pickup and drop-off pincodes.
3. **Order Assignment:** Go back to the Admin dashboard to assign the new order to an agent.
4. **Agent Delivery:** Log in as the Agent to accept the order and update its status (*Picked Up -> In Transit -> Delivered*).

---

## Key Features & Logic

* **Zone-Based Pricing:** The system automatically detects if an order is within the same zone (intra-zone) or crossing zones (inter-zone) using 6-digit pincodes. It applies the correct rates accordingly.
* **Order Lifecycle:** Orders strictly follow this path: *Created -> Picked Up -> In Transit -> Out for Delivery -> Delivered (or Failed)*.
* **Map-Assisted Address Entry:** Users can click on a map to auto-fill their pickup and drop-off addresses.
* **Safe Data Handling:** The database uses optimistic concurrency. If an admin and an agent try to update the same order at the exact same millisecond, the system safely handles it without overwriting data.
* **Mock Notifications:** The app features an email and SMS system. If real credentials are not provided, it safely logs the messages to the terminal so the app keeps running smoothly.

---

## Seeded Test Data (Pincodes)

You can use these pincodes to test order creation. The system will reject pincodes that are not in these zones.

* **Delhi NCR:** 110001, 110002, 110024
* **Mumbai Metro:** 400001, 400004
* **Bengaluru Urban:** 560001, 560002
* **Agra-Mathura Belt:** 282001, 281001
* **Chennai Metro:** 600001, 600004

*Try this test: Pick up at 110001 and drop off at 400001 to see the higher inter-zone rate apply automatically.*

---

## API Structure

All routes (except login and register) require a valid JWT token.

* `/api/auth`: Register, login, and verify users.
* `/api/zones`: Create, read, update, and delete delivery zones (Admin only).
* `/api/rate-cards`: Update pricing for B2B and B2C orders (Admin only).
* `/api/orders`: Create orders, get shipping quotes, update statuses, and assign agents.

---
**Author:** Palak Narang (23BCE11819)
