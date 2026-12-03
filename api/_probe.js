import fs from 'node:fs';
import path from 'node:path';

function walk(dir, depth) {
  const out = {};
  let names = [];
  try {
    names = fs.readdirSync(dir);
  } catch (error) {
    return { error: String(error) };
  }
  for (const name of names.slice(0, 30)) {
    const full = path.join(dir, name);
    let stat;
    try {
      stat = fs.statSync(full);
    } catch {
      continue;
    }
    out[name] = stat.isDirectory() ? (depth > 0 ? walk(full, depth - 1) : '[dir]') : stat.size;
  }
  return out;
}

const tries = {};
for (const spec of [
  '/var/task/src/api/app.js',
  '/var/task/src/api/app.ts',
  '../src/api/app.js',
  '../src/api/app',
]) {
  try {
    await import(spec);
    tries[spec] = 'ok';
  } catch (error) {
    tries[spec] = String(error).slice(0, 200);
  }
}

export const GET = async () =>
  new Response(
    JSON.stringify({ cwd: process.cwd(), task: walk('/var/task', 1), src: walk('/var/task/src', 1), api: walk('/var/task/api', 1), tries }, null, 1),
    { headers: { 'content-type': 'application/json' } },
  );
