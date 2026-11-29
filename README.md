# OPmaint — Permit to Work (PTW)

A full-stack Permit-to-Work (PTW) module for a Computerized Maintenance Management System (CMMS).

The application manages high-risk industrial work permits through role-based approvals, backend-enforced lifecycle transitions, safety checks, audit history, work logs, notifications and automatic permit expiry.

**Live Application:** https://opmaint-ptw-orcin.vercel.app/

**Backend API:** https://opmaint-ptw-mdox.onrender.com

**GitHub Repository:** https://github.com/rahulyadav7418/opmaint-ptw

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, JavaScript, Vite |
| Styling | CSS |
| Icons | Lucide React |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt |
| Testing | Node.js built-in test runner |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Database Hosting | MongoDB Atlas |

**Technology choice:** The assignment identifies React/TypeScript, Node/TypeScript and PostgreSQL as closest to OPmaint's internal stack. This implementation uses JavaScript and MongoDB to leverage the developer's existing MERN experience. This is a deliberate technology trade-off.

---

## Features

### 1. Permit Management

Supports four high-risk permit categories:

- Hot Work
- Confined Space Entry
- Working at Height
- Electrical / Isolation (LOTO)

Each permit uses a shared MongoDB Permit model with common fields and a type-specific `typeDetails` object.

### 2. Dashboard

The dashboard provides an overview of permit activity across the selected plant.

Features include:

- Total permits and open permits.
- Closed and awaiting-approval counts.
- Active permits and expiring-soon indicators.
- Opening and closing permit overview.
- Plant-based filtering.
- Recent permit information.
- Permit register with status, type, area and search filters.

The selected plant is persisted in browser local storage so that the dashboard can retain the user's plant selection after refreshing the application.

### 3. Role-Based Access Control

Four application roles:

| Role | Responsibilities |
|---|---|
| REQUESTER | Create, submit and manage own permits; activate and close permits |
| AREA_OWNER | Review and approve permits belonging to assigned areas |
| SAFETY_OFFICER | Safety approval, suspension, resumption and closure verification |
| ADMIN | Administrative access and reference-data management |

Authorization is enforced by the backend, not only by frontend visibility.

### 4. Approval Workflow

1. Requester creates and submits a permit.
2. Assigned Area Owner reviews and approves it.
3. Safety Officer reviews and approves it.
4. Requester activates the approved permit within its planned validity window.
5. Work activity is recorded through work logs.
6. Requester closes the permit with completion notes and clean-area confirmation.
7. Safety Officer verifies closure.

A requester cannot approve their own permit.

### 5. Permit Lifecycle

The backend enforces valid state transitions.

```text
DRAFT
  |
  v
PENDING_APPROVAL
  |
  v
APPROVED
  |
  v
ACTIVE
  |
  v
CLOSED
  |
  v
CLOSED_VERIFIED
```

Additional states:

- REJECTED
- SUSPENDED
- EXPIRED
- CANCELLED

Important lifecycle rules:

- Activation is allowed only within the planned validity window.
- Rejection requires a reason.
- Suspension and resumption require notes.
- Closure requires completion notes and confirmation that the work area is clean.
- Closure verification is performed by a Safety Officer or Admin.
- Work logs are accepted only while a permit is ACTIVE.
- Expired permits cannot be resumed.

### 6. Safety and Validation

Server-side validation includes:

- Required permit information.
- Plant, area and equipment relationships.
- Permit-type-specific fields.
- Approval ordering and role permissions.
- Self-approval prevention.
- Valid lifecycle transitions.
- Mandatory action comments.
- Planned activation window.

### 7. Automatic Expiry

A backend expiry worker checks overdue permits every minute.

It can expire permits in the following states:

- DRAFT
- PENDING_APPROVAL
- APPROVED
- ACTIVE
- SUSPENDED

Expiry does not depend on a browser remaining open.

### 8. Audit History and Work Logs

