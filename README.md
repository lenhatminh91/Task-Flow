# TaskFlow – Team Project and Task Management System

**Group 7 – ICT Project Development – Hanoi University of Industry**
Instructor: Giang Thành Trung

TaskFlow is a web application that helps student teams manage group projects: create projects, invite members, assign tasks with deadlines and priorities, follow the work on a Kanban board and see the progress on a dashboard.

## Features

| Epic | Features |
|---|---|
| E1 Account & Authorization | Register, log in / log out, edit profile and password, Admin locks accounts |
| E2 Project Management | Create, edit and delete projects, invite and remove members, list of my projects |
| E3 Task Management | Create tasks, assign them, set deadline and priority, search and filter |
| E4 Kanban Board | Board with To Do, In Progress and Done, drag and drop to change status |
| E5 Collaboration | Comments on tasks, notifications for new assignments and upcoming deadlines |
| E6 Progress Dashboard | Completion %, tasks per status, overdue tasks, workload per member |

## Technology

- **Frontend:** React 19, Vite, React Router
- **Backend:** Node.js 22, Express 5, SQLite (`node:sqlite`), JWT, bcrypt
- **Testing:** Postman collection (61 requests, 91 checks), Playwright script for the 61 test cases
- **Project management:** Scrum with 3 sprints on Jira

## Run the project

Requirement: **Node.js 22.13 or newer** (`node -v` to check).

```bash
npm install      # installs the backend and the frontend
npm run dev      # starts both
```

Open **http://localhost:5173**.
Phones on the same Wi-Fi can use `http://<this computer's IP>:5173`.
Press `Ctrl + C` to stop.

### Demo accounts

| Email | Password | Role |
|---|---|---|
| admin@taskflow.dev | admin1234 | Admin |
| a@taskflow.dev | password123 | User |
| b@taskflow.dev | password123 | User |

### Run the automated test cases (TC01–TC61)

```bash
npm run test:setup   # once: downloads the Chromium browser for Playwright
npm test             # runs the 61 test cases and prints the result
```

The script `tests/run-tests.js` starts its own backend (port 3100) and frontend (port 5174) with a temporary database, so the demo data is not changed. UI steps run in Chromium at laptop size and at phone width (390 px); server-only checks call the API. The result is saved in `tests/results.json`.

### Run the API tests with Postman

1. Start the project with `npm run dev`.
2. Import `taskflow-backend/postman/TaskFlow.postman_collection.json` into Postman.
3. Run the collection with the Collection Runner.

## Project structure

```
TaskFlow/
├── dev.js                 # starts backend and frontend together
├── tests/run-tests.js     # automated test cases TC01–TC61 (npm test)
├── package.json
├── taskflow-backend/      # REST API, port 3000 (see its README for the API list)
│   ├── src/
│   └── postman/
└── taskflow-frontend/     # web interface, port 5173
    └── src/
```

## Team

| Member | Scrum role | Main work |
|---|---|---|
| Ngô Tiến Nguyên | Product Owner | User stories, backlog, test cases, acceptance |
| Nguyễn Khánh Toàn | Scrum Master | Sprint planning and retrospectives, API testing with Postman |
| Nguyễn Tuấn Vũ | Developer | Backend, database and API |
| Lê Nhật Minh | Developer, QA | Frontend, UI testing, Jira administration |

## Sprints

| Sprint | Dates (2026) | Stories | Points |
|---|---|---|---|
| Sprint 1 | 14 – 21 Nov | 6 | 21 |
| Sprint 2 | 21 Nov – 5 Dec | 8 | 33 |
| Sprint 3 | 6 – 13 Dec | 6 | 17 |
