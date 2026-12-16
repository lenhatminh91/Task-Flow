// npm run reset-db  → deletes the database file; demo accounts are recreated on next start.
import { rmSync } from 'node:fs';
import { config } from './config.js';

for (const suffix of ['', '-wal', '-shm']) rmSync(config.dbFile + suffix, { force: true });
console.log(`Deleted ${config.dbFile}. Start the server again to recreate it.`);
