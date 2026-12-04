import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

let database;
export function firestore() {
  if (!database) {
    const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;
    const app = getApps()[0] || initializeApp({
      credential: serviceAccount ? cert(JSON.parse(serviceAccount)) : applicationDefault(),
      projectId: process.env.FIREBASE_PROJECT_ID
    });
    database = getFirestore(app, process.env.FIRESTORE_DATABASE_ID || '(default)');
  }
  return database;
}

function collection(name) {
  return firestore().collection((process.env.FIRESTORE_COLLECTION_PREFIX || '') + name);
}

function decode(value) {
  if (value instanceof Timestamp) return value.toDate();
  if (Array.isArray(value)) return value.map(decode);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, decode(item)]));
  return value;
}

function record(snapshot) {
  if (!snapshot.exists) return null;
  const data = decode(snapshot.data());
  Object.defineProperty(data, '_key', { value: snapshot.id, enumerable: false });
  return data;
}

export async function get(name, key, context) {
  const reference = collection(name).doc(String(key));
  if (context?.writes.has(reference.path)) return context.writes.get(reference.path).data;
  return record(await (context ? context.transaction.get(reference) : reference.get()));
}

export async function getMany(name, keys) {
  const unique = [...new Set(keys.map(String))];
  if (!unique.length) return new Map();
  const snapshots = await firestore().getAll(...unique.map(key => collection(name).doc(key)));
  return new Map(snapshots.map(snapshot => [snapshot.id, record(snapshot)]));
}

export async function list(name, options = {}, context) {
  let request = collection(name);
  for (const condition of options.where || []) request = request.where(...condition);
  for (const order of options.order || []) request = request.orderBy(...order);
  if (options.after) request = request.startAfter(...options.after);
  if (options.limit) request = request.limit(options.limit);
  const snapshot = await (context ? context.transaction.get(request) : request.get());
  return snapshot.docs.map(record);
}

export async function put(name, key, data, context) {
  const reference = collection(name).doc(String(key));
  if (context) context.writes.set(reference.path, { reference, data });
  else await reference.set(data);
}

export async function remove(name, key, context) {
  const reference = collection(name).doc(String(key));
  if (context) context.writes.set(reference.path, { reference, data: null });
  else await reference.delete();
}

// Queue writes until all transaction reads have completed. This also provides
// read-your-writes behavior for numeric ID allocation and repeated updates.
export function atomic(work) {
  return firestore().runTransaction(async transaction => {
    const context = { transaction, writes: new Map() };
    const result = await work(context);
    for (const { reference, data } of context.writes.values()) {
      if (data === null) transaction.delete(reference);
      else transaction.set(reference, data);
    }
    return result;
  });
}

export async function insert(name, data, context) {
  if (!context) return atomic(unit => insert(name, data, unit));
  const counter = await get('counters', name, context);
  const id = (counter?.value || 0) + 1;
  if (!Number.isSafeInteger(id) || id > 4294967295) throw new Error('Record identifier range exhausted');
  await put('counters', name, { value: id }, context);
  const created = { ...data, id, created_at: data.created_at || new Date() };
  await put(name, id, created, context);
  return created;
}

export async function count(name, where = []) {
  let request = collection(name);
  for (const condition of where) request = request.where(...condition);
  return (await request.count().get()).data().count;
}

export async function removeWhere(name, field, value, context) {
  for (const row of await list(name, { where: [[field, '==', value]] }, context)) await remove(name, row._key, context);
}
