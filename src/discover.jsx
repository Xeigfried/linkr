import { ArrowDownRight, ArrowRight, Compass, Search, ShieldCheck, Sparkles, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, useAction, useResource } from './api.js';
import { categoryIcons } from './data.js';
import { useSession } from './session.jsx';
import { ActivityCard, Avatar, ButtonLink, Empty, Field, Photo, Status } from './ui.jsx';

function CategoryStrip({ items = [], selected = '' }) {
  return <div className="categories">{items.map(item => {
    const Icon = categoryIcons[item.slug] || Compass;
    return <Link key={item.id} className={'category ' + (selected === item.slug ? 'selected' : '')} to={'/explore?category=' + item.slug}>
      <Icon size={22} strokeWidth={1.6}/><span>{item.name}</span></Link>;
  })}</div>;
}

export function Home() {
  const categories = useResource('/categories');
  const featured = useResource('/activities?available=true&sort=recent');
  const stories = useResource('/community-stories');
  const community = useResource('/community?limit=12&fictional=true');
  const navigate = useNavigate();
  return <main id="main">
    <section className="hero wrap">
      <div className="hero-copy">
        <p className="eyebrow"><span/> Find your people.</p>
        <h1>Good things are<br/>better <em>together.</em></h1>
        <p className="hero-description">A game after work. A new trail. A coffee that turns into a conversation. Make room for a shared plan.</p>
        <div className="hero-actions"><ButtonLink to="/explore">Explore activities <ArrowUpRightIcon/></ButtonLink><ButtonLink to="/activities/new" variant="secondary">Create an activity</ButtonLink></div>
      </div>
      <div className="hero-photo">
        <Photo src="/media/hero.jpg" alt="Basketball hoop and the court beneath it" fetchPriority="high"/>
        <div className="hero-tag"><span><UsersRound size={18}/></span><div><strong>Better with company</strong><small>Make plans in the Philippines</small></div></div>
      </div>
      <form className="hero-search" onSubmit={event => { event.preventDefault(); const q = new FormData(event.currentTarget).get('q').trim(); navigate('/explore?' + new URLSearchParams(q ? { q } : {})); }}>
        <Search size={21}/><label className="sr-only" htmlFor="hero-search">Search activities</label>
        <input id="hero-search" name="q" maxLength="100" placeholder="Try basketball, coffee, or a weekend hike…"/>
        <button type="submit" className="button">Search <ArrowRight size={17}/></button>
      </form>
    </section>
    <section className="wrap section categories-section" aria-labelledby="categories-heading">
      <div className="section-title"><h2 id="categories-heading">Find your kind of plan.</h2><Link className="line-link" to="/explore">All activities <ArrowRight size={16}/></Link></div>
      <Status {...categories}/><CategoryStrip items={categories.data || []}/>
    </section>
    <section className="wrap section featured" aria-labelledby="featured-heading">
      <div className="section-title"><div><p className="eyebrow"><span/> A little inspiration</p><h2 id="featured-heading">Plans worth making.</h2><p>Sports, games, study sessions and everything in between.</p></div><Link className="line-link" to="/explore">See what’s on <ArrowRight size={16}/></Link></div>
      <Status {...featured}/>
      {featured.data && !featured.data.items.length && <Empty title="No upcoming plans yet"><ButtonLink to="/activities/new">Host the first one</ButtonLink></Empty>}
      <div className="card-grid">{featured.data?.items.slice(0, 6).map(item => <ActivityCard key={item.id} item={item}/>)}</div>
    </section>
    {community.data?.items.length > 0 && <section className="wrap section"><div className="section-title"><div><p className="eyebrow"><span/> Different people. Shared interests.</p><h2>Someone shares your kind of thing.</h2></div><Link className="line-link" to="/community">Meet the community</Link></div><p className="community-note">Meet original fictional characters created to illustrate the community. Their example activities and reviews are labeled throughout LINKR.</p><div className="community-preview">{[0,4,8,10].map(index => community.data.items[index]).filter(Boolean).map(person => <Link className="panel preview-person" to={'/profiles/' + person.id} key={person.id}><Avatar item={person} size="large"/><strong>{person.name}</strong><span className="muted">{person.location}</span><p>{person.interests}</p>{person.is_demo && <span className="demo-label">Fictional member</span>}</Link>)}</div></section>}
    {stories.data?.length > 0 && <section className="community-section section"><div className="wrap">
      <div className="section-title"><div><p className="eyebrow"><span/> After the activity</p><h2>Good company leaves an impression.</h2></div></div>
      <div className="card-grid">{stories.data.map(review => <article className="panel story-card" key={review.id}>
        <Link className="host-line" to={'/profiles/' + review.subject_id}><Avatar item={{ name: review.subject, avatar: review.subject_avatar }}/><strong>{review.subject}</strong><span className="review-rating" aria-label={review.overall + ' out of 5 stars'}>★ {review.overall}/5</span></Link>
        {review.is_demo && <span className="demo-label">Fictional review · completed example</span>}<blockquote>{review.body}</blockquote><p className="muted">Reviewed by <Link to={'/profiles/' + review.author_id}>{review.author}</Link></p>
        <Link className="line-link" to={'/activities/' + review.activity_id}>{review.activity} <ArrowRight size={16}/></Link>
      </article>)}</div>
    </div></section>}
    <section className="how section">
      <div className="wrap"><h2>How LINKR works</h2>
        <div className="steps">
          <div><Compass/><h3>Find something you like</h3><p>Browse plans by interest, location, or date.</p></div>
          <div><UsersRound/><h3>Ask to join</h3><p>Introduce yourself and let the host know why you’d like to come.</p></div>
          <div><Sparkles/><h3>Show up</h3><p>Once accepted, chat with the group and get the meeting details.</p></div>
        </div>
      </div>
    </section>
    <section className="wrap section"><div className="safety-block"><ShieldCheck size={40}/><div><h2>A community built on respect</h2><p>Use demo verification, keep meeting details private, and report concerns to moderators.</p></div><ButtonLink to="/safety" variant="light">Safety center</ButtonLink></div></section>
  </main>;
}

