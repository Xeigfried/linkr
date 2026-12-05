import { Router } from 'express';
import { atomic, get, insert, put, remove } from './firestore.js';
import { cookieOptions, digest, hashPassword, matchesPassword, rawSession, requireThat, setSession, str, throttle, viewer } from './security.js';

export const auth = Router();

auth.get('/me', (req, res) => res.json(req.viewer || null));

auth.post('/register', async (req, res) => {
  await throttle(req, 'register', 12);
  const { name, username, email, birth, password, confirm, consent } = req.body;
  const cleanUser = str(username, 30, 'username', 3).toLowerCase();
  const cleanEmail = str(email, 254, 'email', 5).toLowerCase();
  const pass = typeof password === 'string' ? password : '';
  const today = new Date().toISOString().slice(0, 10);
  const cutoff = String(Number(today.slice(0, 4)) - 18) + today.slice(4);
  const birthDate = new Date(birth);
  requireThat(/^[\w]+$/.test(cleanUser) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail), 400, 'Enter a valid username and email.');
  requireThat(typeof birth === 'string' && !isNaN(birthDate) && birth === birthDate.toISOString().slice(0, 10)
    && birth >= '1900-01-01' && birth <= cutoff, 400, 'You must be 18 or older.');
  requireThat(pass.length >= 12 && pass.length <= 128 && pass === confirm && consent === true, 400,
    'Confirm a password of 12–128 characters and accept the community guidelines and privacy terms.');
  const cleanName = str(name, 100, 'name', 2);
  const passwordHash = await hashPassword(pass);
  const result = await atomic(async context => {
    const emailKey = digest('email:' + cleanEmail);
    const usernameKey = digest('username:' + cleanUser);
    requireThat(!await get('identities', emailKey, context) && !await get('identities', usernameKey, context), 409, 'That record already exists.');
    const user = await insert('users', { name: cleanName, username: cleanUser, email: cleanEmail, birth,
      role: 'member', status: 'active', verification: 'unverified', bio: '', location: '', interests: '', avatar: '', cover: '',
      is_public: 1, session_version: 0, rating_sum: 0, rating_count: 0 }, context);
    await put('credentials', user.id, { password_hash: passwordHash }, context);
    await put('identities', emailKey, { user_id: user.id }, context);
    await put('identities', usernameKey, { user_id: user.id }, context);
    return user;
  });
  return res.status(201).json({ id: result.id });
});

auth.post('/login', async (req, res) => {
  await throttle(req, 'login');
  const identifier = str(req.body.email ?? req.body.identifier, 254, 'email or username', 3).toLowerCase();
  const password = typeof req.body.password === 'string' && req.body.password.length <= 128 ? req.body.password : '';
  const identity = await get('identities', digest((identifier.includes('@') ? 'email:' : 'username:') + identifier));
  const user = identity ? await get('users', identity.user_id) : null;
  const credential = user ? await get('credentials', user.id) : null;
  const valid = await matchesPassword(password, credential?.password_hash);
  requireThat(valid && user?.status === 'active' && !user.login_disabled, 401, 'Email, username or password is incorrect, or account access is restricted.');
  await setSession(req, res, user.id, credential.password_hash);
  res.json({ id: user.id });
});

auth.post('/logout', async (req, res) => {
  const token = rawSession(req);
  if (token) await remove('sessions', digest(token));
  res.clearCookie('linkr_session', cookieOptions).status(204).end();
});

auth.patch('/password', async (req, res) => {
  const userId = viewer(req);
  await throttle(req, 'password:' + userId, 6);
  const { currentPassword, password } = req.body;
  requireThat(typeof currentPassword === 'string' && currentPassword.length <= 128 &&
    typeof password === 'string' && password.length >= 12 && password.length <= 128, 400, 'Enter your current password and a new password of 12–128 characters.');
  const passwordHash = await hashPassword(password);
  await atomic(async context => {
    const row = await get('credentials', userId, context);
    const user = await get('users', userId, context);
    requireThat(await matchesPassword(currentPassword, row.password_hash), 403, 'Current password is incorrect.');
    await put('credentials', userId, { password_hash: passwordHash }, context);
    await put('users', userId, { ...user, session_version: (user.session_version || 0) + 1 }, context);
  });
  res.clearCookie('linkr_session', cookieOptions).status(204).end();
});
