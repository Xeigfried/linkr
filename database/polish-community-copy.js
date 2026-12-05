import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { atomic, firestore, get, list, put } from '../server/firestore.js';
import { searchGrams } from '../server/activities.js';

// Copy-only migration. Keep provenance, disabled sample logins and relationships.
function natural(text) {
  return text
    .replace(/^Fictional LINKR demonstration profile\. Stock photograph used for illustration\.\s*/, '')
    .replace(/^Fictional demonstration activity\.\s*/, '')
    .replace('Fictional completed activity demonstrating attendance and member reviews.', 'A completed group activity with time to connect and share feedback.')
    .replace(/ · completed example$/, '')
    .replace('No bookings promised in my example trips.', 'I like discussing the route and costs before committing to a trip.')
    .replace('A fictional example of a clearly platonic plus-one plan.', 'A clearly platonic plus-one plan.')
    .replace('A fictional day-trip plan', 'A relaxed day-trip plan')
    .replace('An example road trip', 'A relaxed road trip')
    .replace('An illustrative beach itinerary', 'A beach itinerary')
    .replace('This fictional itinerary includes', 'This itinerary includes')
    .replace('this example includes no payment or reservation', 'no payment or reservation is included')
    .replace('Fictional group room; no live meeting link is supplied.', 'Group room details can be confirmed in the chat.')
    .replace(/^Fictional meeting point in (.+)\. No venue is reserved\.$/, 'Confirm the meeting point in $1 with the group. No venue is reserved.')
    .replace('Illustrative community data. Registered members should arrange real plans through their own activity.', 'Confirm the route, timing and any venue requirements with the group before leaving.')
    .replace('Fictional participation record for this shared-interest activity.', 'I would enjoy joining this plan and meeting others with the same interests.')
    .replace('Hi everyone! This fictional example shows how a group coordinates its plan.', 'Hi everyone! Looking forward to the plan. What should we bring?')
    .replace('Fictional community account. No identity document was collected or validated.', 'Community access approved. No identity document was collected or validated.');
}

const prefix = process.env.FIRESTORE_COLLECTION_PREFIX || '';
if (!prefix && process.argv.includes('--apply') && !process.argv.includes('--production')) throw new Error('Production changes require --production.');
const data = Object.fromEntries(await Promise.all(['users', 'activities', 'reviews', 'messages', 'activityPrivate', 'participationRequests', 'verifications'].map(async name => [name, await list(name)])));
const sampleUsers = new Set(data.users.filter(row => row.is_demo || row.bio?.startsWith('Fictional LINKR demonstration profile.')).map(row => row.id));
const sampleActivities = new Set(data.activities.filter(row => row.is_demo || sampleUsers.has(row.host_id)).map(row => row.id));
const changes = [];
for (const [collection, rows] of Object.entries(data)) for (const row of rows) {
  const owned = collection === 'users' ? sampleUsers.has(row.id)
    : collection === 'activities' ? sampleActivities.has(row.id)
    : collection === 'activityPrivate' ? sampleActivities.has(Number(row._key))
    : row.is_demo || row.seed_key?.startsWith('community-2026-v2/') || sampleUsers.has(row.user_id) || (collection === 'reviews' && sampleUsers.has(row.author_id));
  if (!owned) continue;
  const before = {}, after = {};
  for (const field of ['bio', 'title', 'description', 'rules', 'meeting', 'instructions', 'introduction', 'body', 'note']) {
    if (typeof row[field] !== 'string') continue;
    const value = natural(row[field]);
    if (value !== row[field]) { before[field] = row[field]; after[field] = value; }
  }
  if (collection === 'users' && !row.is_demo) { before.is_demo = row.is_demo ?? null; after.is_demo = true; }
  if (collection === 'activities' && row.extra) {
    const extra = Object.fromEntries(Object.entries(row.extra).map(([key, value]) => [key, typeof value === 'string' ? natural(value) : value]));
    if (JSON.stringify(extra) !== JSON.stringify(row.extra)) { before.extra = row.extra; after.extra = extra; }
  }
  if (Object.keys(after).length) changes.push({ collection, key: row._key, before, after });
}
const summary = { prefix, dryRun: !process.argv.includes('--apply'), records: changes.length, byCollection: Object.fromEntries(Object.keys(data).map(name => [name, changes.filter(row => row.collection === name).length])), accountsDeleted: 0, activitiesDeleted: 0, reviewsDeleted: 0 };
if (process.argv.includes('--apply') && changes.length) {
  const backup = process.argv.find(value => value.startsWith('--backup='))?.slice(9);
  if (!backup) throw new Error('Supply a private --backup= path before changing stored copy.');
  const destination = resolve(backup);
  mkdirSync(resolve(destination, '..'), { recursive: true });
  writeFileSync(destination, JSON.stringify({ checkedAt: new Date(), prefix, changes }, null, 2), { flag: 'wx' });
  for (let offset = 0; offset < changes.length; offset += 30) await atomic(async context => {
    const group = changes.slice(offset, offset + 30);
    const currentRows = await Promise.all(group.map(change => get(change.collection, change.key, context)));
    for (const [index, change] of group.entries()) {
      const current = currentRows[index];
      if (!current) throw new Error('Record disappeared during copy migration.');
      for (const [field, value] of Object.entries(change.before)) if (JSON.stringify(current[field] ?? null) !== JSON.stringify(value)) throw new Error('Record changed during copy migration.');
      const updated = { ...current, ...change.after };
      if (change.collection === 'activities' && (change.after.title || change.after.description)) updated.search_grams = searchGrams(updated);
      await put(change.collection, change.key, updated, context);
    }
  });
}
console.log(JSON.stringify(summary));
await firestore().terminate();
