# Schedula — Appointment Booking SaaS

> A production-style, open-source appointment scheduling platform inspired by Calendly. Built with **Next.js 16**, **Prisma**, **Aiven PostgreSQL**, **Aiven Valkey**, and **Aiven Kafka**.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Technology Stack](#technology-stack)
3. [Prerequisites](#prerequisites)
4. [Quick Start](#quick-start)
5. [Environment Variables](#environment-variables)
6. [Database Setup](#database-setup)
7. [Running the Application](#running-the-application)
8. [Running the Workers](#running-the-workers)
9. [Project Structure](#project-structure)
10. [API Reference](#api-reference)
11. [Demo Walkthrough](#demo-walkthrough)
12. [Testing Guide](#testing-guide)

---

## Architecture Overview

Schedula is a **modular monolith** — a single Next.js application where business logic is organised into independent service modules, not separate processes or repositories.

```mermaid
flowchart TD
    Browser["Browser / Guest / Host"]
    NextApp["Next.js App Router\n(Route Handlers + Pages)"]
    Services["Business Services\nAuth · Users · Appointments\nAvailability · Bookings · Notifications"]
    Postgres[("Aiven PostgreSQL\n(source of truth)")]
    Valkey[("Aiven Valkey\n(cache · locks · rate-limit)")]
    Outbox["OutboxEvent table\n(transactional outbox)"]
    OutboxWorker["workers/outbox-publisher.ts\n(polls DB → Kafka)"]
    Kafka[["Aiven Kafka\ntopics: appointment-created\n         appointment-cancelled"]]
    NotifWorker["workers/notification-worker.ts\n(Kafka → email)"]
    Email["SMTP / Email provider"]

    Browser --> NextApp
    NextApp --> Services
    Services --> Postgres
    Services --> Valkey
    Services --> Outbox
    Outbox --> OutboxWorker
    OutboxWorker --> Kafka
    Kafka --> NotifWorker
    NotifWorker --> Email
    NotifWorker --> Postgres
```

### Key Design Decisions

| Concern | Decision |
|---|---|
| **Persistence** | Aiven PostgreSQL via Prisma ORM — single source of truth |
| **Caching & coordination** | Aiven Valkey — availability cache, slot locks, rate limiting, idempotency keys |
| **Async notifications** | Transactional outbox pattern → Kafka → notification worker |
| **Auth** | HTTP-only JWT cookies signed with `SESSION_SECRET` (jose) |
| **Validation** | Zod on every API route — no raw user input ever reaches the DB |
| **Time zones** | All DB timestamps are UTC; slot display uses host-configured `tz` via Luxon |
| **Workers** | Independent Node.js processes (`tsx`) in the same repo — no containers |

---

## Technology Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 4 |
| ORM | Prisma 6 |
| Primary DB | Aiven PostgreSQL 16 |
| Cache / Lock | Aiven Valkey (Redis-compatible, via ioredis) |
| Messaging | Aiven Kafka (via KafkaJS) |
| Auth | jose (JWT) + bcryptjs |
| Validation | Zod |
| Email | Nodemailer |
| Time zones | Luxon |
| Workers | tsx (TypeScript executor) |

---

## Prerequisites

- **Node.js ≥ 18** (developed on v26.13.1)
- **npm ≥ 9** (developed on v11.20.0)
- An **Aiven** account with:
  - A PostgreSQL service (free tier works)
  - A Valkey service (or any Redis-compatible service)
  - A Kafka service (with SASL/SSL)

---

## Quick Start

```bash
# 1. Clone
git clone https://github.com/your-org/schedula.git
cd schedula

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env
# Edit .env with your Aiven credentials (see section below)

# 4. Generate Prisma client
npm run db:generate

# 5. Run database migrations
npm run db:migrate

# 6. Seed demo data (optional)
npm run db:seed

# 7. Start the dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Demo credentials (after seeding): `charan@schedula.edu` / `Password123!`  
Demo public booking URL: [http://localhost:3000/book/charan](http://localhost:3000/book/charan)

---

## Environment Variables

Copy `.env.example` to `.env` and fill in each value.

### Aiven PostgreSQL

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/defaultdb?sslmode=require"
```

> **Where to find it:** Aiven Console → your PostgreSQL service → *Connection information* → *Service URI*.

### Aiven Valkey

```env
VALKEY_URL="rediss://USER:PASSWORD@HOST:PORT"
# OR individual fields:
VALKEY_HOST="HOST"
VALKEY_PORT="PORT"
VALKEY_USERNAME="USER"
VALKEY_PASSWORD="PASSWORD"
VALKEY_TLS="true"
```

> **Where to find it:** Aiven Console → your Valkey service → *Connection information*.

### Aiven Kafka

```env
KAFKA_BROKERS="HOST:PORT"
KAFKA_USERNAME="avnadmin"
KAFKA_PASSWORD="PASSWORD"
KAFKA_SSL="true"
KAFKA_SASL_MECHANISM="plain"
# Download the CA certificate from Aiven and set:
KAFKA_CA_CERT_PATH="./certs/kafka-ca.pem"
```

> **Where to find it:** Aiven Console → your Kafka service → *Connection information*. Download the CA cert from the *SSL certificates* section.

### Application

```env
SESSION_SECRET="your-random-32-char-secret"   # min 32 chars
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NODE_ENV="development"
```

### Email (SMTP)

```env
SMTP_HOST="smtp.gmail.com"
SMTP_PORT="587"
SMTP_SECURE="false"
SMTP_USER="your@email.com"
SMTP_PASSWORD="your-app-password"
SMTP_FROM="Schedula <your@email.com>"
```

> In development without SMTP, all notification output is logged to the console.

---

## Database Setup

```bash
# Generate Prisma client (after any schema change)
npm run db:generate

# Apply migrations to your Aiven PostgreSQL instance
npm run db:migrate

# Seed demo data
npm run db:seed
```

> The seed creates a demo host user, appointment types, availability rules, and sample bookings.

---

## Running the Application

```bash
# Development (with Turbopack)
npm run dev

# Production build
npm run build
npm run start

# TypeScript type checking
npm run type-check

# Linting
npm run lint
```

---

## Running the Workers

The two background workers are independent Node.js processes. Run each in a separate terminal alongside the Next.js dev server.

### Outbox Publisher

Polls the `outbox_events` table and publishes pending events to Kafka.

```bash
npm run worker:outbox
```

Options:

```bash
# Run once and exit (useful for testing)
node --import tsx/esm workers/outbox-publisher.ts --once
```

### Notification Worker

Consumes Kafka events and sends email notifications.

```bash
npm run worker:notifications
```

> **Consumer group:** `notification-service`  
> **Topics:** `appointment-created`, `appointment-cancelled`

Both workers handle retries with exponential backoff and report structured JSON logs.

---

## Project Structure

```
schedula/
├── src/
│   ├── app/                        # Next.js App Router pages and API routes
│   │   ├── api/                    # Route Handlers (REST API)
│   │   │   ├── auth/               # register, login, logout, me, password
│   │   │   ├── profile/            # GET/PATCH user profile
│   │   │   ├── appointments/       # Host appointment type CRUD
│   │   │   ├── availability/       # Working hours, breaks, unavailable dates
│   │   │   ├── bookings/           # Booking management
│   │   │   ├── public/             # Public endpoints (unauthenticated)
│   │   │   └── health/             # Health check
│   │   ├── book/[username]/        # Public booking pages
│   │   ├── dashboard/              # Host dashboard pages
│   │   ├── login/                  # Login page
│   │   ├── register/               # Registration page
│   │   └── page.tsx                # Landing page
│   ├── components/                 # Shared React components
│   ├── config/                     # Environment config (Zod-validated)
│   ├── events/                     # Kafka event contracts
│   ├── infrastructure/             # DB, Valkey, Kafka clients
│   │   ├── postgres/
│   │   ├── valkey/
│   │   └── kafka/
│   ├── modules/                    # Business services (modular monolith)
│   │   ├── auth/
│   │   ├── appointments/
│   │   ├── availability/
│   │   ├── bookings/
│   │   ├── notifications/
│   │   └── users/
│   └── shared/                     # Cross-cutting: errors, logger, utils
├── workers/
│   ├── outbox-publisher.ts         # Transactional outbox → Kafka
│   └── notification-worker.ts      # Kafka → email
├── prisma/
│   ├── schema.prisma
│   ├── seed.ts
│   └── migrations/
├── docs/
│   ├── api.md
│   ├── testing.md
│   └── workshop-demo.md
└── .env.example
```

---

## API Reference

See [`docs/api.md`](docs/api.md) for the full REST API reference.

---

## Demo Walkthrough

See [`docs/workshop-demo.md`](docs/workshop-demo.md) for a step-by-step demo script.

---

## Testing Guide

See [`docs/testing.md`](docs/testing.md) for detailed test cases with curl commands.

---

## License

MIT
