# Schedula — REST API Reference

Base URL: `http://localhost:3000`

All authenticated endpoints require the `schedula_session` cookie (HTTP-only JWT).  
All request bodies must be `Content-Type: application/json`.  
All error responses follow: `{ "error": "message" }`.

---

## Health

### `GET /api/health`

Returns the health status of all integrations.

**Auth:** None

**Response `200`**
```json
{
  "status": "ok",
  "timestamp": "2026-11-30T07:00:00.000Z",
  "version": "1.0.0",
  "services": {
    "database": { "status": "ok" },
    "valkey": { "status": "ok" },
    "kafka": { "status": "ok" }
  }
}
```

---

## Authentication

### `POST /api/auth/register`

Create a new host account.

**Auth:** None

**Request**
```json
{
  "fullName": "Charan Kumar",
  "email": "charan@schedula.edu",
  "username": "charan",
  "password": "Password123!"
}
```

**Rules**
- `email` — valid email, unique
- `username` — 3–30 chars, alphanumeric + hyphens, unique
- `password` — min 8 chars, 1 uppercase, 1 lowercase, 1 digit

**Response `201`**
```json
{
  "user": {
    "id": "uuid",
    "email": "charan@schedula.edu",
    "username": "charan",
    "createdAt": "2026-11-30T07:00:00.000Z"
  }
}
```

Sets `schedula_session` HTTP-only cookie.

---

### `POST /api/auth/login`

Sign in to an existing account.

**Auth:** None

**Request**
```json
{
  "email": "charan@schedula.edu",
  "password": "Password123!"
}
```

**Response `200`**
```json
{
  "user": { "id": "uuid", "email": "...", "username": "..." }
}
```

Sets `schedula_session` HTTP-only cookie.

---

### `POST /api/auth/logout`

Invalidate the current session.

**Auth:** Required

**Response `200`**
```json
{ "success": true }
```

Clears the `schedula_session` cookie.

---

### `GET /api/auth/me`

Get the authenticated user's basic info.

**Auth:** Required

**Response `200`**
```json
{
  "user": {
    "id": "uuid",
    "email": "charan@schedula.edu",
    "username": "charan",
    "createdAt": "..."
  }
}
```

---

### `PATCH /api/auth/password`

Change the authenticated user's password.

**Auth:** Required

**Request**
```json
{
  "currentPassword": "OldPassword123!",
  "newPassword": "NewPassword456!"
}
```

**Response `200`**
```json
{ "success": true }
```

---

## Profile

### `GET /api/profile`

Get the authenticated user's full profile.

**Auth:** Required

**Response `200`**
```json
{
  "profile": {
    "id": "uuid",
    "fullName": "Charan Kumar",
    "email": "charan@schedula.edu",
    "username": "charan",
    "profileImage": null,
    "bio": "Professor of Computer Science",
    "timezone": "Asia/Kolkata",
    "createdAt": "..."
  }
}
```

---

### `PATCH /api/profile`

Update the authenticated user's profile.

**Auth:** Required

**Request** (all fields optional)
```json
{
  "fullName": "Dr. Charan Kumar",
  "bio": "Updated bio",
  "timezone": "Asia/Kolkata",
  "profileImage": "https://example.com/avatar.jpg"
}
```

**Response `200`**
```json
{ "profile": { ... } }
```

---

## Appointment Types

### `GET /api/appointments`

List all appointment types for the authenticated host.

**Auth:** Required

**Response `200`**
```json
{
  "appointmentTypes": [
    {
      "id": "uuid",
      "title": "Student Mentoring",
      "description": "30-minute one-on-one session",
      "duration": 30,
      "location": "Office 204",
      "color": "#3B82F6",
      "isActive": true,
      "createdAt": "..."
    }
  ]
}
```

---

### `POST /api/appointments`

Create a new appointment type.

**Auth:** Required

**Request**
```json
{
  "title": "Student Mentoring",
  "description": "One-on-one academic mentoring session",
  "duration": 30,
  "location": "Office 204 or https://meet.google.com/abc-defg",
  "color": "#3B82F6"
}
```

**Rules**
- `title` — 2–100 chars, required
- `duration` — 5–480 minutes, required
- `location` — max 500 chars, optional
- `color` — hex color, optional (defaults to `#3B82F6`)

**Response `201`**
```json
{ "appointmentType": { ... } }
```

---

### `GET /api/appointments/[id]`

Get a single appointment type.

**Auth:** Required (must be the owner)

**Response `200`**
```json
{ "appointmentType": { ... } }
```

---

### `PATCH /api/appointments/[id]`

Update an appointment type.

**Auth:** Required (must be the owner)

