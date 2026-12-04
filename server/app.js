import express from 'express';
import helmet from 'helmet';
import { admin } from './admin.js';
import { auth } from './auth.js';
import { activities } from './activities.js';
import { community } from './community.js';
import { memberTools } from './member-tools.js';
import { get } from './firestore.js';
import { identify, requireThat } from './security.js';

const app = express();
app.disable('x-powered-by');
if (process.env.VERCEL) app.set('trust proxy', 1);
app.use(helmet({
  strictTransportSecurity: process.env.VERCEL ? undefined : false,
  contentSecurityPolicy: { directives: { imgSrc: ["'self'", 'https://images.unsplash.com'], upgradeInsecureRequests: null } }
}));
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = req.get('origin');
    const host = req.get('host');
    requireThat(req.get('sec-fetch-site') !== 'cross-site' &&
      (!origin || origin === 'https://' + host || (!process.env.VERCEL && origin === 'http://' + host)), 403, 'Cross-site requests are blocked.');
  }
  next();
});
app.use(express.json({ limit: '24kb' }));
app.use((req, res, next) => { req.body ??= {}; next(); });
app.get('/api/health', async (req, res) => {
  await get('system', 'health');
  res.json({ status: 'ok', database: 'connected', provider: 'firestore' });
});
app.use('/api', identify);
app.use('/api/auth', auth);
app.use('/api/admin', admin);
app.use('/api', activities, community, memberTools);
app.use((req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.code === 6 || error.code === 'already-exists') return res.status(409).json({ error: 'That record already exists.' });
  if (error.code === 10 || error.code === 'aborted') return res.status(409).json({ error: 'This record changed. Refresh and try again.' });
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'The request is too large.' });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Send valid JSON.' });
  if (error.status && error.status < 500) return res.status(error.status).json({ error: error.message });
  console.error('LINKR API error', error.code || error.name);
  if (process.env.NODE_ENV === 'test') console.error(error.details || error.message);
  return res.status(503).json({ error: 'LINKR is temporarily unavailable. Please try again.' });
});

export default app;