- Important permit actions are recorded in a separate audit collection.
- Audit entries include the actor, action, previous status, new status and comment.
- Permit details display an audit timeline.
- Work logs record activity during active work.

### 9. Notifications

The notification centre displays relevant permit information, including:

- Pending approvals.
- Permits nearing expiry.
- Recent permit status changes.

Notifications are derived from the signed-in user's visible permit data. Read/unread state is stored locally in the browser.

### 10. Administrative Management

Admin screens support creating:

- Users
- Plants
- Areas
- Equipment

### 11. Conflict Detection

The application provides conflict-warning information for overlapping Hot Work and Confined Space permits in the same area.

Conflict detection currently provides warnings rather than automatically blocking submission.

---

## Project Structure

```text
opmaint-ptw/
│
├── client/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── style.css
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
│
├── server/
│   ├── src/
│   │   ├── middleware/
│   │   │   └── auth.js
│   │   ├── models/
│   │   │   └── index.js
│   │   ├── routes/
│   │   │   ├── auth.js
│   │   │   ├── meta.js
│   │   │   └── permits.js
│   │   ├── services/
│   │   │   ├── audit.js
│   │   │   ├── expiry.js
│   │   │   └── rules.js
│   │   ├── tests/
│   │   │   └── rules.test.js
│   │   ├── index.js
│   │   ├── seed.js
│   │   ├── seed-demo-assets.js
│   │   ├── seed-demo-permits.js
│   │   ├── seed-demo-plants.js
│   │   └── seed-demo-users.js
│   ├── .env.example
│   └── package.json
│
├── .gitignore
├── README.md
├── DEPLOYMENT.md
└── README-INTERVIEW-NOTES.md
```

`README-INTERVIEW-NOTES.md` is a local development reference and is excluded from the public repository.

---

## Requirements

- Node.js 20 or later recommended.
- MongoDB 6 or later.
- npm.

---

## Local Setup

### 1. Clone the Repository

```bash
git clone https://github.com/rahulyadav7418/opmaint-ptw.git
cd opmaint-ptw
```

### 2. Configure the Backend

```bash
cd server
```

Create your environment file:

```bash
cp .env.example .env
```

Configure the following variables in `server/.env`:

```env
PORT=8080
MONGODB_URI=mongodb://127.0.0.1:27017/opmaint_ptw
JWT_SECRET=your_long_random_secret
CLIENT_URL=http://localhost:5173
```

Install dependencies and start the backend:

```bash
npm install
npm run dev
```

Backend API:

```text
http://localhost:8080
```

Health check:

```text
http://localhost:8080/api/health
```

### 3. Configure the Frontend

Open a second terminal:

```bash
cd client
```

Create the frontend environment file:

```bash
cp .env.example .env
```

Configure:

```env
VITE_API_URL=http://localhost:8080/api
```

Install dependencies and start the frontend:

```bash
npm install
npm run dev
```

Open:

```text
http://localhost:5173
```

---

## Important Database Safety Warning

The `server/src/seed.js` script deletes existing records from application collections before inserting demo data.

**Never run `npm run seed` against a database containing existing or production data.**

Only use the seed script against a fresh, disposable database after reviewing its implementation.

The application can also be configured with an existing database and users without running the seed script.

---

## Demo Accounts

The following accounts are defined by the demo seed configuration.

**Demo password:** `Opmaint@2026`

| Role | Email |
|---|---|
| Requester | requester@opmaint.demo |
| Area Owner | owner@opmaint.demo |
| Safety Officer | safety@opmaint.demo |
| Admin | admin@opmaint.demo |

The demo seed assigns all six sample areas to the Area Owner account to simplify workflow demonstrations.

These credentials are intended for local evaluation. Their availability on the hosted application depends on whether the corresponding users have been created in the deployed database.

Do not use these credentials in production.

---

## API Overview

All endpoints except `GET /api/health` and `POST /api/auth/login` require a valid JWT bearer token.

Header:

