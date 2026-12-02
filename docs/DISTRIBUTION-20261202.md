# Distribusi Melati Mas CRM V2.0

Paket Android 2.0.0 dibuat dari commit cb68b98a44e25d1ba6c9bf0da17b9dab91be66ff. Workflow Android distribution package 46803089668 berhasil menjalankan assembleRelease dan lintRelease. Artefak ZIP diverifikasi terhadap digest GitHub b053e7a3932e906daae61bd2f5bfa27dd534a1568c964cc1e9329ce1eae6ae9d. APK ditandatangani lokal dengan key pemilik (tidak masuk repository/CI). apksigner memverifikasi signature v1/v2/v3, package id.melatimas.crm, Android minimum 6, target API 35. SHA-256 APK ada pada downloads/MelatiMasCRM-2.0.0.sha256.

Halaman install.html berisi unduhan APK, pemasangan dari Chrome dan petunjuk iPhone/iPad melalui Safari → Buka Aplikasi → Bagikan → Tambahkan ke Layar Utama. Manifest/ikon PNG/Apple Touch Icon disesuaikan dengan nama Melati Mas CRM, tema Navy/Dark dan logo pemilik. Tidak dibuat IPA/App Store/TestFlight. Aplikasi memerlukan internet untuk data operasional.

APK adalah Trusted Web Activity yang menjalankan CRM di browser Android, bukan penyimpanan data lokal/native. Akun, role, RLS dan Meta OAuth mengikuti aplikasi web yang sama. Asset Links hanya menghubungkan sertifikat publik APK dengan origin CRM. Kunci penandatanganan dan password dicadangkan secara privat oleh pemilik; jangan masukkan ke GitHub.

Tautan singkat melatimas-crm.vercel.app tetap mengarah ke host canonical yang digunakan Meta. Sebelum distribusi publik, hosting-provider authentication harus mengizinkan penerima membuka halaman login CRM tanpa akun Vercel. Pengaturan CRM login, role dan database tidak perlu diubah.

Batas validasi: build, lint, manifest, ikon dan signature diverifikasi; instalasi pada Android/iPhone fisik belum diuji. Belum merge frontend ke main.
