// Automated test cases TC01–TC61 for TaskFlow (see report, Chapter 6).
//
// Usage (from the project root):
//   npm install            (once)
//   npm run test:setup     (once: downloads the Chromium browser for Playwright)
//   npm test
//
// The script starts its own backend (port 3100) and frontend (port 5174) with a
// temporary database tests/test.db, so it does not touch the normal demo data
// and can run while `npm run dev` is also running. UI steps are done in Chromium
// at laptop size (1360 px) and phone width (390 px); server-only checks call the API.

import { spawn } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DB = path.join(ROOT, 'tests', 'test.db');
const API_PORT = 3100, WEB_PORT = 5174;
const API = `http://localhost:${API_PORT}/api`, WEB = `http://localhost:${WEB_PORT}`;

// ---------- start backend and frontend ----------
for (const s of ['', '-wal', '-shm']) rmSync(DB + s, { force: true });
const procs = [];
function start(name, cwd, args, env) {
  const child = spawn(process.execPath, args, { cwd: path.join(ROOT, cwd), env: { ...process.env, ...env } });
  child.stderr.on('data', (d) => { const t = d.toString(); if (/error/i.test(t)) process.stderr.write(`[${name}] ${t}`); });
  procs.push(child);
}
start('backend', 'taskflow-backend', ['--no-warnings=ExperimentalWarning', 'src/server.js'],
  { PORT: String(API_PORT), DB_FILE: DB, CORS_ORIGIN: WEB });
start('frontend', 'taskflow-frontend', [path.join('node_modules', 'vite', 'bin', 'vite.js'), '--port', String(WEB_PORT), '--strictPort'],
  { VITE_API_URL: API });
function stopAll() { for (const c of procs) c.kill(); }
process.on('SIGINT', () => { stopAll(); process.exit(1); });

async function waitFor(url) {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(url); if (r.status < 500) return; } catch { /* not ready */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('Server did not start: ' + url);
}

