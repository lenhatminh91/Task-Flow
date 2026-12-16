// Starts the backend (port 3000) and the frontend (port 5173) together.
// Usage: npm install, then npm run dev. Press Ctrl+C to stop both.
import { spawn } from 'node:child_process';

const apps = [
  { name: 'backend ', dir: 'taskflow-backend', args: ['run', 'dev'] },
  { name: 'frontend', dir: 'taskflow-frontend', args: ['run', 'dev', '--', '--host'] },
];

const children = apps.map(({ name, dir, args }) => {
  const child = spawn('npm', args, { cwd: dir, shell: true });
  const prefix = (data) =>
    data.toString().split('\n').filter(Boolean).forEach((line) => console.log(`[${name}] ${line}`));
  child.stdout.on('data', prefix);
  child.stderr.on('data', prefix);
  child.on('exit', (code) => console.log(`[${name}] stopped (code ${code})`));
  return child;
});

const stop = () => {
  children.forEach((c) => c.kill());
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
