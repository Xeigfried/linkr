import { Router } from 'express';
import { atomic, get, getMany, insert, list, put, remove } from './firestore.js';
import { choice, id, image, number, requireThat, str, viewer } from './security.js';

export const activities = Router();
let categoryCache;
export function invalidateCategories() { categoryCache = null; }
export async function categories(context) {
  if (context) return list('categories', { order: [['id', 'asc']] }, context);
  if (!categoryCache || categoryCache.expires < Date.now()) categoryCache = { items: await list('categories', { order: [['id', 'asc']] }), expires: Date.now() + 30000 };
  return categoryCache.items;
}
export const normalize = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export function searchGrams(row) {
  const text = normalize([row.title, row.description, row.subcategory].join(' '));
  const grams = new Set();
  for (const size of [1, 2, 3]) for (let index = 0; index <= text.length - size; index++) grams.add(text.slice(index, index + size));
  return [...grams];
}
export const rating = user => user?.rating_count ? Math.round(user.rating_sum / user.rating_count * 10) / 10 : null;
export const isUpcoming = row => row.status === 'open' && row.starts_at > new Date();
export async function lockActivity(activityId, context) {
  const row = await get('activities', activityId, context);
  requireThat(row, 404, 'Activity not found.');
  return row;
}
export async function accepted(activityId, userId, context) {
  const key = await get('requestKeys', activityId + '_' + userId, context);
  const row = key ? await get('participationRequests', key.id, context) : null;
  return row?.status === 'accepted' ? row : null;
}
export async function blocked(first, second, context) {
  return Boolean(await get('blocks', first + '_' + second, context) || await get('blocks', second + '_' + first, context));
}
export async function activeMembers(activityId, context) {
  const activity = await lockActivity(activityId, context);
  const users = await Promise.all((activity.participant_ids || []).map(userId => get('users', userId, context)));
  return users.filter(user => user?.status === 'active').map(user => ({ id: user.id, name: user.name, avatar: user.avatar, verification: user.verification, rating: rating(user) }));
}
export const notify = (userId, body, href, context) => insert('notifications', { user_id: userId, body, href, is_read: 0 }, context);
export async function cancelActivity(activityId, context, message = 'An activity you requested was cancelled.') {
  const row = await lockActivity(activityId, context);
  const requests = await list('participationRequests', { where: [['activity_id', '==', activityId]] }, context);
  await put('activities', activityId, { ...row, status: 'cancelled' }, context);
  for (const request of requests.filter(request => ['pending', 'accepted', 'waitlisted'].includes(request.status))) await notify(request.user_id, message, '/activities/' + activityId, context);
}
export async function activityCard(row, context, knownUsers) {
  const host = knownUsers ? knownUsers.get(String(row.host_id)) : await get('users', row.host_id, context);
  const category = context ? await get('categories', row.category_id, context) : (await categories()).find(category => category.id === row.category_id);
  const fields = ['id', 'title', 'description', 'subcategory', 'mode', 'location', 'starts_at', 'fee', 'skill', 'capacity', 'status', 'image', 'host_id', 'category_id'];
  const preview = await Promise.all((row.participant_ids || []).slice(0, 3).map(userId => knownUsers ? knownUsers.get(String(userId)) : get('users', userId, context)));
  return { ...Object.fromEntries(fields.map(field => [field, row[field]])), is_demo: Boolean(row.is_demo),
    participant_preview: preview.filter(user => user?.status === 'active').map(user => ({ id: user.id, name: user.name, avatar: user.avatar })), category: category?.name || '', slug: category?.slug || '',
    host: host?.name || 'Deleted member', host_avatar: host?.avatar || '', host_verification: host?.verification || 'unverified', host_rating: rating(host),
    slots: row.capacity - (row.participant_ids || []).length };
}

