# Pesan aplikasi dalam modal

Semua pemanggilan native alert/confirm/password prompt diganti API asinkron bersama crm-messages.js. Error dari auth, data CRM dan integrasi tampil dengan tema Premium Dark; status Memuat/Memproses tetap di tempat. Validasi browser diganti pesan berbahasa Indonesia yang kembali memfokuskan kolom pertama yang perlu diperiksa.

Konfirmasi tidak menulis sebelum pengguna memilih Ya, lanjutkan. Batal/Escape mengembalikan false, reset password menggunakan input masked dan mengosongkan nilainya setelah ditutup. Antrean tidak menggabungkan persetujuan dua tindakan; klik ganda yang sama ditolak. SIGNED_OUT membatalkan antrean agar permintaan yang menunggu tidak melanjutkan perubahan.

Pengaman hapus kunjungan dibatasi hanya tombol inline deleteVisit, sehingga tidak memblokir Hapus Leads dengan pesan ID kunjungan keliru. Hak akses serta endpoint/RLS tetap mengikuti mekanisme yang sudah ada. Tidak ada migrasi atau penghapusan data nyata dalam pengujian.

Dialog izin sistem Android/iPhone dan pemasangan PWA tetap dikelola OS/browser. Ini tidak dapat diganti oleh modal HTML.

Verifikasi otomatis: suite tests/*.mjs termasuk antrean, cancel/accept/Escape, password, signout, validasi, retry error, pengaman kunjungan dan actual handler hapus Leads. Cache aplikasi dinaikkan ke v53. APK TWA dan PWA iPhone mengikuti web terbaru tanpa build APK ulang.
