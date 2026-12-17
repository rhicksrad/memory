#!/usr/bin/env node
// Send a "New games are ready" push notification to a Keep in Mind private PWA
// via the reminder Worker WITHOUT affecting the 09:00 / 19:00 pillbox schedule.
//
// Usage:
//   BELL_ORIGIN=https://... ANNOUNCE_KEY=<secret> node tools/announce-games.mjs [--dry-run] [--id <id>] [--title <title>] [--body <body>]
//
// Reads defaults from new-games.json (or built-in fallback).

import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const flag = (name) => {
  const idx = args.indexOf(name);
  return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : null;
};
const dryRun = args.includes('--dry-run');
const bell = flag('--url') || process.env.BELL_ORIGIN || '';
const key = process.env.ANNOUNCE_KEY || '';

if (!bell) {
  console.error('Missing BELL_ORIGIN environment variable (or --url <origin>).');
  process.exit(1);
}
if (!key) {
  console.error('Missing ANNOUNCE_KEY environment variable.');
  process.exit(1);
}

let defaults = {
  id: '2026-12-16-11-games',
  title: 'بازی‌های تازه آماده است ✦',
  body: '11 new games are waiting in Keep in Mind · ۱۱ بازی تازه آماده است',
};
const manifestPath = resolve(process.cwd(), 'new-games.json');
if (existsSync(manifestPath)) {
  try {
    defaults = { ...defaults, ...JSON.parse(readFileSync(manifestPath, 'utf8')) };
  } catch {
    // Use built-in defaults if new-games.json is unreadable.
  }
}

const payload = {
  id: flag('--id') || defaults.id,
  title: flag('--title') || defaults.title,
  body: flag('--body') || defaults.body,
  ttlSeconds: Number(flag('--ttl') || 1800),
  dryRun,
};

const res = await fetch(bell.replace(/\/$/, '') + '/announce', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Authorization: 'Bearer ' + key,
  },
  body: JSON.stringify(payload),
});
const json = await res.json().catch(() => ({}));
console.log(JSON.stringify({ status: res.status, ...json }, null, 2));
if (res.status === 409 && json.error === 'reminder_window') {
  const minutes = Math.ceil((json.retryAfterSeconds || 600) / 60);
  console.error('Too close to a scheduled reminder. Nothing was sent. Try again in about ' + minutes + ' minutes.');
}
if (!res.ok) process.exit(1);