activities.get('/categories', async (req, res) => res.json(await categories()));
activities.get('/activities', async (req, res) => {
  const { q, category, mode, location, date, budget, skill, available, sort, page } = req.query;
  const search = q ? normalize(str(q, 100, 'search query')) : '';
  const city = location ? normalize(str(location, 100, 'location')) : '';
  if (mode) choice(mode, ['online', 'in-person'], 'format');
  if (skill) choice(skill, ['all', 'beginner', 'intermediate', 'advanced'], 'skill');
  if (date) requireThat(typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date), 400, 'Choose a valid date.');
  const maximum = budget !== undefined && budget !== '' ? number(budget, 0, 1000000, 'budget') : null;
  const offset = (number(page || 1, 1, 5000, 'page') - 1) * 9;
  const sortBy = choice(sort || 'soon', ['soon', 'recent', 'cost'], 'sort');
  const order = { soon: [['starts_at', 'asc'], ['id', 'asc']], recent: [['created_at', 'desc'], ['id', 'asc']], cost: [['fee', 'asc'], ['starts_at', 'asc'], ['id', 'asc']] }[sortBy];
  const catalog = await categories();
  const where = [['status', '==', 'open']];
  if (category) {
    const found = catalog.find(item => item.slug === str(category, 40, 'category'));
    if (!found) return res.json({ items: [], more: false });
    where.push(['category_id', '==', found.id]);
  }
  if (search && !catalog.some(item => normalize(item.name).includes(search))) where.push(['search_grams', 'array-contains', search.slice(0, 3)]);
  if (sortBy === 'soon') where.push(['starts_at', '>', new Date()]);
  const matches = [];
  let after;
  let exhausted = false;
  while (matches.length < offset + 10 && !exhausted) {
    const batch = await list('activities', { where, order, after, limit: 25 });
    const hosts = await getMany('users', batch.map(row => row.host_id));
    exhausted = batch.length < 25;
    for (const row of batch) {
      const categoryName = catalog.find(item => item.id === row.category_id)?.name || '';
      const host = hosts.get(String(row.host_id));
      const fits = isUpcoming(row) && host?.status === 'active' && (!mode || row.mode === mode) && (!city || normalize(row.location).includes(city)) &&
        (!date || new Date(row.starts_at.getTime() + 8 * 3600000).toISOString().slice(0, 10) === date) &&
        (maximum === null || row.fee <= maximum) && (!skill || row.skill === skill) &&
        (available !== 'true' || row.participant_ids.length < row.capacity) &&
        (!search || [row.title, row.description, row.subcategory, categoryName].some(value => normalize(value).includes(search)));
      if (fits) matches.push(row);
    }
    if (batch.length) after = order.map(([field]) => batch.at(-1)[field]);
  }
  const pageRows = matches.slice(offset, offset + 9);
  const cardUsers = await getMany('users', pageRows.flatMap(row => [row.host_id, ...row.participant_ids.slice(0, 3)]));
  const items = await Promise.all(pageRows.map(row => activityCard(row, undefined, cardUsers)));
  res.json({ items, more: matches.length > offset + 9 });
});
activities.get('/activities/:id', async (req, res) => {
  const activityId = id(req.params.id);
  const row = await lockActivity(activityId);
  const key = req.viewer ? await get('requestKeys', activityId + '_' + req.viewer.id) : null;
  const request = key ? await get('participationRequests', key.id) : null;
  const canAccess = Boolean(req.viewer && (row.host_id === req.viewer.id || request?.status === 'accepted'));
  const saved = req.viewer ? Boolean(await get('savedActivities', req.viewer.id + '_' + activityId)) : false;
  const result = { ...await activityCard(row), requirements: row.requirements, rules: row.rules, extra: row.extra,
    participants: await activeMembers(activityId), request: request ? { id: request.id, status: request.status } : null, canAccess, saved };
  if (canAccess) Object.assign(result, await get('activityPrivate', activityId));
  res.json(result);
});

