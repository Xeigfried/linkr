import { atomic, get, insert, list, put, removeWhere } from './firestore.js';
import { digest, matchesPassword, requireThat, viewer } from './security.js';
import { notify } from './activities.js';

export async function requireOwner(req, context) {
  const actorId = viewer(req, 'admin');
  const ownership = await get('platformSettings', 'ownership', context);
  requireThat(ownership?.owner_id === actorId, 403, 'Only the primary administrator can manage administrator access.');
  return actorId;
}

// Backend-only bootstrap. There is deliberately no HTTP endpoint for this.
export async function assignPrimaryAdministrator(email) {
  return atomic(async context => {
    const identity = await get('identities', digest('email:' + email.trim().toLowerCase()), context);
    const user = identity ? await get('users', identity.user_id, context) : null;
    requireThat(user && user.email === email.trim().toLowerCase(), 404, 'Register this email with LINKR first.');
    requireThat(user.status === 'active' && !user.is_demo && !user.login_disabled, 409, 'The owner must be an active registered account.');
    requireThat(await get('credentials', user.id, context), 409, 'The account must have its own login credentials.');
    const ownership = await get('platformSettings', 'ownership', context);
    requireThat(!ownership || ownership.owner_id === user.id, 409, 'A different primary administrator already exists.');
    if (ownership && user.role === 'admin' && user.is_owner) return { id: user.id, changed: false };
    await put('platformSettings', 'ownership', { owner_id: user.id, assigned_at: new Date() }, context);
    await put('users', user.id, { ...user, role: 'admin', is_owner: true, session_version: (user.session_version || 0) + 1 }, context);
    await removeWhere('sessions', 'user_id', user.id, context);
    await insert('moderationLogs', { admin_id: user.id, action: 'administrator.owner_assigned', target_id: user.id, note: 'Primary administrator assigned through authorized private backend access.' }, context);
    await notify(user.id, 'Your account is now the primary administrator. Sign in again to open Administration.', '/admin', context);
    return { id: user.id, changed: true };
  });
}

export async function changeAdministrator(req, target, role, password, note) {
  await atomic(async context => {
    const ownerId = await requireOwner(req, context);
    const actor = await get('users', ownerId, context);
    const credential = await get('credentials', ownerId, context);
    requireThat(actor?.role === 'admin' && actor.status === 'active' && !actor.login_disabled, 403, 'Primary administrator access is required.');
    requireThat(await matchesPassword(password, credential?.password_hash), 403, 'Current password is incorrect.');
    requireThat(target !== ownerId, 403, 'The primary administrator cannot be demoted or replaced here.');
    const user = await get('users', target, context);
    requireThat(user, 404, 'Member not found.');
    requireThat(user.status === 'active' && !user.is_demo && !user.login_disabled && !user.is_owner, 409, 'Choose an active registered member account.');
    requireThat(await get('credentials', target, context), 409, 'This account has no login credentials.');
    requireThat(user.role !== role, 409, 'This account already has that role.');
    await put('users', target, { ...user, role, session_version: (user.session_version || 0) + 1 }, context);
    await removeWhere('sessions', 'user_id', target, context);
    await notify(target, role === 'admin' ? 'Administrator access granted. Sign in again to open Administration.' : 'Administrator access removed. Sign in again to continue as a member.', role === 'admin' ? '/admin' : '/settings', context);
    await insert('moderationLogs', { admin_id: ownerId, action: 'administrator.' + (role === 'admin' ? 'granted' : 'revoked'), target_id: target, note }, context);
  });
}

export async function administrators(req) {
  await requireOwner(req);
  const rows = await list('users', { where: [['role', '==', 'admin']] });
  return rows.map(({ id, name, username, email, status, is_owner }) => ({ id, name, username, email, status, is_owner: Boolean(is_owner) }));
}
