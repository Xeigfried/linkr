import '@fontsource-variable/manrope';
import './styles.css';
import { Bell, CalendarDays, ChevronDown, Compass, Menu, MessageCircle, UserRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { AuthPage, MyActivities, Notifications, Profile, Settings, Verification } from './account.jsx';
import { Activity, EditActivity, ManageActivity } from './activity.jsx';
import { api, useAction } from './api.js';
import { Explore, Home } from './discover.jsx';
import { Admin, Messages } from './operations.jsx';
import { Community, Support } from './member-pages.jsx';
import { Require, SessionProvider, useSession } from './session.jsx';
import { Avatar, ButtonLink, Status } from './ui.jsx';

const pages = {
  about: ['About LINKR', 'Good things are better together. LINKR helps adults in the Philippines find company for platonic plans, from a pickup game to a study session or weekend walk.', 'Browse public activities and member profiles, introduce yourself to a host, and coordinate through a private group chat after acceptance. You can also create a plan of your own and decide who joins.', 'This BSIT-3C academic platform supports real registration and persistent community workflows. Clearly labeled fictional members, activities and reviews illustrate the experience; they are not genuine customer testimonials or evidence of booked events.', 'Our approach is simple: clear plans, respectful communication, and space for different interests and experience levels. Demo verification provides access to features and does not verify government identity.'],
  faq: ['Frequently asked questions', 'Who can sign up? Anyone 18 or older can register, customize a profile, and browse public listings. Hosting and joining require a moderator-reviewed demo verification request.', 'When can I see the meeting address? Only the host and accepted participants can see exact meeting details and use the group chat. Public cards show a general location.', 'Does verification check my ID? No. A moderator reviews a fictional access request. Never upload identity documents or selfies; the academic workflow does not validate identity or guarantee safety.', 'Are fictional activities real events? No. Their hosts, participants, conversations and reviews are illustrative data. No tickets, venues, transport or accommodation have been reserved. Registered members can create their own activities.', 'How do fees work? Fees are informational estimates in Philippine Pesos. LINKR does not collect payments or make bookings. Clarify any real costs with the host before agreeing to a plan.', 'When can I write a review? After the host completes an activity, eligible participants can review one another. Self-reviews and duplicate author/subject reviews for the same activity are rejected. Edit or delete your review on the reviewed member’s profile.', 'Can I change my mind about joining? Withdraw a pending or accepted request before the activity begins. Hosts can accept, decline, waitlist or remove participants and see updated capacity.', 'Can I reset a forgotten password? Signed-in members can change their password in Settings. Automatic email recovery is not enabled. Use the private project-team contact channel supplied with your course invitation if you cannot sign in.', 'How do I report a problem? Use Report on the relevant activity, profile, review or message. Block a member from their profile. Signed-in members can also send a private support request and read moderator replies in Support.'],
  guidelines: ['Community guidelines', 'Treat people with respect. Keep plans platonic, communicate changes early, and respect personal boundaries.', 'Keep private details in the group chat. Report harassment, discrimination, abuse, and misleading listings.'],
  safety: ['Safety center', 'For a first meetup, choose a familiar public place and tell someone you trust about your plans.', 'Demo verification provides access to the academic prototype. It does not validate identity or guarantee safety.', 'Use the report control on an activity, profile, message, or review if something concerns you.'],
  privacy: ['Privacy policy', 'LINKR uses your registration details to run your account, check the 18+ requirement and provide the community features you choose. Passwords are stored as salted hashes. Browser sessions use protected cookies; the website does not put authentication tokens in browser local storage.', 'Your email and birth date are private. Public profiles can show your name, username, avatar, location, interests, activity history and reviews. Settings lets you hide detailed profile content. Use a general location rather than a home address.', 'Exact meeting details and group messages are restricted to the host and accepted participants. Support requests are private to their author and authorized moderators. Reports and moderation records are visible to authorized administrators.', 'Application records are stored in Cloud Firestore in Singapore. Vercel hosts the website and API. The academic platform does not accept government identity documents, biometric information or payment-card details.', 'You can edit your profile, change your password, manage blocked members, deactivate your account or request deletion through Settings. Deletion removes sign-in and profile details and anonymizes your identity. Shared community records and moderation history may remain; private rollback backups are retained by the project owner for recovery.', 'Never submit passwords or sensitive documents in a support message. Use the private support form for data questions while signed in. Fictional demonstration content is identified separately from registered member content.'],
  terms: ['Terms and conditions', 'LINKR is an academic community platform for adults aged 18 and older. Keep activities platonic, follow the community guidelines and provide accurate information about plans you create.', 'You control your account and remain responsible for your introductions, messages, activities and reviews. Do not impersonate someone, harass members, share another person’s private information, or post unlawful or misleading material.', 'Hosts choose participants and are responsible for communicating requirements and changes. Check accessibility, location, travel, venue rules and any costs before meeting. Demo verification does not establish identity, credentials or safety.', 'Listed fees are informational. LINKR does not process payments, hold deposits, sell tickets or reserve transport, accommodation or venues. Fictional listings and reviews are labeled examples and should not be treated as real arrangements or genuine testimonials.', 'Moderators may review reports, remove inappropriate reviews, cancel activities, warn members or restrict accounts under the community guidelines. You can contact moderators privately through Support. Academic hosting has free service limits and does not provide a guaranteed availability or response time.'],
  support: ['Contact and support', 'For account access or data requests, contact the LINKR course project team through the class channel used to share this demo.', 'To raise an issue about a member or activity, use Report on the relevant page so the moderation team can review it. Self-service email password recovery is unavailable in this prototype.']
};

function Header({ route }) {
  const [open, setOpen] = useState(false);
  const session = useSession();
  const action = useAction(session.reload);
  const user = session.user;
  useEffect(() => { setOpen(false); }, [route]);
  return <header className="site-header"><div className="wrap nav">
    <a className="skip" href="#main">Skip to content</a><Link className="wordmark" to="/">linkr<span>.</span></Link>
    <button type="button" className="menu-button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="site-nav" aria-label={open ? 'Close menu' : 'Open menu'}>{open ? <X/> : <Menu/>}</button>
    <div id="site-nav" className={'nav-content ' + (open ? 'open' : '')}>
      <nav aria-label="Main navigation"><NavLink to="/explore">Explore</NavLink><NavLink to="/community">Community</NavLink><NavLink to="/about">About</NavLink><NavLink to="/safety">Safety</NavLink></nav>
      <div className="nav-actions">{session.loading ? <span className="muted" role="status">Loading account…</span> : user ? <>
        <NavLink to="/notifications" aria-label="Notifications" className="icon-link"><Bell size={19}/></NavLink>
        <details className="account-menu" key={route}><summary><Avatar item={user}/><span>{user.name.split(' ')[0]}</span><ChevronDown size={15}/></summary>
          <div><Link to="/my-activities">My activities</Link><Link to="/messages">Messages</Link><Link to={'/profiles/' + user.id}>My profile</Link>
            <Link to="/saved-activities">Saved plans</Link><Link to="/requests">Participation requests</Link><Link to="/verification">Demo verification</Link><Link to="/settings">Settings</Link>{user.role === 'admin' && <Link to="/admin">Administration</Link>}
            <button className="text-button" disabled={action.pending} onClick={() => action.run(() => api('/auth/logout', 'POST'))}>Log out</button></div></details>
      </> : <><NavLink to="/login">Log in</NavLink><ButtonLink to="/register">Join LINKR</ButtonLink></>}</div>
    </div></div>{action.error && <div className="wrap"><Status {...action}/></div>}</header>;
}

function Footer() {
  return <footer className="footer"><div className="wrap footer-grid">
    <div><Link className="wordmark" to="/">linkr<span>.</span></Link><p>Find your people.</p></div>
    <nav aria-label="Community"><Link to="/explore">Explore activities</Link><Link to="/community">Meet the community</Link><Link to="/about">About LINKR</Link><Link to="/faq">FAQs</Link></nav>
    <nav aria-label="Help and safety"><Link to="/safety">Safety center</Link><Link to="/guidelines">Community guidelines</Link><Link to="/support">Contact & support</Link></nav>
    <nav aria-label="Policies"><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></nav>
    <p className="footer-copy">LINKR · BSIT-3C academic project</p></div></footer>;
}

function Information({ slug }) {
  const [title, ...paragraphs] = pages[slug];
  return <main id="main" className="wrap page form-page stack"><div className="page-title"><h1>{title}</h1></div>
    <div className="panel stack">{paragraphs.map(paragraph => slug === 'faq' && paragraph.includes('?') ? <details className="faq-item" key={paragraph}><summary>{paragraph.slice(0, paragraph.indexOf('?') + 1)}</summary><p>{paragraph.slice(paragraph.indexOf('?') + 1).trim()}</p></details> : <p key={paragraph}>{paragraph}</p>)}</div><div className="actions"><ButtonLink to="/explore" variant="secondary">Explore activities</ButtonLink><Link to="/support">Contact support</Link></div></main>;
}

function NotFound() {
  return <main id="main" className="wrap page not-found stack"><Compass size={64} strokeWidth={1}/><p className="eyebrow">A small detour · 404</p><h1>This plan went off the map.</h1><p>The link may have changed, or this page no longer exists. There is still plenty to explore.</p><div className="actions"><ButtonLink to="/explore">Explore activities</ButtonLink><ButtonLink to="/" variant="secondary">Back to home</ButtonLink></div></main>;
}

function MobileDock() {
  const { user } = useSession();
  return user && <nav className="mobile-dock" aria-label="Quick navigation"><NavLink to="/explore"><Compass size={20}/>Explore</NavLink><NavLink to="/my-activities"><CalendarDays size={20}/>My plans</NavLink><NavLink to="/messages"><MessageCircle size={20}/>Messages</NavLink><NavLink to={'/profiles/' + user.id}><UserRound size={20}/>Profile</NavLink></nav>;
}

function App() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return <><Header route={pathname}/><Routes>
    <Route path="/" element={<Home/>}/><Route path="/explore" element={<Explore/>}/>
    <Route path="/community" element={<Community/>}/><Route path="/support" element={<Support/>}/>
    <Route path="/activities/:id" element={<Activity key={pathname}/>}/>
    <Route path="/activities/new" element={<Require level="verified"><EditActivity key={pathname}/></Require>}/>
    <Route path="/activities/:id/edit" element={<Require level="verified"><EditActivity key={pathname}/></Require>}/>
    <Route path="/activities/:id/manage" element={<Require><ManageActivity key={pathname}/></Require>}/>
    <Route path="/login" element={<AuthPage key="login"/>}/><Route path="/register" element={<AuthPage key="register" register/>}/>
    <Route path="/profiles/:id" element={<Profile key={pathname}/>}/>
    <Route path="/verification" element={<Require><Verification/></Require>}/>
    <Route path="/my-activities" element={<Require><MyActivities/></Require>}/>
    <Route path="/saved-activities" element={<Require><MyActivities key="saved" initialTab="saved"/></Require>}/>
    <Route path="/requests" element={<Require><MyActivities key="requests" initialTab="pending"/></Require>}/>
    <Route path="/settings" element={<Require><Settings/></Require>}/>
    <Route path="/notifications" element={<Require><Notifications/></Require>}/>
    <Route path="/messages/:id?" element={<Require><Messages/></Require>}/>
    <Route path="/admin" element={<Require level="admin"><Admin/></Require>}/>
    {Object.keys(pages).filter(slug => slug !== 'support').map(slug => <Route key={slug} path={'/' + slug} element={<Information slug={slug}/>}/>)}
    <Route path="*" element={<NotFound/>}/>
  </Routes><Footer/><MobileDock/></>;
}

createRoot(document.getElementById('root')).render(<BrowserRouter><SessionProvider><App/></SessionProvider></BrowserRouter>);
