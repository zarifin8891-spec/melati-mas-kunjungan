# Usulan pembatasan pendaftaran publik — belum diterapkan

Target: Supabase project xfujcoemuwopzstxzmir (database bersama).

## Bukti audit
- Pembacaan GET /auth/v1/settings dengan publishable key menunjukkan disable_signup=false, external.email=true, mailer_autoconfirm=false.
- Function handle_new_user membuat profiles tanpa mengisi role/active; default skema adalah marketing/true.
- RLS CRM memberi akses kepada profil aktif dengan role admin/marketing.
- Reproduksi PostgreSQL lokal memakai schema-only fixture dan trigger aktual menunjukkan profil sintetis hasil signup dapat membaca 2 lead sintetis sesudah memiliki sesi authenticated. Tidak dilakukan signup, pengiriman email atau akses memakai akun luar pada server nyata.

Ini merupakan risiko akses pengguna yang tidak diundang setelah emailnya dikonfirmasi, bukan akses anon langsung. Hasil tes fungsional yang lulus tidak menutup temuan ini.

## Perubahan yang diusulkan untuk persetujuan pemilik
Pada Authentication / Sign In–Providers / User Signups, matikan **Allow new users to sign up** (target konfigurasi disable_signup=true). Sesuaikan posisi menu dengan dashboard Supabase saat pelaksanaan.
- Dampak: pendaftaran mandiri baru ditutup pada semua aplikasi yang memakai project ini.
- Pengguna yang sudah terdaftar tetap dapat masuk.
- Pembuatan pengguna melalui admin harus diperiksa memakai jalur Admin API yang sudah ada; tidak menghapus pengguna/profil atau mengganti role.
- Sebelum pelaksanaan, pastikan tidak ada aplikasi lain dalam project ini yang membutuhkan signup mandiri.
- Rollback yang dapat ditinjau: kembalikan flag sebelumnya jika kebijakan pemilik memang memerlukan signup publik, lalu siapkan aktivasi profil berdasarkan undangan/approval yang tidak bergantung pada metadata pengguna.

## Verifikasi setelah persetujuan
1. Baca ulang /auth/v1/settings: disable_signup=true.
2. Periksa login akun yang sudah ada dan jalur admin createUser dengan akun uji yang disepakati; jangan membuat atau menghapus akun nyata sebagai percobaan.
3. Jalankan ulang tes akses. Jangan mengubah role/hak akses lama untuk menghilangkan peringatan.

Status: menunggu persetujuan karena cakupan project bersama; tidak ada konfigurasi Auth atau skema server yang diubah pada audit ini.

Referensi: https://supabase.com/docs/guides/auth/general-configuration


Keputusan terbaru pemilik: pertahankan pendaftaran publik dan default Marketing. Usulan ini tidak diterapkan; risiko akses CRM bersama diterima setelah penjelasan. Akun lama dan role Administrator dipertahankan.
