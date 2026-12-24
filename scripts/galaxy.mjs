// The galaxy (src/app) is plain JavaScript modules, and is built apart from the pages: one bundle for
// the app and its painters together, so that each world is downloaded once however many threads read
// it. It lives under an address made from its own content (/app/<hash>/), so browsers may keep it for
// good, and a page always gets the code it was built with.
//
// The dev server serves the modules as they are, under /app/dev/ (with the lab: /app/dev/lab.html).

import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { extname, join, normalize, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown, VERSION } from 'rolldown';
import { toPosix, walk } from './lib/fs.mjs';

const SOURCE = resolve(import.meta.dirname, '../src/app');
const TYPES = {
  '.js': 'text/javascript',
  '.html': 'text/html',
};

/** Changes when the code does, or the way it is built, or what builds it. */
async function stamp() {
  const hash = createHash('sha256').update(VERSION);
  for (const file of [...(await walk(SOURCE)).sort(), fileURLToPath(import.meta.url)])
    if (/\.m?js$/.test(file))
      hash.update(toPosix(relative(SOURCE, file))).update(readFileSync(file));
  return hash.digest('hex').slice(0, 12);
}

async function bundle(dir) {
  const files = (await walk(join(SOURCE, 'worlds'))).filter((file) => file.endsWith('.js'));
  const entry = (file) => [toPosix(relative(SOURCE, file)).replace(/\.js$/, ''), file];
  const build = await rolldown({
    input: Object.fromEntries(
      [join(SOURCE, 'app.js'), join(SOURCE, 'painter.js'), ...files].map(entry),
    ),
  });
  // Every chunk sits beside app.js: worlds are imported by a path relative to it.
  await build.write({
    dir,
    format: 'esm',
    minify: true,
    entryFileNames: '[name].js',
    chunkFileNames: '[name]-[hash].js',
  });
  await build.close();
}

/** @returns {import('astro').AstroIntegration} */
export function galaxy() {
  let base;
  return {
    name: 'galaxy',
    hooks: {
      'astro:config:setup': async ({ command, updateConfig }) => {
        base = `/app/${command === 'dev' ? 'dev' : await stamp()}`;
        updateConfig({ vite: { define: { __GALAXY__: JSON.stringify(`${base}/app.js`) } } });
      },
      'astro:server:setup': ({ server }) => {
        server.middlewares.use('/app/dev', (request, response, next) => {
          const file = normalize(join(SOURCE, new URL(request.url, 'http://localhost').pathname));
          if (!file.startsWith(SOURCE + sep) || !TYPES[extname(file)] || !existsSync(file))
            return next();
          response.writeHead(200, {
            'content-type': TYPES[extname(file)],
            'cache-control': 'no-store',
          });
          createReadStream(file).pipe(response);
        });
      },
      'astro:build:done': ({ dir }) => bundle(join(fileURLToPath(dir), base)),
    },
  };
}
