# Melati Mas CRM Android 2.0.0

Trusted Web Activity, package `id.melatimas.crm`, minSdk 23, targetSdk/compileSdk 35. The package launches the existing canonical CRM origin and stores no Supabase/Meta credentials. The installed browser handles authentication and updates the web content.

Build: JDK 17, Gradle 8.9, Android SDK 35 / build tools 35.0.0. Run `gradle :app:assembleRelease :app:lintRelease` in this directory. CI outputs an unsigned release APK and build evidence. Do not distribute the unsigned artifact.

Release APK is signed separately with the owner's persistent private PKCS12 key, alias `melatimas-crm`, RSA 3072. Preserve that same key for subsequent APK updates. The key and password are never committed or uploaded to public CI. The published certificate fingerprint lives in `/.well-known/assetlinks.json`; signatures must match it. Verify every release with Android `apksigner verify --verbose --print-certs`.

The canonical origin must be publicly reachable without the hosting-provider authentication wall, while CRM login/RLS remain in place. TWA origin validation falls back to a Custom Tab if Digital Asset Links cannot be verified. The short entry link redirects to the canonical origin to preserve the existing Meta OAuth/cookie setup.

No hardware/emulator installation test has been performed in this workspace. Signed-APK verification, Android release lint and build have passed. Test on an Android phone before broad rollout. iPhone distribution uses the web app via Safari Add to Home Screen, not this APK.
