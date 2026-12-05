import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { atomic, get, getMany, insert, list, put, remove, removeWhere } from './firestore.js';
import { accepted, activeMembers, blocked, cancelActivity, lockActivity, notify, rating } from './activities.js';
import { choice, cookieOptions, digest, hashPassword, id, image, matchesPassword, number, requireThat, str, throttle, viewer } from './security.js';

export const community = Router();
community.get('/community-stories', async (req, res) => {
  const stories = [];
  let after;
  while (stories.length < 3) {
    const batch = await list('reviews', { order: [['id', 'desc']], after, limit: 25 });
    const [members, activities] = await Promise.all([getMany('users', batch.flatMap(review => [review.author_id, review.subject_id])), getMany('activities', batch.map(review => review.activity_id))]);
    for (const review of batch) {
      const subject = members.get(String(review.subject_id));
      const author = members.get(String(review.author_id));
      const activity = activities.get(String(review.activity_id));
      if (activity?.status === 'completed' && subject?.is_public && author?.is_public && subject.status === 'active' && author.status === 'active' && !stories.some(story => story.activity_id === activity.id || story.subject_id === subject.id || story.author_id === author.id)) {
        stories.push({ id: review.id, body: review.body, overall: review.overall, activity_id: activity.id, activity: activity.title,
          subject_id: subject.id, subject: subject.name, subject_avatar: subject.avatar, author: author.name, author_id: author.id, is_demo: Boolean(review.is_demo) });
      }
      if (stories.length === 3) break;
    }
    if (batch.length < 25) break;
    after = [batch.at(-1).id];
  }
  res.json(stories);
});
community.get('/users/:id', async (req, res) => {
  const userId = id(req.params.id);
  const user = await get('users', userId);
  requireThat(user?.status === 'active', 404, 'Profile not found.');
  const account_label = user.role === 'admin' ? (user.is_owner ? 'Primary administrator' : 'Administrator') : 'Member';
  const basic = { id: user.id, name: user.name, username: user.username, avatar: user.avatar, verification: user.verification, is_public: user.is_public, is_demo: Boolean(user.is_demo), account_label };
  if (!user.is_public && req.viewer?.id !== userId) return res.json({ ...basic, is_public: false });
  const memberships = await list('activityMemberships', { where: [['user_id', '==', userId]] });
  const plans = (await Promise.all(memberships.map(async membership => {
    const activity = await get('activities', membership.activity_id);
    if (!activity || (activity.host_id !== userId && !await accepted(activity.id, userId))) return null;
    return { id: activity.id, title: activity.title, starts_at: activity.starts_at, status: activity.status, hosted: activity.host_id === userId };
  }))).filter(Boolean).sort((a, b) => b.starts_at - a.starts_at);
  const allReviews = await list('reviews', { where: [['subject_id', '==', userId]] });
  const distribution = Object.fromEntries([5, 4, 3, 2, 1].map(score => [score, allReviews.filter(review => review.overall === score).length]));
  const fields = ['bio', 'location', 'interests', 'cover', 'created_at', 'preferences', 'gaming'];
  // Sample layouts are owner-only and never contribute to reputation or reviews.
  const preview = req.viewer?.id === userId ? await get('profilePreviews', userId) : null;
  const previewAuthors = await getMany('users', (preview?.reviews || []).map(row => row.author_id));
  const review_preview = (preview?.reviews || []).flatMap(row => {
    const author = previewAuthors.get(String(row.author_id));
    return author?.is_demo && author.status === 'active' ? [{ author_id: author.id, author: author.name, avatar: author.avatar, body: row.body, overall: row.overall }] : [];
  });
  res.json({ ...basic, ...Object.fromEntries(fields.map(field => [field, user[field]])), rating: rating(user), review_count: allReviews.length, rating_distribution: distribution,
    ...(review_preview.length ? { review_preview } : {}),
    hosted: plans.filter(plan => plan.hosted).slice(0, 12), joined: plans.filter(plan => !plan.hosted).slice(0, 12), history: plans.filter(plan => plan.status === 'completed').slice(0, 12) });
});
community.patch('/users/me', async (req, res) => {
  const userId = viewer(req);
  await atomic(async context => {
    const original = await get('users', userId, context);
    const data = { ...original, ...req.body };
    requireThat([0, 1, true, false].includes(data.is_public), 400, 'Choose a profile visibility setting.');
    const fields = { name: str(data.name, 100, 'name', 2), bio: str(data.bio, 1000, 'biography'), location: str(data.location, 100, 'location'),
      interests: str(data.interests, 350, 'interests'), preferences: str(data.preferences, 350, 'activity preferences'), gaming: str(data.gaming, 350, 'gaming preferences'), avatar: image(data.avatar), cover: image(data.cover), is_public: Number(Boolean(data.is_public)) };
    await put('users', userId, { ...original, ...fields }, context);
  });
  res.status(204).end();
});
community.post('/users/me/deactivate', async (req, res) => {
  const userId = viewer(req);
  requireThat(req.viewer.role !== 'admin', 403, 'Use the administrator handover process before deactivating this account.');
  requireThat(req.body.confirm === 'DEACTIVATE', 400, 'Confirm deactivation.');
  await atomic(async context => {
    const user = await get('users', userId, context);
    await put('users', userId, { ...user, status: 'deactivated', session_version: (user.session_version || 0) + 1 }, context);
    await removeWhere('sessions', 'user_id', userId, context);
  });
  res.clearCookie('linkr_session', cookieOptions).status(204).end();
});
community.delete('/users/me', async (req, res) => {
  const userId = viewer(req);
  requireThat(req.viewer.role !== 'admin', 403, 'Use the administrator handover process before deleting this account.');
  const { confirm, password } = req.body;
  requireThat(confirm === 'DELETE' && typeof password === 'string' && password.length <= 128, 400, 'Confirm deletion and enter your current password.');
  await throttle(req, 'delete:' + userId, 6);
  const credential = await get('credentials', userId);
  requireThat(await matchesPassword(password, credential.password_hash), 403, 'Current password is incorrect.');
  const anonymous = 'deleted_' + randomBytes(10).toString('hex');
  const unusable = await hashPassword(randomBytes(32).toString('hex'));
  await atomic(async context => {
    const user = await get('users', userId, context);
    const latest = await get('credentials', userId, context);
    requireThat(user.status === 'active' && latest.password_hash === credential.password_hash, 409, 'Account changed. Sign in again.');
    const hosted = await list('activities', { where: [['host_id', '==', userId]] }, context);
    for (const activity of hosted) {
      if (activity.status === 'open') await cancelActivity(activity.id, context, 'An activity was cancelled because the host deleted their account.');
      await put('activityPrivate', activity.id, { meeting: '', instructions: '' }, context);
    }
    for (const request of await list('participationRequests', { where: [['user_id', '==', userId]] }, context)) {
      const activity = await get('activities', request.activity_id, context);
      if (activity?.status === 'open' && ['pending', 'accepted', 'waitlisted'].includes(request.status)) {
        await put('participationRequests', request.id, { ...request, status: 'cancelled' }, context);
        await put('activities', activity.id, { ...activity, participant_ids: activity.participant_ids.filter(member => member !== userId) }, context);
      }
    }
    await remove('identities', digest('email:' + user.email), context);
    await remove('identities', digest('username:' + user.username), context);
    await put('identities', digest('email:' + anonymous + '@example.invalid'), { user_id: userId }, context);
    await put('identities', digest('username:' + anonymous), { user_id: userId }, context);
    await put('credentials', userId, { password_hash: unusable }, context);
    await put('users', userId, { ...user, name: 'Deleted member', username: anonymous, email: anonymous + '@example.invalid', birth: '1900-01-01',
      status: 'deactivated', verification: 'unverified', bio: '', location: '', interests: '', avatar: '', cover: '', is_public: 0, session_version: (user.session_version || 0) + 1 }, context);
    for (const name of ['sessions', 'savedActivities', 'notifications', 'activityReminders', 'chatReads']) await removeWhere(name, 'user_id', userId, context);
    await remove('notificationPreferences', userId, context);
    await removeWhere('blocks', 'author_id', userId, context);
    await removeWhere('blocks', 'subject_id', userId, context);
  });
  res.clearCookie('linkr_session', cookieOptions).status(204).end();
});
community.get('/blocks', async (req, res) => {
  const rows = await list('blocks', { where: [['author_id', '==', viewer(req)]] });
  res.json(await Promise.all(rows.map(async row => { const user = await get('users', row.subject_id); return { id: user.id, name: user.name }; })));
});
community.post('/users/:id/block', async (req, res) => {
  const userId = viewer(req);
  const target = id(req.params.id);
  requireThat(target !== userId, 400, 'You cannot block your own account.');
  await atomic(async context => {
    requireThat(await get('users', target, context), 404, 'Profile not found.');
    await put('blocks', userId + '_' + target, { author_id: userId, subject_id: target }, context);
  });
  res.status(204).end();
});
community.delete('/users/:id/block', async (req, res) => {
  await remove('blocks', viewer(req) + '_' + id(req.params.id));
  res.status(204).end();
});
community.get('/verification/status', async (req, res) => {
  const rows = await list('verifications', { where: [['user_id', '==', viewer(req)]], order: [['id', 'desc']], limit: 1 });
  const row = rows[0];
  res.json({ ...(row ? { note: row.note, created_at: row.created_at, reviewed_at: row.reviewed_at || null } : {}), status: req.viewer.verification });
});
community.post('/verification', async (req, res) => {
  const userId = viewer(req);
  requireThat(req.body.confirm === true, 400, 'Confirm that you are requesting community access review.');
  const introduction = str(req.body.introduction, 500, 'introduction');
  const result = await atomic(async context => {
    const user = await get('users', userId, context);
    requireThat(['unverified', 'rejected'].includes(user.verification), 409, 'A current verification already exists.');
    const request = await insert('verifications', { user_id: userId, status: 'pending', introduction, note: '', reviewer_id: null }, context);
    await put('users', userId, { ...user, verification: 'pending' }, context);
    return request;
  });
  res.status(201).json({ id: result.id });
});
community.get('/notification-preferences', async (req, res) => {
  const row = await get('notificationPreferences', viewer(req));
  res.json(row ? { messages: row.messages, reminders: row.reminders } : { messages: true, reminders: true });
});
community.patch('/notification-preferences', async (req, res) => {
  const { messages, reminders } = req.body;
  requireThat(typeof messages === 'boolean' && typeof reminders === 'boolean', 400, 'Choose valid notification preferences.');
  await put('notificationPreferences', viewer(req), { user_id: viewer(req), messages: Number(messages), reminders: Number(reminders) });
  res.status(204).end();
});
community.post('/notifications/sync', async (req, res) => {
  const userId = viewer(req);
  await atomic(async context => {
    if ((await get('notificationPreferences', userId, context))?.reminders === 0) return;
    const memberships = await list('activityMemberships', { where: [['user_id', '==', userId]] }, context);
    for (const membership of memberships) {
      const row = await get('activities', membership.activity_id, context);
      if (!row || row.status !== 'open' || row.starts_at <= new Date() || row.starts_at.getTime() > Date.now() + 86400000) continue;
      if (row.host_id !== userId && !await accepted(row.id, userId, context)) continue;
      const key = userId + '_' + row.id + '_' + row.starts_at.getTime();
      if (!await get('activityReminders', key, context)) {
        await put('activityReminders', key, { user_id: userId, activity_id: row.id, starts_at: row.starts_at }, context);
        await notify(userId, 'An activity on your calendar starts within 24 hours.', '/activities/' + row.id, context);
      }
    }
  });
  res.status(204).end();
});
community.get('/notifications', async (req, res) => res.json(await list('notifications', { where: [['user_id', '==', viewer(req)]], order: [['id', 'desc']], limit: 100 })));
community.patch('/notifications', async (req, res) => {
  const userId = viewer(req);
  requireThat(Array.isArray(req.body.ids) && req.body.ids.length > 0 && req.body.ids.length <= 100, 400, 'Choose up to 100 notifications.');
  const ids = [...new Set(req.body.ids.map(id))];
  await atomic(async context => {
    for (const target of ids) {
      const row = await get('notifications', target, context);
      requireThat(row?.user_id === userId, 404, 'Notification not found.');
      await put('notifications', target, { ...row, is_read: 1 }, context);
    }
  });
  res.status(204).end();
});
community.patch('/notifications/:id', async (req, res) => {
  const userId = viewer(req);
  const target = id(req.params.id);
  await atomic(async context => {
    const row = await get('notifications', target, context);
    requireThat(row?.user_id === userId, 404, 'Notification not found.');
    await put('notifications', target, { ...row, is_read: 1 }, context);
  });
  res.status(204).end();
});
async function chatAccess(activityId, userId, context) {
  const activity = await get('activities', activityId, context);
  requireThat(activity, 404, 'Conversation not found.');
  requireThat(activity.host_id === userId || await accepted(activityId, userId, context), 403, 'This chat is for accepted participants.');
  return activity;
}
async function blockedMembers(userId) {
  const outgoing = await list('blocks', { where: [['author_id', '==', userId]] });
  const incoming = await list('blocks', { where: [['subject_id', '==', userId]] });
  return new Set([...outgoing.map(row => row.subject_id), ...incoming.map(row => row.author_id)]);
}
async function visibleMessages(activityId, blockedIds, { before = 4294967295, after = 0, limit = 50, forward = false } = {}) {
  const result = [];
  let cursor = forward ? after : before;
  while (result.length < limit) {
    const rows = await list('messages', { where: [['activity_id', '==', activityId], ['id', '<', forward ? before : cursor], ['id', '>', forward ? cursor : after]], order: [['id', forward ? 'asc' : 'desc']], limit: 50 });
    result.push(...rows.filter(row => !blockedIds.has(row.user_id)));
    if (rows.length < 50) break;
    cursor = rows.at(-1).id;
  }
  return result.slice(0, limit);
}
community.get('/conversations', async (req, res) => {
  const userId = viewer(req);
  const blocks = await blockedMembers(userId);
  const memberships = await list('activityMemberships', { where: [['user_id', '==', userId]] });
  const chats = [];
  for (const membership of memberships) {
    const row = await get('activities', membership.activity_id);
    if (!row || (row.host_id !== userId && !await accepted(row.id, userId))) continue;
    const last = (await visibleMessages(row.id, blocks, { limit: 1 }))[0];
    const marker = await get('chatReads', userId + '_' + row.id);
    const candidates = await visibleMessages(row.id, new Set([...blocks, userId]), { after: marker?.last_read || 0, limit: 1 });
    const members = await activeMembers(row.id);
    chats.push({ id: row.id, title: row.title, preview: last?.body?.slice(0, 100) || 'Start the conversation', members: members.slice(0, 3), last_message: last?.created_at || null, unread: Number(candidates.some(message => message.user_id !== userId)), starts_at: row.starts_at });
  }
  chats.sort((a, b) => (b.last_message || 0) - (a.last_message || 0) || b.starts_at - a.starts_at);
  res.json(chats.map(({ starts_at, ...chat }) => { void starts_at; return chat; }));
});
community.patch('/conversations/:id/read', async (req, res) => {
  const userId = viewer(req);
  const activityId = id(req.params.id);
  const messageId = id(req.body.message_id);
  await atomic(async context => {
    await chatAccess(activityId, userId, context);
    const message = await get('messages', messageId, context);
    requireThat(message?.activity_id === activityId, 404, 'Message not found.');
    const key = userId + '_' + activityId;
    const previous = await get('chatReads', key, context);
    await put('chatReads', key, { user_id: userId, activity_id: activityId, last_read: Math.max(previous?.last_read || 0, messageId) }, context);
  });
  res.status(204).end();
});
community.get('/conversations/:id/messages', async (req, res) => {
  const userId = viewer(req);
  const activityId = id(req.params.id);
  await chatAccess(activityId, userId);
  const messages = await visibleMessages(activityId, await blockedMembers(userId), { before: req.query.before ? id(req.query.before) : 4294967295, after: req.query.after ? id(req.query.after) : 0, forward: Boolean(req.query.after) });
  res.json(await Promise.all((req.query.after ? messages : messages.reverse()).map(async message => { const author = await get('users', message.user_id); return { id: message.id, body: message.body, created_at: message.created_at, user_id: message.user_id, name: author?.name || 'Deleted member', avatar: author?.avatar || '', is_demo: Boolean(message.is_demo) }; })));
});
community.post('/conversations/:id/messages', async (req, res) => {
  const userId = viewer(req);
  const activityId = id(req.params.id);
  const body = str(req.body.body, 2000, 'message', 1);
  const result = await atomic(async context => {
    const activity = await chatAccess(activityId, userId, context);
    requireThat(activity.status !== 'cancelled', 409, 'This chat is read-only.');
    const message = await insert('messages', { activity_id: activityId, user_id: userId, body }, context);
    const members = [activity.host_id, ...(await activeMembers(activityId, context)).map(member => member.id)];
    for (const member of members) {
      if (member === userId) continue;
      const preference = await get('notificationPreferences', member, context);
      if (!await blocked(member, userId, context) && preference?.messages !== 0) await notify(member, 'New message in ' + activity.title, '/messages/' + activityId, context);
    }
    return message;
  });
  res.status(201).json({ id: result.id });
});
function reviewValues(body) {
  const metrics = ['communication', 'punctuality', 'respectfulness', 'reliability', 'overall'];
  const scores = Object.fromEntries(metrics.map(metric => [metric, number(body.scores?.[metric], 1, 5, metric)]));
  return { scores, overall: scores.overall, body: str(body.body, 1000, 'review', 2) };
}
export async function removeReview(review, context) {
  const subject = await get('users', review.subject_id, context);
  await put('users', subject.id, { ...subject, rating_sum: subject.rating_sum - review.overall, rating_count: subject.rating_count - 1 }, context);
  await remove('reviewKeys', review.activity_id + '_' + review.author_id + '_' + review.subject_id, context);
  await remove('reviews', review.id, context);
}
community.get('/users/:id/reviews', async (req, res) => {
  const target = id(req.params.id);
  const profile = await get('users', target);
  requireThat(profile?.status === 'active', 404, 'Profile not found.');
  if (!profile.is_public && req.viewer?.id !== target) return res.json([]);
  const reviews = await list('reviews', { where: [['subject_id', '==', target]], order: [['id', 'desc']], limit: 50 });
  res.json(await Promise.all(reviews.map(async review => {
    const author = await get('users', review.author_id);
    const activity = await get('activities', review.activity_id);
    return { id: review.id, body: review.body, scores: review.scores, overall: review.overall, created_at: review.created_at,
      author_id: review.author_id, is_demo: Boolean(review.is_demo), author: author?.name || 'Deleted member', author_avatar: author?.avatar || '', activity_id: review.activity_id, activity: activity?.title || '' };
  })));
});
community.post('/reviews', async (req, res) => {
  const userId = viewer(req);
  const activityId = id(req.body.activity_id);
  const subjectId = id(req.body.subject_id);
  requireThat(userId !== subjectId, 400, 'You cannot review yourself.');
  const values = reviewValues(req.body);
  const result = await atomic(async context => {
    const activity = await lockActivity(activityId, context);
    requireThat(activity.status === 'completed', 409, 'Reviews open after completion.');
    for (const member of [userId, subjectId]) {
      const participation = member === activity.host_id ? { attended: 1 } : await accepted(activityId, member, context);
      requireThat(participation && participation.attended !== 0, 403, 'Reviews are for eligible activity participants.');
    }
    const key = activityId + '_' + userId + '_' + subjectId;
    requireThat(!await get('reviewKeys', key, context), 409, 'That record already exists.');
    const subject = await get('users', subjectId, context);
    requireThat(subject, 404, 'Profile not found.');
    const review = await insert('reviews', { activity_id: activityId, author_id: userId, subject_id: subjectId, ...values }, context);
    await put('reviewKeys', key, { id: review.id }, context);
    await put('users', subjectId, { ...subject, rating_sum: subject.rating_sum + values.overall, rating_count: subject.rating_count + 1 }, context);
    return review;
  });
  res.status(201).json({ id: result.id });
});
community.patch('/reviews/:id', async (req, res) => {
  const userId = viewer(req);
  const target = id(req.params.id);
  const values = reviewValues(req.body);
  await atomic(async context => {
    const review = await get('reviews', target, context);
    requireThat(review?.author_id === userId, 404, 'Editable review not found.');
    const subject = await get('users', review.subject_id, context);
    await put('users', subject.id, { ...subject, rating_sum: subject.rating_sum - review.overall + values.overall }, context);
    await put('reviews', target, { ...review, ...values }, context);
  });
  res.status(204).end();
});
community.delete('/reviews/:id', async (req, res) => {
  const userId = viewer(req);
  await atomic(async context => {
    const review = await get('reviews', id(req.params.id), context);
    requireThat(review?.author_id === userId, 404, 'Review not found.');
    await removeReview(review, context);
  });
  res.status(204).end();
});
community.post('/reports', async (req, res) => {
  const userId = viewer(req);
  const names = { activity: 'activities', user: 'users', review: 'reviews', message: 'messages' };
  const kind = choice(req.body.kind, Object.keys(names), 'report type');
  const target = id(req.body.target_id);
  const result = await atomic(async context => {
    const record = await get(names[kind], target, context);
    requireThat(record, 404, 'Report target not found.');
    if (kind === 'message') await chatAccess(record.activity_id, userId, context);
    return insert('reports', { author_id: userId, kind, target_id: target, reason: str(req.body.reason, 600, 'report reason', 5), status: 'open' }, context);
  });
  res.status(201).json({ id: result.id });
});
