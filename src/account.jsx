import { BadgeCheck, Bell, Bookmark, CalendarDays, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, useAction, useResource } from './api.js';
import { date } from './data.js';
import { useSession } from './session.jsx';
import { ReviewCard } from './member-pages.jsx';
import { ActivityCard, Avatar, ButtonLink, Empty, Field, Report, Status, Verified } from './ui.jsx';

export function AuthPage({ register = false }) {
  const action = useAction();
  const { user, reload } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const next = typeof location.state?.next === 'string' && /^\/(?!\/)/.test(location.state.next) ? location.state.next : '/my-activities';
  useEffect(() => { if (user) navigate(next, { replace: true }); }, [user, next, navigate]);
  function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    action.run(async () => {
      if (register) await api('/auth/register', 'POST', { ...data, consent: data.consent === 'on' });
      await api('/auth/login', 'POST', { email: data.email, password: data.password });
      reload();
    });
  }
  return <main id="main" className="auth-layout wrap page">
    <div className="auth-photo"><img src="/media/study.jpg" alt=""/><p>Make time for the things you love.</p></div>
    <div className="panel auth-form stack">
      <div className="page-title"><p className="eyebrow"><span/> linkr.</p><h1>{register ? 'Find your people.' : 'Welcome back.'}</h1><p>{register ? 'Create your account to host and join activities.' : 'Log in to manage your plans.'}</p></div>
      <Status {...action}/>
      <form className="stack compact" onSubmit={submit}>
        {register && <><Field label="Full name"><input name="name" required minLength="2" maxLength="100" autoComplete="name"/></Field>
          <Field label="Username"><input name="username" required minLength="3" maxLength="30" pattern="[a-zA-Z0-9_]+" autoComplete="username"/></Field>
          <Field label="Date of birth (18+)"><input name="birth" type="date" required autoComplete="bday"/></Field></>}
        <Field label={register ? 'Email' : 'Email or username'}><input name="email" type={register ? 'email' : 'text'} required maxLength="254" autoComplete={register ? 'email' : 'username'}/></Field>
        <Field label="Password"><input name="password" type="password" required minLength={register ? 12 : undefined} maxLength="128" autoComplete={register ? 'new-password' : 'current-password'}/></Field>
        {register && <><Field label="Confirm password"><input name="confirm" type="password" required minLength="12" maxLength="128" autoComplete="new-password"/></Field>
          <div className="consent"><label className="check"><input type="checkbox" name="consent" required/> I agree to the community guidelines and privacy terms.</label>
            <div className="actions"><Link to="/guidelines">Guidelines</Link><Link to="/privacy">Privacy terms</Link></div></div></>}
        <button className="button" disabled={action.pending}>{register ? 'Create account' : 'Log in'}</button>
      </form>
      <p>{register ? 'Already have an account?' : 'New to LINKR?'} <Link to={register ? '/login' : '/register'} state={{ next }}>{register ? 'Log in' : 'Create an account'}</Link></p>
      {!register && <Link to="/support">Need help accessing your account?</Link>}
    </div>
  </main>;
}

