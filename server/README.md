# Spotify Camp Nou Experience — Backend API

Express + TypeScript + MongoDB (Mongoose) backend for the Spotify Camp Nou ticket-booking prototype.

> **Disclaimer**: All seeded matches (`m1`–`m5`) and the 36-section stadium layout (`101`–`312`) are **illustrative demonstration data** and not the official FC Barcelona schedule or Spotify Camp Nou seating plan. Payments are handled exclusively by a **simulated `MOCK` provider**.

---

## Prerequisites

- **Node.js** `>= 20.19.0`
- **MongoDB** running as a **Replica Set** (required for multi-document ACID transactions during atomic seat holds and booking confirmation).

### Local MongoDB Replica Set Setup

#### Option A: Docker (Recommended)
```bash
docker run -d --name camp-nou-mongo -p 27017:27017 mongo:8 --replSet rs0
docker exec -it camp-nou-mongo mongosh --eval "rs.initiate()"
```

#### Option B: Local `mongod`
1. Start `mongod` with `--replSet rs0`:
   ```bash
   mongod --replSet rs0 --dbpath ./data/db --port 27017
   ```
2. Initialize the replica set once:
   ```bash
   mongosh --eval "rs.initiate()"
   ```

---

## Setup & Scripts

```bash
cd server
cp .env.example .env
npm install
```

| Command | Description |
|---|---|
| `npm run dev` | Start development server with `tsx watch` |
| `npm run typecheck` | Run TypeScript compiler check (`tsc --noEmit`) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run compiled server (`dist/server.js`) |
| `npm run seed:data` | Seed 5 demo matches, 36 illustrative sections, and demo occupancy |
| `npm run seed:admin` | Create/update initial `ADMIN` account from `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` |
| `npm test` | Run Vitest suite (uses `MongoMemoryReplSet`, no external DB needed) |

---

## Database Indexes

| Collection | Index | Purpose |
|---|---|---|
| `users` | `{ email: 1 }` (unique) | Fast login lookups & duplicate email prevention |
| `matches` | `{ code: 1 }` (unique) | Stable lookup by code (`m1`–`m5`) |
| `matches` | `{ matchDate: 1, salesStatus: 1 }` | Sorted match listings filtered by sales status |
| `stadiumsections` | `{ sectionCode: 1 }` (unique) | Geometry-independent section lookup |
| `stadiumsections` | `{ "tier.id": 1, availabilityStatus: 1 }` | Filter active sections by tier |
| `seatholds` | `{ matchId: 1, status: 1, expiresAt: 1 }` | Query active/expired holds per match |
| `seatholds` | `{ userId: 1, status: 1 }` | Lookup holds owned by a user |
| `seatinventorylocks` | `{ matchId: 1, sectionCode: 1, row: 1, seat: 1 }` (unique) | **Concurrency guard**: prevents two users from holding/booking the same seat in the same match |
| `seatinventorylocks` | `{ matchId: 1, sectionCode: 1, state: 1, expiresAt: 1 }` | Fast live availability queries filtering expired holds |
| `seatinventorylocks` | `{ holdId: 1 }` | Fast lock release/conversion by `holdId` |
| `bookings` | `{ reference: 1 }` (unique) | Lookup by `FCB-XXXXXX` reference |
| `bookings` | `{ holdId: 1 }` (unique) | Guarantees at most one booking per hold |
| `bookings` | `{ idempotencyKey: 1 }` (unique, sparse) | Prevents duplicate bookings on retried confirmations |
| `bookings` | `{ userId: 1, createdAt: -1 }` | Paginated `/bookings/my` history |
| `bookings` | `{ matchId: 1, bookingStatus: 1 }` | Admin booking queries per match |
| `payments` | `{ bookingId: 1 }` | Link payment records to bookings |
| `payments` | `{ providerTransactionId: 1 }` (unique) | Prevent duplicate payment records |
