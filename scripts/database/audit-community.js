import assert from 'node:assert/strict';
import { existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { firestore, list } from '../../server/firestore.js';

const names = ['users','activities','categories','participationRequests','reviews','messages','activityMemberships'];
const records = Object.fromEntries(await Promise.all(names.map(async name => [name, await list(name)])));
const users = new Map(records.users.map(row => [row.id, row]));
const activities = new Map(records.activities.map(row => [row.id, row]));
const categories = new Map(records.categories.map(row => [row.id, row]));
const seeded = row => row.seed_key?.startsWith('community-2026-v2/');
const requests = new Map();
for (const row of records.participationRequests) {
  assert.ok(users.has(row.user_id) && activities.has(row.activity_id), 'Orphan participation record');
  const key = row.activity_id + '_' + row.user_id;
  assert.ok(!requests.has(key), 'Duplicate activity/user participation'); requests.set(key,row);
}
const coverage = [];
for (const category of categories.values()) for (const type of category.subcategories.length ? category.subcategories : ['Board games']) {
  const plans = records.activities.filter(row => row.category_id === category.id && row.subcategory === type && row.status === 'open' && row.starts_at > new Date());
  coverage.push({ category: category.name, type, upcoming: plans.length });
  if (!category.slug.startsWith('community-')) assert.ok(plans.length > 0, 'Missing upcoming type: ' + type);
}
for (const row of records.activities) {
  assert.ok(users.has(row.host_id) && categories.has(row.category_id), 'Orphan activity');
  if (seeded(row)) assert.ok(users.get(row.host_id).interests.toLowerCase().includes(row.subcategory.toLowerCase()), 'Fictional host preference should include their activity type');
  assert.ok(row.participant_ids.length <= row.capacity, 'Activity over capacity');
  const accepted = records.participationRequests.filter(request => request.activity_id === row.id && request.status === 'accepted').map(request => request.user_id).sort((a,b)=>a-b);
  assert.deepEqual([...row.participant_ids].sort((a,b)=>a-b),accepted,'Participant counts disagree');
  if (row.image?.startsWith('/media/')) assert.ok(existsSync(fileURLToPath(new URL('../../public'+row.image,import.meta.url))),'Missing cover asset');
  assert.notEqual(row.status,'seed_pending','Incomplete seed publication');
}
const uniqueReviews = new Set(), totals = new Map();
for (const row of records.reviews) {
  const activity = activities.get(row.activity_id);
  assert.ok(activity && activity.status === 'completed' && activity.starts_at < new Date(),'Review needs a completed past activity');
  assert.ok(users.has(row.author_id) && users.has(row.subject_id) && row.author_id !== row.subject_id,'Invalid review people');
  for (const userId of [row.author_id,row.subject_id]) assert.ok(activity.host_id === userId || (requests.get(activity.id+'_'+userId)?.status==='accepted' && requests.get(activity.id+'_'+userId)?.attended!==0),'Ineligible review');
  const key=activity.id+'_'+row.author_id+'_'+row.subject_id;assert.ok(!uniqueReviews.has(key),'Duplicate review');uniqueReviews.add(key);
  const total=totals.get(row.subject_id)||{sum:0,count:0};total.sum+=row.overall;total.count++;totals.set(row.subject_id,total);
}
for(const user of users.values()){const total=totals.get(user.id)||{sum:0,count:0};assert.equal(user.rating_sum||0,total.sum,'Rating sum mismatch');assert.equal(user.rating_count||0,total.count,'Rating count mismatch');if(seeded(user)){assert.equal(user.role,'member');assert.equal(user.login_disabled,true);assert.equal(user.is_demo,true);assert.ok(existsSync(fileURLToPath(new URL('../../public'+user.avatar,import.meta.url))),'Missing avatar');}}
for(const row of records.messages)assert.ok(activities.get(row.activity_id)?.host_id===row.user_id||requests.get(row.activity_id+'_'+row.user_id)?.status==='accepted','Message outside group');
const report={checkedAt:new Date().toISOString(),prefix:process.env.FIRESTORE_COLLECTION_PREFIX||'',totalUsers:users.size,totalFictionalProfiles:records.users.filter(user=>user.is_demo||user.bio?.startsWith('Fictional LINKR demonstration profile.')).length,newFictionalProfiles:records.users.filter(seeded).length,totalActivities:activities.size,newSeededActivities:records.activities.filter(seeded).length,distinctSeededHosts:new Set(records.activities.filter(seeded).map(row=>row.host_id)).size,
  activitiesPerCategory:records.categories.map(category=>({category:category.name,total:records.activities.filter(row=>row.category_id===category.id).length,upcoming:records.activities.filter(row=>row.category_id===category.id&&row.status==='open'&&row.starts_at>new Date()).length})),
  newSeededReviews:records.reviews.filter(seeded).length,totalReviews:records.reviews.length,distinctReviewAuthors:new Set(records.reviews.map(row=>row.author_id)).size,distinctSeededReviewAuthors:new Set(records.reviews.filter(seeded).map(row=>row.author_id)).size,ratingDistribution:Object.fromEntries([1,2,3,4,5].map(score=>[score,records.reviews.filter(row=>row.overall===score).length])),newParticipationRelationships:records.participationRequests.filter(seeded).length,acceptedSeededRelationships:records.participationRequests.filter(row=>seeded(row)&&row.status==='accepted').length,totalAcceptedRelationships:records.participationRequests.filter(row=>row.status==='accepted').length,totalParticipationRelationships:records.participationRequests.length,coverage,integrity:'passed'};
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(report,null,2));
console.log(JSON.stringify({...report,coverage:coverage.length+' supported types covered'},null,2));
await firestore().terminate();
