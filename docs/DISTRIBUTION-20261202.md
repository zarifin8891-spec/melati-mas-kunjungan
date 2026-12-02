# Distribusi Melati Mas CRM V2.0

Paket Android 2.0.0 dibuat dari commit cb68b98a44e25d1ba6c9bf0da17b9dab91be66ff. Workflow Android distribution package 46803089668 berhasil menjalankan assembleRelease dan lintRelease. Artefak ZIP diverifikasi terhadap digest GitHub b053e7a3932e906daae61bd2f5bfa27dd534a1568c964cc1e9329ce1eae6ae9d. APK ditandatangani lokal dengan key pemilik (tidak masuk repository/CI). apksigner memverifikasi signature v1/v2/v3, package id.melatimas.crm, Android minimum 6, target API 35. SHA-256 APK ada pada downloads/MelatiMasCRM-2.0.0.sha256.

Halaman install.html berisi unduhan APK, pemasangan dari Chrome dan petunjuk iPhone/iPad melalui Safari → Buka Aplikasi → Bagikan → Tambahkan ke Layar Utama. Manifest/ikon PNG/Apple Touch Icon disesuaikan dengan nama Melati Mas CRM, tema Navy/Dark dan logo pemilik. Tidak dibuat IPA/App Store/TestFlight. Aplikasi memerlukan internet untuk data operasional.

APK adalah Trusted Web Activity yang menjalankan CRM di browser Android, bukan penyimpanan data lokal/native. Akun, role, RLS dan Meta OAuth mengikuti aplikasi web yang sama. Asset Links hanya menghubungkan sertifikat publik APK dengan origin CRM. Kunci penandatanganan dan password dicadangkan secara privat oleh pemilik; jangan masukkan ke GitHub.

Tautan singkat melatimas-crm.vercel.app tetap mengarah ke host canonical yang digunakan Meta. Sebelum distribusi publik, hosting-provider authentication harus mengizinkan penerima membuka halaman login CRM tanpa akun Vercel. Pengaturan CRM login, role dan database tidak perlu diubah.

Batas validasi: build, lint, manifest, ikon dan signature diverifikasi; instalasi pada Android/iPhone fisik belum diuji. Belum merge frontend ke main.


## Verifikasi distribusi publik

Perubahan SSO untuk seluruh proyek sempat ditolak auto-review karena cakupan terlalu luas. Tidak diterapkan ulang. Alternatif yang lebih sempit berhasil: alias-protection-override hanya pada melatimas-crm.vercel.app dan host canonical CRM. SSO proyek tetap aktif untuk deployment lainnya. Tidak ada token bypass dimasukkan ke APK atau link distribusi.

Pengujian HTTP tanpa cookie/akun Vercel berhasil:
- Link singkat root dan install.html → HTTP 200, konten CRM, tanpa halaman login Vercel.
- APK → HTTP 200, MIME application/vnd.android.package-archive, 986853 byte, checksum sesuai file yang ditandatangani.
- Asset Links canonical → HTTP 200, JSON id.melatimas.crm / fingerprint sertifikat yang benar.
- API Meta tanpa JWT → HTTP 401 login_required.
- Build Android ulang dan lint pada commit 38ebc533 berhasil (workflow 46803675622); suite aplikasi + database berhasil (46803675528).

Link distribusi: https://melatimas-crm.vercel.app/install.html
Link aplikasi: https://melatimas-crm.vercel.app/
APK: https://melatimas-crm.vercel.app/downloads/MelatiMasCRM-2.0.0.apk

Keystore privat dicadangkan untuk pemilik, tidak ada dalam repository publik atau artefak CI. Penggabungan ke main belum dilakukan. Web app yang didistribusikan mengikuti alias branch canonical yang sudah digunakan pengguna.
