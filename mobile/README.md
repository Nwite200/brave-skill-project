# Brave Skill Academy — Android

Flutter client for the Brave Skill learning platform.

- Package: `ng.com.emyphilltech.braveskill`
- Backend: the same API as the website
- Full build, signing and Play Store instructions: [`../docs/ANDROID.md`](../docs/ANDROID.md)

## Quick start

```bash
flutter pub get
flutter run --dart-define=API_BASE=http://10.0.2.2:3000
```

Production build:

```bash
flutter build apk --release --dart-define=API_BASE=https://academy.emyphilltech.com.ng
```

## Fingerprint & biometrics

Students can turn on fingerprint / biometrics from the post-login prompt or
**Profile → Fingerprint unlock**. It uses `local_auth` (Android BiometricPrompt) and
does three things:

- **Sign in with fingerprint** — after one password login, the phone keeps a revocable
  device token in Keystore-backed secure storage (`flutter_secure_storage`). The login
  screen then offers one-tap fingerprint sign-in, exchanging the token for a session
  only after Android verifies the biometric.
- **App lock** — locks the app on launch and after 30 s in the background, falling back
  to the device PIN/pattern.
- **Revocation** — signing out, turning the toggle off, or changing the password ends
  the stored token. Tokens expire after 180 days.

Nothing requires a paid API. Run `flutter pub get` after pulling, then rebuild the APK
so the secure-storage plugin is included.

The app is a consumption experience for courses purchased on the academy website.
It does not link to checkout or process payments. The Brave AI Assistant uses the
device's free speech engine, and the biometric features use Android's on-device
BiometricPrompt — neither requires a paid API.

© Emyphill-Tech Global Solutions Limited.
