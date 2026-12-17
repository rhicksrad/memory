# Private Pages release

The static family site has a separate origin and release process from public GitHub Pages. The public Pages workflow never copies this directory. Store the original standalone edition, pairing secret, family audio and deploy archives outside the checkout. Only the encrypted release folder goes to Cloudflare. Avoid adding analytics, external JavaScript, email obfuscation or HTML rewriting.

## Build

Use Node 22 or newer. Supply three absolute paths outside this repository. The output directory must be new. The key path is created with 32 random bytes encoded as base64url on first build. Preserve it outside the checkout. Supplying the same path on subsequent builds preserves pairing. A new IV is generated on every build.

```sh
node deploy/build.mjs "$HOME/edition.html" "$HOME/family.key" "$HOME/site-v1" --george
npm ci
npx playwright install chromium webkit
node deploy/check.mjs "$HOME/site-v1" "$HOME/family.key"
```

With `--george`, run Voice Studio on 127.0.0.1 port 7865 and have FFmpeg on PATH. The builder renders family words, examples, photo details and reward captions locally and includes them only inside encrypted book.bin. Omit the flag for a build without a generator. The builder groups the public voice clips for offline playback. Public George clips still work. The reader reports an unavailable recording for a missing private line.

Verify both engines passed. The local check uses a temporary loopback server, checks the site headers, tries an invalid link, pairs a device and turns off the server before checking offline resume. No credentials are printed. Do not enable Playwright tracing or debug logs with a real key.

## Optional private reminders

Leave `book.reminders` out to build the ordinary private edition. To add reminders, prepare a separate Cloudflare Worker and an encrypted edition. All example values below are computed in a private assembly script outside the checkout. Keep the generated capability stable between builds and separate from the pairing key. Store it in a private file with mode `0600`.

```js
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

// Supply private paths and the two final HTTPS origins without trailing slashes.
if (!existsSync(capabilityPath)) {
  writeFileSync(capabilityPath, randomBytes(32).toString('base64url'), { mode: 0o600, flag: 'wx' });
}
const capability = readFileSync(capabilityPath, 'utf8').trim();
const digest = createHash('sha256').update(capability, 'utf8').digest('base64url');
book.reminders = {
  origin: workerOrigin,
  capability,
  photo: 'data:image/jpeg;base64,' + readFileSync(photoPath).toString('base64'),
};
const worker = readFileSync(workerTemplatePath, 'utf8')
  .replace('PLACEHOLDER_ORIGIN', pagesOrigin)
  .replace('PLACEHOLDER_DIGEST', digest);
writeFileSync(privateWorkerPath, worker, { mode: 0o600 });
```

Use `deploy/reminder-worker.mjs` as the template. The Worker receives the digest of the **encoded capability string** and the Pages origin. The book receives the Worker origin and the capability itself. Serialize the updated book into the existing `script#edition` JSON block in the private source HTML, escaping `<` as `\u003c`. Run the normal builder above. Only the encrypted payload contains the capability and photo.

1. Deploy the generated module to a dedicated Worker. Bind a dedicated D1 database as `DB` and add the Cron Trigger `* * * * *`. Preserve that database across Worker updates. It holds the VAPID signing key, push routing data, schedule and delivery state. Leave request body and Authorization header logging off.
2. Check the Worker's `GET /health` response for a recent `lastTick` after the trigger begins running. A successful API request alone does not verify the scheduler.
3. Deploy the encrypted Pages output separately. The builder places `reminders.js` and `reminder-client.js` beside `lock.js`, adds `deploy/reminders.css` to the stylesheet and limits outbound connections to the site and configured Worker. If assembling a custom release, include these files and the exact `connect-src` directive, then regenerate the service worker file list and content hash after every change. Keep the server module outside the Pages upload.
4. On a supported iPhone, add the site to the Home Screen and launch the installed app. Pair there if prompted. In the default flow choose **Reminders off → Set up** on Home, then **Send a test**. Allow notifications if asked. After seeing the test, return to the app and tap **Turn on daily reminders**. Wait for **Daily reminders are on**. The app checks both times and the phone’s current subscription with the server before showing this message.

