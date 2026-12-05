import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import app from '../server/app.js';
import { atomic, firestore, get, put } from '../server/firestore.js';
import { assignPrimaryAdministrator } from '../server/admin-access.js';

test('owner administration enforces role boundaries, reauthentication and notifications', async t => {
  assert.equal(process.env.NODE_ENV, 'test');
  assert.equal(process.env.FIRESTORE_COLLECTION_PREFIX, 'test_');
  const db = firestore();
  const clear = async () => {
    assert.equal(process.env.FIRESTORE_COLLECTION_PREFIX, 'test_');
    for (const collection of await db.listCollections()) if (collection.id.startsWith('test_')) await db.recursiveDelete(collection);
  };
  await clear();
  const server = createServer(app).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  const password = randomBytes(20).toString('hex'), suffix = randomBytes(5).toString('hex');
  async function request(path, expected, client, method = 'GET', body) {
    const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(client?.cookie ? { Cookie: client.cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = response.status === 204 ? null : await response.json();
    assert.equal(response.status, expected, method + ' ' + path + ': ' + (data?.error || ''));
    return { data, cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }
  const call = async (...args) => (await request(...args)).data;
  async function register(label) {
    const email = label + suffix + '@example.invalid';
    const result = await call('/auth/register', 201, null, 'POST', { name: 'QA ' + label, username: label + suffix, email, birth: '1998-01-01', password, confirm: password, consent: true, role: 'admin', is_owner: true, verification: 'verified' });
    return { id: result.id, email };
  }
  async function login(client) { client.cookie = (await request('/auth/login', 200, null, 'POST', { email: client.email, password })).cookie; }
  const access = (role = 'admin', currentPassword = password) => ({ role, currentPassword, note: 'Disposable test administrator decision.' });
  try {
    const owner = await register('owner'), delegate = await register('delegate'), member = await register('member');
    await login(owner); await login(delegate); await login(member);
    await t.test('registration cannot inject privileges; owner bootstrap is singular and revokes sessions', async () => {
      assert.equal((await call('/auth/me', 200, owner)).role, 'member');
      assert.equal((await call('/auth/me', 200, owner)).is_owner, undefined);
      const usernameLogin = await request('/auth/login', 200, null, 'POST', { email: owner.email.split('@')[0].toUpperCase(), password });
      assert.ok(usernameLogin.cookie);
      assert.equal((await assignPrimaryAdministrator(owner.email)).changed, true);
      assert.equal((await assignPrimaryAdministrator(owner.email)).changed, false);
      await assert.rejects(assignPrimaryAdministrator(delegate.email), { status: 409 });
      assert.equal(await call('/auth/me', 200, owner), null);
      await login(owner);
      const me = await call('/auth/me', 200, owner);
      assert.equal(me.role, 'admin'); assert.equal(me.is_owner, true);
    });
    await t.test('all administrator endpoints reject unauthenticated and ordinary accounts', async () => {
      for (const route of ['users', 'verifications', 'reports', 'activities', 'reviews', 'support', 'audit', 'stats', 'administrators']) {
        await call('/admin/' + route, 401);
        await call('/admin/' + route, 403, member);
        await call('/admin/' + route, 200, owner);
      }
      await call('/admin/administrators/' + delegate.id, 403, member, 'PATCH', access());
      await call('/users/me', 204, member, 'PATCH', { role: 'admin', is_owner: true, verification: 'verified' });
      const me = await call('/auth/me', 200, member);
      assert.equal(me.role, 'member'); assert.equal(me.is_owner, undefined); assert.equal(me.verification, 'unverified');
    });
    await t.test('granting and revoking administrator access requires owner password and ends old sessions', async () => {
      await call('/admin/administrators/' + delegate.id, 403, owner, 'PATCH', access('admin', 'incorrect'));
      await call('/admin/administrators/' + owner.id, 403, owner, 'PATCH', access('member'));
      await call('/admin/administrators/' + delegate.id, 400, owner, 'PATCH', { role: 'owner', currentPassword: password, note: 'Not an allowed role.' });
      await call('/admin/administrators/' + delegate.id, 204, owner, 'PATCH', access());
      assert.equal(await call('/auth/me', 200, delegate), null);
      await login(delegate);
      assert.equal((await call('/auth/me', 200, delegate)).role, 'admin');
      assert.ok((await call('/notifications', 200, delegate)).some(row => row.body?.includes('Administrator access granted') || row.message?.includes('Administrator access granted') || row.text?.includes('Administrator access granted')));
      await call('/admin/stats', 200, delegate);
      await call('/admin/administrators', 403, delegate);
      await call('/admin/administrators/' + member.id, 403, delegate, 'PATCH', access());
      await call('/admin/users/' + owner.id + '/status', 403, delegate, 'PATCH', { status: 'suspended', note: 'Owner must stay protected.' });
      await call('/users/me/deactivate', 403, owner, 'POST', { password });
      await call('/admin/administrators/' + delegate.id, 204, owner, 'PATCH', access('member'));
      assert.equal(await call('/auth/me', 200, delegate), null);
      await call('/admin/stats', 401, delegate);
      await login(delegate);
      await call('/admin/stats', 403, delegate);
      assert.ok((await call('/notifications', 200, delegate)).some(row => row.body.includes('Administrator access removed')));
    });
    await t.test('verification decisions notify recipients and reject self-service status changes', async () => {
      await call('/activities/1/join', 403, member, 'POST', {});
      await call('/verification', 400, member, 'POST', { confirm: false });
      await call('/verification', 400, member, 'POST', { confirm: true, introduction: 'x'.repeat(501) });
      await call('/verification', 201, member, 'POST', { confirm: true, introduction: 'I would like to join a beginner badminton group.' });
      await call('/verification', 409, member, 'POST', { confirm: true });
      const pending = (await call('/admin/verifications?limit=25&status=pending', 200, owner)).find(row => row.user_id === member.id);
      assert.equal(pending.introduction, 'I would like to join a beginner badminton group.');
      await call('/admin/verifications/' + pending.id, 403, member, 'PATCH', { status: 'verified' });
      await call('/admin/verifications/' + pending.id, 204, owner, 'PATCH', { status: 'verified', note: 'Demo only; no identity documents.' });
      assert.equal((await call('/verification/status', 200, member)).status, 'verified');
      assert.ok(Date.parse((await call('/verification/status', 200, member)).reviewed_at));
      assert.equal((await call('/auth/me', 200, member)).role, 'member');
      assert.ok((await call('/notifications', 200, member)).some(row => JSON.stringify(row).includes('Your community access request was approved')));
      await call('/admin/verifications/' + pending.id, 409, owner, 'PATCH', { status: 'rejected' });
      await call('/verification', 201, delegate, 'POST', { confirm: true });
      const rejected = (await call('/admin/verifications?limit=25&status=pending', 200, owner)).find(row => row.user_id === delegate.id);
      await call('/admin/verifications/' + rejected.id, 204, owner, 'PATCH', { status: 'rejected', note: 'Please resubmit a demo request.' });
      assert.equal((await call('/verification/status', 200, delegate)).status, 'rejected');
      assert.ok((await call('/notifications', 200, delegate)).some(row => JSON.stringify(row).includes('Your community access request was declined')));
      await call('/verification', 201, owner, 'POST', { confirm: true });
      const own = (await call('/admin/verifications?limit=25&status=pending', 200, owner)).find(row => row.user_id === owner.id);
      await call('/admin/verifications/' + own.id, 403, owner, 'PATCH', { status: 'verified' });
    });
    await t.test('suspension, pagination, audit attribution and fictional-account protection work', async () => {
      const first = await call('/admin/users?limit=2', 200, owner);
      const second = await call('/admin/users?limit=2&after=' + first.at(-1).id, 200, owner);
      assert.equal(new Set([...first, ...second].map(row => row.id)).size, 3);
      await call('/admin/users?limit=101', 400, owner);
      await call('/admin/users/' + member.id + '/status', 204, owner, 'PATCH', { status: 'suspended', note: 'Disposable moderation test.' });
      assert.equal(await call('/auth/me', 200, member), null);
      await call('/admin/users/' + member.id + '/status', 204, owner, 'PATCH', { status: 'active', note: 'Restore disposable member.' });
      await login(member);
      await atomic(async context => { const user = await get('users', member.id, context); await put('users', member.id, { ...user, is_demo: true, login_disabled: true }, context); });
      await call('/admin/administrators/' + member.id, 409, owner, 'PATCH', access());
      const logs = await call('/admin/audit?limit=100', 200, owner);
      assert.ok(logs.some(row => row.action === 'administrator.granted' && row.admin_id === owner.id && row.administrator === 'QA owner'));
      assert.ok(logs.some(row => row.action === 'administrator.revoked'));
      assert.equal((await call('/admin/stats', 200, owner)).administrators, 1);
    });
  } finally {
    server.close(); await clear(); await db.terminate();
  }
});
