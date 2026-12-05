import { createContext, useContext } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useResource } from './api.js';
import { Status } from './ui.jsx';

const Session = createContext(null);
export function SessionProvider({ children }) {
  const session = useResource('/auth/me', 30000);
  return <Session.Provider value={{ ...session, user: session.data }}>{children}</Session.Provider>;
}
export const useSession = () => useContext(Session);
export function Require({ level, children }) {
  const session = useSession();
  const location = useLocation();
  if (session.loading || session.error) return <main className="wrap section"><Status {...session}/></main>;
  if (!session.user) return <Navigate to="/login" replace state={{ next: location.pathname }}/>;
  if (level === 'admin' && session.user.role !== 'admin') return <main className="wrap section"><h1>Administrator access required</h1></main>;
  if (level === 'verified' && session.user.verification !== 'verified') return <Navigate to={'/verification?next=' + encodeURIComponent(location.pathname)} replace/>;
  return children;
}
