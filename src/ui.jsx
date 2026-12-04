import { ArrowUpRight, BadgeCheck, Bookmark, Calendar, Globe2, MapPin, UsersRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from './api.js';
import { coverFor, date, fee } from './data.js';

export function ButtonLink({ to, children, variant = '', ...props }) {
  return <Link className={'button ' + variant} to={to} {...props}>{children}</Link>;
}

export function Status({ loading, error, reload, success }) {
  return <>
    {loading && <p role="status" className="notice">Loading…</p>}
    {error && <div className="notice error" role="alert">{error.message} {reload && <button type="button" className="text-button" onClick={reload}>Try again</button>}</div>}
    {success && <p className="notice good" role="status">{success}</p>}
  </>;
}

export function Field({ label, children, wide }) {
  return <label className={wide ? 'field wide' : 'field'}><span>{label}</span>{children}</label>;
}
export function Verified({ value }) {
  return value === 'verified' ? <span className="verified" title="Demo verified"><BadgeCheck size={17}/><span className="sr-only">Demo verified</span></span> : null;
}
export function Avatar({ item, size = '' }) {
  return <span className={'avatar ' + size}>{item.avatar
    ? <img src={item.avatar} alt=""/>
    : (item.name || '?').split(' ').slice(0, 2).map(part => part[0]).join('')}</span>;
}

export function ActivityCard({ item, onSave, saved }) {
  const Place = item.mode === 'online' ? Globe2 : MapPin;
  const spotLabel = item.slots === 1 ? 'spot' : 'spots';
  return <article className="activity-card">
    <Link to={'/activities/' + item.id} className="card-media" aria-label={'View ' + item.title}>
      <img src={coverFor(item)} alt="" loading="lazy"/><span className="card-category">{item.subcategory || item.category}</span>
    </Link>
    {onSave && <button type="button" aria-pressed={saved} onClick={() => onSave(item.id)} className="save-float" aria-label={(saved ? 'Unsave ' : 'Save ') + item.title}><Bookmark size={18} fill={saved ? 'currentColor' : 'none'}/></button>}
    <div className="card-content">
      <div className="card-meta"><span><Calendar size={15}/><time dateTime={item.starts_at}>{date(item.starts_at)}</time></span><span><Place size={15}/>{item.location}</span></div>
      <h3><Link to={'/activities/' + item.id}>{item.title}</Link></h3>
      <div className="host-line"><Avatar item={{ name: item.host, avatar: item.host_avatar }}/><span>{item.host}</span><Verified value={item.host_verification}/></div>
      <div className="card-bottom"><span><UsersRound size={16}/>{item.status === 'open' ? `${item.capacity - item.slots} joined · ${item.slots} ${spotLabel} left` : item.status}</span><strong>{fee(item.fee)}</strong></div>
    </div>
  </article>;
}

export function Empty({ title, children }) {
  return <div className="empty"><h3>{title}</h3>{children}</div>;
}

export function Person({ person }) {
  return <Link className="person" to={'/profiles/' + person.id}><Avatar item={person}/><span>{person.name}</span><Verified value={person.verification}/>
    {person.rating && <span className="muted">★ {person.rating}</span>}<ArrowUpRight size={16} className="person-arrow"/></Link>;
}

export function Report({ kind, target, action }) {
  return <details className="report"><summary>Report {kind}</summary>
    <form className="stack" onSubmit={event => { event.preventDefault(); const form = event.currentTarget; const reason = new FormData(form).get('reason');
      action.run(async () => { await api('/reports', 'POST', { kind, target_id: target, reason }); form.reset(); }, 'Report submitted.'); }}>
      <Field label="Reason"><textarea name="reason" minLength="5" maxLength="600" required/></Field>
      <button className="button secondary" disabled={action.pending}>Submit report</button>
    </form>
  </details>;
}
