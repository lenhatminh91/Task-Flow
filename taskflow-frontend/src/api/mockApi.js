// Mock backend used until the real API is ready.
// Data lives in the browser (localStorage). It follows the same contract
// as the real API described in README.md, so pages do not change later.
import { readJSON, writeJSON, remove } from "./storage";
import { ApiError } from "./ApiError";

const DB_KEY = "taskflow_mock_db";
const SESSION_KEY = "taskflow_mock_session";

const seed = () => ({
  users: [
    {
      id: 1,
      fullName: "System Admin",
      email: "admin@taskflow.dev",
      password: "admin1234",
      role: "ADMIN",
      locked: false,
    },
    {
      id: 2,
      fullName: "Demo Member A",
      email: "a@taskflow.dev",
      password: "password123",
      role: "USER",
      locked: false,
    },
    {
      id: 3,
      fullName: "Demo Member B",
      email: "b@taskflow.dev",
      password: "password123",
      role: "USER",
      locked: false,
    },
  ],
  projects: [],
  members: [], // { projectId, userId, role: 'LEADER' | 'MEMBER' }
  tasks: [], // filled in Sprint 2
  nextId: 100,
});

const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms));
const load = () => {
  const db = readJSON(DB_KEY, null) || seed();
  db.comments ??= []; // Sprint 3
  db.notifications ??= [];
  return db;
};
const save = (db) => writeJSON(DB_KEY, db);
const publicUser = ({ password, ...u }) => u;

function currentUser(db) {
  const session = readJSON(SESSION_KEY, null);
  const user = session && db.users.find((u) => u.id === session.userId);
  if (!user || user.locked) throw new ApiError(401, "Please log in again.");
  return user;
}

function toProject(db, p) {
  const rows = db.members.filter((m) => m.projectId === p.id);
  const members = rows.map((m) => ({
    ...publicUser(db.users.find((u) => u.id === m.userId)),
    projectRole: m.role,
  }));
  const leader = members.find((m) => m.projectRole === "LEADER") || null;
  const tasks = db.tasks.filter((t) => t.projectId === p.id);
  const done = tasks.filter((t) => t.status === "DONE").length;
  return {
    ...p,
    leader,
    members,
    memberCount: members.length,
    completion: tasks.length ? Math.round((done / tasks.length) * 100) : 0,
  };
}

function requireMember(db, projectId, userId) {
  const row = db.members.find(
    (m) => m.projectId === projectId && m.userId === userId,
  );
  if (!row) throw new ApiError(404, "Project not found.");
  return row;
}

function requireLeader(db, projectId, userId) {
  const row = requireMember(db, projectId, userId);
  if (row.role !== "LEADER")
    throw new ApiError(403, "Only the Project Leader can do this.");
}

const PRIORITIES = ["HIGH", "MEDIUM", "LOW"];
const STATUSES = ["TODO", "IN_PROGRESS", "DONE"];
export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function toTask(db, t) {
  const a = t.assigneeId ? db.users.find((u) => u.id === t.assigneeId) : null;
  return {
    id: t.id,
    projectId: t.projectId,
    title: t.title,
    description: t.description,
    status: t.status,
    priority: t.priority,
    dueDate: t.dueDate,
    assignee: a ? { id: a.id, fullName: a.fullName, email: a.email } : null,
    createdAt: t.createdAt,
    overdue: !!t.dueDate && t.dueDate < todayISO() && t.status !== "DONE",
  };
}

function readTaskBody(db, projectId, body, existing) {
  const title = String(body.title ?? "").trim();
  if (!title) throw new ApiError(400, "Task title is required.");
  const priority = body.priority || "MEDIUM";
  if (!PRIORITIES.includes(priority))
    throw new ApiError(400, "Priority must be HIGH, MEDIUM or LOW.");
  const dueDate = body.dueDate || null;
  if (dueDate && dueDate < todayISO() && dueDate !== existing?.dueDate)
    throw new ApiError(400, "The deadline cannot be in the past.");
  const assigneeId = body.assigneeId ? Number(body.assigneeId) : null;
  if (
    assigneeId &&
    !db.members.some(
      (m) => m.projectId === projectId && m.userId === assigneeId,
    )
  ) {
    throw new ApiError(400, "The assignee must be a member of the project.");
  }
  return {
    title,
    description: String(body.description ?? "").trim(),
    priority,
    dueDate,
    assigneeId,
  };
}

function findTaskFor(db, taskId, userId) {
  const t = db.tasks.find((x) => x.id === taskId);
  if (!t) throw new ApiError(404, "Task not found.");
  const role = db.members.find(
    (m) => m.projectId === t.projectId && m.userId === userId,
  )?.role;
  if (!role) throw new ApiError(404, "Task not found.");
  return { t, role };
}

