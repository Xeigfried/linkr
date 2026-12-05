import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { atomic, firestore, get, put } from '../server/firestore.js';
import { digest, hashPassword } from '../server/security.js';
import { searchGrams } from '../server/activities.js';
import { activityIdeas, activityPreferences, profiles, reviewLines } from './community-content.js';

const version = 'community-2026-v2';
const hour = 3600000, day = 24 * hour;
function avatar(index) {
  const skin = ['#d9a77e','#a9714d','#e8bb95','#8f5b3e','#c38b62','#edc7a3'][index % 6];
  const shirt = ['#183d2d','#66795d','#927b61','#405e68','#a06c51','#515a7b'][index % 6];
  const hair = ['#30251f','#211e1b','#4f362a','#443a2d'][index % 4];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" rx="80" fill="${index % 2 ? '#e6e4d5' : '#ccd8c4'}"/><circle cx="129" cy="27" r="35" fill="#fffefa" opacity=".3"/><path d="M22 160v-19c0-32 116-32 116 0v19" fill="${shirt}"/><path d="M65 106h30v24c-9 11-21 11-30 0" fill="${skin}"/><ellipse cx="80" cy="76" rx="37" ry="45" fill="${skin}"/><path d="M43 75V55c0-40 75-43 75 3v24l-10-30c-16 11-38 8-52 1z" fill="${hair}"/>${index % 3 === 0 ? `<path d="M43 69c-8 38-9 44-1 59h17V73M117 67c8 31 11 48 1 61h-15V74" fill="${hair}"/>` : ''}<path d="M61 78h9m20 0h9" stroke="#30251f" stroke-width="3" stroke-linecap="round"/><path d="M73 96q7 6 14 0" fill="none" stroke="#7d4636" stroke-width="2.5" stroke-linecap="round"/>${index % 5 === 0 ? '<path d="M55 71h20v16H55zm30 0h20v16H85zm-10 5h10" fill="none" stroke="#384a3b" stroke-width="2.5"/>' : ''}<path d="M61 126l19 14 19-14" fill="none" stroke="#fffefa" stroke-opacity=".55" stroke-width="3"/></svg>`;
}
mkdirSync(new URL('../public/media/', import.meta.url), { recursive: true });
for (let i = 0; i < profiles.length; i++) writeFileSync(new URL('../public/media/member-' + (i + 1) + '.svg', import.meta.url), avatar(i));
if (process.argv.includes('--assets-only')) { console.log('Prepared 48 original illustrated fictional avatars.'); process.exit(0); }

