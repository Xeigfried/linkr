import { id, number } from './security.js';

export function adminPage(req) {
  return { order: [['id', 'desc']], limit: number(req.query.limit || 100, 1, 100, 'page size'), ...(req.query.after ? { after: [id(req.query.after)] } : {}) };
}
