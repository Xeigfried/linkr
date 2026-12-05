import { Router } from 'express';
import { atomic, count, get, getMany, insert, list, put, removeWhere } from './firestore.js';
import { cancelActivity, invalidateCategories, lockActivity, notify } from './activities.js';
import { removeReview } from './community.js';
import { choice, id, requireThat, str, throttle, viewer } from './security.js';
import { administrators, changeAdministrator, requireOwner } from './admin-access.js';
import { adminPage } from './admin-pagination.js';

export const admin = Router();
admin.use((req, res, next) => { viewer(req, 'admin'); next(); });
const audit = (adminId, action, targetId, note, context) => insert('moderationLogs', { admin_id: adminId, action, target_id: targetId, note }, context);
async function prioritized(name, firstStatus, remainingStatuses, req) {
  if (req.query.status && req.query.status !== 'all') {
    const status = choice(req.query.status, [firstStatus, ...remainingStatuses], 'record status');
    return list(name, { ...adminPage(req), where: [['status', '==', status]] });
  }
  if (req.query.after || req.query.limit) return list(name, adminPage(req));
  const first = await list(name, { where: [['status', '==', firstStatus]], order: [['id', 'desc']], limit: 100 });
  if (first.length === 100) return first;
  return [...first, ...await list(name, { where: [['status', 'in', remainingStatuses]], order: [['id', 'desc']], limit: 100 - first.length })];
}
admin.get('/verifications', async (req, res) => {
  const rows = await prioritized('verifications', 'pending', ['verified', 'rejected'], req);
  const users = await getMany('users', rows.map(row => row.user_id));
  res.json(rows.map(row => {
    const user = users.get(String(row.user_id));
    return { id: row.id, status: row.status, introduction: row.introduction || '', note: row.note, created_at: row.created_at, reviewed_at: row.reviewed_at || null, user_id: row.user_id, name: user?.name || 'Deleted member', username: user?.username || '' };
  }));
});
admin.patch('/verifications/:id', async (req, res) => {
  const target = id(req.params.id);
  const status = choice(req.body.status, ['verified', 'rejected'], 'verification decision');
  const note = str(req.body.note, 500, 'decision note');
  await atomic(async context => {
    const request = await get('verifications', target, context);
    requireThat(request, 404, 'Verification not found.');
    requireThat(request.status === 'pending', 409, 'This verification was already reviewed.');
    requireThat(request.user_id !== req.viewer.id, 403, 'Another administrator must review this account.');
    const user = await get('users', request.user_id, context);
    requireThat(user, 404, 'The requesting account no longer exists.');
    await put('verifications', target, { ...request, status, reviewer_id: req.viewer.id, note, reviewed_at: new Date() }, context);
    await put('users', user.id, { ...user, verification: status }, context);
    await notify(user.id, status === 'verified' ? 'Your community access request was approved.' : 'Your community access request was declined.', '/verification', context);
    await audit(req.viewer.id, 'verification.' + status, target, note, context);
  });
  res.status(204).end();
});
admin.get('/users', async (req, res) => {
  const rows = await list('users', adminPage(req));
  const fields = ['id', 'name', 'username', 'email', 'status', 'role', 'is_owner', 'is_demo', 'verification', 'created_at'];
  res.json(rows.map(row => Object.fromEntries(fields.map(field => [field, row[field]]))));
});
admin.patch('/users/:id/status', async (req, res) => {
  const target = id(req.params.id);
  const status = choice(req.body.status, ['active', 'suspended', 'warning'], 'moderation action');
  const note = str(req.body.note, 500, 'moderation note', 3);
  await atomic(async context => {
    const user = await get('users', target, context);
    requireThat(user, 404, 'User not found.');
    requireThat(user.role !== 'admin', 403, 'Administrator accounts are protected.');
    if (status === 'warning') await notify(target, 'Community warning: ' + note.slice(0, 160), '/guidelines', context);
    else {
      await put('users', target, { ...user, status, session_version: (user.session_version || 0) + Number(status === 'suspended') }, context);
      if (status === 'suspended') await removeWhere('sessions', 'user_id', target, context);
    }
    await audit(req.viewer.id, 'user.' + status, target, note, context);
  });
  res.status(204).end();
});
admin.get('/reports', async (req, res) => res.json(await prioritized('reports', 'open', ['resolved', 'dismissed'], req)));
admin.patch('/reports/:id', async (req, res) => {
  const target = id(req.params.id);
  const status = choice(req.body.status, ['resolved', 'dismissed'], 'report decision');
  const note = str(req.body.note, 500, 'decision note', 3);
  await atomic(async context => {
    const row = await get('reports', target, context);
    requireThat(row, 404, 'Report not found.');
    requireThat(row.status === 'open', 409, 'This report has already been handled.');
    if (req.body.remove === true) {
      requireThat(['activity', 'review'].includes(row.kind) && status === 'resolved', 400, 'Removal applies to resolved review and activity reports.');
      if (row.kind === 'review') {
        const review = await get('reviews', row.target_id, context);
        if (review) await removeReview(review, context);
      } else {
        const activity = await lockActivity(row.target_id, context);
        requireThat(activity.status === 'open', 409, 'This activity is already closed.');
        await cancelActivity(activity.id, context, 'An activity was cancelled by a moderator.');
      }
    }
    await put('reports', target, { ...row, status }, context);
    await audit(req.viewer.id, 'report.' + status, target, note, context);
  });
  res.status(204).end();
});
admin.get('/audit', async (req, res) => {
  const fields = ['id', 'admin_id', 'action', 'target_id', 'note', 'created_at'];
  const rows = await list('moderationLogs', adminPage(req));
  const users = await getMany('users', rows.map(row => row.admin_id));
  res.json(rows.map(row => ({ ...Object.fromEntries(fields.map(field => [field, row[field]])), administrator: users.get(String(row.admin_id))?.name || 'Former administrator' })));
});
admin.get('/stats', async (req, res) => {
  const [members, activities, reports, pending, reviews, administrators, suspended, demoProfiles] = await Promise.all([count('users'), count('activities'), count('reports', [['status', '==', 'open']]), count('verifications', [['status', '==', 'pending']]), count('reviews'), count('users', [['role', '==', 'admin']]), count('users', [['status', '==', 'suspended']]), count('users', [['is_demo', '==', true]])]);
  res.json({ members, activities, reports, pending, reviews, administrators, suspended, demoProfiles });
});

