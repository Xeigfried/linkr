import '@fontsource-variable/manrope';
import './styles.css';
import { Bell, ChevronDown, Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { AuthPage, MyActivities, Notifications, Profile, Settings, Verification } from './account.jsx';
import { Activity, EditActivity, ManageActivity } from './activity.jsx';
import { api, useAction } from './api.js';
import { Explore, Home } from './discover.jsx';
import { Admin, Messages } from './operations.jsx';
import { Require, SessionProvider, useSession } from './session.jsx';
import { Avatar, ButtonLink, Status } from './ui.jsx';

const pages = {
  about: ['About LINKR', 'LINKR helps people in the Philippines find company for shared plans, from sports and games to study sessions and weekend trips.', 'Browse the activity board, ask to join something you like, or create a plan of your own.'],
  faq: ['Frequently asked questions', 'Who can sign up? Anyone 18 or older can create an account and browse public listings.', 'When can I see the meeting address? Accepted guests and the host can see exact meeting details and use the activity group chat.', 'Does verification check my ID? Demo verification uses a fictional record reviewed by a project moderator.'],
  guidelines: ['Community guidelines', 'Treat people with respect. Keep plans platonic, communicate changes early, and respect personal boundaries.', 'Keep private details in the group chat. Report harassment, discrimination, abuse, and misleading listings.'],
  safety: ['Safety center', 'For a first meetup, choose a familiar public place and tell someone you trust about your plans.', 'Demo verification provides access to the academic prototype. It does not validate identity or guarantee safety.', 'Use the report control on an activity, profile, message, or review if something concerns you.'],
  privacy: ['Privacy policy', 'Academic prototype policy draft. LINKR uses your registration and activity information to run your account and the features you choose to use.', 'Your email and birth date are private. Your name, username, avatar, and demo verification status may be visible. Use Settings to limit your profile details.', 'The prototype does not accept identity documents or biometric information. Contact the course project team for account data requests.'],
  terms: ['Terms and conditions', 'Academic prototype terms draft. You must be 18 or older to create an account and agree to the community guidelines.', 'Hosts are responsible for the details and requirements they post. Listed participation fees are informational. LINKR does not process payments.'],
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
      <nav aria-label="Main navigation"><NavLink to="/explore">Explore</NavLink><NavLink to="/about">About</NavLink><NavLink to="/safety">Safety</NavLink></nav>
      <div className="nav-actions">{user ? <>
        <NavLink to="/notifications" aria-label="Notifications" className="icon-link"><Bell size={19}/></NavLink>
        <details className="account-menu" key={route}><summary><Avatar item={user}/><span>{user.name.split(' ')[0]}</span><ChevronDown size={15}/></summary>
          <div><Link to="/my-activities">My activities</Link><Link to="/messages">Messages</Link><Link to={'/profiles/' + user.id}>My profile</Link>
            <Link to="/verification">Demo verification</Link><Link to="/settings">Settings</Link>{user.role === 'admin' && <Link to="/admin">Administration</Link>}
            <button className="text-button" disabled={action.pending} onClick={() => action.run(() => api('/auth/logout', 'POST'))}>Log out</button></div></details>
      </> : <><NavLink to="/login">Log in</NavLink><ButtonLink to="/register">Join LINKR</ButtonLink></>}</div>
    </div></div>{action.error && <div className="wrap"><Status {...action}/></div>}</header>;
}

function Footer() {
  return <footer className="footer"><div className="wrap footer-grid">
    <div><Link className="wordmark" to="/">linkr<span>.</span></Link><p>Find your people.</p></div>
    <nav aria-label="Community"><Link to="/explore">Explore activities</Link><Link to="/about">About LINKR</Link><Link to="/faq">FAQs</Link></nav>
    <nav aria-label="Help and safety"><Link to="/safety">Safety center</Link><Link to="/guidelines">Community guidelines</Link><Link to="/support">Contact & support</Link></nav>
    <nav aria-label="Policies"><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></nav>
    <p className="footer-copy">LINKR · BSIT-3C academic project</p></div></footer>;
}

function Information({ slug }) {
  const [title, ...paragraphs] = pages[slug];
  return <main id="main" className="wrap page form-page stack"><div className="page-title"><h1>{title}</h1></div>
    <div className="panel stack">{paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div></main>;
}

function NotFound() {
  return <main id="main" className="wrap page stack"><h1>We couldn’t find that page.</h1><div><ButtonLink to="/explore">Explore activities</ButtonLink></div></main>;
}

function App() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return <><Header route={pathname}/><Routes>
    <Route path="/" element={<Home/>}/><Route path="/explore" element={<Explore/>}/>
    <Route path="/activities/:id" element={<Activity key={pathname}/>}/>
    <Route path="/activities/new" element={<Require level="verified"><EditActivity key={pathname}/></Require>}/>
    <Route path="/activities/:id/edit" element={<Require level="verified"><EditActivity key={pathname}/></Require>}/>
    <Route path="/activities/:id/manage" element={<Require><ManageActivity key={pathname}/></Require>}/>
    <Route path="/login" element={<AuthPage key="login"/>}/><Route path="/register" element={<AuthPage key="register" register/>}/>
    <Route path="/profiles/:id" element={<Profile key={pathname}/>}/>
    <Route path="/verification" element={<Require><Verification/></Require>}/>
    <Route path="/my-activities" element={<Require><MyActivities/></Require>}/>
    <Route path="/settings" element={<Require><Settings/></Require>}/>
    <Route path="/notifications" element={<Require><Notifications/></Require>}/>
    <Route path="/messages/:id?" element={<Require><Messages/></Require>}/>
    <Route path="/admin" element={<Require level="admin"><Admin/></Require>}/>
    {Object.keys(pages).map(slug => <Route key={slug} path={'/' + slug} element={<Information slug={slug}/>}/>)}
    <Route path="*" element={<NotFound/>}/>
  </Routes><Footer/></>;
}

createRoot(document.getElementById('root')).render(<BrowserRouter><SessionProvider><App/></SessionProvider></BrowserRouter>);
