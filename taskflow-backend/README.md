# TaskFlow – Backend API (Sprint 1–3)

Node.js + Express. Database: SQLite (one file, `taskflow.db`, built into Node – nothing else to install).

## Run it

Requires **Node.js 22.13 or newer** (`node -v`).

```bash
npm install
npm run dev
```

The API runs at http://localhost:3000/api (check http://localhost:3000/api/health → `{"status":"ok"}`).

- `npm run dev` restarts automatically when you save a file.
- `npm run reset-db` deletes all data; demo accounts come back on the next start.
- Optional: copy `.env.example` to `.env` to change the port or the JWT secret.

Demo accounts (created on first start):

| Email | Password | Role |
|---|---|---|
| admin@taskflow.dev | admin1234 | Admin |
| a@taskflow.dev | password123 | User |
| b@taskflow.dev | password123 | User |

## Connect the frontend

In the `taskflow-frontend` folder create a file named `.env` containing:

```
VITE_API_URL=http://localhost:3000/api
```

Then restart `npm run dev` in the frontend. Keep both terminals running (backend + frontend).

## Project structure

```
src/
  server.js          Express app, routes, error handler
  config.js          settings from .env
  db.js              SQLite schema + demo accounts
  auth.js            JWT login check (requireAuth)
  errors.js          HttpError + error handler
  routes/auth.js     US01 register, US02 login, /me, US04 profile and password
  routes/projects.js US05–US08 projects and members
  routes/tasks.js    US09–US11, US14 tasks and Kanban status (Sprint 2)
  routes/admin.js    US03 admin user accounts (Sprint 2)
postman/
  TaskFlow.postman_collection.json   API tests for Postman
```

## Database tables

| Table | Columns |
|---|---|
| users | id, full_name, email (unique), password_hash, role (ADMIN/USER), locked, created_at |
| projects | id, name, description, start_date, end_date, created_at |
| project_members | project_id → projects, user_id → users, role (LEADER/MEMBER), joined_at |
| tasks | id, project_id → projects, title, description, status, priority, assignee_id → users, due_date, created_at |

Deleting a project deletes its members and tasks (ON DELETE CASCADE). Passwords are stored as bcrypt hashes.

## Endpoints

Protected endpoints need `Authorization: Bearer <token>` (token from `/auth/login`). Errors return `{ "message": "..." }`.

| Method | Path | Story | Success | Errors |
|---|---|---|---|---|
| POST | `/auth/register` | US01 | 201 User | 400 invalid input, 409 email exists |
| POST | `/auth/login` | US02 | 200 `{ token, user }` | 401 wrong email or password, 403 locked |
| GET | `/auth/me` | US02 | 200 User | 401 |
| GET | `/projects` | US08 | 200 Project[] | 401 |
| GET | `/projects/:id` | US08 | 200 Project | 404 not a member |
| POST | `/projects` | US05 | 201 Project | 400 name missing / bad dates |
| PUT | `/projects/:id` | US06 | 200 Project | 403 not leader |
| DELETE | `/projects/:id` | US06 | 204 | 403 not leader |
| POST | `/projects/:id/members` | US07 | 201 Project | 404 no account, 409 already member, 403 not leader |
| DELETE | `/projects/:id/members/:userId` | US07 | 200 Project (the member's tasks become unassigned) | 400 cannot remove leader, 403 not leader |
| GET | `/projects/:id/tasks` | US13 | 200 Task[] | 404 not a member |
| POST | `/projects/:id/tasks` | US09–US11 | 201 Task (status TODO) | 400 title missing / past deadline / assignee not a member / bad priority, 403 not leader |
| PUT | `/tasks/:taskId` | US10, US11 | 200 Task | 400 as above (an unchanged past deadline is allowed), 403 not leader, 404 |
| PATCH | `/tasks/:taskId/status` | US14 | 200 Task | 400 bad status, 403 not leader and not assignee, 404 |
| DELETE | `/tasks/:taskId` | US09 | 204 | 403 not leader, 404 |
| GET | `/admin/users` | US03 | 200 User[] with `locked`, `createdAt` | 403 not admin |
| PATCH | `/admin/users/:id` | US03 | 200 User | 400 cannot lock yourself, 403 not admin, 404 |
| PUT | `/auth/me` | US04 | 200 User | 400 name missing |
| PUT | `/auth/me/password` | US04 | 204 | 400 wrong current password / new password under 8 characters |

A task is `overdue` when its `dueDate` is before today and its status is not `DONE`.

## Test with Postman

1. Postman → **Import** → choose `postman/TaskFlow.postman_collection.json`.
2. Run `npm run reset-db`, then start the server.
3. Right-click the collection → **Run collection** → **Run**. All 47 requests (70 checks) should pass (green): 19 for Sprint 1 and 28 for Sprint 2.
4. Screenshot the Runner results for the report (Chapter 6).


## Sprint 3 endpoints (US15–US20)

| Method | Path | Story | Result | Errors |
|---|---|---|---|---|
| GET | `/tasks/:taskId/comments` | US15 | 200 Comment[] (oldest first) | 404 not a member |
| POST | `/tasks/:taskId/comments` | US15 | 201 Comment `{ id, taskId, author: { id, fullName }, content, createdAt }` | 400 empty or over 1000 characters |
| DELETE | `/comments/:commentId` | US15 | 204 | 403 not the author, 404 |
| GET | `/notifications` | US16, US17 | 200 `{ items, unread }`; also creates deadline reminders | – |
| PATCH | `/notifications/:id/read` | US16 | 204 | 404 |
| PATCH | `/notifications/read-all` | US16 | 204 | – |
| GET | `/projects/:id/stats` | US18–US20 | 200 `{ total, byStatus, completion, overdue[], workload[], unassigned }` | 404 not a member |

- A notification is created when a task is assigned to someone (not when you assign it to yourself, and not when an edit keeps the same assignee).
- A reminder (type `DUE_SOON`) is created once per task when the task is assigned to me, is not Done and is due today or tomorrow.
- New tables: `comments`, `notifications` (created automatically; no reset needed).
- Postman: 61 requests, 91 checks.