// ---------- helpers ----------
const R = {}, NOTE = {};
const rec = (id, ok, note = '') => {
  R[id] = ok ? 'Pass' : 'Fail'; NOTE[id] = note;
  console.log(`${id}  ${ok ? 'PASS' : 'FAIL'}${!ok && note ? '  (' + note + ')' : ''}`);
};
async function api(method, p, token, body) {
  const r = await fetch(API + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = null; try { j = await r.json(); } catch { /* empty body */ }
  return { s: r.status, j };
}
const login = async (email, password = 'password123') => (await api('POST', '/auth/login', null, { email, password })).j?.token;
const iso = (d) => { const x = new Date(Date.now() + d * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
// Some cases need a date in the past (overdue), which the API does not allow, so it is set in the test database.
const sql = (q, ...a) => { const db = new DatabaseSync(DB); db.prepare(q).run(...a); db.close(); };
const dbGet = (q, ...a) => { const db = new DatabaseSync(DB); const row = db.prepare(q).get(...a); db.close(); return row; };
async function uiLogin(p, email, pw = 'password123') {
  await p.goto(WEB + '/#/login'); await p.getByLabel('Email').fill(email); await p.getByLabel('Password').fill(pw);
  await p.getByRole('button', { name: /log in/i }).click(); await p.waitForURL(/projects/); await p.waitForTimeout(400);
}

let b;
try {
  await waitFor(API + '/auth/me');
  await waitFor(WEB + '/');
  console.log(`Backend ${API} and frontend ${WEB} are running. Starting the test cases...\n`);
  b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1360, height: 860 } });
  const p = await ctx.newPage();
  // ---------- Sprint 1 ----------
  await p.goto(WEB + '/#/register');
  await p.locator('#fullName').fill('Test Leader'); await p.locator('#email').fill('leader@test.dev');
  await p.locator('#password').fill('secret123'); await p.locator('#confirm').fill('secret123');
  await p.getByRole('button', { name: 'Create account' }).click(); await p.waitForTimeout(800);
  rec('TC01', /login/.test(p.url()), p.url());
  let x = await api('POST', '/auth/register', null, { fullName: 'X', email: 'a@taskflow.dev', password: 'password123' }); rec('TC02', x.s === 409, x.j?.message);
  x = await api('POST', '/auth/register', null, { fullName: 'X', email: 'new@test.dev', password: 'abc123' }); rec('TC03', x.s === 400 && /8/.test(x.j?.message), x.j?.message);
  x = await api('POST', '/auth/login', null, { email: 'a@taskflow.dev', password: 'wrongpass' }); rec('TC04', x.s === 401 && !/email (is|not)|password is/i.test(x.j?.message), x.j?.message);
  await uiLogin(p, 'a@taskflow.dev'); rec('TC05', /projects/.test(p.url()));
  await p.getByRole('button', { name: 'Log out' }).click(); await p.waitForTimeout(500); await p.goBack(); await p.waitForTimeout(600);
  rec('TC06', /login/.test(p.url()) || await p.getByRole('button', { name: /log in/i }).isVisible(), p.url());
  const L = await login('leader@test.dev', 'secret123'), A = await login('a@taskflow.dev'), Bt = await login('b@taskflow.dev'), AD = await login('admin@taskflow.dev', 'admin1234');
  const ids = Object.fromEntries((await api('GET', '/admin/users', AD)).j.map((u) => [u.email, u.id]));
  x = await api('POST', '/projects', L, { name: '' }); rec('TC07', x.s === 400, x.j?.message);
  x = await api('POST', '/projects', L, { name: 'Workshop', description: 'Student IT workshop' }); const W = x.j.id;
  let det = (await api('GET', '/projects/' + W, L)).j;
  rec('TC08', x.s === 201 && (await api('GET', '/projects', L)).j.some((q) => q.id === W) && JSON.stringify(det).includes('LEADER'));
  await api('POST', `/projects/${W}/members`, L, { email: 'b@taskflow.dev' });
  // TC09 UI as B
  await uiLogin(p, 'b@taskflow.dev'); await p.getByText('Workshop').first().click(); await p.waitForTimeout(600);
  rec('TC09', (await p.getByRole('button', { name: 'Edit', exact: true }).count()) === 0 && (await p.getByRole('button', { name: 'Delete', exact: true }).count()) === 0);
  rec('TC19', (await p.getByRole('button', { name: /new task/i }).count()) === 0);
  await p.getByRole('button', { name: 'Log out' }).click(); await p.waitForTimeout(300);
  // TC10 UI delete with confirm
  const tmp = (await api('POST', '/projects', L, { name: 'Temp project' })).j.id;
  const tmpTask = (await api('POST', `/projects/${tmp}/tasks`, L, { title: 'tmp' })).j.id;
  await uiLogin(p, 'leader@test.dev', 'secret123'); await p.getByText('Temp project').first().click(); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Delete', exact: true }).click(); await p.waitForTimeout(300);
  const confirmShown = await p.locator('.modal').isVisible();
  await p.locator('.modal').getByRole('button', { name: /delete/i }).last().click(); await p.waitForTimeout(700);
  const gone = (await api('GET', '/projects/' + tmp, L)).s === 404 && !dbGet('SELECT 1 FROM tasks WHERE id=?', tmpTask);
  rec('TC10', confirmShown && gone);
  x = await api('POST', `/projects/${W}/members`, L, { email: 'nobody@test.dev' }); rec('TC11', x.s >= 400 && x.s < 500, x.s + ' ' + x.j?.message);
  x = await api('POST', `/projects/${W}/members`, L, { email: 'b@taskflow.dev' }); rec('TC12', x.s >= 400 && x.s < 500, x.s + ' ' + x.j?.message);
  await api('POST', `/projects/${W}/members`, L, { email: 'a@taskflow.dev' });
  rec('TC13', (await api('GET', '/projects', A)).j.some((q) => q.id === W));
  await api('DELETE', `/projects/${W}/members/${ids['a@taskflow.dev']}`, L);
  rec('TC14', !(await api('GET', '/projects', A)).j.some((q) => q.id === W));
  await api('POST', `/projects/${W}/members`, L, { email: 'a@taskflow.dev' });
  const P2 = (await api('POST', '/projects', A, { name: 'A private project' })).j.id;
  rec('TC15', !(await api('GET', '/projects', Bt)).j.some((q) => q.id === P2));
  await p.goto(WEB + '/#/projects'); await p.waitForTimeout(500);
  const card = await p.locator('a', { hasText: 'Workshop' }).first().innerText();
  rec('TC16', /Workshop/.test(card) && /Leader/.test(card) && /member/.test(card) && /%/.test(card), card.replace(/\n/g, ' | '));
  // ---------- Sprint 2 ----------
  x = await api('POST', `/projects/${W}/tasks`, L, { title: '' }); rec('TC17', x.s === 400, x.j?.message);
  x = await api('POST', `/projects/${W}/tasks`, L, { title: 'Thiết kế poster', priority: 'HIGH' }); const T1 = x.j.id; rec('TC18', x.s === 201 && x.j.status === 'TODO');
  x = await api('PUT', `/tasks/${T1}`, L, { title: 'Thiết kế poster', priority: 'HIGH', assigneeId: ids['a@taskflow.dev'] }); rec('TC21', x.j?.assignee?.id === ids['a@taskflow.dev']);
  x = await api('PUT', `/tasks/${T1}`, L, { title: 'Thiết kế poster', priority: 'HIGH', assigneeId: ids['b@taskflow.dev'] }); rec('TC22', x.j?.assignee?.id === ids['b@taskflow.dev']);
  x = await api('POST', `/projects/${W}/tasks`, L, { title: 'Old', dueDate: iso(-2) }); rec('TC23', x.s === 400, x.j?.message);
  const T2 = (await api('POST', `/projects/${W}/tasks`, L, { title: 'Đặt hội trường', priority: 'MEDIUM', assigneeId: ids['a@taskflow.dev'], dueDate: iso(3) })).j.id;
  const T3 = (await api('POST', `/projects/${W}/tasks`, L, { title: 'Gửi thư mời', priority: 'LOW', assigneeId: ids['b@taskflow.dev'], dueDate: iso(5) })).j.id;
  sql('UPDATE tasks SET due_date=? WHERE id=?', iso(-2), T3);
  await p.goto(WEB + '/#/projects'); await p.getByText('Workshop').first().click(); await p.waitForTimeout(700);
  await p.getByRole('button', { name: /new task/i }).click(); await p.waitForTimeout(300);
  const opts = await p.locator('.modal select').first().locator('option').allInnerTexts();
  rec('TC20', opts.length === 4 && opts.some((o) => /Test Leader/.test(o)) && !opts.some((o) => /Admin/.test(o)), opts.join(','));
  await p.locator('.modal').getByRole('button', { name: 'Cancel' }).click();
  const prioCls = await p.locator('.task-card .prio, .task-card [class*="prio"]').evaluateAll((es) => es.map((e) => e.className + '|' + getComputedStyle(e).backgroundColor));
  rec('TC24', new Set(prioCls.map((c) => c.split('|')[1])).size >= 3, prioCls.join(' ; '));
  const od = p.locator('.task-card', { hasText: 'Gửi thư mời' });
  rec('TC25', await od.evaluate((e) => e.classList.contains('task-overdue')) && /Overdue/.test(await od.innerText()));
  const visibleTitles = async () => p.locator('.task-card .task-title').allInnerTexts();
  await p.locator('#f-priority').selectOption('HIGH'); await p.waitForTimeout(200);
  rec('TC26', JSON.stringify(await visibleTitles()) === JSON.stringify(['Thiết kế poster']));
  await p.locator('#f-priority').selectOption(''); await p.locator('#f-assignee').selectOption({ label: 'Demo Member B' }); await p.locator('#f-status').selectOption('TODO'); await p.waitForTimeout(200);
  const t27 = await visibleTitles(); rec('TC27', t27.length === 2 && t27.includes('Thiết kế poster') && t27.includes('Gửi thư mời'), t27.join(','));
  await p.getByRole('button', { name: /clear filters/i }).click(); await p.locator('#f-q').fill('poster'); await p.waitForTimeout(200);
  rec('TC28', JSON.stringify(await visibleTitles()) === JSON.stringify(['Thiết kế poster']));
  await p.locator('#f-q').fill('');
  // My tasks as A
  await p.getByRole('button', { name: 'Log out' }).click(); await uiLogin(p, 'a@taskflow.dev'); await p.getByText('Workshop').first().click(); await p.waitForTimeout(600);
  await p.getByRole('button', { name: 'My tasks' }).click(); await p.waitForTimeout(200);
  rec('TC29', JSON.stringify(await visibleTitles()) === JSON.stringify(['Đặt hội trường']));
  await p.getByRole('button', { name: 'My tasks' }).click(); await p.waitForTimeout(200);
  const cols = await p.locator('.column-head').allInnerTexts();
  const c1 = await p.locator('.task-card', { hasText: 'Đặt hội trường' }).innerText();
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300);
  const sw = await p.evaluate(() => document.documentElement.scrollWidth);
  await p.setViewportSize({ width: 1360, height: 860 }); await p.waitForTimeout(200);
  rec('TC30', cols.length === 3 && /Medium/.test(c1) && /Due/.test(c1) && sw <= 390, cols.join(',') + ' sw=' + sw);
  await p.locator('.task-card', { hasText: 'Đặt hội trường' }).locator('.task-title').click(); await p.waitForTimeout(300);
  rec('TC31', /Đặt hội trường/.test(await p.locator('.modal').innerText())); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  if (await p.locator('.modal').isVisible().catch(() => false)) await p.locator('.modal .icon-btn').first().click();
  const drag = await p.locator('.task-card', { hasText: 'Thiết kế poster' }).getAttribute('draggable');
  x = await api('PATCH', `/tasks/${T1}/status`, A, { status: 'IN_PROGRESS' }); rec('TC33', x.s === 403 && drag !== 'true', 'api ' + x.s + ' draggable=' + drag);
  x = await api('PATCH', `/tasks/${T2}/status`, A, { status: 'IN_PROGRESS' });
  rec('TC32', x.s === 200 && (await api('GET', `/projects/${W}/tasks`, A)).j.find((t) => t.id === T2).status === 'IN_PROGRESS');
  const T4 = (await api('POST', `/projects/${W}/tasks`, L, { title: 'Temp task' })).j.id;
  const e1 = await api('PUT', `/tasks/${T4}`, L, { title: 'Temp task edited', priority: 'LOW' }); const e2 = await api('DELETE', `/tasks/${T4}`, L);
  rec('TC34', e1.s === 200 && e1.j.title === 'Temp task edited' && e2.s === 204);
  const hasAdminLink = await p.getByRole('link', { name: 'User accounts' }).count(); await p.goto(WEB + '/#/admin'); await p.waitForTimeout(500);
  rec('TC35', hasAdminLink === 0 && /projects/.test(p.url()), p.url());
  await api('PATCH', `/admin/users/${ids['b@taskflow.dev']}`, AD, { locked: true });
  x = await api('POST', '/auth/login', null, { email: 'b@taskflow.dev', password: 'password123' }); rec('TC36', x.s === 403 && /locked/i.test(x.j?.message), x.j?.message);
  await api('PATCH', `/admin/users/${ids['b@taskflow.dev']}`, AD, { locked: false });
  const LT = await login('leader@test.dev', 'secret123');
  x = await api('PUT', '/auth/me', LT, { fullName: 'Test Leader 2' }); rec('TC37', x.s === 200 && x.j.fullName === 'Test Leader 2');
  x = await api('PUT', '/auth/me/password', LT, { currentPassword: 'wrong', newPassword: 'newpass123' }); rec('TC38', x.s === 400, x.j?.message);
  x = await api('PUT', '/auth/me/password', LT, { currentPassword: 'secret123', newPassword: 'newpass123' });
  rec('TC39', x.s === 204 && !!(await login('leader@test.dev', 'newpass123')));
  // ---------- Sprint 3 ----------
  const L2 = await login('leader@test.dev', 'newpass123');
  x = await api('POST', `/tasks/${T2}/comments`, A, { content: 'Hội trường đặt chiều thứ Sáu.' }); const C1 = x.j?.id;
  rec('TC40', x.s === 201 && !!x.j.author.fullName && !!x.j.createdAt);
  x = await api('POST', `/tasks/${T2}/comments`, A, { content: '   ' }); rec('TC41', x.s === 400, x.j?.message);
  const C2 = (await api('POST', `/tasks/${T2}/comments`, L2, { content: 'Ok' })).j.id;
  x = await api('DELETE', `/comments/${C2}`, L2); rec('TC42', x.s === 204);
  x = await api('DELETE', `/comments/${C1}`, L2); rec('TC43', x.s === 403);
  const P3 = (await api('POST', '/projects', A, { name: 'Private' })).j.id; const PT = (await api('POST', `/projects/${P3}/tasks`, A, { title: 'secret' })).j.id;
  x = await api('GET', `/tasks/${PT}/comments`, Bt); rec('TC44', x.s === 404);
  const before = (await api('GET', '/notifications', A)).j.unread;
  const T5 = (await api('POST', `/projects/${W}/tasks`, L2, { title: 'Chuẩn bị slide', assigneeId: ids['a@taskflow.dev'], dueDate: iso(1) })).j.id;
  let nA = (await api('GET', '/notifications', A)).j;
  rec('TC45', nA.items.some((n) => n.type === 'ASSIGNED' && n.task.id === T5) && nA.unread > before);
  rec('TC49', nA.items.some((n) => n.type === 'DUE_SOON' && n.task.id === T5));
  const T6 = (await api('POST', `/projects/${W}/tasks`, L2, { title: 'Done soon', assigneeId: ids['a@taskflow.dev'], dueDate: iso(1) })).j.id;
  await api('PATCH', `/tasks/${T6}/status`, A, { status: 'DONE' });
  nA = (await api('GET', '/notifications', A)).j; rec('TC50', !nA.items.some((n) => n.type === 'DUE_SOON' && n.task.id === T6));
  rec('TC51', !nA.items.some((n) => n.type === 'DUE_SOON' && n.task.id === T2), 'T2 due in 3 days');
  const cnt = nA.items.length;
  await api('PUT', `/tasks/${T5}`, L2, { title: 'Chuẩn bị slide v2', assigneeId: ids['a@taskflow.dev'], dueDate: iso(1), priority: 'MEDIUM' });
  rec('TC48', (await api('GET', '/notifications', A)).j.items.length === cnt);
  // UI notification open + read
  await p.goto(WEB + '/#/projects'); await p.reload(); await p.waitForTimeout(600);
  const lab1 = await p.getByRole('button', { name: /Notifications, \d+ unread/ }).getAttribute('aria-label');
  await p.getByRole('button', { name: /Notifications, \d+ unread/ }).click(); await p.waitForTimeout(300);
  await p.locator('.notif-item', { hasText: 'You were assigned "Chuẩn bị slide' }).first().click(); await p.waitForTimeout(800);
  rec('TC46', await p.locator('.modal').isVisible() && /Chuẩn bị slide/.test(await p.locator('.modal').innerText()));
  const lab2 = await p.getByRole('button', { name: /Notifications, \d+ unread/ }).getAttribute('aria-label');
  rec('TC47', parseInt(lab2.match(/(\d+) unread/)[1]) === parseInt(lab1.match(/(\d+) unread/)[1]) - 1, lab1 + ' -> ' + lab2);
  await p.keyboard.press('Escape'); await p.waitForTimeout(200); if (await p.locator('.modal').isVisible().catch(() => false)) await p.locator('.modal .icon-btn').first().click();
  sql('UPDATE tasks SET due_date=? WHERE id=?', iso(0), T5); await p.reload(); await p.waitForTimeout(700);
  const dt = p.locator('.task-card', { hasText: 'Chuẩn bị slide' });
  rec('TC52', await dt.evaluate((e) => e.classList.contains('task-due-today')) && /Due today/.test(await dt.innerText()));
  // stats project
  const S = (await api('POST', '/projects', L2, { name: 'Stats' })).j.id;
  x = await api('GET', `/projects/${S}/stats`, L2); rec('TC55', x.s === 200 && x.j.completion === 0 && x.j.total === 0);
  await api('POST', `/projects/${S}/members`, L2, { email: 'a@taskflow.dev' }); await api('POST', `/projects/${S}/members`, L2, { email: 'b@taskflow.dev' });
  const sA = ids['a@taskflow.dev'], sB = ids['b@taskflow.dev'];
  const s1 = (await api('POST', `/projects/${S}/tasks`, L2, { title: 's1', assigneeId: sA })).j.id;
  const s2 = (await api('POST', `/projects/${S}/tasks`, L2, { title: 's2', assigneeId: sA })).j.id;
  const s3 = (await api('POST', `/projects/${S}/tasks`, L2, { title: 's3', assigneeId: sA, dueDate: iso(2) })).j.id;
  const s4 = (await api('POST', `/projects/${S}/tasks`, L2, { title: 's4', assigneeId: sB })).j.id;
  await api('POST', `/projects/${S}/tasks`, L2, { title: 's5 unassigned' });
  await api('PATCH', `/tasks/${s1}/status`, A, { status: 'DONE' }); await api('PATCH', `/tasks/${s3}/status`, A, { status: 'IN_PROGRESS' });
  await api('DELETE', `/tasks/${(await api('GET', `/projects/${S}/tasks`, L2)).j.find((t) => t.title === 's5 unassigned').id}`, L2);
  let st = (await api('GET', `/projects/${S}/stats`, L2)).j;
  rec('TC53', st.completion === 25 && st.byStatus.DONE === 1 && st.byStatus.TODO === 2 && st.byStatus.IN_PROGRESS === 1, JSON.stringify(st.byStatus));
  await api('PATCH', `/tasks/${s2}/status`, A, { status: 'DONE' });
  st = (await api('GET', `/projects/${S}/stats`, L2)).j; rec('TC54', st.completion === 50);
  sql('UPDATE tasks SET due_date=? WHERE id=?', iso(-3), s3);
  st = (await api('GET', `/projects/${S}/stats`, L2)).j; const o = st.overdue.find((t) => t.id === s3);
  rec('TC56', !!o && o.assignee?.id === sA && o.daysOverdue === 3);
  let w = Object.fromEntries(st.workload.map((m) => [m.member.id, m]));
  rec('TC59', w[sA].open === 1 && w[sA].done === 2 && w[sB].open === 1 && w[sB].done === 0, JSON.stringify(st.workload.map((m) => [m.member.fullName, m.open, m.done])));
  // UI click overdue
  await p.getByRole('button', { name: 'Log out' }).click(); await uiLogin(p, 'leader@test.dev', 'newpass123');
  await p.getByText('Stats').first().click(); await p.waitForTimeout(500); await p.getByRole('tab', { name: 'Dashboard' }).click(); await p.waitForTimeout(600);
  await p.locator('table.data-table').first().getByRole('button', { name: 's3' }).click(); await p.waitForTimeout(400);
  rec('TC58', await p.locator('.modal').isVisible() && /s3/.test(await p.locator('.modal h2').innerText()));
  await api('PATCH', `/tasks/${s3}/status`, A, { status: 'DONE' });
  st = (await api('GET', `/projects/${S}/stats`, L2)).j; rec('TC57', !st.overdue.some((t) => t.id === s3));
  await api('PUT', `/tasks/${s4}`, L2, { title: 's4', assigneeId: sA, priority: 'MEDIUM' });
  st = (await api('GET', `/projects/${S}/stats`, L2)).j; w = Object.fromEntries(st.workload.map((m) => [m.member.id, m]));
  rec('TC60', w[sA].open === 1 && w[sB].open === 0, JSON.stringify(st.workload.map((m) => [m.member.fullName, m.open, m.done])));
  await api('POST', `/projects/${S}/tasks`, L2, { title: 'unassigned' });
  st = (await api('GET', `/projects/${S}/stats`, L2)).j; const sumAll = st.workload.reduce((a, m) => a + m.open + m.done, 0);
  rec('TC61', st.unassigned === 1 && sumAll === st.total - 1, `unassigned=${st.unassigned} sum=${sumAll} total=${st.total}`);
} catch (e) {
  console.error('\nThe test run stopped with an error:', e.message);
} finally {
  if (b) await b.close();
  stopAll();
}

// ---------- summary ----------
const ids = Object.keys(R).sort();
const pass = ids.filter((k) => R[k] === 'Pass').length;
const sprint = (from, to) => ids.filter((k) => +k.slice(2) >= from && +k.slice(2) <= to);
console.log('\n================ RESULT ================');
for (const [name, a, z] of [['Sprint 1', 1, 16], ['Sprint 2', 17, 39], ['Sprint 3', 40, 61]]) {
  const s = sprint(a, z); console.log(`${name}: ${s.filter((k) => R[k] === 'Pass').length}/${s.length} passed`);
}
console.log(`Total:    ${pass}/${ids.length} passed (expected 61)`);
const failed = ids.filter((k) => R[k] !== 'Pass');
if (failed.length) console.log('Failed:  ', failed.join(', '));
writeFileSync(path.join(ROOT, 'tests', 'results.json'), JSON.stringify({ date: new Date().toISOString(), passed: pass, total: ids.length, results: R }, null, 2));
console.log('Saved tests/results.json');
setTimeout(() => { for (const s of ['', '-wal', '-shm']) { try { rmSync(DB + s, { force: true }); } catch { /* file still in use */ } } process.exit(failed.length || ids.length < 61 ? 1 : 0); }, 800);