**Request** (all fields optional)
```json
{
  "title": "Updated Title",
  "duration": 45,
  "isActive": false
}
```

**Response `200`**
```json
{ "appointmentType": { ... } }
```

---

### `DELETE /api/appointments/[id]`

Delete an appointment type (only if no active bookings reference it).

**Auth:** Required (must be the owner)

**Response `200`**
```json
{ "success": true }
```

---

## Availability

### `GET /api/availability`

Get the host's complete availability configuration.

**Auth:** Required

**Response `200`**
```json
{
  "availability": {
    "rules": [
      {
        "id": "uuid",
        "dayOfWeek": 1,
        "startTime": "09:00",
        "endTime": "17:00",
        "isActive": true
      }
    ],
    "breaks": [
      {
        "id": "uuid",
        "dayOfWeek": 1,
        "startTime": "12:00",
        "endTime": "13:00",
        "label": "Lunch"
      }
    ],
    "unavailableDates": [
      {
        "id": "uuid",
        "date": "2026-12-25",
        "reason": "Christmas"
      }
    ],
    "settings": {
      "bufferTime": 10,
      "minAdvanceBooking": 60,
      "maxAdvanceBooking": 43200,
      "timezone": "Asia/Kolkata"
    }
  }
}
```

---

### `PATCH /api/availability`

Update availability settings and working-hour rules.

**Auth:** Required

**Request**
```json
{
  "rules": [
    { "dayOfWeek": 1, "startTime": "09:00", "endTime": "17:00", "isActive": true },
    { "dayOfWeek": 2, "startTime": "09:00", "endTime": "17:00", "isActive": true },
    { "dayOfWeek": 5, "startTime": "09:00", "endTime": "13:00", "isActive": true }
  ],
  "bufferTime": 10,
  "minAdvanceBooking": 60,
  "maxAdvanceBooking": 43200,
  "timezone": "Asia/Kolkata"
}
```

**Rules**
- `dayOfWeek` — 0 (Sun) to 6 (Sat)
- `startTime` / `endTime` — `HH:MM` format
- `bufferTime` — minutes between bookings (0–120)
- `minAdvanceBooking` — minutes of minimum advance notice (0–10080)
- `maxAdvanceBooking` — minutes of maximum booking window (1440–525600)

**Response `200`**
```json
{ "availability": { ... } }
```

---

### `POST /api/availability/breaks`

Add a break period to a working day.

**Auth:** Required

**Request**
```json
{
  "dayOfWeek": 1,
  "startTime": "12:00",
  "endTime": "13:00",
  "label": "Lunch Break"
}
```

**Response `201`**
```json
{ "break": { ... } }
```

---

### `DELETE /api/availability/breaks/[id]`

Remove a break period.

**Auth:** Required

**Response `200`**
```json
{ "success": true }
```

---

### `POST /api/availability/unavailable-dates`

Mark a date as unavailable.

**Auth:** Required

**Request**
```json
{
  "date": "2026-12-25",
  "reason": "Christmas holiday"
}
```

**Response `201`**
```json
{ "unavailableDate": { ... } }
```

---

### `DELETE /api/availability/unavailable-dates/[id]`

Remove an unavailable date.

**Auth:** Required

**Response `200`**
```json
{ "success": true }
```

---

## Bookings (Host)

### `GET /api/bookings`

List the host's bookings with filtering and pagination.

**Auth:** Required

**Query Parameters**

| Param | Type | Description |
|---|---|---|
| `status` | string | `PENDING`, `CONFIRMED`, `CANCELLED`, `COMPLETED` |
| `from` | ISO date | Filter from date (UTC) |
| `to` | ISO date | Filter to date (UTC) |
| `search` | string | Search by guest name, email, or reference |
| `page` | number | Page number (default: 1) |
| `limit` | number | Items per page (default: 20, max: 100) |

**Response `200`**
```json
{
  "bookings": [ { ... } ],
  "pagination": {
    "total": 42,
    "page": 1,
    "limit": 20,
    "totalPages": 3
  }
}
```

---

### `GET /api/bookings/[id]`

Get a single booking by ID (host only).

**Auth:** Required

**Response `200`**
```json
{
  "booking": {
    "id": "uuid",
    "reference": "SCH-A1B2C3D4",
    "guestName": "Alice Student",
    "guestEmail": "alice@university.edu",
    "guestNotes": "Looking forward to it!",
    "startTime": "2026-12-01T09:00:00.000Z",
    "endTime": "2026-12-01T09:30:00.000Z",
    "status": "CONFIRMED",
    "appointmentType": {
      "title": "Student Mentoring",
      "duration": 30
    },
    "history": [ { "status": "CONFIRMED", "changedAt": "...", "notes": null } ]
  }
}
```

