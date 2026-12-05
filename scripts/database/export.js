import { writeFileSync } from 'node:fs';
import { firestore } from '../../server/firestore.js';

const destination = process.argv[2];
if (!destination) throw new Error('Provide a private export destination outside the repository.');
const prefix = process.env.FIRESTORE_COLLECTION_PREFIX || '';
const db = firestore();
const documents = [];
function encode(value) {
  if (value?.toDate) return { __linkr_timestamp: value.toDate().toISOString() };
  if (Array.isArray(value)) return value.map(encode);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, encode(item)]));
  return value;
}
for (const collection of await db.listCollections()) {
  if (prefix && !collection.id.startsWith(prefix)) continue;
  if (!prefix && /^(preview_|test_|_)/.test(collection.id)) continue;
  for (const document of (await collection.get()).docs) documents.push({ collection: collection.id.slice(prefix.length), key: document.id, data: encode(document.data()) });
}
writeFileSync(destination, JSON.stringify({ project: process.env.FIREBASE_PROJECT_ID, exported_at: new Date().toISOString(), documents }, null, 2), { flag: 'wx', mode: 0o600 });
console.log('Exported ' + documents.length + ' documents. Keep this account-data backup private.');
await db.terminate();
