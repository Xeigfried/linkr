import { assignPrimaryAdministrator } from '../../server/admin-access.js';
import { firestore } from '../../server/firestore.js';

const email = process.argv.find(value => value.startsWith('--email='))?.slice(8);
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Supply the registered owner email with --email=.');
if (!process.argv.includes('--apply')) throw new Error('This privileged backend command requires --apply.');
if (!process.env.FIRESTORE_COLLECTION_PREFIX && !process.argv.includes('--production')) throw new Error('Live ownership assignment requires --production.');
try {
  console.log(JSON.stringify(await assignPrimaryAdministrator(email)));
} finally {
  await firestore().terminate();
}