export function Verification() {
  const result = useResource('/verification/status', 15000);
  const session = useSession();
  const [params] = useSearchParams();
  const next = params.get('next') || '';
  const returnTo = /^\/activities\/(?:new|\d+)(?:\/(?:edit|manage))?$/.test(next) ? next : '/explore';
  const action = useAction(() => { result.reload(); session.reload(); });
  const state = result.data?.status;
  const reloadSession = session.reload;
  const sessionVerification = session.user?.verification;
  useEffect(() => {
    if (state && sessionVerification && sessionVerification !== state) reloadSession();
  }, [state, sessionVerification, reloadSession]);
  return <main id="main" className="wrap page form-page stack">
    <div className="page-title"><p className="eyebrow"><span/> Community access</p><h1>Get ready to join.</h1><p>Request community access, then introduce yourself to a host.</p></div>
    <ol className="review-steps" aria-label="How community review works"><li><strong>1. Request access</strong><span>Confirm the guidelines and tell us what you enjoy.</span></li><li><strong>2. Administrator review</strong><span>Check this page or Notifications for the decision.</span></li><li><strong>3. Find your plan</strong><span>Request a place. The activity host confirms who joins.</span></li></ol>
    <Status {...result}/><Status {...action}/>
    {result.data && <section className="panel stack">
      <ShieldCheck size={36}/><h2>{({ unverified: 'Ready to start?', pending: 'Pending review', verified: 'Community access approved', rejected: 'Request rejected' })[state]}</h2>
      <p>A moderator reviews your request before you can host or join plans. Do not share government IDs, selfies, or personal documents. Community approval does not establish identity or guarantee safety.</p>
      {result.data.created_at && <p className="muted">Submitted {date(result.data.created_at)}{result.data.reviewed_at && <> · Reviewed {date(result.data.reviewed_at)}</>}</p>}
      {result.data.note && <p className="notice">Moderator note: {result.data.note}</p>}
      {state === 'pending' && <p role="status">Your request is with the administrator. This page checks for updates automatically, including when you return from another app.</p>}
      {['unverified', 'rejected'].includes(state) && <form className="stack" onSubmit={event => { event.preventDefault(); const introduction = new FormData(event.currentTarget).get('introduction'); action.run(() => api('/verification', 'POST', { confirm: true, introduction }), 'Your access request has been submitted.'); }}>
        <Field label="What kinds of plans interest you? (optional)"><textarea name="introduction" rows="3" maxLength="500" placeholder="For example, beginner badminton or a weekend study group."/></Field>
        <label className="check"><input type="checkbox" required/> I agree to the community guidelines and understand this is an access review.</label><div><button className="button" disabled={action.pending}>Submit review request</button></div></form>}
      {state === 'pending' && <div className="actions"><button className="button secondary" onClick={() => action.run(async () => { result.reload(); session.reload(); }, 'Status refreshed.')} disabled={action.pending}>Check review status</button><Link to="/notifications">Open notifications</Link></div>}
      {state === 'verified' && (session.user?.verification === 'verified' ? <div className="actions"><ButtonLink to={returnTo}>{returnTo === '/explore' ? 'Explore activities' : 'Continue to your activity'}</ButtonLink><ButtonLink variant="secondary" to="/activities/new">Create an activity</ButtonLink></div> : <p role="status">Updating your account access…</p>)}
    </section>}
  </main>;
}

