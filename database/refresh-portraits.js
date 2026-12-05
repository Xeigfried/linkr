import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { firestore, list } from '../server/firestore.js';
import { profiles } from './community-content.js';

// This migration changes only the owned demo accounts' avatar field.
const hashes = new Set();
for (const profile of profiles) {
  const bytes = readFileSync(new URL('../public' + profile.avatar, import.meta.url));
  const hash = createHash('sha256').update(bytes).digest('hex');
  if (hashes.has(hash)) throw new Error('Duplicate portrait asset');
  hashes.add(hash);
}
if (process.argv.includes('--assets-only')) {
  console.log('Validated 48 distinct locally hosted portrait assets.');
} else {
  const prefix = process.env.FIRESTORE_COLLECTION_PREFIX || '';
  if (!prefix && process.argv.includes('--apply') && !process.argv.includes('--production')) throw new Error('Production updates require --production.');
  const db = firestore();
  const users = await list('users');
  const rows = profiles.map((profile, index) => {
    const user = users.find(user => user.username === profile.username);
    if (!user?.is_demo || !user.login_disabled || !user.seed_key?.startsWith('community-2026-v2/')) throw new Error('Expected owned demo account was not found.');
    return { id: user.id, username: profile.username, before: '/media/member-' + (index + 1) + '.svg', after: profile.avatar };
  });
  let updated = 0;
  if (process.argv.includes('--apply')) {
    await db.runTransaction(async transaction => {
      const refs = rows.map(row => db.collection(prefix + 'users').doc(String(row.id)));
      const snapshots = await transaction.getAll(...refs);
      updated = 0;
      for (const [index, snapshot] of snapshots.entries()) {
        const row = rows[index], user = snapshot.data();
        if (!user?.is_demo || !user.login_disabled || user.username !== row.username || !user.seed_key?.startsWith('community-2026-v2/') || ![row.before, row.after].includes(user.avatar)) throw new Error('Refusing to overwrite an unexpected profile.');
      }
      for (const [index, snapshot] of snapshots.entries()) {
        if (snapshot.data().avatar !== rows[index].after) {
          transaction.update(refs[index], { avatar: rows[index].after });
          updated++;
        }
      }
    });
  }
  console.log(JSON.stringify({ prefix, matched: rows.length, updated, dryRun: !process.argv.includes('--apply'), realAccountsChanged: 0 }));
  await db.terminate();
}
