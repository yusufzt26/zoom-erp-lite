# MY ZT My Work – Android app

A thin Android app around the live employee site (`https://zoom-erp-lite.netlify.app/my`). Screens come
from the site, so normal Netlify deploys update them; a new app file is only needed when this folder changes.

What the app adds to the web page (`window.ZTApp`, see `StepsBridge.kt`):
- **Steps from Health Connect**: after the employee taps *Allow steps*, the page reads the last 7 days
  (`readSteps`) each time the app opens or comes back, and saves them with `POST /api/ess/steps {phone:true, days}`.
  Those days are marked `ph` on the server and cannot be typed over.
- Camera / gallery for kaizen and maintenance photos, Android print screen (Save as PDF) for the salary slip.

## Build
GitHub Actions (`.github/workflows/android-apk.yml`) builds an **unsigned** release on every push to a
`claude/**` branch that touches `android/`, and attaches it to a **draft** release named
"MY ZT app build <commit>" (with `build.log`). Drafts are only visible to repo collaborators; delete old ones
from the Releases page when you like.

## Sign and publish
The MY ZT signing key is **not** in this repo. It is kept in the Lite ERP project files:
`po-app/android-signing/myzt-release.jks` (alias `myzt`) with its password in `myzt-release.password.txt`.
**Every future version must be signed with this same key**, or phones refuse to update the app.

```sh
android/sign.sh my-zt-unsigned-<commit>.apk myzt-release.jks myzt-release.password.txt   # writes public/myzt.apk
```

Before each new app file, raise `versionCode` (and `versionName`) in `app/build.gradle.kts`.
Employees download it from `/myzt.apk` (Install button and sign-in page on Android) or get it on WhatsApp.