The default flow leaves reminders off after a test. For ten minutes the app can restore the confirmation screen after Back, a restart or a tap on the notification. It stores the time and a fingerprint of the test on that phone. After the window expires, send another test. A previously subscribed phone with no saved schedule gets one setup prompt on launch.

For a dedicated single-user edition with automatic reminders requested, set `book.reminders.automatic = true`. For a custom release preserving an already encrypted book, pass `{ ...reminders, automatic: true }` to `mountReminders` in that release’s lock.js. A paired device that already has its device ID, notification permission and a valid push subscription will save and verify the two times when the app runs online. This includes older test-only subscriptions. This setting applies to every qualifying device in that edition. An explicit off choice persists. New installations use **Turn on daily reminders** and the system permission prompt without a test. Neither activation nor notification taps change checkmarks.

To migrate older cache-first shells on the first visit, optionally supply `book.reminders.upgradeFrom` as an array of 16-character release hashes. The builder embeds the comma-separated list at `__REMINDER_UPGRADES__` before hashing the new worker. When upgrading from one of those releases, a subscribed phone with one visible root window can refresh once after the new cache is ready. Leave the list empty for routine releases so the new worker waits until all open games close.

The Home button shows **Check reminders** if the app cannot verify an existing device. Open it to retry. To check a reported miss, compare the saved schedule, scheduler heartbeat and worker request paths. A successful test or a healthy heartbeat alone cannot establish that a phone is scheduled or an alert arrived. Keep push URLs, device identifiers, authorization headers and the contents of the book out of diagnostics.

The device keeps checkmarks locally. Notifications may be delayed, suppressed or lost. For a retired device, turn reminders off while online before clearing its storage. Rolling back Pages or changing the pairing key does not cancel a schedule already stored on the Worker.

## Announcing new games

`node tools/announce-games.mjs` asks the reminder Worker to push a “new games” notice to every subscribed phone. Set `ANNOUNCE_KEY` on the Worker (24 characters or more) and pass the same value with `BELL_ORIGIN` to the tool. Try `--dry-run` first.

A push carries no text, so the phone asks the Worker what it meant. Three rules keep an announcement from ever looking like a pill reminder, or the other way round:

- The Worker refuses to announce within ten minutes of anyone’s scheduled reminder and answers `409 reminder_window`. Wait and run the tool again.
- Every scheduled reminder withdraws the active announcement before it is sent.
- While an announcement is active, the phone shows it for every push, quietly after the first time. It falls back to the reminder only when the Worker says nothing is active or cannot be reached after two tries.

A **Send a test** from the app during an active announcement therefore shows the games notice. Wait for the announcement to expire (30 minutes by default) before testing reminders.

`new-games.json` ships with every release. When a phone with notifications updates to a release with a new `id`, it shows that notice once on its own, without a push.

A reminder stays due for five minutes. If the push service fails or a scheduler minute is skipped, the next minute sends it. `GET /health` stops advancing `lastTick` while a delivery is failing.

## Release and restore

Use a dedicated Cloudflare Pages Direct Upload project. Deploy the contents of the release folder at the site root including _headers. Associate the desired custom domain in Pages. Verify HTTPS on the final hostname, a locked page on a clean device, and the absence of unexpected third-party scripts before using a real link. Keep the Pages subdomain and all previews locked too. The release contains encrypted book.bin and public code, without the key.

The family link is the HTTPS site root followed by #pair= and the exact key file contents. Distribute it privately. The fragment is consumed before fetching the book. Installed apps can have separate storage. Open the installed app and paste the full link once if necessary. Bookmarks, practice history and audio stay on that device. No account recovery service exists. Keep the original audio for a replacement phone.

Release updates to the same project. Close all game windows and reopen online to switch to the new cached release. If an update fails, roll back to the prior known-good Pages deployment. Exercise offline resume and audio after each update.

Anyone with the link can decrypt the book. It is reusable. To rotate, build with a fresh key path and distribute new links. Remove obsolete releases if needed. Rotation cannot recall copies already downloaded. Use separate trusted devices. Clearing this site's data removes the remembered key and local progress. The hosting account controls the code that consumes the key, so protect it accordingly.
