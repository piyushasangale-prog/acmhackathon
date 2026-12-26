import { DEFAULT_CREDENTIALS_PATH, DEFAULT_DB_PATH, ensureSchema, ensureUserAccounts, seedDataIfMissing } from './db.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dbPath = process.env.SWASTHYALINK_DB_PATH || DEFAULT_DB_PATH;
const credentialsPath = process.env.SWASTHYALINK_CREDS_PATH || DEFAULT_CREDENTIALS_PATH;

fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new DatabaseSync(dbPath);
ensureSchema(db);
seedDataIfMissing(db);
const result = ensureUserAccounts(db, { credentialsPath, writeFile: true });

console.log('Database initialized:', dbPath);
console.log('Temporary credentials created:', result.createdTempCount);
if (result.createdTempCount > 0) {
  console.log('Temporary credentials file:', credentialsPath);
}
console.table(result.summary);
db.close();
