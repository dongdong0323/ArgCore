import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const outServer = path.join(root, 'dist', 'server');
const outRuntime = path.join(outServer, 'rdfz-runtime');

await mkdir(outRuntime, { recursive: true });
await copyFile(path.join(root, 'server', 'index.cjs'), path.join(outServer, 'index.cjs'));
await copyFile(path.join(root, 'rdfz-runtime', 'server.cjs'), path.join(outRuntime, 'server.cjs'));

console.log('[build-server] staged dist/server/index.cjs and dist/server/rdfz-runtime/server.cjs');