function ArrowUpRightIcon() { return <ArrowDownRight size={18} className="rotate-arrow"/>; }

function ListResults({ params, user }) {
  const [page, setPage] = useState(1);
  const [previous, setPrevious] = useState([]);
  const current = new URLSearchParams(params);
  current.set('page', String(page));
  const result = useResource('/activities?' + current);
  const saved = useResource(user ? '/saved-activities' : null);
  const save = useAction(saved.reload);
  const items = [...previous, ...(result.data?.items || [])];
  const savedIds = new Set(saved.data?.map(item => item.id) || []);
  function toggle(id) {
    save.run(() => savedIds.has(id) ? api('/saved-activities/' + id, 'DELETE') : api('/saved-activities', 'POST', { activity_id: id }));
  }
  return <>
    <Status {...result}/><Status {...save}/>
    {result.data && items.length > 0 && <p className="results-count" role="status">{items.length}{result.data.more ? '+' : ''} {items.length === 1 ? 'activity' : 'activities'} to explore</p>}
    {result.data && !items.length && <Empty title="No activities fit these filters"><Link to="/explore">Clear filters</Link></Empty>}
    <div className="card-grid">{items.map(item => <ActivityCard key={item.id} item={item} onSave={saved.data && !save.pending ? toggle : undefined} saved={savedIds.has(item.id)}/>)}</div>
    {result.data?.more && <button className="button secondary load-more" onClick={() => { setPrevious(items); setPage(page + 1); }}>Load more activities</button>}
  </>;
}

export function Explore() {
  const categories = useResource('/categories');
  const { user } = useSession();
  const [params, setParams] = useSearchParams();
  const selected = params.get('category') || '';
  function apply(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setParams(Object.fromEntries([...form].filter(([, value]) => value !== '')));
  }
  return <main id="main" className="wrap page">
    <div className="page-title"><p className="eyebrow"><span/> The activity board</p><h1>Explore activities</h1><p>Find a plan that fits your people, place, and pace.</p></div>
    <Status {...categories}/><CategoryStrip items={categories.data || []} selected={selected}/>
    {params.size > 0 && <div className="active-filters" aria-label="Active filters">{[...params].filter(([, value]) => value).map(([key,value]) => <button key={key} onClick={() => { const next = new URLSearchParams(params); next.delete(key); setParams(next); }} aria-label={'Remove ' + key + ' filter'}>{key}: {value} <span aria-hidden="true">×</span></button>)}<Link to="/explore">Reset all</Link></div>}
    <form className="panel filter" key={params.toString() + ':' + (categories.data?.length || 0)} onSubmit={apply}>
      <Field label="Keyword"><input name="q" placeholder="Basketball, coffee, chess…" maxLength="100" defaultValue={params.get('q') || ''}/></Field>
      <Field label="Category"><select name="category" defaultValue={selected}><option value="">All categories</option>{categories.data?.map(item => <option key={item.id} value={item.slug}>{item.name}</option>)}</select></Field>
      <Field label="Location"><input name="location" maxLength="100" placeholder="Any city" defaultValue={params.get('location') || ''}/></Field>
      <Field label="Sort by"><select name="sort" defaultValue={params.get('sort') || ''}><option value="">Soonest</option><option value="recent">Recently added</option><option value="cost">Lowest fee</option></select></Field>
      <details className="more-filters" open={['date','budget','mode','skill','available'].some(key => params.has(key)) || undefined}><summary>More filters</summary><div className="filter-options">
      <Field label="Date"><input type="date" name="date" defaultValue={params.get('date') || ''}/></Field>
      <Field label="Maximum fee (₱)"><input type="number" name="budget" min="0" max="1000000" placeholder="Any amount" defaultValue={params.get('budget') || ''}/></Field>
      <Field label="Format"><select name="mode" defaultValue={params.get('mode') || ''}><option value="">Any format</option><option value="in-person">In person</option><option value="online">Online</option></select></Field>
      <Field label="Skill"><select name="skill" defaultValue={params.get('skill') || ''}><option value="">Any level</option><option value="all">All levels welcome</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></Field>
      <label className="check"><input type="checkbox" name="available" value="true" defaultChecked={params.get('available') === 'true'}/> Spots available</label>
      </div></details>
      <div className="actions"><button className="button"><Search size={17}/> Apply filters</button><Link to="/explore" className="text-button">Clear</Link></div>
    </form>
    <ListResults key={params.toString()} params={params} user={user}/>
  </main>;
}
