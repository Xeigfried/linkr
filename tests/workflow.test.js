import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import { createServer } from 'node:http';
import handler from '../api/index.js';
import app from '../server/app.js';
import { atomic, firestore, get as getRecord, put } from '../server/firestore.js';
import { readFileSync } from 'node:fs';

const password = randomBytes(22).toString('hex');
const suffix = randomBytes(5).toString('hex');
const names = ['communication', 'punctuality', 'respectfulness', 'reliability', 'overall'];
const scores = Object.fromEntries(names.map(name => [name, 5]));

test('LINKR workflows persist in Firestore and enforce account and activity boundaries', async t => {
  assert.equal(process.env.NODE_ENV, 'test', 'Run only in the disposable test namespace.');
  assert.equal(process.env.FIRESTORE_COLLECTION_PREFIX, 'test_');
  const db = firestore();
  async function clearTestData() {
    for (const collection of await db.listCollections()) {
      if (collection.id.startsWith('test_')) await db.recursiveDelete(collection);
    }
  }
  await clearTestData();
  const seedCategories = JSON.parse(readFileSync(new URL('../database/categories.json', import.meta.url)));
  for (const category of seedCategories) {
    await put('categories', category.id, category);
    await put('categoryKeys', category.slug, { id: category.id });
  }
  await put('counters', 'categories', { value: Math.max(...seedCategories.map(row => row.id)) });
  const testIp = '198.19.' + parseInt(suffix.slice(0, 2), 16) + '.' + parseInt(suffix.slice(2, 4), 16);
  app.set('trust proxy', 'loopback');
  const server = createServer(handler).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  async function request(path, code, { method = 'GET', body, client, headers = {} } = {}) {
    const reply = await fetch(base + path, {
      method, headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(client?.cookie ? { Cookie: client.cookie } : {}), 'X-Forwarded-For': testIp, ...headers },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const data = reply.status === 204 ? null : await reply.json();
    assert.equal(reply.status, code, method + ' ' + path + ' ' + (data?.error || ''));
    return { data, cookie: reply.headers.get('set-cookie')?.split(';')[0], headers: reply.headers };
  }
  const send = (path, code, method, body, client) => request(path, code, { method, body, client }).then(result => result.data);
  const get = (path, code, client) => send(path, code, 'GET', undefined, client);
  async function register(label) {
    const username = label + suffix;
    const email = username + '@example.invalid';
    const row = await send('/auth/register', 201, 'POST', { name: 'Test ' + label, username, email, birth: '1998-05-06', password, confirm: password, consent: true });
    const client = { id: row.id, email };
    return client;
  }
  async function login(client) {
    const result = await request('/auth/login', 200, { method: 'POST', body: { email: client.email, password } });
    assert.match(result.headers.get('set-cookie'), /HttpOnly/i);
    assert.match(result.headers.get('set-cookie'), /SameSite=Lax/i);
    client.cookie = result.cookie;
  }
  let admin, host, guest, contender, stranger, categories, activity, winner, winnerRequest, msg, review;
  const fixture = target => ({ title: 'Test ' + target + ' ' + suffix, category_id: categories.find(item => item.slug === 'sports').id,
    subcategory: 'Basketball', description: 'Fictional testing activity for the LINKR API.', mode: 'in-person',
    location: 'Quezon City', meeting: 'Fictional private meeting point', capacity: 1, fee: 20, skill: 'beginner',
    starts_at: new Date(Date.now() + 86400000).toISOString() });
  try {
    await t.test('registration, invalid login, sessions, protected routes and origin policy', async () => {
      assert.equal((await get('/health', 200)).database, 'connected');
      assert.equal((await get('/index?__linkr_route=health', 200)).database, 'connected');
      assert.equal(await get('/auth/me', 200), null);
      await get('/admin/stats', 401);
      await send('/auth/register', 400, 'POST', { email: 'invalid' });
      await request('/auth/logout', 403, { method: 'POST', headers: { Origin: 'https://unrelated.example' } });
      admin = await register('admin'); host = await register('host'); guest = await register('guest');
      contender = await register('contender'); stranger = await register('stranger');
      await atomic(async context => {
        const row = await getRecord('users', admin.id, context);
        await put('users', admin.id, { ...row, role: 'admin', verification: 'verified' }, context);
      });
      await send('/auth/login', 401, 'POST', { email: host.email, password: 'incorrect' });
      for (const client of [admin, host, guest, contender, stranger]) await login(client);
      assert.equal((await get('/auth/me', 200, { cookie: host.cookie })).id, host.id);
      assert.equal((await get('/verification/status', 200, admin)).status, 'verified');
      await get('/admin/stats', 403, host);
    });
    await t.test('demo verification, rejection and profile privacy', async () => {
      categories = await get('/categories', 200);
      await send('/activities', 403, 'POST', fixture('blocked'), host);
      const queue = [];
      for (const client of [host, guest, contender, stranger]) queue.push(await send('/verification', 201, 'POST', { confirm: true }, client));
      await send('/verification', 409, 'POST', { confirm: true }, host);
      assert.equal((await get('/verification/status', 200, host)).status, 'pending');
      assert.ok((await get('/admin/verifications', 200, admin)).some(row => row.id === queue[0].id));
      await send('/admin/verifications/' + queue[0].id, 403, 'PATCH', { status: 'verified' }, host);
      for (const [index, item] of queue.entries()) await send('/admin/verifications/' + item.id, 204, 'PATCH',
        { status: index === 3 ? 'rejected' : 'verified', note: 'Fictional test review' }, admin);
      assert.equal((await get('/auth/me', 200, host)).verification, 'verified');
      assert.equal((await get('/verification/status', 200, host)).status, 'verified');
      assert.equal((await get('/verification/status', 200, stranger)).status, 'rejected');
      await send('/users/me', 204, 'PATCH', { bio: 'Private test biography', is_public: false }, host);
      const publicHost = await get('/users/' + host.id, 200);
      assert.equal(Object.hasOwn(publicHost, 'email'), false);
      assert.equal(Object.hasOwn(publicHost, 'bio'), false);
      await send('/users/' + host.id, 404, 'PATCH', { name: 'Unrelated member' }, guest);
    });
    await t.test('sample review previews are owner-only and cannot inflate real reputation', async () => {
      const sampleAuthor = await getRecord('users', stranger.id);
      await put('users', stranger.id, { ...sampleAuthor, is_demo: true });
      await put('profilePreviews', host.id, { reviews: [{ author_id: stranger.id, overall: 5, body: 'Sample preview only.' }] });
      const own = await get('/users/' + host.id, 200, host);
      assert.equal(own.review_preview.length, 1);
      assert.equal(own.review_count, 0);
      assert.equal(own.rating, null);
      assert.equal((await get('/users/' + host.id, 200)).review_preview, undefined);
      assert.equal((await get('/users/' + host.id, 200, guest)).review_preview, undefined);
      await send('/users/me', 204, 'PATCH', { is_public: true, review_preview: [{ overall: 5 }], rating_count: 4 }, host);
      assert.equal((await get('/users/' + host.id, 200)).review_preview, undefined);
      assert.equal((await get('/users/' + host.id, 200, guest)).review_preview, undefined);
      assert.equal((await get('/users/' + host.id, 200, host)).review_count, 0);
      await put('users', stranger.id, sampleAuthor);
      assert.deepEqual((await get('/users/' + host.id, 200, host)).review_preview, undefined);
    });
    await t.test('activity validation, discovery, filters, editing, saving and cancellation', async () => {
      await send('/activities', 400, 'POST', { ...fixture('invalid'), capacity: 0 }, host);
      activity = await send('/activities', 201, 'POST', fixture('basketball'), host);
      const route = '/activities/' + activity.id;
      const search = '/activities?' + new URLSearchParams({ q: suffix, category: 'sports', location: 'Quezon', budget: '20', skill: 'beginner', mode: 'in-person', available: 'true' });
      assert.equal((await get(search, 200)).items[0].id, activity.id);
      assert.equal((await get(search.replace('budget=20', 'budget=19'), 200)).items.length, 0);
      assert.equal(Object.hasOwn(await get(route, 200), 'meeting'), false);
      await send(route, 403, 'PATCH', { fee: 30 }, guest);
      await send(route, 204, 'PATCH', { fee: 25 }, host);
      assert.equal((await get(route, 200)).fee, 25);
      await send('/saved-activities', 201, 'POST', { activity_id: activity.id }, guest);
      assert.equal((await get('/saved-activities', 200, guest))[0].id, activity.id);
      await send('/saved-activities/' + activity.id, 204, 'DELETE', undefined, guest);
      assert.equal((await get('/saved-activities', 200, guest)).length, 0);
      for (const [slug, subcategory] of [['gaming','Valorant'],['sports','Chess'],['travel','Hiking companion'],['social','Coffee buddy'],['academics','Group study']]) {
        const category = categories.find(item => item.slug === slug);
        const record = await send('/activities', 201, 'POST', { ...fixture(subcategory), subcategory, category_id: category.id }, host);
        assert.equal((await get('/activities/' + record.id, 200)).subcategory, subcategory);
        await send('/activities/' + record.id, 204, 'DELETE', undefined, host);
        assert.equal((await get('/activities/' + record.id, 200)).status, 'cancelled');
      }
    });
    await t.test('joining, unauthorized requests, competing approvals and private data', async () => {
      const route = '/activities/' + activity.id;
      await send(route + '/join', 403, 'POST', {}, stranger);
      const [a, b] = await Promise.all([guest, contender].map(client => send(route + '/join', 201, 'POST', { introduction: 'Fictional introduction' }, client)));
      await send(route + '/join', 409, 'POST', {}, guest);
      await get(route + '/requests', 403, guest);
      await send('/join-requests/' + a.id, 400, 'PATCH', { status: 'accepted' }, guest);
      await get('/conversations/' + activity.id + '/messages', 403, guest);
      const attempts = await Promise.all([a, b].map(async row => {
        const response = await fetch(base + '/join-requests/' + row.id, { method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: host.cookie }, body: JSON.stringify({ status: 'accepted' }) });
        return response.status;
      }));
      assert.deepEqual([...attempts].sort(), [204, 409]);
      const guestAccepted = attempts[0] === 204;
      winner = guestAccepted ? guest : contender;
      winnerRequest = guestAccepted ? a : b;
      await send('/join-requests/' + (guestAccepted ? b.id : a.id), 204, 'PATCH', { status: 'declined' }, host);
      const detail = await get(route, 200, winner);
      assert.equal(detail.slots, 0);
      assert.equal(detail.participants[0].id, winner.id);
      assert.equal(detail.meeting, fixture('').meeting);
      assert.equal(Object.hasOwn(await get(route, 200, guestAccepted ? contender : guest), 'meeting'), false);
      assert.equal((await get('/my-requests', 200, winner))[0].status, 'accepted');
      assert.ok((await get('/my-activities', 200, host)).some(item => item.id === activity.id));
    });
    await t.test('group chat, notifications, completion, reviews, attendance, blocking and reports', async () => {
      const conversation = '/conversations/' + activity.id + '/messages';
      msg = await send(conversation, 201, 'POST', { body: 'See you on the court.' }, winner);
      assert.equal((await get(conversation, 200, host))[0].body, 'See you on the court.');
      const guestChat = (await get('/conversations', 200, winner))[0];
      assert.equal(guestChat.id, activity.id);
      assert.equal(guestChat.unread, 0);
      assert.equal((await get('/conversations', 200, host))[0].unread, 1);
      await send('/conversations/' + activity.id + '/read', 204, 'PATCH', { message_id: msg.id }, host);
      assert.equal((await get('/conversations', 200, host))[0].unread, 0);
      await send('/notification-preferences', 204, 'PATCH', { messages: false, reminders: true }, host);
      assert.equal((await get('/notification-preferences', 200, host)).messages, 0);
      await send(conversation, 201, 'POST', { body: 'Second fictional message.' }, winner);
      const notification = (await get('/notifications', 200, host)).find(row => row.href === '/messages/' + activity.id);
      assert.ok(notification);
      assert.equal((await get('/notifications', 200, host)).filter(row => row.href === '/messages/' + activity.id).length, 1);
      const route = '/activities/' + activity.id;
      await send(route, 204, 'PATCH', { starts_at: new Date(Date.now() + 3600000).toISOString() }, host);
      await send('/notifications/sync', 204, 'POST', undefined, winner);
      await send('/notifications/sync', 204, 'POST', undefined, winner);
      assert.equal((await get('/notifications', 200, winner)).filter(row => row.body.includes('within 24 hours')).length, 1);
      await send('/notifications/' + notification.id, 404, 'PATCH', {}, winner);
      await send('/notifications/' + notification.id, 204, 'PATCH', {}, host);
      const body = { activity_id: activity.id, subject_id: winner.id, body: 'Great communication.', scores };
      await send('/reviews', 409, 'POST', body, host);
      await send('/activities/' + activity.id, 409, 'PATCH', { status: 'completed' }, host);
      // Move the scratch fixture into the past so the same completion rule is tested without waiting a day.
      await atomic(async context => {
        const row = await getRecord('activities', activity.id, context);
        await put('activities', activity.id, { ...row, starts_at: new Date(Date.now() - 7200000) }, context);
      });
      await send('/activities/' + activity.id, 204, 'PATCH', { status: 'completed' }, host);
      await send('/join-requests/' + winnerRequest.id, 204, 'PATCH', { attended: true }, host);
      await send('/reviews', 403, 'POST', body, stranger);
      review = await send('/reviews', 201, 'POST', body, host);
      await send('/reviews', 409, 'POST', body, host);
      assert.equal((await get('/users/' + winner.id + '/reviews', 200))[0].overall, 5);
      await send('/reviews/' + review.id, 404, 'PATCH', body, winner);
      await send('/reviews/' + review.id, 204, 'PATCH', { ...body, body: 'A very friendly group.' }, host);
      await send('/users/' + winner.id + '/block', 204, 'POST', undefined, host);
      assert.equal((await get(conversation, 200, host)).length, 0);
      await send('/users/' + winner.id + '/block', 204, 'DELETE', undefined, host);
      assert.equal((await get(conversation, 200, host))[0].id, msg.id);
      const report = await send('/reports', 201, 'POST', { kind: 'review', target_id: review.id, reason: 'Fictional moderation test.' }, winner);
      await send('/admin/reports/' + report.id, 204, 'PATCH', { status: 'resolved', note: 'Checked fictional evidence.' }, admin);
      await send('/reviews/' + review.id, 204, 'DELETE', undefined, host);
      assert.equal((await get('/users/' + winner.id + '/reviews', 200)).length, 0);
      assert.ok((await get('/admin/audit', 200, admin)).some(row => row.action === 'report.resolved' && row.target_id === report.id));
      const category = await send('/admin/categories', 201, 'POST',
        { slug: 'community-' + suffix, name: 'Fictional events', subcategories: ['Special meetup'], fields: ['Venue notes'] }, admin);
      await send('/admin/categories/' + category.id, 204, 'PATCH', { name: 'Updated fictional events' }, admin);
      const listing = await send('/activities', 201, 'POST', { ...fixture('moderation'), category_id: category.id, subcategory: 'Special meetup' }, host);
      assert.equal((await get('/activities/' + listing.id, 200)).category, 'Updated fictional events');
      const listingReport = await send('/reports', 201, 'POST', { kind: 'activity', target_id: listing.id, reason: 'Fictional cancellation test.' }, winner);
      await send('/admin/reports/' + listingReport.id, 204, 'PATCH', { status: 'resolved', note: 'Cancel the fictional activity.', remove: true }, admin);
      assert.equal((await get('/activities/' + listing.id, 200)).status, 'cancelled');
      await send('/auth/logout', 204, 'POST', undefined, winner);
      assert.equal(await get('/auth/me', 200, winner), null);
      await send('/users/me', 403, 'DELETE', { confirm: 'DELETE', password: 'incorrect' }, stranger);
      await send('/users/me', 204, 'DELETE', { confirm: 'DELETE', password }, stranger);
      await get('/users/' + stranger.id, 404);
      await send('/auth/login', 401, 'POST', { email: stranger.email, password });
    });
    await t.test('community discovery, private support, member preferences and moderator tools', async () => {
      await login(guest);
      const members = await get('/community?limit=2', 200);
      assert.ok(members.items.length <= 2);
      assert.ok(members.items.every(member => !('email' in member) && !('birth' in member)));
      await get('/community?limit=99', 400);
      await send('/users/me', 204, 'PATCH', { preferences: 'Small groups and quiet venues', gaming: 'PC, casual co-op', role: 'admin', is_demo: true }, host);
      const profile = await get('/users/' + host.id, 200, host);
      assert.equal(profile.preferences, 'Small groups and quiet venues');
      assert.equal(profile.is_demo, false);
      assert.equal((await get('/auth/me', 200, host)).role, 'member');
      await get('/support-requests', 401);
      await send('/support-requests', 400, 'POST', { topic: 'Account', body: 'short' }, host);
      const receipt = await send('/support-requests', 201, 'POST', { topic: 'Account', body: 'Fictional private support question for QA.' }, host);
      assert.ok((await get('/support-requests', 200, host)).some(row => row.id === receipt.id));
      assert.ok(!(await get('/support-requests', 200, guest)).some(row => row.id === receipt.id));
      await get('/admin/support', 403, host);
      await send('/admin/support/' + receipt.id, 403, 'PATCH', { status: 'resolved', reply: 'Unauthorized reply.' }, host);
      assert.ok((await get('/admin/support', 200, admin)).some(row => row.id === receipt.id));
      await send('/admin/support/' + receipt.id, 204, 'PATCH', { status: 'resolved', reply: 'Private QA reply from the moderator.' }, admin);
      assert.equal((await get('/support-requests', 200, host))[0].reply, 'Private QA reply from the moderator.');
      assert.ok((await get('/notifications', 200, host)).some(row => row.href === '/support'));
      const supportNotification = (await get('/notifications', 200, host)).find(row => row.href === '/support');
      await send('/notifications', 404, 'PATCH', { ids: [supportNotification.id] }, guest);
      await send('/notifications', 204, 'PATCH', { ids: [supportNotification.id] }, host);
      assert.equal((await get('/notifications', 200, host)).find(row => row.id === supportNotification.id).is_read, 1);
      const removable = await send('/activities', 201, 'POST', fixture('participant removal'), host);
      const request = await send('/activities/' + removable.id + '/join', 201, 'POST', { introduction: 'Fictional new participation request.' }, guest);
      await send('/join-requests/' + request.id, 204, 'PATCH', { status: 'accepted' }, host);
      await send('/join-requests/' + request.id, 204, 'PATCH', { status: 'declined' }, host);
      assert.equal((await get('/activities/' + removable.id, 200)).slots, 1);
      await get('/conversations/' + removable.id + '/messages', 403, guest);
      await get('/admin/activities', 403, host);
      assert.ok((await get('/admin/activities', 200, admin)).some(row => row.id === removable.id));
      await send('/admin/activities/' + removable.id, 204, 'PATCH', { note: 'Cancel an isolated QA fixture.' }, admin);
      assert.equal((await get('/activities/' + removable.id, 200)).status, 'cancelled');
      const completed = await send('/activities', 201, 'POST', fixture('review moderation'), host);
      const acceptedGuest = await send('/activities/' + completed.id + '/join', 201, 'POST', {}, guest);
      await send('/join-requests/' + acceptedGuest.id, 204, 'PATCH', { status: 'accepted' }, host);
      await atomic(async context => { const row = await getRecord('activities', completed.id, context); await put('activities', completed.id, { ...row, starts_at: new Date(Date.now() - 7200000) }, context); });
      await send('/activities/' + completed.id, 204, 'PATCH', { status: 'completed' }, host);
      const moderated = await send('/reviews', 201, 'POST', { activity_id: completed.id, subject_id: guest.id, body: 'A fictional review for moderation.', scores }, host);
      assert.equal((await get('/users/' + guest.id, 200)).review_count, 1);
      assert.equal((await get('/users/' + guest.id, 200)).rating_distribution['5'], 1);
      await get('/admin/reviews', 403, host);
      assert.ok((await get('/admin/reviews', 200, admin)).some(row => row.id === moderated.id));
      await send('/admin/reviews/' + moderated.id, 204, 'PATCH', { remove: true, note: 'Isolated QA moderation decision.' }, admin);
      assert.equal((await get('/users/' + guest.id, 200)).review_count, 0);
      assert.equal((await get('/users/' + guest.id, 200)).rating, null);
    });
  } finally {
    server.close();
    await clearTestData();
    await firestore().terminate();
  }
});