admin.get('/administrators', async (req, res) => res.json(await administrators(req)));
admin.patch('/administrators/:id', async (req, res) => {
  await requireOwner(req);
  await throttle(req, 'administrator-access:' + req.viewer.id, 8);
  const role = choice(req.body.role, ['admin', 'member'], 'account role');
  const note = str(req.body.note, 500, 'access-change reason', 3);
  const password = req.body.currentPassword;
  requireThat(typeof password === 'string' && password.length >= 1 && password.length <= 128, 400, 'Enter your current password.');
  await changeAdministrator(req, id(req.params.id), role, password, note);
  res.status(204).end();
});
function categoryValues(input) {
  const result = { name: str(input.name, 75, 'name', 2) };
  for (const key of ['subcategories', 'fields']) {
    const value = input[key] ?? [];
    requireThat(Array.isArray(value) && value.length <= 50, 400, 'Supply a list of up to 50 entries.');
    result[key] = [...new Set(value.map(entry => str(entry, 60, key, 1)))];
  }
  return result;
}
admin.post('/categories', async (req, res) => {
  const slug = str(req.body.slug, 40, 'slug', 2);
  requireThat(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug), 400, 'Use lowercase letters, numbers and hyphens in the slug.');
  const values = categoryValues(req.body);
  const result = await atomic(async context => {
    requireThat(!await get('categoryKeys', slug, context), 409, 'That record already exists.');
    const category = await insert('categories', { slug, ...values }, context);
    await put('categoryKeys', slug, { id: category.id }, context);
    await audit(req.viewer.id, 'category.create', category.id, category.name, context);
    return category;
  });
  invalidateCategories();
  res.status(201).json({ id: result.id });
});
admin.patch('/categories/:id', async (req, res) => {
  const target = id(req.params.id);
  await atomic(async context => {
    const original = await get('categories', target, context);
    requireThat(original, 404, 'Category not found.');
    const values = categoryValues({ ...original, ...req.body });
    await put('categories', target, { ...original, ...values }, context);
    await audit(req.viewer.id, 'category.edit', target, values.name, context);
  });
  invalidateCategories();
  res.status(204).end();
});