const planned = activityIdeas.map((idea, index) => {
  const pool = profiles.map((profile, i) => ({ ...profile, i })).filter(profile => (profile.topics.includes(idea[0]) || (idea[0] === 7 && profile.category === 3)) && !profile.newMember);
  const hosts = pool.filter(profile => profile.i < 42);
  const host = hosts[index % hosts.length].i;
  const capacity = [4, 6, 8, 5, 10][index % 5];
  const others = pool.filter(profile => profile.i !== host);
  const n = Math.min([0, 1, 2, capacity - 1, 3][index % 5], others.length);
  const members = Array.from({ length: n }, (_, j) => others[(index + j) % others.length].i);
  const pending = index % 9 === 0 ? others.find(profile => !members.includes(profile.i))?.i : undefined;
  return { idea, host, capacity, members, pending, completed: false };
});
for (const [index, category] of [1, 1, 2, 2, 3, 4, 5, 6].entries()) {
  const pool = profiles.map((profile, i) => ({ ...profile, i })).filter(profile => profile.topics.includes(category) && !profile.newMember);
  const selected = Array.from({ length: 7 }, (_, j) => pool[(index * 3 + j) % pool.length].i);
  const idea = activityIdeas.find(idea => idea[0] === category && (category !== 1 || idea[1] === (index ? 'Running' : 'Badminton')));
  planned.push({ idea, host: selected[0], capacity: 6, members: selected.slice(1), completed: true });
}
const counts = { users: profiles.length, activities: planned.length, participationRequests: planned.reduce((n, plan) => n + plan.members.length + Number(plan.pending !== undefined), 0), reviews: 80, messages: 24, verifications: profiles.filter(profile => !profile.newMember).length };
console.log(JSON.stringify({ seed: version, planned: counts, upcomingTypes: activityIdeas.length }));
if (!process.argv.includes('--apply')) { console.log('Dry run. Use --apply for an isolated namespace, or --apply --production for the live database.'); process.exit(0); }
if (!process.env.FIRESTORE_COLLECTION_PREFIX && !process.argv.includes('--production')) throw new Error('Production seeding requires --production.');
const db = firestore();
const prefix = process.env.FIRESTORE_COLLECTION_PREFIX || '';
const manifest = await atomic(async context => {
  const existing = await get('seedManifests', version, context);
  if (existing) {
    if (JSON.stringify(existing.counts) !== JSON.stringify(counts)) throw new Error('Seed version contents changed; use a reviewed new version.');
    return existing;
  }
  for (const profile of profiles) for (const identity of ['username:' + profile.username, 'email:' + profile.username + '@example.invalid']) {
    if (await get('identities', digest(identity), context)) throw new Error('A community identity already belongs to another record.');
  }
  const ids = {};
  for (const [name, n] of Object.entries(counts)) {
    const counter = await get('counters', name, context);
    const start = (counter?.value || 0) + 1;
    ids[name] = Array.from({ length: n }, (_, i) => start + i);
    await put('counters', name, { value: start + n - 1 }, context);
  }
  const created = { version, counts, ids, anchor: new Date(), state: 'building' };
  await put('seedManifests', version, created, context);
  return created;
});
if (manifest.state === 'completed') { console.log('This seed is already complete. No records were inserted or overwritten.'); await db.terminate(); process.exit(0); }
const anchor = manifest.anchor;
const ids = manifest.ids;
const documents = [];
const add = (collection, key, data) => documents.push({ collection, key: String(key), data: { ...data, seed_key: version + '/' + collection + '/' + key } });
const totals = new Map(ids.users.map(userId => [userId, { sum: 0, count: 0 }]));
let requestIndex = 0;
const planDates = [];
function upcomingDate(idea, index) {
  const localDate = new Date(anchor.getTime() + 8 * hour).toISOString().slice(0, 10);
  const clock = /late-night/i.test(idea[2]) ? '22' : /night|evening/i.test(idea[2]) ? '19' : /after-class/i.test(idea[2]) ? '18' : /golden-hour/i.test(idea[2]) ? '16' : idea[0] === 2 || idea[0] === 6 ? '20' : idea[1] === 'Running' ? '06' : idea[1] === 'Cycling' || idea[1] === 'Swimming' ? '07' : /morning/i.test(idea[2]) ? '09' : '15';
  const date = new Date(localDate + 'T' + clock + ':00:00+08:00');
  date.setTime(date.getTime() + (2 + index % 25) * day);
  const weekday = /Friday/i.test(idea[2]) ? 5 : /Sunday/i.test(idea[2]) ? 0 : /Saturday|Weekend/i.test(idea[2]) ? 6 : null;
  if (weekday !== null) while (new Date(date.getTime() + 8 * hour).getUTCDay() !== weekday) date.setTime(date.getTime() + day);
  return date;
}
for (const [index, plan] of planned.entries()) {
  const [category_id, subcategory, title, description, location, fee, image] = plan.idea;
  const activityId = ids.activities[index];
  const starts_at = plan.completed ? new Date(anchor.getTime() - (index - activityIdeas.length + 3) * day) : upcomingDate(plan.idea, index);
  planDates.push(starts_at);
  const participants = plan.members.map(member => ids.users[member]);
  const row = { id: activityId, category_id, subcategory, title: plan.completed ? ['Sunday','Saturday','Weekend'].reduce((text, word) => text.replace(word, 'Community'), title) + ' · completed example' : title,
    description, mode: location === 'Online' ? 'online' : 'in-person', location, fee, image: '/media/' + image + '.jpg', starts_at,
    host_id: ids.users[plan.host], capacity: plan.capacity, participant_ids: participants, status: 'seed_pending',
    skill: category_id <= 2 ? (index % 3 ? 'all' : 'beginner') : 'all',
    requirements: category_id === 2 ? 'Your own account and a stable connection. No purchases or account sharing required.' : 'Comfortable clothing, water, and any personal equipment you need. Tell the host about accessibility needs.',
    rules: 'Keep the plan platonic and respectful. Ask before taking photos. Communicate changes early. Fees are estimates; this example includes no payment or reservation.',
    extra: category_id === 2 ? { Platform: ['Valorant','League of Legends','Dota 2','Counter-Strike 2','Minecraft','Online chess'].includes(subcategory) ? 'PC' : 'Mobile / cross-platform', 'Server or region': 'Philippines / Southeast Asia', Rank: 'Casual to intermediate; no boosting', 'Preferred role': 'Flexible; share your preference', 'Game mode': subcategory === 'Valorant' ? 'Unrated' : subcategory === 'League of Legends' ? 'ARAM' : subcategory === 'Minecraft' ? 'Cooperative survival' : 'Casual / cooperative', 'Voice chat': 'Optional; respectful callouts' } : category_id === 4 ? { Destination: location, Duration: 'Day trip or short weekend', 'Estimated budget': '₱' + fee + ' per person, estimate only', 'General itinerary': description } : category_id === 5 ? { Subject: subcategory === 'Coding partner' ? 'JavaScript and web development' : 'Peer learning and independent work' } : category_id === 1 ? { 'Game format': 'Friendly small-group rotation', Equipment: 'Bring your own essentials; confirm any shared equipment in chat' } : {},
    is_demo: true, created_at: new Date(starts_at.getTime() - (plan.completed ? 10 : 3) * day) };
  if (!plan.completed) row.created_at = new Date(anchor.getTime() - (index % 9) * hour);
  row.search_grams = searchGrams(row);
  add('activities', activityId, row);
  add('activityPrivate', activityId, { meeting: location === 'Online' ? 'Fictional group room; no live meeting link is supplied.' : 'Fictional meeting point in ' + location + '. No venue is reserved.', instructions: 'Illustrative community data. Registered members should arrange real plans through their own activity.' });
  add('activityMemberships', row.host_id + '_' + activityId, { user_id: row.host_id, activity_id: activityId, host: true });
  for (const member of [...plan.members, ...(plan.pending === undefined ? [] : [plan.pending])]) {
    const userId = ids.users[member], requestId = ids.participationRequests[requestIndex++];
    const status = member === plan.pending ? 'pending' : 'accepted';
    add('participationRequests', requestId, { id: requestId, activity_id: activityId, user_id: userId, status, introduction: 'Fictional participation record for this shared-interest activity.', attended: plan.completed ? 1 : null, created_at: new Date(row.created_at.getTime() + hour) });
    add('requestKeys', activityId + '_' + userId, { id: requestId });
    add('activityMemberships', userId + '_' + activityId, { user_id: userId, activity_id: activityId, host: false });
  }
}
for (let group = 0; group < 8; group++) {
  const index = activityIdeas.length + group, plan = planned[index], members = [plan.host, ...plan.members];
  for (let j = 0; j < 10; j++) {
    const n = group * 10 + j, author_id = ids.users[members[j % 7]], subject_id = ids.users[members[(j % 7 + 1 + Math.floor(j / 7)) % 7]];
    const overall = n % 13 === 0 ? 3 : n % 4 === 0 ? 4 : 5;
    const subject = profiles[ids.users.indexOf(subject_id)];
    const body = reviewLines[n % reviewLines.length] + (n < 40 ? ' ' + subject.name.split(' ')[0] + ' made this ' + plan.idea[1].toLowerCase() + ' meetup easier to enjoy.' : ' I appreciated the ' + ['patient teamwork','clear updates','easygoing conversation','thoughtful pacing','friendly welcome'][group % 5] + ' during our ' + plan.idea[1].toLowerCase() + ' session.');
    const reviewId = ids.reviews[n];
    add('reviews', reviewId, { id: reviewId, activity_id: ids.activities[index], author_id, subject_id, overall, body, scores: { communication: overall, punctuality: Math.max(3, overall - Number(n % 7 === 0)), respectfulness: Math.min(5, overall + 1), reliability: overall, overall }, is_demo: true, created_at: new Date(planDates[index].getTime() + (2 + j) * hour) });
    add('reviewKeys', ids.activities[index] + '_' + author_id + '_' + subject_id, { id: reviewId });
    const total = totals.get(subject_id); total.sum += overall; total.count++;
  }
  for (let j = 0; j < 3; j++) {
    const messageId = ids.messages[group * 3 + j];
    add('messages', messageId, { id: messageId, activity_id: ids.activities[index], user_id: ids.users[members[j]], body: ['Hi everyone! This fictional example shows how a group coordinates its plan.', 'Thanks for the clear details. I will bring my own essentials.', 'Sounds good. Let us keep the pace comfortable for the group.'][j], is_demo: true, created_at: new Date(planDates[index].getTime() - (3 - j) * hour) });
  }
}
let verificationIndex = 0;
for (const [index, profile] of profiles.entries()) {
  const userId = ids.users[index], email = profile.username + '@example.invalid', total = totals.get(userId);
  const preferences = activityPreferences(profile, planned.filter(plan => plan.host === index).map(plan => plan.idea[1]), planned.filter(plan => plan.members.includes(index)).map(plan => plan.idea[1]));
  add('users', userId, { id: userId, name: profile.name, username: profile.username, email, birth: '1998-01-01',
    bio: profile.bio, location: profile.location, ...preferences, gaming: profile.gaming,
    avatar: '/media/member-' + (index + 1) + '.svg', cover: '/media/' + ({ 1: 'hoops', 2: 'gaming', 3: 'coffee', 4: 'hike', 5: 'study', 6: 'books' }[profile.category]) + '.jpg',
    role: 'member', status: 'active', verification: profile.newMember ? 'unverified' : 'verified', is_public: 0, session_version: 0, is_demo: true, login_disabled: true,
    rating_sum: total.sum, rating_count: total.count, created_at: new Date(anchor.getTime() - (profile.newMember ? 2 : 45 + index * 5) * day) });
  add('credentials', userId, { password_hash: await hashPassword(randomBytes(32).toString('hex')) });
  add('identities', digest('email:' + email), { user_id: userId });
  add('identities', digest('username:' + profile.username), { user_id: userId });
  if (!profile.newMember) {
    const verificationId = ids.verifications[verificationIndex++];
    add('verifications', verificationId, { id: verificationId, user_id: userId, status: 'verified', note: 'Fictional community account. No identity document was collected or validated.', reviewer_id: null, created_at: new Date(anchor.getTime() - 30 * day) });
  }
}
const seen = new Set();
for (const document of documents) {
  const path = document.collection + '/' + document.key;
  if (seen.has(path)) throw new Error('Duplicate seed path ' + path);
  seen.add(path);
}
let inserted = 0;
for (let offset = 0; offset < documents.length; offset += 300) {
  const part = documents.slice(offset, offset + 300);
  const refs = part.map(row => db.collection(prefix + row.collection).doc(row.key));
  const snapshots = await db.getAll(...refs);
  const batch = db.batch();
  for (const [i, row] of part.entries()) {
    if (snapshots[i].exists) { if (snapshots[i].data().seed_key !== row.data.seed_key) throw new Error('Refusing to overwrite unrelated data.'); }
    else { batch.create(refs[i], row.data); inserted++; }
  }
  await batch.commit();
}
const publish = db.batch();
for (const userId of ids.users) publish.update(db.collection(prefix + 'users').doc(String(userId)), { is_public: 1 });
for (const [index, plan] of planned.entries()) publish.update(db.collection(prefix + 'activities').doc(String(ids.activities[index])), { status: plan.completed ? 'completed' : 'open' });
publish.update(db.collection(prefix + 'seedManifests').doc(version), { state: 'completed', completed_at: new Date(), document_count: documents.length });
await publish.commit();
console.log(JSON.stringify({ inserted, documentCount: documents.length, profiles: profiles.length, activities: planned.length, reviews: 80, participantRelationships: counts.participationRequests, distinctReviewAuthors: new Set(documents.filter(row => row.collection === 'reviews').map(row => row.data.author_id)).size }));
await db.terminate();
