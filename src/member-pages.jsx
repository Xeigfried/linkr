import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useAction, useResource } from './api.js';
import { date } from './data.js';
import { useSession } from './session.jsx';
import { Avatar, ButtonLink, Empty, Field, Report, Status, Verified } from './ui.jsx';

export function DemoLabel({ children = 'Fictional member' }) {
  return <span className="demo-label">{children}</span>;
}
export function Community() {
  const [cursor, setCursor] = useState('');
  const [previous, setPrevious] = useState([]);
  const people = useResource('/community?limit=12' + (cursor ? '&after=' + cursor : ''));
  const items = [...previous, ...(people.data?.items || [])];
  return <main id="main" className="wrap page stack">
    <div className="section-title"><div className="page-title"><p className="eyebrow"><span/> Shared interests, different stories</p><h1>Meet the community.</h1><p>Start with something you have in common.</p></div><ButtonLink to="/explore" variant="secondary">Find an activity</ButtonLink></div>
    <p className="community-note">Profiles marked “Fictional member” are original demonstration characters. Their activities and reviews illustrate LINKR; they are not claims about real members or customer experiences. Portraits are stock photos; the pictured people are not these characters and did not write their reviews.</p>
    <Status {...people}/>
    <div className="member-grid">{items.map(person => <article className="panel member-card" key={person.id}>
      <Link className="member-identity" to={'/profiles/' + person.id}><Avatar item={person} size="large"/><h2>{person.name}</h2><span>@{person.username}</span></Link>
      <div className="actions">{person.is_demo && <DemoLabel/>}<Verified value={person.verification}/></div>
      <p className="muted">{person.location || 'Finding their people'}</p><p>{person.bio || 'A new face in the community. Say hello through a shared activity.'}</p>
      <p className="interest-tags">{person.interests?.split(',').slice(0, 3).map(interest => <span key={interest}>{interest.trim()}</span>)}</p>
      <div className="member-bottom"><span>{person.review_count ? '★ ' + person.rating + ' · ' + person.review_count + ' reviews' : 'New member · no reviews yet'}</span><Link to={'/profiles/' + person.id}>View profile</Link></div>
    </article>)}</div>
    {people.data?.more && <button className="button secondary load-more" disabled={people.loading} onClick={() => { setPrevious(items); setCursor(people.data.next); }}>Meet more members</button>}
  </main>;
}

const metrics = ['communication', 'punctuality', 'respectfulness', 'reliability', 'overall'];
export function ReviewCard({ review, refresh }) {
  const { user } = useSession();
  const [editing, setEditing] = useState(false);
  const action = useAction(refresh);
  return <article className="review-card">
    <div className="host-line"><Link className="host-line" to={'/profiles/' + review.author_id}><Avatar item={{ name: review.author, avatar: review.author_avatar }}/><strong>{review.author}</strong></Link><span className="review-rating" aria-label={review.overall + ' out of 5'}>★ {review.overall}/5</span></div>
    <div className="actions"><time className="muted">{date(review.created_at)}</time>{review.is_demo && <DemoLabel>Fictional review</DemoLabel>}</div>
    <Status {...action}/>
    {editing ? <form className="form-grid" onSubmit={event => { event.preventDefault(); const data = Object.fromEntries(new FormData(event.currentTarget)); action.run(async () => { await api('/reviews/' + review.id, 'PATCH', { body: data.body, scores: Object.fromEntries(metrics.map(metric => [metric, Number(data[metric])])) }); setEditing(false); }, 'Review updated.'); }}>
      <Field label="Your review" wide><textarea name="body" defaultValue={review.body} minLength="2" maxLength="1000" required/></Field>
      {metrics.map(metric => <Field key={metric} label={metric}><select name={metric} defaultValue={review.scores[metric]}>{[1,2,3,4,5].map(score => <option key={score}>{score}</option>)}</select></Field>)}
      <div className="actions wide"><button className="button" disabled={action.pending}>Save review</button><button className="button secondary" type="button" onClick={() => setEditing(false)}>Cancel</button></div>
    </form> : <><p className="preserve">{review.body}</p><dl className="review-scores">{Object.entries(review.scores).map(([metric, score]) => <div key={metric}><dt>{metric}</dt><dd>{score}/5</dd></div>)}</dl></>}
    <Link className="line-link" to={'/activities/' + review.activity_id}>{review.activity}</Link>
    {user?.id === review.author_id ? <div className="actions"><button className="text-button" onClick={() => setEditing(!editing)}>Edit review</button><button className="text-button danger-text" disabled={action.pending} onClick={() => { if (window.confirm('Delete your review? Your rating will also be removed.')) action.run(() => api('/reviews/' + review.id, 'DELETE'), 'Review deleted.'); }}>Delete review</button></div> : user && <Report kind="review" target={review.id} action={action}/>}
  </article>;
}

export function Support() {
  const session = useSession();
  const { user } = session;
  const requests = useResource(user ? '/support-requests' : null);
  const action = useAction(requests.reload);
  if (session.loading || session.error) return <main id="main" className="wrap page form-page"><Status {...session}/></main>;
  return <main id="main" className="wrap page form-page stack">
    <div className="page-title"><p className="eyebrow"><span/> A little help goes a long way</p><h1>How can we help?</h1><p>Keep account questions private and community concerns easy to report.</p></div>
    <div className="help-grid"><Link className="panel" to="/faq"><h2>Quick answers</h2><p>Joining, verification, fees and meeting details.</p></Link><Link className="panel" to="/safety"><h2>Stay safe</h2><p>Reporting, boundaries and meeting in public.</p></Link></div>
    <section className="panel stack"><h2>Contact the project moderators</h2><p>Signed-in members can send a private request and read the response here. Never include passwords, identity documents, payment details or an exact home address.</p>
      {user ? <><Status {...action}/><form className="stack" onSubmit={event => { event.preventDefault(); const form = event.currentTarget; const value = Object.fromEntries(new FormData(form)); action.run(async () => { const result = await api('/support-requests', 'POST', value); form.reset(); return result; }, 'Request received. Your reference and any moderator reply appear below.'); }}>
        <Field label="Topic"><select name="topic">{['Account','Activity','Privacy','Safety','Other'].map(topic => <option key={topic}>{topic}</option>)}</select></Field>
        <Field label="What happened?"><textarea name="body" minLength="10" maxLength="2000" rows="5" required/></Field><div><button className="button" disabled={action.pending}>Send private request</button></div>
      </form></> : <div className="stack compact"><p>Log in to send an in-app support request. Automatic email password recovery is not enabled. If you cannot sign in, use the private project-team contact channel provided with your course invitation.</p><div><ButtonLink to="/login">Log in for support</ButtonLink></div></div>}
    </section>
    {user && <section className="stack"><h2>Your requests</h2><Status {...requests}/>{requests.data?.length === 0 && <Empty title="No support requests"><p>Your private conversation with the moderators will appear here.</p></Empty>}
      {requests.data?.map(request => <article className="panel stack compact" key={request.id}><div className="list-row"><h3>{request.topic} · #{request.id}</h3><span className="status-label">{request.status}</span></div><p className="preserve">{request.body}</p><small>{date(request.created_at)}</small>{request.reply ? <div className="moderator-reply"><strong>Moderator reply</strong><p className="preserve">{request.reply}</p></div> : <p className="muted">Waiting for a moderator. Replies appear here; email delivery is not enabled.</p>}</article>)}
    </section>}
    <p className="muted">For a concern about a particular activity, member, message or review, use its Report control so moderators receive the relevant reference. LINKR is an academic platform and is not an emergency response service.</p>
  </main>;
}
