# Resume Here

## Current Status (Dec 4, 2026)

The lesson player (`LanguageAudioPlayer/`) no longer uses the `getAudioUrl` Cloud Function.
It signs in with email + password (Firebase Auth REST, same as BackOffice) and reads
files straight from Storage with the user's token.

- Storage rules (`AudioGeneration/storage.rules`, deployed from `CloudFunctions/storage.rules`):
  reads need an account with the `admin` claim (`npm run set-admin -- EMAIL`).
- APK: GitHub Actions → **Player APK**.
- Your steps: `HIL-log/TODO-player-login-dec-4.md`.

The Cloud Functions code in `CloudFunctions/src/` is now unused; the older security docs
(`SECURITY-*.md`, `QUICK-FIX-GUIDE.md`, `DEPLOYMENT-GUIDE.md`) describe that earlier plan.