// US16: tell a member that a task was assigned to them
function notifyAssigned(db, task, actorId) {
  if (!task.assigneeId || task.assigneeId === actorId) return;
  const project = db.projects.find((p) => p.id === task.projectId);
  db.notifications.push({
    id: db.nextId++, userId: task.assigneeId, taskId: task.id, type: "ASSIGNED",
    message: `You were assigned "${task.title}" in ${project?.name ?? "a project"}.`,
    read: false, createdAt: new Date().toISOString(),
  });
}

// US17: one reminder per task that is mine, not Done and due today or tomorrow
function createDueReminders(db, userId) {
  const today = todayISO();
  const t2 = new Date(Date.now() + 24 * 3600 * 1000);
  const tomorrow = `${t2.getFullYear()}-${String(t2.getMonth() + 1).padStart(2, "0")}-${String(t2.getDate()).padStart(2, "0")}`;
  for (const t of db.tasks) {
    if (t.assigneeId !== userId || t.status === "DONE" || !t.dueDate) continue;
    if (t.dueDate < today || t.dueDate > tomorrow) continue;
    if (db.notifications.some((n) => n.userId === userId && n.taskId === t.id && n.type === "DUE_SOON")) continue;
    db.notifications.push({
      id: db.nextId++, userId, taskId: t.id, type: "DUE_SOON",
      message: `"${t.title}" is due ${t.dueDate === today ? "today" : "tomorrow"}.`,
      read: false, createdAt: new Date().toISOString(),
    });
  }
}

function requireAdmin(db) {
  const me = currentUser(db);
  if (me.role !== "ADMIN")
    throw new ApiError(403, "Only an Admin can do this.");
  return me;
}

