// Real backend client. Used when VITE_API_URL is set (see .env.example).
// Endpoints and shapes are listed in README.md for the backend developer.
import { readJSON, writeJSON, remove } from './storage';
import { ApiError } from './ApiError';

const BASE = import.meta.env.VITE_API_URL;
const TOKEN_KEY = 'taskflow_token';

async function request(path, { method = 'GET', body } = {}) {
  const token = readJSON(TOKEN_KEY, null);
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.message || 'Something went wrong. Please try again.');
  return data;
}

export const httpApi = {
  register: (body) => request('/auth/register', { method: 'POST', body }),
  async login(body) {
    const data = await request('/auth/login', { method: 'POST', body });
    writeJSON(TOKEN_KEY, data.token);
    return data;
  },
  async logout() {
    remove(TOKEN_KEY);
  },
  me: () => request('/auth/me'),
  listProjects: () => request('/projects'),
  getProject: (id) => request(`/projects/${id}`),
  createProject: (body) => request('/projects', { method: 'POST', body }),
  updateProject: (id, body) => request(`/projects/${id}`, { method: 'PUT', body }),
  deleteProject: (id) => request(`/projects/${id}`, { method: 'DELETE' }),
  inviteMember: (id, email) => request(`/projects/${id}/members`, { method: 'POST', body: { email } }),
  removeMember: (id, userId) => request(`/projects/${id}/members/${userId}`, { method: 'DELETE' }),
  // Sprint 2
  listTasks: (projectId) => request(`/projects/${projectId}/tasks`),
  createTask: (projectId, body) => request(`/projects/${projectId}/tasks`, { method: 'POST', body }),
  updateTask: (taskId, body) => request(`/tasks/${taskId}`, { method: 'PUT', body }),
  updateTaskStatus: (taskId, status) => request(`/tasks/${taskId}/status`, { method: 'PATCH', body: { status } }),
  deleteTask: (taskId) => request(`/tasks/${taskId}`, { method: 'DELETE' }),
  adminListUsers: () => request('/admin/users'),
  adminSetLocked: (userId, locked) => request(`/admin/users/${userId}`, { method: 'PATCH', body: { locked } }),
  updateProfile: (body) => request('/auth/me', { method: 'PUT', body }),
  changePassword: (body) => request('/auth/me/password', { method: 'PUT', body }),
  // Sprint 3
  listComments: (taskId) => request(`/tasks/${taskId}/comments`),
  addComment: (taskId, content) => request(`/tasks/${taskId}/comments`, { method: 'POST', body: { content } }),
  deleteComment: (commentId) => request(`/comments/${commentId}`, { method: 'DELETE' }),
  listNotifications: () => request('/notifications'),
  markNotificationRead: (id) => request(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () => request('/notifications/read-all', { method: 'PATCH' }),
  getProjectStats: (projectId) => request(`/projects/${projectId}/stats`),
};
