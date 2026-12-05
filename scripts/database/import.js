import { readFileSync } from 'node:fs';
import { firestore } from '../../server/firestore.js';

const source = process.argv[2];
if (!source || process.argv[3] !== '--confirm-target') throw new Error('Supply an export and --confirm-target after checking the target project and collection prefix.');
const { documents } = JSON.parse(readFileSync(source, 'utf8'));
if (!Array.isArray(documents)) throw new Error('Invalid LINKR document export.');
const prefix = process.env.FIRESTORE_COLLECTION_PREFIX || '';
const seen = new Set();
function decode(value) {
  if (value?.__linkr_timestamp) return new Date(value.__linkr_timestamp);
  if (Array.isArray(value)) return value.map(decode);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, decode(item)]));
  return value;
}
for (const document of documents) {
  if (!/^[A-Za-z][A-Za-z0-9]*$/.test(document.collection) || typeof document.key !== 'string' || !document.key || document.key.includes('/')) throw new Error('Invalid document path.');
  const path = document.collection + '/' + document.key;
  if (seen.has(path)) throw new Error('Duplicate document path in export.');
  seen.add(path);
}
const db = firestore();
for (let offset = 0; offset < documents.length; offset += 400) {
  const batch = db.batch();
  for (const document of documents.slice(offset, offset + 400)) batch.set(db.collection(prefix + document.collection).doc(document.key), decode(document.data));
  await batch.commit();
}
console.log('Imported ' + documents.length + ' documents using stable document identifiers.');
await db.terminate();