export const mockApi = {
  // US01
  async register({ fullName, email, password }) {
    await delay();
    const db = load();
    const normalized = email.trim().toLowerCase();
    if (db.users.some((u) => u.email === normalized))
      throw new ApiError(409, "This email is already registered.");
    if (password.length < 8)
      throw new ApiError(400, "Password must be at least 8 characters.");
    const user = {
      id: db.nextId++,
      fullName: fullName.trim(),
      email: normalized,
      password,
      role: "USER",
      locked: false,
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    save(db);
    return publicUser(user);
  },

  // US02
  async login({ email, password }) {
    await delay();
    const db = load();
    const user = db.users.find((u) => u.email === email.trim().toLowerCase());
    if (!user || user.password !== password)
      throw new ApiError(401, "Incorrect email or password.");
    if (user.locked) throw new ApiError(403, "Your account has been locked.");
    writeJSON(SESSION_KEY, { userId: user.id });
    return { token: `mock-${user.id}`, user: publicUser(user) };
  },

  async logout() {
    remove(SESSION_KEY);
  },

  async me() {
    await delay(50);
    return publicUser(currentUser(load()));
  },

  // US08
  async listProjects() {
    await delay();
    const db = load();
    const me = currentUser(db);
    const ids = db.members
      .filter((m) => m.userId === me.id)
      .map((m) => m.projectId);
    return db.projects
      .filter((p) => ids.includes(p.id))
      .map((p) => toProject(db, p));
  },

  async getProject(id) {
    await delay();
    const db = load();
    const me = currentUser(db);
    requireMember(db, id, me.id);
    return toProject(
      db,
      db.projects.find((p) => p.id === id),
    );
  },

  // US05
  async createProject({ name, description, startDate, endDate }) {
    await delay();
    const db = load();
    const me = currentUser(db);
    if (!name.trim()) throw new ApiError(400, "Project name is required.");
    const project = {
      id: db.nextId++,
      name: name.trim(),
      description: description.trim(),
      startDate,
      endDate,
      createdAt: new Date().toISOString(),
    };
    db.projects.push(project);
    db.members.push({ projectId: project.id, userId: me.id, role: "LEADER" });
    save(db);
    return toProject(db, project);
  },

  // US06
  async updateProject(id, { name, description, startDate, endDate }) {
    await delay();
    const db = load();
    const me = currentUser(db);
    requireLeader(db, id, me.id);
    if (!name.trim()) throw new ApiError(400, "Project name is required.");
    const p = db.projects.find((x) => x.id === id);
    Object.assign(p, {
      name: name.trim(),
      description: description.trim(),
      startDate,
      endDate,
    });
    save(db);
    return toProject(db, p);
  },

  async deleteProject(id) {
    await delay();
    const db = load();
    const me = currentUser(db);
    requireLeader(db, id, me.id);
    db.projects = db.projects.filter((p) => p.id !== id);
    db.members = db.members.filter((m) => m.projectId !== id);
    db.tasks = db.tasks.filter((t) => t.projectId !== id); // deleting a project deletes its tasks
    save(db);
  },

  // US07
  async inviteMember(projectId, email) {
    await delay();
    const db = load();
    const me = currentUser(db);
    requireLeader(db, projectId, me.id);
    const user = db.users.find((u) => u.email === email.trim().toLowerCase());
    if (!user) throw new ApiError(404, "No account uses this email.");
    if (
      db.members.some((m) => m.projectId === projectId && m.userId === user.id)
    ) {
      throw new ApiError(
        409,
        "This person is already a member of the project.",
      );
    }
    db.members.push({ projectId, userId: user.id, role: "MEMBER" });
    save(db);
    return toProject(
      db,
      db.projects.find((p) => p.id === projectId),
    );
  },

  async removeMember(projectId, userId) {
    await delay();
    const db = load();
    const me = currentUser(db);
    requireLeader(db, projectId, me.id);
    const row = requireMember(db, projectId, userId);
    if (row.role === "LEADER")
      throw new ApiError(400, "The Project Leader cannot be removed.");
    db.members = db.members.filter(
      (m) => !(m.projectId === projectId && m.userId === userId),
    );
    db.tasks.forEach((t) => {
      if (t.projectId === projectId && t.assigneeId === userId)
        t.assigneeId = null;
    });
    save(db);
    return toProject(
      db,
      db.projects.find((p) => p.id === projectId),
    );
  },
  // US13 – list tasks of a project (filtering is done on the client)
  async listTasks(projectId) {
    await delay(150);
    const db = load();
    const me = currentUser(db);
    requireMember(db, projectId, me.id);
    return db.tasks
      .filter((t) => t.projectId === projectId)
      .map((t) => toTask(db, t));
  },

  // US09, US10, US11 – create a task (Leader only)
  async createTask(projectId, body) {
    await delay();
    const db = load();
    const me = currentUser(db);
    requireLeader(db, projectId, me.id);
    const data = readTaskBody(db, projectId, body);
    const task = {
      id: db.nextId++,
      projectId,
      status: "TODO",
      createdAt: new Date().toISOString(),
      ...data,
    };
    db.tasks.push(task);
    notifyAssigned(db, task, me.id); // US16
    save(db);
    return toTask(db, task);
  },

  // US10, US11, US14 – edit a task (Leader only)
  async updateTask(taskId, body) {
    await delay();
    const db = load();
    const me = currentUser(db);
    const { t, role } = findTaskFor(db, taskId, me.id);
    if (role !== "LEADER")
      throw new ApiError(403, "Only the Project Leader can edit tasks.");
    const before = t.assigneeId;
    Object.assign(t, readTaskBody(db, t.projectId, body, t));
    if (t.assigneeId !== before) notifyAssigned(db, t, me.id); // US16
    save(db);
    return toTask(db, t);
  },

  // US14 – change status (Leader or the assignee)
  async updateTaskStatus(taskId, status) {
    await delay(150);
    const db = load();
    const me = currentUser(db);
    const { t, role } = findTaskFor(db, taskId, me.id);
    if (!STATUSES.includes(status)) throw new ApiError(400, "Unknown status.");
    if (role !== "LEADER" && t.assigneeId !== me.id)
      throw new ApiError(
        403,
        "Only the assignee or the Leader can move this task.",
      );
    t.status = status;
    save(db);
    return toTask(db, t);
  },

  // US14 – delete a task (Leader only)
  async deleteTask(taskId) {
    await delay();
    const db = load();
    const me = currentUser(db);
    const { t, role } = findTaskFor(db, taskId, me.id);
    if (role !== "LEADER")
      throw new ApiError(403, "Only the Project Leader can delete tasks.");
    db.tasks = db.tasks.filter((x) => x.id !== t.id);
    db.comments = db.comments.filter((c) => c.taskId !== t.id);
    db.notifications = db.notifications.filter((n) => n.taskId !== t.id);
    save(db);
  },

  // US03 – Admin: list and lock accounts
  async adminListUsers() {
    await delay();
    const db = load();
    requireAdmin(db);
    return db.users.map((u) => ({
      ...publicUser(u),
      createdAt: u.createdAt || null,
    }));
  },

  async adminSetLocked(userId, locked) {
    await delay();
    const db = load();
    const me = requireAdmin(db);
    if (userId === me.id)
      throw new ApiError(400, "You cannot lock your own account.");
    const u = db.users.find((x) => x.id === userId);
    if (!u) throw new ApiError(404, "User not found.");
    u.locked = !!locked;
    save(db);
    return publicUser(u);
  },

  // US04 – edit profile and change password
  async updateProfile({ fullName }) {
    await delay();
    const db = load();
    const me = currentUser(db);
    if (!String(fullName ?? "").trim())
      throw new ApiError(400, "Full name is required.");
    me.fullName = fullName.trim();
    save(db);
    return publicUser(me);
  },

  async changePassword({ currentPassword, newPassword }) {
    await delay();
    const db = load();
    const me = currentUser(db);
    if (me.password !== currentPassword)
      throw new ApiError(400, "The current password is incorrect.");
    if (String(newPassword ?? "").length < 8)
      throw new ApiError(
        400,
        "The new password must be at least 8 characters.",
      );
    me.password = newPassword;
    save(db);
  },

  // ---------- Sprint 3 ----------
  // US15 – comments
  async listComments(taskId) {
    await delay(100);
    const db = load();
    const me = currentUser(db);
    findTaskFor(db, taskId, me.id);
    return db.comments.filter((c) => c.taskId === taskId).map((c) => toComment(db, c));
  },

  async addComment(taskId, content) {
    await delay();
    const db = load();
    const me = currentUser(db);
    findTaskFor(db, taskId, me.id);
    const text = String(content ?? "").trim();
    if (!text) throw new ApiError(400, "Comment cannot be empty.");
    if (text.length > 1000) throw new ApiError(400, "Comment must be at most 1000 characters.");
    const c = { id: db.nextId++, taskId, userId: me.id, content: text, createdAt: new Date().toISOString() };
    db.comments.push(c);
    save(db);
    return toComment(db, c);
  },

  async deleteComment(commentId) {
    await delay();
    const db = load();
    const me = currentUser(db);
    const c = db.comments.find((x) => x.id === commentId);
    if (!c) throw new ApiError(404, "Comment not found.");
    findTaskFor(db, c.taskId, me.id);
    if (c.userId !== me.id) throw new ApiError(403, "You can only delete your own comments.");
    db.comments = db.comments.filter((x) => x.id !== commentId);
    save(db);
  },

  // US16, US17 – notifications
  async listNotifications() {
    await delay(100);
    const db = load();
    const me = currentUser(db);
    createDueReminders(db, me.id);
    save(db);
    const items = db.notifications
      .filter((n) => n.userId === me.id)
      .map((n) => ({ n, t: db.tasks.find((t) => t.id === n.taskId) }))
      .filter(({ t }) => t && db.members.some((m) => m.projectId === t.projectId && m.userId === me.id))
      .sort((a, b) => (a.n.createdAt < b.n.createdAt ? 1 : -1))
      .map(({ n, t }) => ({
        id: n.id, type: n.type, message: n.message, read: n.read, createdAt: n.createdAt,
        task: { id: t.id, projectId: t.projectId, title: t.title },
      }));
    return { items, unread: items.filter((n) => !n.read).length };
  },

  async markNotificationRead(id) {
    const db = load();
    const me = currentUser(db);
    const n = db.notifications.find((x) => x.id === id && x.userId === me.id);
    if (!n) throw new ApiError(404, "Notification not found.");
    n.read = true;
    save(db);
  },

  async markAllNotificationsRead() {
    const db = load();
    const me = currentUser(db);
    db.notifications.forEach((n) => { if (n.userId === me.id) n.read = true; });
    save(db);
  },

  // US18, US19, US20 – dashboard
  async getProjectStats(projectId) {
    await delay(150);
    const db = load();
    const me = currentUser(db);
    requireMember(db, projectId, me.id);
    const tasks = db.tasks.filter((t) => t.projectId === projectId);
    const byStatus = { TODO: 0, IN_PROGRESS: 0, DONE: 0 };
    tasks.forEach((t) => { byStatus[t.status] += 1; });
    const today = todayISO();
    const overdue = tasks
      .filter((t) => t.dueDate && t.dueDate < today && t.status !== "DONE")
      .map((t) => ({ ...toTask(db, t), daysOverdue: Math.round((Date.parse(today) - Date.parse(t.dueDate)) / 86400000) }))
      .sort((a, b) => b.daysOverdue - a.daysOverdue);
    const workload = db.members
      .filter((m) => m.projectId === projectId)
      .sort((a, b) => (a.role === "LEADER" ? -1 : b.role === "LEADER" ? 1 : 0))
      .map((m) => {
        const u = db.users.find((x) => x.id === m.userId);
        const mine = tasks.filter((t) => t.assigneeId === m.userId);
        return { member: { id: u.id, fullName: u.fullName }, open: mine.filter((t) => t.status !== "DONE").length, done: mine.filter((t) => t.status === "DONE").length };
      });
    return {
      total: tasks.length, byStatus,
      completion: tasks.length ? Math.round((byStatus.DONE / tasks.length) * 100) : 0,
      overdue, workload, unassigned: tasks.filter((t) => !t.assigneeId).length,
    };
  },
};

function toComment(db, c) {
  const u = db.users.find((x) => x.id === c.userId);
  return { id: c.id, taskId: c.taskId, author: { id: c.userId, fullName: u?.fullName ?? "Deleted user" }, content: c.content, createdAt: c.createdAt };
}
