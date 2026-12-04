import { Bookmark, Calendar, MapPin, Share2, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, useAction, useResource } from './api.js';
import { coverFor, date, fee, manilaInput } from './data.js';
import { useSession } from './session.jsx';
import { DemoLabel } from './member-pages.jsx';
import { ButtonLink, Empty, Field, Person, Photo, Report, Status } from './ui.jsx';

export function Activity() {
  const { id } = useParams();
  const { user } = useSession();
  const result = useResource('/activities/' + id);
  const action = useAction(result.reload);
  const item = result.data;
  if (!item) return <main id="main" className="wrap page"><Status {...result}/></main>;
  const host = { id: item.host_id, name: item.host, avatar: item.host_avatar, rating: item.host_rating, verification: item.host_verification };
  const own = user?.id === item.host_id;
  const upcoming = item.status === 'open' && new Date(item.starts_at) > new Date();
  const spotLabel = item.slots === 1 ? 'spot' : 'spots';
  return <main id="main" className="wrap page">
    <Link className="text-button" to="/explore">‹ Explore activities</Link>
    <div className="detail-cover"><Photo src={coverFor(item)}/><span>{item.category}</span></div>
    <div className="page-title activity-heading"><p className="eyebrow"><span/> {item.subcategory || item.category}</p><h1>{item.title}</h1>
      <div className="detail-meta"><span><Calendar size={18}/>{date(item.starts_at)} PHT</span><span><MapPin size={18}/>{item.location}</span></div></div>
    {item.is_demo && <div className="community-note"><DemoLabel>Fictional activity</DemoLabel> An illustrative community plan with fictional hosts, participants and reviews. No venue, ticket or trip is reserved. Create your own activity with registered members to arrange a real plan.</div>}
    <div className="detail-grid">
      <div className="stack">
        <section><h2>About this activity</h2><p className="preserve">{item.description}</p></section>
        {item.requirements && <section><h2>What to bring</h2><p className="preserve">{item.requirements}</p></section>}
        {item.rules && <section><h2>Ground rules</h2><p className="preserve">{item.rules}</p></section>}
        {Object.values(item.extra || {}).some(Boolean) && <section><h2>Activity details</h2><dl className="facts">{Object.entries(item.extra).filter(([,value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>}
        {item.canAccess && <section className="panel"><h2>Private meeting information</h2><p className="preserve">{item.meeting}</p>{item.instructions && <p className="preserve">{item.instructions}</p>}<Link className="line-link" to={'/messages/' + id}>Open group chat</Link></section>}
        <section><h2>Your host</h2><Person person={host}/></section>
        <section><h2>Accepted participants</h2>{item.participants.length ? item.participants.map(person => <Person key={person.id} person={person}/>) : <p className="muted">There are no accepted participants yet.</p>}</section>
        {item.canAccess && item.status === 'completed' && <ReviewForm id={id} people={[host, ...item.participants].filter(person => person.id !== user?.id)}/>}
      </div>
      <aside className="panel detail-aside stack">
        <div className="aside-price"><h2>{fee(item.fee)}</h2><span><UsersRound size={19}/> {item.status === 'completed' ? 'Activity completed' : item.status === 'cancelled' ? 'Activity cancelled' : item.slots + ' ' + spotLabel + ' left'}</span></div>
        <Status {...action}/>
        {!upcoming && <p className="notice">{item.status === 'open' ? 'This activity has started.' : 'This activity is ' + item.status + '.'}</p>}
        {own && <><ButtonLink to={'/activities/' + id + '/manage'}>Manage activity</ButtonLink>{upcoming && <ButtonLink to={'/activities/' + id + '/edit'} variant="secondary">Edit listing</ButtonLink>}</>}
        {!own && item.request && item.request.status !== 'cancelled' && <div className="notice"><strong>Your request is {item.request.status}.</strong>
          {item.request.status === 'pending' && <p>The host will review your introduction. Check My activities for updates.</p>}
          {item.request.status === 'accepted' && <p>You’re in. Your meeting details and group chat are ready below.</p>}
          <Link to={item.request.status === 'accepted' ? '/messages/' + id : '/my-activities'}>{item.request.status === 'accepted' ? 'Open group chat' : 'View my activities'}</Link></div>}
        {!own && upcoming && item.slots === 0 && !item.request && <p className="notice">This group is full. <Link to="/explore?available=true">Find a plan with open spots</Link></p>}
        {!own && upcoming && ['pending', 'accepted', 'waitlisted'].includes(item.request?.status) && <button className="button secondary" disabled={action.pending} onClick={() => action.run(() => api('/join-requests/' + item.request.id, 'PATCH', { status: 'cancelled' }), 'Request withdrawn.')}>Withdraw request</button>}
        {!own && upcoming && item.slots > 0 && (!item.request || item.request.status === 'cancelled') && (
          !user ? <ButtonLink to="/login" state={{ next: '/activities/' + id }}>Log in to request</ButtonLink> :
          user.verification !== 'verified' ? <div className="stack compact"><p>Complete demo verification to request a place in this group.</p><ButtonLink to="/verification">Complete demo verification</ButtonLink></div> :
          <form className="stack compact" onSubmit={event => { event.preventDefault(); const introduction = new FormData(event.currentTarget).get('introduction'); action.run(() => api('/activities/' + id + '/join', 'POST', { introduction }), 'Request sent to the host.'); }}>
            <Field label="Introduce yourself (optional)"><textarea name="introduction" maxLength="500" rows="3"/></Field>
            <button className="button" disabled={action.pending}>Request to join</button>
          </form>)}
        <div className="actions">
          {user && <button className="button secondary" disabled={action.pending} onClick={() => action.run(() => item.saved
            ? api('/saved-activities/' + id, 'DELETE') : api('/saved-activities', 'POST', { activity_id: id }), item.saved ? 'Activity removed from saved plans.' : 'Activity saved.')}><Bookmark size={17}/>{item.saved ? 'Unsave' : 'Save'}</button>}
          <button className="button secondary" onClick={() => action.run(async () => {
            if (navigator.share) { try { await navigator.share({ title: item.title, url: window.location.href }); } catch (error) { if (error.name !== 'AbortError') throw error; } }
            else if (navigator.clipboard) await navigator.clipboard.writeText(window.location.href);
            else throw new Error('Copy the link from your browser address bar.');
          }, navigator.share ? '' : 'Activity link copied.')}><Share2 size={17}/> Share</button>
        </div>
        {user && !own && <Report kind="activity" target={item.id} action={action}/>}
      </aside>
    </div>
  </main>;
}

const metrics = ['communication', 'punctuality', 'respectfulness', 'reliability', 'overall'];
function ReviewForm({ id, people }) {
  const action = useAction();
  if (!people.length) return null;
  return <section className="panel stack"><h2>Leave a review</h2><Status {...action}/>
    <form className="form-grid" onSubmit={event => { event.preventDefault(); const data = Object.fromEntries(new FormData(event.currentTarget)); const form = event.currentTarget;
      action.run(async () => { await api('/reviews', 'POST', { activity_id: id, subject_id: data.subject_id, body: data.body,
        scores: Object.fromEntries(metrics.map(key => [key, Number(data[key])])) }); form.reset(); }, 'Review published.'); }}>
      <Field label="Participant"><select name="subject_id" required>{people.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}</select></Field>
      {metrics.map(metric => <Field key={metric} label={metric[0].toUpperCase() + metric.slice(1)}><select name={metric} required defaultValue=""><option value="" disabled>Select 1–5</option>{[1,2,3,4,5].map(score => <option key={score}>{score}</option>)}</select></Field>)}
      <Field label="Your review" wide><textarea name="body" required minLength="2" maxLength="1000"/></Field>
      <div><button className="button" disabled={action.pending}>Publish review</button></div>
    </form></section>;
}

function ActivityFields({ item, categories }) {
  const [selected, setSelected] = useState(String(item?.category_id || ''));
  const [mode, setMode] = useState(item?.mode || 'in-person');
  const category = categories.find(category => String(category.id) === selected);
  const original = item?.category_id === category?.id ? item?.subcategory : '';
  const subcategories = [...new Set([...(category?.subcategories || []), ...(original ? [original] : [])])];
  return <>
    <Field label="Title" wide><input name="title" required minLength="5" maxLength="100" defaultValue={item?.title}/></Field>
    <Field label="Category"><select required name="category_id" value={selected} onChange={event => setSelected(event.target.value)}><option value="">Choose a category</option>{categories.map(value => <option key={value.id} value={value.id}>{value.name}</option>)}</select></Field>
    <Field key={selected} label="Activity type">{category?.subcategories.length
      ? <select name="subcategory" required defaultValue={original}><option value="">Choose an activity type</option>{subcategories.map(value => <option key={value}>{value}</option>)}</select>
      : <input name="subcategory" maxLength="60" defaultValue={original}/>}</Field>
    <Field label="Description" wide><textarea name="description" rows="5" required minLength="10" maxLength="4000" defaultValue={item?.description}/></Field>
    <Field label="Format"><select name="mode" value={mode} onChange={event => setMode(event.target.value)}><option value="in-person">In person</option><option value="online">Online</option></select></Field>
    {mode === 'in-person' && <Field label="General location"><input name="location" placeholder="e.g. Quezon City" maxLength="100" required defaultValue={item?.location}/></Field>}
    <Field label={mode === 'online' ? 'Private meeting link or platform' : 'Private meeting address'} wide><input name="meeting" required maxLength="500" defaultValue={item?.meeting}/></Field>
    <Field label="Date and time (Philippines)"><input name="starts_at" type="datetime-local" required defaultValue={manilaInput(item?.starts_at)}/></Field>
    <Field label="Guest capacity"><input name="capacity" type="number" min="1" max="50" required defaultValue={item?.capacity || 4}/></Field>
    <Field label="Participation fee (₱)"><input name="fee" type="number" min="0" max="1000000" step=".01" defaultValue={item?.fee || 0}/></Field>
    {(category?.slug === 'sports' || category?.slug === 'gaming') && <Field label="Skill level"><select name="skill" defaultValue={item?.skill || 'all'}><option value="all">All levels welcome</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></Field>}
    <Field label="Cover image URL (optional)" wide><input name="image" placeholder="https://images.unsplash.com/…" maxLength="400" defaultValue={item?.image}/></Field>
    {category?.fields.map(label => <Field key={label} label={label}><input name={'extra:' + label} maxLength="500" defaultValue={item?.extra?.[label]}/></Field>)}
    <Field label="Requirements"><textarea name="requirements" maxLength="1000" defaultValue={item?.requirements}/></Field>
    <Field label="Rules"><textarea name="rules" maxLength="1000" defaultValue={item?.rules}/></Field>
    <Field label="Private instructions (optional)" wide><textarea name="instructions" maxLength="1000" defaultValue={item?.instructions}/></Field>
  </>;
}

export function EditActivity() {
  const { id } = useParams();
  const { user } = useSession();
  const categories = useResource('/categories');
  const activity = useResource(id ? '/activities/' + id : null);
  const navigate = useNavigate();
  const action = useAction();
  const item = activity.data;
  async function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    data.starts_at = new Date(data.starts_at + ':00+08:00').toISOString();
    data.extra = Object.fromEntries(Object.entries(data).filter(([key]) => key.startsWith('extra:')).map(([key,value]) => [key.slice(6),value]));
    await action.run(async () => { const result = await api(id ? '/activities/' + id : '/activities', id ? 'PATCH' : 'POST', data); navigate('/activities/' + (id || result.id)); });
  }
  return <main id="main" className="wrap page form-page">
    <div className="page-title"><h1>{id ? 'Edit your activity' : 'Create an activity'}</h1><p>Give people the details they need to decide whether to join.</p></div>
    <Status {...categories}/><Status {...activity}/><Status {...action}/>
    {item && item.host_id !== user.id && <p role="alert" className="notice error">Only the host can edit this activity.</p>}
    {categories.data && (!id || (item && item.host_id === user.id)) && <form className="panel form-grid" onSubmit={submit}>
      <ActivityFields item={item} categories={categories.data}/>
      <div className="actions wide"><button className="button" disabled={action.pending}>{id ? 'Save changes' : 'Publish activity'}</button><Link to={id ? '/activities/' + id : '/explore'}>Cancel</Link></div>
    </form>}
  </main>;
}

export function ManageActivity() {
  const { id } = useParams();
  const result = useResource('/activities/' + id);
  const requests = useResource('/activities/' + id + '/requests');
  const action = useAction(() => { result.reload(); requests.reload(); });
  const item = result.data;
  const started = item && new Date(item.starts_at) <= new Date();
  const open = item?.status === 'open';
  const mutate = (request, body) => action.run(() => api('/join-requests/' + request.id, 'PATCH', body), 'Request updated.');
  return <main id="main" className="wrap page stack">
    <div className="page-title"><Link to={'/activities/' + id}>Back to activity</Link><h1>Manage activity</h1>{item && <p>{item.title}</p>}</div>
    <Status {...result}/><Status {...requests}/><Status {...action}/>
    {requests.data && open && <div className="actions">{!started && <ButtonLink to={'/activities/' + id + '/edit'} variant="secondary">Edit activity</ButtonLink>}
      {started && <button className="button" disabled={action.pending} onClick={() => action.run(() => api('/activities/' + id, 'PATCH', { status: 'completed' }), 'Activity completed.')}>Mark complete</button>}
      <button className="button danger" disabled={action.pending} onClick={() => { if (window.confirm('Cancel this activity and notify participants?')) action.run(() => api('/activities/' + id, 'DELETE'), 'Activity cancelled.'); }}>Cancel activity</button></div>}
    {requests.data && <section className="stack"><h2>Participation requests</h2>
      {!requests.data.length && <Empty title="No requests yet"/>}
      {requests.data.map(request => <article key={request.id} className="panel stack compact"><Person person={{ ...request, id: request.user_id }}/><p>{request.introduction || 'No introduction provided.'}</p><strong className="status-label">{request.status}</strong>
        {open && !started && ['pending', 'waitlisted'].includes(request.status) && <div className="actions">{['accepted', 'declined', 'waitlisted'].filter(status => status !== request.status).map(status => <button key={status} className={'button ' + (status === 'accepted' ? '' : 'secondary')} disabled={action.pending} onClick={() => mutate(request, { status })}>{({ accepted: 'Accept', declined: 'Decline', waitlisted: 'Waitlist' })[status]}</button>)}</div>}
        {open && !started && request.status === 'accepted' && <div><button className="button secondary" disabled={action.pending} onClick={() => { if (window.confirm('Remove this participant and notify them?')) mutate(request, { status: 'declined' }); }}>Remove participant</button></div>}
        {item?.status === 'completed' && request.status === 'accepted' && <div className="actions">
          <span>{request.attended == null ? 'Attendance unrecorded' : request.attended ? 'Attended' : 'Absent'}</span>
          <button className="button secondary" disabled={action.pending} onClick={() => mutate(request, { attended: true })}>Mark attended</button>
          <button className="button secondary" disabled={action.pending} onClick={() => mutate(request, { attended: false })}>Mark absent</button></div>}
      </article>)}
    </section>}
  </main>;
}
