import app from '../server/app.js';

export default function handler(req, res) {
  const url = new URL(req.url, 'http://linkr.invalid');
  const route = url.searchParams.get('__linkr_route');
  if (['/api', '/api/index'].includes(url.pathname) && route && /^[a-z0-9/-]+$/i.test(route)) {
    url.pathname = '/api/' + route.replace(/^\/+/, '');
  }
  url.searchParams.delete('__linkr_route');
  req.url = url.pathname + url.search;
  return app(req, res);
}
