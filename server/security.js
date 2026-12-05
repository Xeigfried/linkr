import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { atomic, get, put, remove } from './firestore.js';

const derive = promisify(scrypt);
export const digest = value => createHash('sha256').update(value).digest('hex');
export const production = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
export const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: production, path: '/' };
export const sessionTime = 1000 * 60 * 60 * 24 * 7;

export function requireThat(test, status, message) {
  if (!test) throw Object.assign(new Error(message), { status });
}

export function str(value, max, label, min = 0) {
  const clean = typeof value === 'string' ? value.trim() : '';
  requireThat(clean.length >= min && clean.length <= max, 400, `Enter valid ${label} (${min}–${max} characters).`);
  return clean;
}

export function number(value, min, max, label) {
  const converted = Number(value);
  requireThat(value !== '' && value != null && Number.isInteger(converted) && converted >= min && converted <= max, 400, `Enter a valid ${label}.`);
  return converted;
}

export const id = value => number(value, 1, 4294967295, 'ID');

export function choice(value, options, label) {
  requireThat(options.includes(value), 400, `Choose a valid ${label}.`);
  return value;
}

export function image(value) {
  const url = str(value, 400, 'image URL');
  requireThat(!url || /^\/media\/[a-z0-9-]+\.(?:jpg|webp|svg)$/i.test(url) || /^https:\/\/images\.unsplash\.com\/[\w?&.=/%-]+$/.test(url),
    400, 'Use a LINKR cover or an HTTPS image from images.unsplash.com.');
  return url;
}

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + (await derive(password, salt, 64)).toString('hex');
}

export async function matchesPassword(password, stored) {
  const valid = typeof stored === 'string' && /^[a-f0-9]{32}:[a-f0-9]{128}$/.test(stored);
  const [salt, hash] = (valid ? stored : 'placeholder:' + '0'.repeat(128)).split(':');
  return timingSafeEqual(await derive(password, salt, 64), Buffer.from(hash, 'hex'));
}

export const rawSession = req => req.headers.cookie?.match(/(?:^|;\s*)linkr_session=([a-f0-9]{64})(?=;|$)/)?.[1];
export const viewerFields = 'id,name,username,email,role,is_owner,verification,bio,location,interests,avatar,cover,is_public,preferences,gaming,is_demo';

export async function identify(req, res, next) {
  const token = rawSession(req);
  if (token) {
    const session = await get('sessions', digest(token));
    if (session && session.expires_at > new Date()) {
      const user = await get('users', session.user_id);
      if (user?.status === 'active' && !user.login_disabled && (user.session_version || 0) === (session.version || 0)) {
        req.viewer = Object.fromEntries(viewerFields.split(',').map(field => [field, user[field]]));
      }
    }
  }
  next();
}

export function viewer(req, level = 'member') {
  requireThat(req.viewer, 401, 'Log in to continue.');
  if (level === 'admin') requireThat(req.viewer.role === 'admin', 403, 'Administrator access is required.');
  if (level === 'verified') requireThat(req.viewer.verification === 'verified', 403, 'Complete demo verification first.');
  return req.viewer.id;
}

export async function setSession(req, res, userId, expectedPasswordHash) {
  const token = randomBytes(32).toString('hex');
  const previous = rawSession(req);
  await atomic(async context => {
    const user = await get('users', userId, context);
    const credential = await get('credentials', userId, context);
    requireThat(user?.status === 'active' && !user.login_disabled, 401, 'Account access is restricted.');
    requireThat(credential?.password_hash === expectedPasswordHash, 401, 'Account credentials changed. Log in again.');
    if (previous) await remove('sessions', digest(previous), context);
    await put('sessions', digest(token), { user_id: userId, version: user.session_version || 0, expires_at: new Date(Date.now() + sessionTime) }, context);
  });
  res.cookie('linkr_session', token, { ...cookieOptions, maxAge: sessionTime });
}

export async function throttle(req, scope, maximum = 20) {
  const bucket = digest(scope + ':' + req.ip);
  const attempts = await atomic(async context => {
    const row = await get('rateLimits', bucket, context);
    const current = row && row.expires_at > new Date() ? row : { attempts: 0, expires_at: new Date(Date.now() + 15 * 60000) };
    await put('rateLimits', bucket, { attempts: current.attempts + 1, expires_at: current.expires_at }, context);
    return current.attempts + 1;
  });
  requireThat(attempts <= maximum, 429, 'Too many attempts. Try again in 15 minutes.');
}
