# TODO: player login (Dec 4)

The lesson player now signs in with email + password. No Cloud Function needed. About 15 minutes.

## 1. Account
- [ ] Use the same account as BackOffice. Already an admin? Skip to 2.
- [ ] Otherwise: Firebase console → Authentication → turn on **Email/Password**, **Add user**, then:
```bash
cd AudioGeneration && npm run set-admin -- YOUR_EMAIL
```

## 2. Publish the new Storage rules
```bash
git pull
cd CloudFunctions && firebase deploy --only storage
```

## 3. Phone
- [ ] Uninstall the old player app (different signing key)
- [ ] GitHub → Actions → **Player APK** → newest run → download **jim-player-apk** → unzip → install
- [ ] Sign in, open a lesson, check it plays

## 4. Optional cleanup
- [ ] Delete the unused functions: `firebase functions:delete getAudioUrl health`

Stuck? Tell Claude the exact error message.