---

### `POST /api/bookings/[id]/confirm`

Confirm a pending booking.

**Auth:** Required (host)

**Response `200`**
```json
{ "booking": { ... } }
```

---

### `POST /api/bookings/[id]/complete`

Mark a booking as completed.

**Auth:** Required (host)

**Response `200`**
```json
{ "booking": { ... } }
```

---

### `POST /api/bookings/[id]/cancel`

Cancel a booking.

**Auth:** Required (host)

**Request** (optional)
```json
{
  "reason": "Host unavailable due to illness"
}
```

**Response `200`**
```json
{ "booking": { ... } }
```

---

### `POST /api/bookings/[id]/reschedule`

Reschedule a booking to a new time slot.

**Auth:** Required (host)

**Request**
```json
{
  "newStartTime": "2026-12-02T10:00:00.000Z",
  "newEndTime": "2026-12-02T10:30:00.000Z",
  "reason": "Schedule conflict"
}
```

**Response `200`**
```json
{ "booking": { ... } }
```

---

## Public Endpoints

These endpoints are unauthenticated and serve the public booking flow.

### `GET /api/public/hosts/[username]`

Get a host's public profile and active appointment types.

**Auth:** None

**Response `200`**
```json
{
  "host": {
    "username": "charan",
    "fullName": "Dr. Charan Kumar",
    "bio": "Professor of Computer Science",
    "profileImage": null,
    "timezone": "Asia/Kolkata",
    "appointmentTypes": [
      {
        "id": "uuid",
        "title": "Student Mentoring",
        "description": "...",
        "duration": 30,
        "location": "Office 204",
        "color": "#3B82F6"
      }
    ]
  }
}
```

**Error `404`** — host not found or account inactive

---

### `GET /api/public/hosts/[username]/availability`

Get available time slots for a specific date and appointment type.

**Auth:** None

**Query Parameters**

| Param | Type | Required | Description |
|---|---|---|---|
| `date` | ISO date `YYYY-MM-DD` | ✅ | Date to query slots for |
| `appointmentTypeId` | UUID | ✅ | Appointment type to book |

**Response `200`**
```json
{
  "date": "2026-12-01",
  "timezone": "Asia/Kolkata",
  "slots": [
    {
      "start": "2026-12-01T03:30:00.000Z",
      "end": "2026-12-01T04:00:00.000Z",
      "startLocal": "2026-12-01T09:00:00.000+05:30",
      "endLocal": "2026-12-01T09:30:00.000+05:30"
    }
  ]
}
```

Slots are cached in Valkey for 60 seconds with automatic invalidation on new bookings.

---

### `POST /api/public/hosts/[username]/bookings`

Create a new booking (public, no auth required).

**Auth:** None

**Request**
```json
{
  "appointmentTypeId": "uuid",
  "startTime": "2026-12-01T03:30:00.000Z",
  "endTime": "2026-12-01T04:00:00.000Z",
  "guestName": "Alice Student",
  "guestEmail": "alice@university.edu",
  "guestPhone": "+91 98765 43210",
  "guestNotes": "First time booking, excited!",
  "idempotencyKey": "uuid-v4-generated-client-side"
}
```

**Rules**
- `guestName` — 2–100 chars, required
- `guestEmail` — valid email, required
- `idempotencyKey` — UUID, required (prevents duplicate submissions)
- Slot must be available and within booking window
- Rate limited: 5 bookings per IP per hour

**Response `201`**
```json
{
  "booking": {
    "reference": "SCH-A1B2C3D4",
    "status": "CONFIRMED",
    "startTime": "2026-12-01T03:30:00.000Z",
    "endTime": "2026-12-01T04:00:00.000Z",
    "guestName": "Alice Student",
    "appointmentType": { "title": "Student Mentoring", "duration": 30 },
    "host": { "fullName": "Dr. Charan Kumar", "username": "charan" }
  }
}
```

**Error responses**

| Status | Meaning |
|---|---|
| `409` | Slot already booked (conflict) |
| `409` | Idempotency key already used (duplicate request) |
| `422` | Slot not available (outside working hours, etc.) |
| `429` | Rate limit exceeded |

---

## Error Format

All errors return JSON:

```json
{
  "error": "Human-readable error message",
  "code": "OPTIONAL_ERROR_CODE",
  "details": [ { "field": "email", "message": "Invalid email" } ]
}
```

HTTP status codes follow standard semantics: `400` bad request, `401` unauthenticated, `403` forbidden, `404` not found, `409` conflict, `422` unprocessable, `429` rate limited, `500` server error.
