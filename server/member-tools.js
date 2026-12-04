import { Router } from 'express';
import { atomic, get, insert, list, put } from './firestore.js';
import { cancelActivity, notify, rating } from './activities.js';
import { removeReview } from './community.js';
import { choice, id, number, requireThat, str, throttle, viewer } from './security.js';

export const memberTools = Router();
memberTools.get('/community', async (req, res) => {
  const limit = number(req.query.limit || 12, 1, 24, 'page size');
  const where = [['status', '==', 'active'], ['is_public', '==', 1]];
  if (req.query.fictional) { choice(req.query.fictional, ['true'], 'fictional filter'); where.push(['is_demo', '==', true]); }
  if (req.query.after) where.push(['id', '<', id(req.query.after)]);
  const rows = await list('users', { where, order: [['id', 'desc']], limit: limit + 1 });
  const items = rows.slice(0, limit).map(user => ({ id: user.id, name: user.name, username: user.username, avatar: user.avatar,
    bio: user.bio, location: user.location, interests: user.interests, verification: user.verification, is_demo: Boolean(user.is_demo), rating: rating(user), review_count: user.rating_count || 0 }));
  res.json({ items, more: rows.length > limit, next: items.at(-1)?.id || null });
});
memberTools.post('/support-requests', async (req, res) => {
  const userId = viewer(req);
  await throttle(req, 'support:' + userId, 6);
  const topic = choice(req.body.topic, ['Account', 'Activity', 'Privacy', 'Safety', 'Other'], 'support topic');
  const body = str(req.body.body, 2000, 'support message', 10);
  const request = await insert('supportRequests', { user_id: userId, topic, body, status: 'open', reply: '' });
  res.status(201).json({ id: request.id });
});
memberTools.get('/support-requests', async (req, res) => {
  const rows = await list('supportRequests', { where: [['user_id', '==', viewer(req)]] });
  res.json(rows.sort((a, b) => b.id - a.id).slice(0, 30));
});
memberTools.get('/admin/support', async (req, res) => {
  viewer(req, 'admin');
  const rows = await list('supportRequests', { order: [['id', 'desc']], limit: 100 });
  res.json(await Promise.all(rows.map(async row => ({ ...row, name: (await get('users', row.user_id))?.name || 'Deleted member' }))));
});
memberTools.patch('/admin/support/:id', async (req, res) => {
  const adminId = viewer(req, 'admin');
  const target = id(req.params.id);
  const reply = str(req.body.reply, 2000, 'reply', 3);
  const status = choice(req.body.status, ['open', 'resolved'], 'support status');
  await atomic(async context => {
    const request = await get('supportRequests', target, context);
    requireThat(request, 404, 'Support request not found.');
    await put('supportRequests', target, { ...request, reply, status, updated_at: new Date() }, context);
    await notify(request.user_id, 'Your support request has a reply.', '/support', context);
    await insert('moderationLogs', { admin_id: adminId, action: 'support.' + status, target_id: target, note: 'Support reply recorded.' }, context);
  });
  res.status(204).end();
});
memberTools.get('/admin/activities', async (req, res) => {
  viewer(req, 'admin');
  const rows = await list('activities', { order: [['id', 'desc']], limit: 100 });
  res.json(rows.map(({ id, title, status, host_id, starts_at, is_demo }) => ({ id, title, status, host_id, starts_at, is_demo: Boolean(is_demo) })));
});
memberTools.patch('/admin/activities/:id', async (req, res) => {
  const adminId = viewer(req, 'admin');
  const target = id(req.params.id);
  const note = str(req.body.note, 500, 'moderation note', 3);
  await atomic(async context => {
    const activity = await get('activities', target, context);
    requireThat(activity?.status === 'open', 409, 'This activity is already closed.');
    await cancelActivity(target, context, 'A moderator cancelled an activity you requested.');
    await insert('moderationLogs', { admin_id: adminId, action: 'activity.cancelled', target_id: target, note }, context);
  });
  res.status(204).end();
});
memberTools.get('/admin/reviews', async (req, res) => {
  viewer(req, 'admin');
  res.json(await list('reviews', { order: [['id', 'desc']], limit: 100 }));
});
memberTools.patch('/admin/reviews/:id', async (req, res) => {
  const adminId = viewer(req, 'admin');
  const target = id(req.params.id);
  const note = str(req.body.note, 500, 'moderation note', 3);
  requireThat(req.body.remove === true, 400, 'Confirm review removal.');
  await atomic(async context => {
    const review = await get('reviews', target, context);
    requireThat(review, 404, 'Review not found.');
    await removeReview(review, context);
    await insert('moderationLogs', { admin_id: adminId, action: 'review.removed', target_id: target, note }, context);
  });
  res.status(204).end();
});
