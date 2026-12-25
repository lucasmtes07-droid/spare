import { existsSync } from 'node:fs';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { content } from './scripts/content';

/** Serves /api/*.ts in development the way Vercel does: exported GET and POST functions. */
const localApi = (): Plugin => ({
  name: 'local-api',
  configureServer(server) {
    server.middlewares.use('/api', async (req, res) => {
      const name = /^\/([a-z]+)(\?|$)/.exec(req.url ?? '')?.[1];
      const file = `${server.config.root}/api/${name}.ts`;
      if (!name || !existsSync(file)) { res.statusCode = 404; res.end(); return; }
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const handler = (await server.ssrLoadModule(file))[req.method ?? 'GET'];
      const reply: Response = handler
        ? await handler(new Request(`http://localhost/api${req.url}`, {
          method: req.method, headers: req.headers as Record<string, string>, body: chunks.length ? Buffer.concat(chunks) : undefined,
        }))
        : new Response(null, { status: 405 });
      res.writeHead(reply.status, Object.fromEntries(reply.headers));
      res.end(Buffer.from(await reply.arrayBuffer()));
    });
  },
});

/** X and others need a full URL for the preview image. Vercel gives the production domain at build time. */
const absoluteImage = (): Plugin => ({
  name: 'absolute-image',
  transformIndexHtml: (html) => {
    const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    return domain ? html.replace('content="/og.png"', `content="https://${domain}/og.png"`) : html;
  },
});

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''), process.env);
  return { plugins: [content(), react(), localApi(), absoluteImage()], worker: { format: 'es' }, build: { chunkSizeWarningLimit: 900 } };
});
