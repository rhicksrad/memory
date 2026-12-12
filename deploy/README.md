# Private Pages release

The static family site has a separate origin and release process from public GitHub Pages. The public Pages workflow never copies this directory. Store the original standalone edition, pairing secret, family audio and deploy archives outside the checkout. Only the encrypted release folder goes to Cloudflare. Avoid adding analytics, external JavaScript, email obfuscation or HTML rewriting.

## Build

Use Node 22 or newer. Supply three absolute paths outside this repository. The output directory must be new. The key path is created with 32 random bytes encoded as base64url on first build. Preserve it outside the checkout. Supplying the same path on subsequent builds preserves pairing. A new IV is generated on every build.

```sh
node deploy/build.mjs "$HOME/edition.html" "$HOME/family.key" "$HOME/site-v1"
npm ci
npx playwright install chromium webkit
node deploy/check.mjs "$HOME/site-v1" "$HOME/family.key"
```

Verify both engines passed. The local check uses a temporary loopback server, checks the site headers, tries an invalid link, pairs a device and turns off the server before checking offline resume. No credentials are printed. Do not enable Playwright tracing or debug logs with a real key.

## Release and restore

Use a dedicated Cloudflare Pages Direct Upload project. Deploy the contents of the release folder at the site root including _headers. Associate the desired custom domain in Pages. Verify HTTPS on the final hostname, a locked page on a clean device, and the absence of unexpected third-party scripts before using a real link. Keep the Pages subdomain and all previews locked too. The release contains encrypted book.bin and public code, without the key.

The family link is the HTTPS site root followed by #pair= and the exact key file contents. Distribute it privately. The fragment is consumed before fetching the book. Installed apps can have separate storage. Open the installed app and paste the full link once if necessary. Bookmarks, practice history and audio stay on that device. No account recovery service exists. Keep the original audio for a replacement phone.

Release updates to the same project. Close all game windows and reopen online to switch to the new cached release. If an update fails, roll back to the prior known-good Pages deployment. Exercise offline resume and audio after each update.

Anyone with the link can decrypt the book. It is reusable. To rotate, build with a fresh key path and distribute new links. Remove obsolete releases if needed. Rotation cannot recall copies already downloaded. Use separate trusted devices. Clearing this site's data removes the remembered key and local progress. The hosting account controls the code that consumes the key, so protect it accordingly.