export function Profile() {
  const [tab, setTab] = useState('reviews');
  const { id } = useParams();
  const { user } = useSession();
  const profile = useResource('/users/' + id);
  const reviews = useResource(profile.data?.is_public || user?.id === Number(id) ? '/users/' + id + '/reviews' : null);
  const blocks = useResource(user && user.id !== Number(id) ? '/blocks' : null);
  const action = useAction(blocks.reload);
  const item = profile.data;
  return <main id="main" className="wrap page stack">
    <Status {...profile}/><Status {...action}/>
    {item && <>
      <div className="profile-cover">{item.cover && <img src={item.cover} alt=""/>}</div>
      <div className="profile-name"><Avatar item={item} size="large"/><div className="page-title"><div className="actions"><Verified value={item.verification}/><span className="eyebrow">{item.account_label}</span></div><h1>{item.name}</h1><p>@{item.username} {item.location && '· ' + item.location}</p></div></div>
      {user?.id === item.id ? <div><ButtonLink to="/settings" variant="secondary">Edit profile</ButtonLink></div> :
        user && <div className="actions">{blocks.data && <button className="button secondary" disabled={action.pending}
          onClick={() => action.run(() => api('/users/' + id + '/block', blocks.data.some(row => row.id === item.id) ? 'DELETE' : 'POST'), 'Block settings updated.')}>
          {blocks.data.some(row => row.id === item.id) ? 'Unblock member' : 'Block member'}</button>}<Report kind="user" target={item.id} action={action}/></div>}
      {!item.is_public && user?.id !== item.id ? <p className="notice">This member has limited their public profile.</p> : <>
        <div className="profile-layout"><aside className="stack"><section className="panel stack compact"><h2>About {item.name.split(' ')[0]}</h2><p className="preserve">{item.bio || (item.account_label === 'Primary administrator' || item.account_label === 'Administrator' ? 'Helping keep the LINKR community welcoming and organized.' : 'Finding people who enjoy the same things.')}</p>
          {item.interests && <div className="interest-tags">{item.interests.split(',').map(interest => <span key={interest}>{interest.trim()}</span>)}</div>}<p className="muted">Member since {new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric' }).format(new Date(item.created_at))}</p>
          {item.preferences && <><h3>My kind of plan</h3><p>{item.preferences}</p></>}{item.gaming && <><h3>Gaming preferences</h3><p>{item.gaming}</p></>}</section>
          <section className="panel stack compact"><div className="rating-summary"><strong>{item.rating ? '★ ' + item.rating : (item.account_label || 'Member')}</strong><span>{item.review_count || 0} {item.review_count === 1 ? 'review' : 'reviews'}</span></div>{item.review_preview?.length > 0 && <p className="muted">{item.review_preview.length} sample review previews · separate from member reviews</p>}
            {[5,4,3,2,1].map(score => <div className="rating-bar" key={score}><span>{score} ★</span><progress max={item.review_count || 1} value={item.rating_distribution?.[score] || 0} aria-label={score + ' star reviews'}/><span>{item.rating_distribution?.[score] || 0}</span></div>)}</section>
        </aside><div className="stack"><div className="tabs" aria-label="Profile sections">{Object.entries({ reviews: 'Reviews', hosted: 'Hosted', joined: 'Joined', history: 'Completed' }).map(([key, label]) => <button key={key} aria-pressed={tab === key} onClick={() => setTab(key)}>{label}{key === 'reviews' ? ' · ' + (item.review_count || 0) + (item.review_preview?.length ? ' + ' + item.review_preview.length + ' previews' : '') : ''}</button>)}</div>
          {tab === 'reviews' ? <section className="panel stack"><h2>Member reviews</h2><Status {...reviews}/>{reviews.data?.length === 0 && <Empty title="A fresh start"><p>No reviews yet. Ratings appear after eligible completed activities.</p></Empty>}
            {reviews.data?.map(review => <ReviewCard key={review.id} review={review} refresh={() => { reviews.reload(); profile.reload(); }}/>)}</section> : <section className="panel stack"><h2>{({ hosted: 'Hosted activities', joined: 'Joined activities', history: 'Completed activities' })[tab]}</h2>
            {item[tab]?.length ? item[tab].map(activity => <Link className="profile-plan" key={activity.id} to={'/activities/' + activity.id}><strong>{activity.title}</strong><span className="muted">{date(activity.starts_at)} · {activity.status}</span></Link>) : <Empty title="No activities here yet"><p>Every activity history starts with a first plan.</p><ButtonLink to="/explore" variant="secondary">Explore activities</ButtonLink></Empty>}</section>}
          {tab === 'reviews' && user?.id === item.id && item.review_preview?.length > 0 && <section className="panel stack"><div><p className="eyebrow">Only visible to you</p><h2>Sample review preview · {item.review_preview.length}</h2><p className="muted">These examples use sample profiles. They were not submitted by members and do not count toward your rating.</p></div>{item.review_preview.map(review => <article className="review-card" key={review.author_id}><div className="host-line"><span className="host-line"><Avatar item={{ name: review.author, avatar: review.avatar }}/><strong>{review.author}</strong></span><span className="review-rating" aria-label={review.overall + ' out of 5'}>★ {review.overall}/5</span></div><p>{review.body}</p></article>)}</section>}
        </div></div>
      </>}
    </>}
  </main>;
}

export function MyActivities({ initialTab = 'upcoming' }) {
  const [tab, setTab] = useState(initialTab);
  const { user } = useSession();
  const activities = useResource('/my-activities');
  const saved = useResource('/saved-activities');
  const edit = useAction(saved.reload);
  const tabs = { upcoming: 'Upcoming', hosted: 'Hosted', joined: 'Joined', pending: 'Pending', saved: 'Saved', completed: 'Completed', cancelled: 'Cancelled' };
  const filters = {
    upcoming: item => item.status === 'open' && new Date(item.starts_at) > new Date() && (item.host_id === user.id || item.participation === 'accepted'),
    hosted: item => item.host_id === user.id, joined: item => item.participation === 'accepted',
    pending: item => ['pending', 'waitlisted'].includes(item.participation) && item.status === 'open',
    completed: item => item.status === 'completed', cancelled: item => item.status === 'cancelled'
  };
  const items = tab === 'saved' ? saved.data : activities.data?.filter(filters[tab]);
  return <main id="main" className="wrap page stack">
    <div className="section-title"><div className="page-title"><h1>My activities</h1><p>Keep track of your plans and participation requests.</p></div><ButtonLink to="/activities/new">Create an activity</ButtonLink></div>
    <div className="tabs">{Object.entries(tabs).map(([key, label]) => <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>{key === 'saved' ? <Bookmark size={16}/> : key === 'upcoming' ? <CalendarDays size={16}/> : null}{label}</button>)}</div>
    <Status {...(tab === 'saved' ? saved : activities)}/><Status {...edit}/>
    {items?.length === 0 && <Empty title="There are no activities in this view"><ButtonLink to="/explore" variant="secondary">Explore activities</ButtonLink></Empty>}
    <div className="card-grid">{items?.map(item => <div key={item.id} className="stack compact"><ActivityCard item={item} saved={tab === 'saved'}
      onSave={tab === 'saved' && !edit.pending ? id => edit.run(() => api('/saved-activities/' + id, 'DELETE'), 'Activity removed from saved plans.') : undefined}/>
      {item.host_id === user.id ? <ButtonLink variant="secondary" to={'/activities/' + item.id + '/manage'}>Manage activity</ButtonLink> : item.participation && <p className="status-label">Request: {item.participation}</p>}</div>)}</div>
  </main>;
}

export function Notifications() {
  const notifications = useResource('/notifications', 30000);
  const action = useAction(notifications.reload);
  const reload = notifications.reload;
  const unread = notifications.data?.filter(item => !item.is_read) || [];
  useEffect(() => {
    let active = true;
    api('/notifications/sync', 'POST').then(() => { if (active) reload(); }).catch(() => {});
    return () => { active = false; };
  }, [reload]);
  return <main id="main" className="wrap page form-page stack">
    <div className="page-title"><h1>Notifications</h1><p>Updates from your plans and conversations.</p></div><Status {...notifications}/><Status {...action}/>
    {unread.length > 0 && <div className="list-row"><p>{unread.length} unread in your latest updates</p><button className="button secondary" disabled={action.pending} onClick={() => action.run(() => api('/notifications', 'PATCH', { ids: unread.map(item => item.id) }), 'Displayed notifications marked as read.')}>Mark all shown read</button></div>}
    {notifications.data?.length === 0 && <Empty title="You’re all caught up"/>}
    {notifications.data?.map(item => <article key={item.id} className={'panel list-row ' + (!item.is_read ? 'notification-unread' : '')}><Bell size={20}/><div><Link to={item.href}>{item.body}</Link><p className="muted">{date(item.created_at)}</p></div>
      {!item.is_read && <button className="button secondary" disabled={action.pending} onClick={() => action.run(() => api('/notifications/' + item.id, 'PATCH', {}))}>Mark as read</button>}</article>)}
  </main>;
}

export function Settings() {
  const session = useSession();
  const user = session.user;
  const navigate = useNavigate();
  const blocks = useResource('/blocks');
  const preferences = useResource('/notification-preferences');
  const profile = useAction(session.reload);
  const password = useAction();
  const actions = useAction(blocks.reload);
  const notifications = useAction(preferences.reload);
  const deletion = useAction();
  function changeProfile(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    profile.run(() => api('/users/me', 'PATCH', { ...data, is_public: data.is_public === 'on' }), 'Profile saved.');
  }
  async function endSession(work) { await work(); session.reload(); navigate('/', { replace: true }); }
  return <main id="main" className="wrap page form-page stack">
    <div className="page-title"><h1>Account settings</h1><p>Manage your profile, privacy, and account access.</p></div>
    <section className="panel stack"><h2>Edit profile</h2><Status {...profile}/>
      <form className="form-grid" onSubmit={changeProfile}>
        <Field label="Display name"><input name="name" defaultValue={user.name} required maxLength="100"/></Field>
        <Field label="General location"><input name="location" defaultValue={user.location} maxLength="100"/></Field>
        <Field label="Biography" wide><textarea name="bio" defaultValue={user.bio} maxLength="1000"/></Field>
        <Field label="Interests" wide><input name="interests" defaultValue={user.interests} maxLength="350"/></Field>
        <Field label="My kind of plan (optional)" wide><input name="preferences" defaultValue={user.preferences || ''} maxLength="350" placeholder="Small groups, weekend mornings, accessible venues…"/></Field>
        <Field label="Gaming preferences (optional)" wide><input name="gaming" defaultValue={user.gaming || ''} maxLength="350" placeholder="Games, platform, region, roles or rank"/></Field>
        <Field label="Avatar image URL"><input name="avatar" defaultValue={user.avatar} maxLength="400"/></Field>
        <Field label="Cover image URL"><input name="cover" defaultValue={user.cover} maxLength="400"/></Field>
        <label className="check wide"><input name="is_public" type="checkbox" defaultChecked={Boolean(user.is_public)}/> Show biography, reviews, and history on my public profile</label>
        <div><button className="button" disabled={profile.pending}>Save profile</button></div>
      </form>
    </section>
    <section className="panel stack"><h2><BadgeCheck size={20}/> Verification</h2><p>Status: {user.verification}</p><Link to="/verification">View verification status</Link></section>
    <section className="panel stack"><h2><LockKeyhole size={20}/> Change password</h2><p>Changing your password ends all active sessions.</p><Status {...password}/>
      <form className="form-grid" onSubmit={event => { event.preventDefault(); const data = Object.fromEntries(new FormData(event.currentTarget)); password.run(() => endSession(() => api('/auth/password', 'PATCH', data))); }}>
        <Field label="Current password"><input name="currentPassword" type="password" autoComplete="current-password" required maxLength="128"/></Field>
        <Field label="New password"><input name="password" type="password" autoComplete="new-password" required minLength="12" maxLength="128"/></Field>
        <div><button className="button secondary" disabled={password.pending}>Change password</button></div>
      </form>
    </section>
    <section className="panel stack"><h2>Blocked members</h2><Status {...blocks}/><Status {...actions}/>
      {blocks.data?.length === 0 && <p>You haven’t blocked any members.</p>}
      {blocks.data?.map(member => <div key={member.id} className="list-row"><span>{member.name}</span><button className="button secondary" disabled={actions.pending} onClick={() => actions.run(() => api('/users/' + member.id + '/block', 'DELETE'), 'Member unblocked.')}>Unblock</button></div>)}
    </section>
    <section className="panel stack"><h2>Notification preferences</h2><Status {...preferences}/><Status {...notifications}/>
      {preferences.data && <form className="stack compact" onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        notifications.run(() => api('/notification-preferences', 'PATCH', { messages: data.has('messages'), reminders: data.has('reminders') }), 'Preferences saved.');
      }}>
        <label className="check"><input name="messages" type="checkbox" defaultChecked={Boolean(preferences.data.messages)}/> New group messages</label>
        <label className="check"><input name="reminders" type="checkbox" defaultChecked={Boolean(preferences.data.reminders)}/> Upcoming activity reminders</label>
        <div><button className="button secondary" disabled={notifications.pending}>Save preferences</button></div>
      </form>}
    </section>
    {user.role !== 'admin' && <><section className="panel stack"><h2>Deactivate account</h2><p>Deactivation closes access and ends your sessions. Contact the course team to restore access.</p><Status {...actions}/>
      <div><button className="button danger" disabled={actions.pending} onClick={() => { if (window.confirm('Deactivate this account and sign out all sessions?')) actions.run(() => endSession(() => api('/users/me/deactivate', 'POST', { confirm: 'DEACTIVATE' }))); }}>Deactivate account</button></div>
    </section>
    <section className="panel stack"><h2>Delete account</h2><p>Delete sign-in and profile information, end all sessions, and cancel activities you still host. Community and moderation records may remain under an anonymous account.</p><Status {...deletion}/>
      <form className="form-grid" onSubmit={event => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(event.currentTarget));
        deletion.run(() => endSession(() => api('/users/me', 'DELETE', data)));
      }}>
        <Field label="Type DELETE to confirm"><input name="confirm" required pattern="DELETE" autoComplete="off"/></Field>
        <Field label="Current password"><input name="password" type="password" required maxLength="128" autoComplete="current-password"/></Field>
        <div><button className="button danger" disabled={deletion.pending}>Delete account</button></div>
      </form>
    </section></>}
  </main>;
}