async function activityValues(input, context, existing) {
  const categoryId = id(input.category_id);
  const category = await get('categories', categoryId, context);
  requireThat(category, 400, 'Choose an existing category.');
  const unchanged = existing?.category_id === categoryId && existing.subcategory === input.subcategory;
  const subcategory = category.subcategories.length && !unchanged ? choice(input.subcategory, category.subcategories, 'subcategory') : str(input.subcategory, 60, 'subcategory');
  const startsAt = new Date(input.starts_at);
  requireThat(typeof input.starts_at === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(input.starts_at) && !isNaN(startsAt) && startsAt > new Date(), 400, 'Choose a future date and time.');
  const fee = Number(input.fee ?? 0);
  requireThat(Number.isFinite(fee) && fee >= 0 && fee <= 1000000 && Math.abs(fee * 100 - Math.round(fee * 100)) < .001, 400, 'Enter a valid fee.');
  const mode = choice(input.mode, ['in-person', 'online'], 'format');
  const row = { category_id: categoryId, title: str(input.title, 100, 'title', 5), subcategory, description: str(input.description, 4000, 'description', 10), mode,
    location: mode === 'online' ? 'Online' : str(input.location, 100, 'general location', 2), starts_at: startsAt,
    capacity: number(input.capacity, 1, 50, 'capacity'), fee, skill: choice(input.skill || 'all', ['all', 'beginner', 'intermediate', 'advanced'], 'skill'),
    image: image(input.image), requirements: str(input.requirements, 1000, 'requirements'), rules: str(input.rules, 1000, 'rules'),
    extra: Object.fromEntries(category.fields.map(label => [label, str(input.extra?.[label], 500, label)])) };
  row.search_grams = searchGrams(row);
  return { row, privateDetails: { meeting: str(input.meeting, 500, 'private meeting information', 2), instructions: str(input.instructions, 1000, 'private instructions') } };
}
activities.post('/activities', async (req, res) => {
  const userId = viewer(req, 'verified');
  const result = await atomic(async context => {
    const { row, privateDetails } = await activityValues(req.body, context);
    const activity = await insert('activities', { ...row, host_id: userId, status: 'open', participant_ids: [] }, context);
    await put('activityPrivate', activity.id, privateDetails, context);
    await put('activityMemberships', userId + '_' + activity.id, { user_id: userId, activity_id: activity.id, host: true }, context);
    return activity;
  });
  res.status(201).json({ id: result.id });
});
activities.patch('/activities/:id', async (req, res) => {
  const userId = viewer(req, 'verified');
  const activityId = id(req.params.id);
  await atomic(async context => {
    const row = await lockActivity(activityId, context);
    requireThat(row.host_id === userId, 403, 'Only the host can edit this activity.');
    requireThat(row.status === 'open', 409, 'This activity is closed.');
    if (req.body.status === 'completed') {
      requireThat(row.starts_at <= new Date(), 409, 'Complete the activity after its scheduled start.');
      await put('activities', activityId, { ...row, status: 'completed' }, context);
      for (const memberId of [userId, ...(await activeMembers(activityId, context)).map(member => member.id)]) await notify(memberId, 'An activity ended. You can now leave a review.', '/activities/' + activityId, context);
    } else {
      const details = await get('activityPrivate', activityId, context);
      const values = await activityValues({ ...row, ...details, starts_at: row.starts_at.toISOString(), ...req.body }, context, row);
      requireThat(values.row.capacity >= row.participant_ids.length, 409, 'Capacity cannot be lower than the number of accepted participants.');
      await put('activities', activityId, { ...row, ...values.row }, context);
      await put('activityPrivate', activityId, values.privateDetails, context);
      const changed = ['starts_at', 'title', 'location', 'fee', 'requirements', 'rules'].some(field => String(values.row[field]) !== String(row[field])) || values.privateDetails.meeting !== details.meeting || values.privateDetails.instructions !== details.instructions;
      if (changed) for (const member of await activeMembers(activityId, context)) await notify(member.id, 'The host updated ' + values.row.title + '. Check the latest details.', '/activities/' + activityId, context);
    }
  });
  res.status(204).end();
});
activities.delete('/activities/:id', async (req, res) => {
  const userId = viewer(req, 'verified');
  const activityId = id(req.params.id);
  await atomic(async context => {
    const row = await lockActivity(activityId, context);
    requireThat(row.host_id === userId, 403, 'Only the host can cancel this activity.');
    requireThat(row.status === 'open', 409, 'This activity is closed.');
    await cancelActivity(activityId, context);
  });
  res.status(204).end();
});
activities.post('/activities/:id/join', async (req, res) => {
  const userId = viewer(req, 'verified');
  const activityId = id(req.params.id);
  const introduction = str(req.body.introduction, 500, 'introduction');
  const result = await atomic(async context => {
    const row = await lockActivity(activityId, context);
    requireThat(row.host_id !== userId, 409, 'You are hosting this activity.');
    requireThat(isUpcoming(row), 409, 'This activity is closed.');
    requireThat(!await blocked(row.host_id, userId, context), 403, 'You cannot join this activity.');
    const key = await get('requestKeys', activityId + '_' + userId, context);
    const existing = key ? await get('participationRequests', key.id, context) : null;
    requireThat(!existing || existing.status === 'cancelled', 409, 'You already have a request.');
    requireThat(row.participant_ids.length < row.capacity, 409, 'This activity is full.');
    const request = existing ? { ...existing, introduction, status: 'pending' } : await insert('participationRequests', { activity_id: activityId, user_id: userId, introduction, status: 'pending', attended: null }, context);
    await put('participationRequests', request.id, request, context);
    await put('requestKeys', activityId + '_' + userId, { id: request.id }, context);
    await put('activityMemberships', userId + '_' + activityId, { user_id: userId, activity_id: activityId, host: false }, context);
    await notify(row.host_id, 'A new participant requested to join your activity.', '/activities/' + activityId + '/manage', context);
    return request;
  });
  res.status(201).json({ id: result.id });
});
activities.get('/activities/:id/requests', async (req, res) => {
  const userId = viewer(req);
  const activityId = id(req.params.id);
  const row = await lockActivity(activityId);
  requireThat(row.host_id === userId, 403, 'Only the host can view requests.');
  const requests = await list('participationRequests', { where: [['activity_id', '==', activityId]] });
  res.json(await Promise.all(requests.sort((a, b) => b.created_at - a.created_at).map(async request => {
    const user = await get('users', request.user_id);
    return { ...request, name: user.name, avatar: user.avatar, verification: user.verification, rating: rating(user) };
  })));
});
activities.patch('/join-requests/:id', async (req, res) => {
  const userId = viewer(req);
  const requestId = id(req.params.id);
  await atomic(async context => {
    const request = await get('participationRequests', requestId, context);
    requireThat(request, 404, 'Request not found.');
    const row = await lockActivity(request.activity_id, context);
    const host = row.host_id === userId;
    requireThat(host || request.user_id === userId, 403, 'You cannot update this request.');
    if (typeof req.body.attended === 'boolean') {
      requireThat(host && row.status === 'completed' && request.status === 'accepted', 403, 'Attendance is available to the host after completion.');
      await put('participationRequests', requestId, { ...request, attended: Number(req.body.attended) }, context);
      return;
    }
    requireThat(isUpcoming(row), 409, 'This activity is closed.');
    const status = choice(req.body.status, host ? ['accepted', 'declined', 'waitlisted'] : ['cancelled'], 'request status');
    requireThat((host ? ['pending', 'waitlisted'] : ['pending', 'waitlisted', 'accepted']).includes(request.status) || (host && request.status === 'accepted' && status === 'declined'), 409, 'This request has already been handled.');
    let participants = row.participant_ids;
    if (status === 'accepted') {
      requireThat(participants.length < row.capacity, 409, 'This activity is full.');
      const applicant = await get('users', request.user_id, context);
      requireThat(applicant.status === 'active' && applicant.verification === 'verified', 409, 'The applicant is no longer eligible.');
      requireThat(!await blocked(row.host_id, request.user_id, context), 403, 'This participant is blocked.');
      participants = [...new Set([...participants, request.user_id])];
    }
    if (status === 'cancelled' || (status === 'declined' && request.status === 'accepted')) participants = participants.filter(member => member !== request.user_id);
    await put('activities', row.id, { ...row, participant_ids: participants }, context);
    await put('participationRequests', requestId, { ...request, status }, context);
    if (host) await notify(request.user_id, 'Your participation request was ' + status + '.', '/activities/' + row.id, context);
  });
  res.status(204).end();
});
activities.get('/my-activities', async (req, res) => {
  const userId = viewer(req);
  const memberships = await list('activityMemberships', { where: [['user_id', '==', userId]] });
  const result = await Promise.all(memberships.map(async membership => {
    const row = await get('activities', membership.activity_id);
    if (!row) return null;
    const key = await get('requestKeys', row.id + '_' + userId);
    const request = key ? await get('participationRequests', key.id) : null;
    return { ...await activityCard(row), participation: request?.status || null };
  }));
  res.json(result.filter(Boolean).sort((a, b) => b.starts_at - a.starts_at));
});
activities.get('/my-requests', async (req, res) => {
  const requests = await list('participationRequests', { where: [['user_id', '==', viewer(req)]] });
  res.json(await Promise.all(requests.sort((a, b) => b.created_at - a.created_at).map(async row => ({ ...row, title: (await get('activities', row.activity_id))?.title || '' }))));
});
activities.get('/saved-activities', async (req, res) => {
  const saved = await list('savedActivities', { where: [['user_id', '==', viewer(req)]] });
  const rows = await Promise.all(saved.map(row => get('activities', row.activity_id)));
  res.json(await Promise.all(rows.filter(Boolean).sort((a, b) => a.starts_at - b.starts_at).map(row => activityCard(row))));
});
activities.post('/saved-activities', async (req, res) => {
  const userId = viewer(req);
  const activityId = id(req.body.activity_id);
  await atomic(async context => {
    await lockActivity(activityId, context);
    await put('savedActivities', userId + '_' + activityId, { user_id: userId, activity_id: activityId }, context);
  });
  res.status(201).json({ id: activityId });
});
activities.delete('/saved-activities/:id', async (req, res) => {
  await remove('savedActivities', viewer(req) + '_' + id(req.params.id));
  res.status(204).end();
});
