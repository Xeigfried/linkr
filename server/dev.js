import { createServer } from 'node:http';
import { createServer as createVite } from 'vite';
import app from './app.js';

const port = Number(process.env.PORT || 5173);
const server = createServer();
const vite = await createVite({ server: { middlewareMode: true, hmr: { server } } });
server.on('request', (req, res) => {
  if (req.url === '/api' || req.url.startsWith('/api/')) return app(req, res);
  vite.middlewares(req, res);
});
server.listen(port, '127.0.0.1', () => console.log(`LINKR at http://127.0.0.1:${port}`));