```http
Authorization: Bearer <token>
```

### Authentication

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/login` | Authenticate user |
| GET | `/api/auth/me` | Get current user |

### Reference Data

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/meta` | Retrieve plants, areas and equipment |
| POST | `/api/meta/users` | Create user (Admin) |
| POST | `/api/meta/plants` | Create plant (Admin) |
| POST | `/api/meta/areas` | Create area (Admin) |
| POST | `/api/meta/equipment` | Create equipment (Admin) |

### Permit Management

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/permits` | List and filter permits |
| GET | `/api/permits/stats/summary` | Dashboard metrics |
| POST | `/api/permits` | Create permit |
| GET | `/api/permits/:id` | Get permit details |
| PATCH | `/api/permits/:id` | Update draft |
| POST | `/api/permits/:id/submit` | Submit for approval |
| POST | `/api/permits/:id/decision` | Approve or reject |
| POST | `/api/permits/:id/action` | Perform lifecycle action |
| POST | `/api/permits/:id/work-logs` | Add work log |

---

## Data Model

The application uses MongoDB and Mongoose.

Main collections:

- Users
- Plants
- Areas
- Equipment
- Permits
- Approvals
- AuditLogs
- WorkLogs

All permit categories share the same Permit model. Type-specific fields are stored in `typeDetails` and validated on the server.

This avoids maintaining separate permit collections for each category.

---

## Tests

Run the backend tests:

```bash
cd server
npm test
```

The current automated tests cover:

- Lifecycle transition rules.
- Invalid and terminal transitions.
- Activation-window ordering.
- Self-approval identity checks.
- Approval-related permission rules.

Comprehensive API integration testing across every route and role boundary remains a future improvement.

---

## Important Design Decisions

- Area Owner approval must happen before Safety Officer approval.
- Area Owners can approve permits only for their assigned areas.
- Safety Officers can review permits and suspend active work.
- Admins can manage reference data and perform permitted administrative actions.
- Draft permits can be edited; submitted permits are immutable in this implementation.
- Conflict detection provides warnings rather than automatically blocking submission.
- Expiry is handled by a backend worker.
- Dates are stored as UTC dates and displayed in the browser's local timezone.
- JWT is stored in browser localStorage in this demo implementation.
- The selected plant is persisted in browser localStorage.

---

## Known Limitations and Future Improvements

- Add comprehensive API integration tests for authentication, authorization, approval ordering, lifecycle actions and expiry.
- Introduce atomic conditional updates and database transaction boundaries to handle concurrent requests safely.
- Implement an explicit plant-timezone strategy.
- Introduce a dedicated conflict-review interface and expand conflict rules after domain review.
- Add editing, deactivation and deletion controls for administrative reference data.
- Introduce secure httpOnly cookie-based authentication and stronger session controls.
- Add persistent server-side notifications and push notifications.
- File uploads, offline synchronization, WebSockets and multi-tenancy are not implemented because they are outside the assignment scope.

---

## AI Usage Disclosure

AI assistance was used during development to help scaffold components, review assignment requirements, draft validation logic, prepare documentation and troubleshoot implementation issues.

The developer is responsible for reviewing, testing and understanding the implementation and its architectural decisions.

---

## Deployment

The application is deployed using:

| Component | Service |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | MongoDB Atlas |

See [DEPLOYMENT.md](./DEPLOYMENT.md) for deployment configuration and verification steps.

**Live Application:** https://opmaint-ptw-orcin.vercel.app/

**Backend Health Check:** https://opmaint-ptw-mdox.onrender.com/api/health

**GitHub Repository:** https://github.com/rahulyadav7418/opmaint-ptw

Never run the destructive seed script against a production database.

---

## Author

**Rahul Yadav**

B.Tech — Computer Science and Engineering (Artificial Intelligence)

GitHub: https://github.com/rahulyadav7418

LinkedIn: https://www.linkedin.com/in/rahul-yadav-87b2933b/