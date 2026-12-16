# TaskFlow – Frontend (Sprint 1 + Sprint 2)

React + Vite. Covers the Sprint 1 stories:

| Story | Screen |
|---|---|
| US01 Register an account | `/register` |
| US02 Log in and log out | `/login`, Log out button in the sidebar |
| US05 Create a project | My projects → "+ New project" |
| US06 Edit and delete a project | Project page → Edit / Delete (Leader only) |
| US07 Invite and remove members | Project page → Members panel (Leader only) |
| US08 View my projects | `/projects` |
| US03 Admin manages user accounts | Sidebar → User accounts (Admin only), `/admin` |
| US04 Edit profile and change password | Sidebar → My profile, `/profile` |
| US09 Create a task | Project page → Board → "+ New task" (Leader only) |
| US10 Assign a task | New task / Edit task → Assignee |
| US11 Set deadline and priority | New task / Edit task → Deadline, Priority; overdue cards have a red border |
| US12 Search and filter tasks | Board → Search, Assignee, Priority, Status, My tasks |
| US13 View the Kanban board | Project page → Board tab |
| US14 Drag and drop tasks | Drag a card to another column (Leader or assignee), or change Status in the task details |

## Run it

Requires Node.js 18 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173

### Demo mode (no backend yet)

While `VITE_API_URL` is empty, the app uses a built-in mock API and saves data in the browser.
Demo accounts you can log in with or invite:

| Email | Password | Role |
|---|---|---|
| admin@taskflow.dev | admin1234 | Admin |
| a@taskflow.dev | password123 | User |
| b@taskflow.dev | password123 | User |

To reset demo data: open the browser DevTools → Application → Local Storage → delete `taskflow_mock_db`.

### Connect the real backend

1. Copy `.env.example` to `.env`
2. Set `VITE_API_URL=http://localhost:3000/api` (your backend address)
3. Restart `npm run dev`

No page code changes; only `src/api/httpApi.js` is used instead of the mock.

## API contract for the backend (Sprint 1)

All requests and responses are JSON. Protected endpoints need the header
`Authorization: Bearer <token>`. Errors return `{ "message": "..." }` with the status code below.

| Method | Path | Body | Success | Errors |
|---|---|---|---|---|
| POST | `/auth/register` | `{ fullName, email, password }` | 201 `User` | 409 email exists, 400 password < 8 chars |
| POST | `/auth/login` | `{ email, password }` | 200 `{ token, user: User }` | 401 wrong email or password, 403 account locked |
| GET | `/auth/me` | – | 200 `User` | 401 |
| GET | `/projects` | – | 200 `Project[]` (only projects the user belongs to) | 401 |
| GET | `/projects/:id` | – | 200 `Project` | 404 not a member |
| POST | `/projects` | `{ name, description, startDate, endDate }` | 201 `Project` (creator becomes LEADER) | 400 name missing |
| PUT | `/projects/:id` | same as POST | 200 `Project` | 403 not leader |
| DELETE | `/projects/:id` | – | 204 (also deletes the project's tasks) | 403 not leader |
| POST | `/projects/:id/members` | `{ email }` | 201 `Project` | 404 no account with that email, 409 already a member, 403 not leader |
| DELETE | `/projects/:id/members/:userId` | – | 200 `Project` | 400 cannot remove leader, 403 not leader |

Shapes:

```json
// User
{ "id": 2, "fullName": "Demo Member A", "email": "a@taskflow.dev", "role": "USER" }

// Project
{
  "id": 100,
  "name": "Workshop December",
  "description": "…",
  "startDate": "2026-11-16",
  "endDate": "2026-12-20",
  "leader": { "id": 2, "fullName": "…", "email": "…", "role": "USER", "projectRole": "LEADER" },
  "members": [ { "id": 2, "fullName": "…", "email": "…", "role": "USER", "projectRole": "LEADER" } ],
  "memberCount": 1,
  "completion": 0
}
```

`role` is the system role (`ADMIN` or `USER`). `projectRole` is the role inside one project (`LEADER` or `MEMBER`).
`completion` = Done tasks / total tasks × 100 (0 until tasks exist in Sprint 2).


## API contract for the backend (Sprint 2)

Same rules as Sprint 1: JSON, `Authorization: Bearer <token>`, errors as `{ "message": "..." }`.

| Method | Path | Body | Success | Errors |
|---|---|---|---|---|
| GET | `/projects/:id/tasks` | – | 200 `Task[]` (all tasks of the project; the frontend filters) | 404 not a member |
| POST | `/projects/:id/tasks` | `{ title, description, assigneeId, dueDate, priority }` | 201 `Task` (status starts as `TODO`) | 400 title missing / past deadline / assignee not a member / bad priority, 403 not leader |
| PUT | `/tasks/:taskId` | same as POST | 200 `Task` | 400 as above (an unchanged past deadline is allowed), 403 not leader, 404 |
| PATCH | `/tasks/:taskId/status` | `{ status }` (`TODO`, `IN_PROGRESS`, `DONE`) | 200 `Task` | 400 bad status, 403 not leader and not assignee, 404 |
| DELETE | `/tasks/:taskId` | – | 204 | 403 not leader, 404 |
| GET | `/admin/users` | – | 200 `User[]` including `locked` and `createdAt` | 403 not admin |
| PATCH | `/admin/users/:id` | `{ locked: true \| false }` | 200 `User` | 400 cannot lock yourself, 403 not admin, 404 |
| PUT | `/auth/me` | `{ fullName }` | 200 `User` | 400 name missing |
| PUT | `/auth/me/password` | `{ currentPassword, newPassword }` | 204 | 400 wrong current password / new password < 8 chars |

Task shape:

```json
{
  "id": 120,
  "projectId": 100,
  "title": "Design poster",
  "description": "A3 poster for the workshop",
  "status": "TODO",
  "priority": "HIGH",
  "dueDate": "2026-11-25",
  "assignee": { "id": 2, "fullName": "Demo Member A", "email": "a@taskflow.dev" },
  "createdAt": "2026-11-22T09:00:00.000Z",
  "overdue": false
}
```

Rules the backend must enforce:

- `assigneeId` may be `null` (unassigned) and must belong to a project member.
- `overdue` = `dueDate` is before today and `status` is not `DONE`.
- Removing a member from a project sets `assignee` to `null` on that member's tasks.
- Project `completion` = Done tasks / all tasks × 100 (already in Sprint 1 code).
