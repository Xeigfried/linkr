import { MessageCircle, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import { api, useAction, useResource } from './api.js';
import { date } from './data.js';
import { useSession } from './session.jsx';
import { Avatar, Empty, Field, Report, Status } from './ui.jsx';

export function Messages() {
  const { id } = useParams();
  const { user } = useSession();
  const [search, setSearch] = useState('');
  const chats = useResource('/conversations', 30000);
  const messages = useResource(id ? '/conversations/' + id + '/messages' : null);
  const send = useAction(messages.reload);
  const report = useAction();
  const [history, setHistory] = useState({ id: null, items: [], done: false });
  const older = useAction();
  const current = history.id === id ? history : { items: [], done: false };
  const all = [...new Map([...current.items, ...(messages.data || [])].map(row => [row.id, row])).values()].sort((a, b) => a.id - b.id);
  const updates = useResource(id && messages.data ? '/conversations/' + id + '/messages' + (all.length ? '?after=' + all.at(-1).id : '') : null, 15000);
  useEffect(() => {
    if (!updates.data?.length) return;
    setHistory(previous => ({ id, items: [...new Map([...(previous.id === id ? previous.items : []), ...updates.data].map(row => [row.id, row])).values()], done: previous.id === id ? previous.done : false }));
  }, [id, updates.data]);
  const selected = chats.data?.find(chat => String(chat.id) === id);
  const latest = all.at(-1)?.id;
  const reloadChats = chats.reload;
  useEffect(() => {
    if (!latest || !selected?.unread) return;
    let active = true;
    api('/conversations/' + id + '/read', 'PATCH', { message_id: latest }).then(() => { if (active) reloadChats(); }).catch(() => {});
    return () => { active = false; };
  }, [id, latest, selected?.unread, reloadChats]);
  return <main id="main" className="wrap page stack">
    <div className="page-title"><h1>Messages</h1><p>Coordinate plans with the people joining you.</p></div>
    <Status {...chats}/>
    <div className="chat-layout">
      <aside className="panel stack compact"><h2>Group chats</h2><Field label="Find a conversation"><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Activity name"/></Field>
        {chats.data?.length === 0 && <p>Activity chats appear when you host or are accepted.</p>}
        {chats.data?.filter(chat => chat.title.toLowerCase().includes(search.toLowerCase())).map(chat => <NavLink key={chat.id} className="chat-link" to={'/messages/' + chat.id}><MessageCircle size={18}/><span className="chat-preview"><strong>{chat.title}</strong><span>{chat.preview}</span>{chat.last_message && <small>{date(chat.last_message)}</small>}</span>{Boolean(chat.unread) && <strong className="unread">New</strong>}</NavLink>)}</aside>
      <section className="panel stack">
        {id ? <><div className="section-title"><h2>{selected?.title || 'Activity chat'}</h2><Link to={'/activities/' + id}>View plan</Link></div>{selected?.members?.length > 0 && <div className="avatar-group">{selected.members.map(member => <Link to={'/profiles/' + member.id} key={member.id} aria-label={'View ' + member.name}><Avatar item={member}/></Link>)}</div>}<Status {...messages}/><Status {...send}/><Status {...report}/><Status {...older}/>
          {messages.data && <>
            {messages.data.length >= 50 && !current.done && <div><button className="button secondary" disabled={older.pending} onClick={() => older.run(async () => {
              const rows = await api('/conversations/' + id + '/messages?before=' + all[0].id);
              setHistory({ id, items: [...rows, ...current.items, ...(messages.data || [])], done: rows.length < 50 });
            })}>Load earlier messages</button></div>}
            <div className="message-list">{all.length === 0 && <p>No messages yet. Start the conversation.</p>}
              {all.map(message => <article key={message.id} className={'bubble ' + (message.user_id === user.id ? 'mine' : '')}>
                <div><Avatar item={message}/><strong><Link to={'/profiles/' + message.user_id}>{message.name}</Link></strong><small>{date(message.created_at)}</small></div>
                <p className="preserve">{message.body}</p>{message.user_id !== user.id && <Report kind="message" target={message.id} action={report}/>}</article>)}</div>
            <form className="stack compact" key={id} onSubmit={event => { event.preventDefault(); const form = event.currentTarget; const body = new FormData(form).get('body');
              send.run(async () => { await api('/conversations/' + id + '/messages', 'POST', { body }); form.reset(); }); }}>
              <Field label="Message"><textarea name="body" rows="2" maxLength="2000" required/></Field>
              <div><button className="button" disabled={send.pending}><Send size={17}/> Send message</button></div>
            </form>
          </>}</> : <Empty title="Choose an activity chat"><p>Your messages will appear here.</p></Empty>}
      </section>
    </div>
  </main>;
}

const tabs = { verifications: 'Verification', reports: 'Reports', users: 'Members', activities: 'Activities', reviews: 'Reviews', support: 'Support', categories: 'Categories', audit: 'Audit log' };

function CategoryEditor({ category, action }) {
  return <form className="form-grid" onSubmit={event => {
    event.preventDefault();
    const form = event.currentTarget;
    const value = Object.fromEntries(new FormData(form));
    const split = list => list.split(',').map(item => item.trim()).filter(Boolean);
    action.run(async () => {
      await api('/admin/categories' + (category ? '/' + category.id : ''), category ? 'PATCH' : 'POST',
        { ...value, subcategories: split(value.subcategories), fields: split(value.fields) });
      if (!category) form.reset();
    }, category ? 'Category updated.' : 'Category added.');
  }}>
    <Field label="Category name"><input name="name" required minLength="2" maxLength="75" defaultValue={category?.name}/></Field>
    {!category && <Field label="URL slug"><input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength="40"/></Field>}
    <Field label="Activity types (comma-separated)"><input name="subcategories" defaultValue={category?.subcategories.join(', ')}/></Field>
    <Field label="Extra field labels (comma-separated)"><input name="fields" defaultValue={category?.fields.join(', ')}/></Field>
    <div><button className="button" disabled={action.pending}>{category ? 'Save category' : 'Add category'}</button></div>
  </form>;
}

export function Admin() {
  const { user } = useSession();
  const [tab, setTab] = useState('verifications');
  const [pages, setPages] = useState([]);
  const [filter, setFilter] = useState('pending');
  const paginated = !['categories', 'administrators'].includes(tab);
  const stats = useResource('/admin/stats', 30000);
  const records = useResource(tab === 'categories' ? '/categories' : '/admin/' + tab + (paginated ? '?limit=25' + (pages.length ? '&after=' + pages.at(-1) : '') + (['verifications', 'reports'].includes(tab) ? '&status=' + filter : '') : ''), 30000);
  const action = useAction(() => { records.reload(); stats.reload(); });
  const labels = { members: 'Account records', activities: 'Activities', reports: 'Open reports', pending: 'Pending community review', reviews: 'Reviews', administrators: 'Administrators', suspended: 'Suspended accounts', demoProfiles: 'Sample profiles' };
  function handle(event, endpoint) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    data.status = event.nativeEvent.submitter?.value;
    data.remove = Boolean(data.remove && data.status === 'resolved');
    action.run(() => api(endpoint, 'PATCH', data), 'Decision recorded.');
  }
  return <main id="main" className="wrap page stack">
    <div className="page-title"><p className="eyebrow">{user.is_owner ? 'Primary administrator' : 'Administrator'}</p><h1>Community administration</h1><p>Manage members, community access, activities and community safety.</p></div>
    <Status {...stats}/><Status {...records}/><Status {...action}/>
    {stats.data && <div className="stats">{Object.entries(stats.data).map(([key, value]) => <div className="panel" key={key}><strong>{value}</strong><span>{labels[key] || key}</span></div>)}</div>}
    <div className="tabs" aria-label="Administration sections">{Object.entries({ ...tabs, ...(user.is_owner ? { administrators: 'Administrators' } : {}) }).map(([key,label]) => <button key={key} aria-pressed={tab === key} onClick={() => { setTab(key); setPages([]); setFilter(key === 'verifications' ? 'pending' : 'open'); }}>{label}</button>)}</div>
    {['verifications', 'reports'].includes(tab) && <Field label="Show records"><select value={filter} onChange={event => { setFilter(event.target.value); setPages([]); }}><option value={tab === 'verifications' ? 'pending' : 'open'}>{tab === 'verifications' ? 'Pending verification' : 'Open reports'}</option><option value="all">All decisions and requests</option></select></Field>}
    {records.data?.length === 0 && tab !== 'categories' && <Empty title="No records in this view"/>}
    {tab === 'verifications' && records.data?.map(row => <article className="panel stack compact" key={row.id}>
      <div className="list-row"><Link to={'/profiles/' + row.user_id}>{row.name} (@{row.username})</Link><span className="status-label">{row.status}</span></div>
      <p>Community review request · {date(row.created_at)}</p>{row.note && <p>{row.note}</p>}
      {row.introduction && <p className="preserve"><strong>Member introduction:</strong> {row.introduction}</p>}
      {row.status === 'pending' && <form className="stack compact" onSubmit={event => handle(event, '/admin/verifications/' + row.id)}>
        <Field label="Reviewer note"><input name="note" maxLength="500"/></Field><div className="actions">
          <button className="button" value="verified" disabled={action.pending}>Approve</button><button className="button danger" value="rejected" disabled={action.pending}>Reject</button></div>
      </form>}</article>)}
    {tab === 'reports' && records.data?.map(row => <article className="panel stack compact" key={row.id}>
      <div className="list-row"><strong>{row.kind} #{row.target_id}</strong><span className="status-label">{row.status}</span></div>
      {(row.kind === 'activity' || row.kind === 'user') && <Link to={'/' + (row.kind === 'activity' ? 'activities' : 'profiles') + '/' + row.target_id}>View reported {row.kind}</Link>}
      <p className="preserve">{row.reason}</p>
      {row.status === 'open' && <form className="stack compact" onSubmit={event => handle(event, '/admin/reports/' + row.id)}>
        <Field label="Decision note"><input name="note" minLength="3" maxLength="500" required/></Field>
        {['activity', 'review'].includes(row.kind) && <label className="check"><input name="remove" type="checkbox"/> {row.kind === 'activity' ? 'Cancel this activity' : 'Remove this review'} when resolved</label>}
        <div className="actions"><button className="button" value="resolved" disabled={action.pending}>Resolve</button><button className="button secondary" value="dismissed" disabled={action.pending}>Dismiss</button></div>
      </form>}</article>)}
    {tab === 'users' && records.data?.map(row => <article className="panel stack compact" key={row.id}>
      <div className="list-row"><strong>{row.name} (@{row.username})</strong><span className="status-label">{row.status}</span></div>
      <p>Account #{row.id} · {row.is_owner ? 'Primary administrator' : row.role} · {row.verification}{row.is_demo ? ' · Sample profile' : ''}</p><p className="muted">{row.email}</p>
      {row.role !== 'admin' && <form className="stack compact" onSubmit={event => handle(event, '/admin/users/' + row.id + '/status')}>
        <Field label="Moderation note"><input name="note" minLength="3" maxLength="500" required/></Field>
        <div className="actions"><button className="button secondary" value="warning" disabled={action.pending}>Warn</button>
          {row.status === 'active' ? <button className="button danger" value="suspended" disabled={action.pending}>Suspend</button> : <button className="button" value="active" disabled={action.pending}>Restore access</button>}</div>
      </form>}</article>)}
    {tab === 'categories' && <section className="panel stack"><h2>Activity categories</h2>
      {records.data?.map(row => <details className="stack" key={row.id}><summary>{row.name}</summary><CategoryEditor category={row} action={action}/></details>)}
      <h3>Add an activity category</h3><CategoryEditor action={action}/></section>}
    {tab === 'activities' && records.data?.map(row => <article className="panel stack compact" key={row.id}><div className="list-row"><Link to={'/activities/' + row.id}>{row.title}</Link><span className="status-label">{row.status}</span></div><p>{date(row.starts_at)} · Host #{row.host_id}</p>{row.status === 'open' && <form className="form-grid" onSubmit={event => { event.preventDefault(); const note = new FormData(event.currentTarget).get('note'); action.run(() => api('/admin/activities/' + row.id, 'PATCH', { note }), 'Activity cancelled and participants notified.'); }}><Field label="Moderation reason"><input name="note" required minLength="3" maxLength="500"/></Field><div><button className="button danger" disabled={action.pending}>Cancel activity</button></div></form>}</article>)}
    {tab === 'reviews' && records.data?.map(row => <article className="panel stack compact" key={row.id}><div className="list-row"><Link to={'/profiles/' + row.subject_id}>Profile #{row.subject_id}</Link><strong>★ {row.overall}/5</strong></div><p>{row.body}</p><Link to={'/activities/' + row.activity_id}>View completed activity</Link><form className="form-grid" onSubmit={event => { event.preventDefault(); const note = new FormData(event.currentTarget).get('note'); if (window.confirm('Remove this review and its rating?')) action.run(() => api('/admin/reviews/' + row.id, 'PATCH', { note, remove: true }), 'Review removed and rating recalculated.'); }}><Field label="Removal reason"><input name="note" required minLength="3" maxLength="500"/></Field><div><button className="button danger" disabled={action.pending}>Remove review</button></div></form></article>)}
    {tab === 'support' && records.data?.map(row => <article className="panel stack compact" key={row.id}><div className="list-row"><h2>{row.topic} · #{row.id}</h2><span className="status-label">{row.status}</span></div><Link to={'/profiles/' + row.user_id}>{row.name}</Link><p className="preserve">{row.body}</p><form className="stack compact" onSubmit={event => { event.preventDefault(); const value = Object.fromEntries(new FormData(event.currentTarget)); action.run(() => api('/admin/support/' + row.id, 'PATCH', value), 'Support reply saved and member notified.'); }}><Field label="Private reply"><textarea name="reply" required minLength="3" maxLength="2000" defaultValue={row.reply}/></Field><Field label="Request status"><select name="status" defaultValue={row.status}><option value="open">Open</option><option value="resolved">Resolved</option></select></Field><div><button className="button" disabled={action.pending}>Send reply</button></div></form></article>)}
    {tab === 'audit' && records.data?.map(row => <article className="panel list-row" key={row.id}><div><strong>{row.action} · #{row.target_id}</strong><p>{row.note}</p></div><small>{row.administrator} · {date(row.created_at)}</small></article>)}
    {tab === 'administrators' && <section className="panel stack"><h2>Administrator access</h2><p>Only the primary administrator can grant or revoke access. Use an existing active member’s account number from Members. Every change requires your current password, ends that member’s sessions, sends a notification and creates an audit entry.</p>
      {records.data?.map(row => <article className="list-row" key={row.id}><div><strong>{row.name} · #{row.id}</strong><p>{row.email}</p></div><span className="status-label">{row.is_owner ? 'Primary administrator · protected' : row.status}</span></article>)}
      <form className="form-grid" onSubmit={event => {
        event.preventDefault(); const form = event.currentTarget; const values = Object.fromEntries(new FormData(form)); const target = values.target; delete values.target;
        action.run(async () => { try { await api('/admin/administrators/' + target, 'PATCH', values); form.reset(); } finally { form.elements.currentPassword.value = ''; } }, 'Administrator access updated. The member must sign in again.');
      }}>
        <Field label="Member account number"><input name="target" type="number" min="1" step="1" required/></Field>
        <Field label="Access"><select name="role"><option value="admin">Grant administrator access</option><option value="member">Revoke administrator access</option></select></Field>
        <Field label="Reason for change"><input name="note" required minLength="3" maxLength="500"/></Field>
        <Field label="Your current password"><input name="currentPassword" type="password" autoComplete="current-password" required maxLength="128"/></Field>
        <div><button className="button" disabled={action.pending}>Save administrator access</button></div>
      </form><p className="muted">The primary administrator is protected from demotion, suspension and account deletion. Ownership transfers require private backend review.</p>
    </section>}
    {paginated && <nav className="actions" aria-label="Admin record pages"><button className="button secondary" disabled={!pages.length || records.loading || action.pending} onClick={() => setPages(previous => previous.slice(0, -1))}>Newer records</button><span>Page {pages.length + 1}</span><button className="button secondary" disabled={records.loading || action.pending || records.data?.length !== 25} onClick={() => setPages(previous => [...previous, records.data.at(-1).id])}>Older records</button></nav>}
  </main>;
}
