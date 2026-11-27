#!/usr/bin/env node
import http from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// A local preview only. GitHub Pages serves these files directly in production.
const root = await realpath(fileURLToPath(new URL('.', import.meta.url)));
const projectPath = '/scholarship-desk';
const portText = process.argv[2] ?? '4173';
if (!/^\d+$/.test(portText) || Number(portText) > 65535) {
  console.error('Use: node serve.mjs [port between 0 and 65535]');
  process.exit(1);
}

const mimeTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.webmanifest', 'application/manifest+json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.ico', 'image/x-icon'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.md', 'text/plain; charset=utf-8'],
  ['.ics', 'text/calendar; charset=utf-8'],
]);

function withinRoot(filename) {
  const relative = path.relative(root, filename);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

const server = http.createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  response.setHeader('Pragma', 'no-cache');
  response.setHeader('Expires', '0');
  response.setHeader('X-Content-Type-Options', 'nosniff');

  const send = (status, message, headers = {}) => {
    response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', ...headers });
    response.end(request.method === 'HEAD' ? undefined : `${message}\n`);
  };

  // Also reject arbitrary Host names so a remote domain cannot rebind to this server.
  if (!/^(?:127\.0\.0\.1|localhost)(?::\d+)?$/i.test(request.headers.host ?? '')) {
    send(403, 'Local preview only.');
    return;
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    send(405, 'Only GET and HEAD are supported.', { Allow: 'GET, HEAD' });
    return;
  }

  const rawUrl = request.url ?? '/';
  const queryIndex = rawUrl.indexOf('?');
  const rawPath = queryIndex < 0 ? rawUrl : rawUrl.slice(0, queryIndex);
  const query = queryIndex < 0 ? '' : rawUrl.slice(queryIndex);
  let pathname;
  try {
    // Inspect the decoded path before URL normalization can erase dot segments.
    pathname = decodeURIComponent(rawPath);
  } catch {
    send(400, 'Invalid URL encoding.');
    return;
  }
  if (!pathname.startsWith('/') || /[\\\0:]/.test(pathname)) {
    send(400, 'Invalid path.');
    return;
  }
  if (pathname.split('/').includes('..')) {
    send(403, 'Path outside the app is not allowed.');
    return;
  }
  if (pathname === projectPath) {
    send(308, 'Use the trailing-slash project URL.', { Location: `${projectPath}/${query}` });
    return;
  }
  if (pathname.startsWith(`${projectPath}/`)) {
    pathname = pathname.slice(projectPath.length);
  }

  const filename = path.resolve(root, `.${pathname}`);
  if (!withinRoot(filename)) {
    send(403, 'Path outside the app is not allowed.');
    return;
  }

  try {
    // Canonical paths also prevent symlinks/junctions from exposing files outside root.
    let target = await realpath(filename);
    if (!withinRoot(target)) {
      send(403, 'Path outside the app is not allowed.');
      return;
    }
    if ((await stat(target)).isDirectory()) {
      target = await realpath(path.join(target, 'index.html'));
      if (!withinRoot(target)) {
        send(403, 'Path outside the app is not allowed.');
        return;
      }
    }
    if (!(await stat(target)).isFile()) {
      send(404, 'File not found.');
      return;
    }
    const body = await readFile(target);
    response.writeHead(200, {
      'Content-Type': mimeTypes.get(path.extname(target).toLowerCase()) ?? 'application/octet-stream',
      'Content-Length': body.length,
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch (error) {
    if (['ENOENT', 'ENOTDIR'].includes(error.code)) {
      send(404, 'File not found.');
    } else if (['EACCES', 'EPERM', 'ELOOP'].includes(error.code)) {
      send(403, 'File is not accessible.');
    } else {
      console.error('Could not serve a preview file:', error.code ?? 'unknown error');
      send(500, 'Could not read the file.');
    }
  }
});

server.on('error', error => {
  console.error(error.code === 'EADDRINUSE'
    ? `Port ${portText} is already in use. Try node serve.mjs 4174.`
    : `Preview server could not start: ${error.code ?? error.message}`);
  process.exitCode = 1;
});

server.listen(Number(portText), '127.0.0.1', () => {
  const { port } = server.address();
  console.log(`Scholarship Desk: http://127.0.0.1:${port}/`);
  console.log(`GitHub project preview: http://127.0.0.1:${port}${projectPath}/`);
  console.log('Press Ctrl+C to stop.');
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    server.closeAllConnections();
  });
}
