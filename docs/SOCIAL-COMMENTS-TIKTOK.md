# Komentar menjadi lead dan TikTok — preview, 1 Desember 2026

Branch: feature/v2-crm-development-20261029. Produksi tidak digabungkan.
Tidak ada perubahan skema, RLS, grant, migrasi, atau data lama.

## Alur pengguna
Media Sosial → Komentar → pilih Instagram/TikTok → Muat Posting → pilih posting → baca komentar lengkap atau Jadikan Lead → lengkapi WhatsApp, sales dan follow-up → Simpan & Lanjutkan → proses lead yang sudah ada sampai kunjungan, booking dan akad.
Komentar akun sendiri tidak ditawarkan sebagai lead.

Sumber tersimpan di sumber. Nama kampanye boleh diisi manual; tanpa nama, kampanye menampilkan platform dan ID posting. Caption tidak dianggap nama kampanye iklan.
Catatan menyimpan akun, ID komentar, ID posting, tautan asli tanpa tracking, caption, waktu dan teks komentar. Asal tetap ditambahkan ketika form baru disimpan, sekalipun catatan sales diubah.
ID pengomentar tidak dimasukkan ke kolom identitas DM Instagram.
Pemeriksaan duplikat ID komentar dilakukan saat membuka form dan sebelum menyimpan. Nomor WhatsApp tetap diperiksa dengan alur lama. Pemeriksaan ini belum berupa unique constraint database; dua administrator yang menyimpan bersamaan masih dapat membuat duplikat. Menghapus marker asal dari catatan secara manual menghilangkan pemeriksaan tersebut.

## Instagram
Koneksi tersimpan saat audit belum memiliki instagram_manage_comments.
Tambahkan izin itu ke konfigurasi Facebook Login for Business 1417296747187746, simpan, hubungkan ulang Meta, lalu pilih kembali akun bila diminta.
Izin statistik dan Inbox tetap terpisah dari izin komentar.
Jika Meta menolak akun yang dikelola melalui Business Manager, periksa kebutuhan tambahan di dokumentasi Meta dan error provider; jangan meminta izin iklan tanpa kebutuhan.
Tahap ini membaca posting dan komentar tingkat pertama secara manual ketika Muat Posting dipilih, dengan pagination 20 item. Belum webhook, auto-import terjadwal, seluruh balasan komentar, komentar Facebook, atau atribusi ad_id/campaign_id.

## TikTok: backend pembaca tersedia, aktivasi belum selesai
Akun target: @melatimasresidence.
Gunakan TikTok API for Business → Accounts API, bukan hanya Display API. Accounts API mencakup pembacaan video dan komentar milik akun yang memberi otorisasi.
Persetujuan akses aplikasi dan otorisasi pemilik akun wajib diselesaikan di TikTok. Penambahan scope TikTok Accounts memerlukan proses pengajuan akses TikTok yang berlaku.
Belum ada koneksi OAuth TikTok mandiri, penyimpanan refresh token, atau refresh otomatis pada tahap ini.

Setelah aplikasi disetujui dan token akun diperoleh melalui alur resmi /tt_user/oauth2/token/, konfigurasi administrator server untuk PREVIEW branch ini:
- TIKTOK_ENABLED=true
- TIKTOK_ACCESS_TOKEN: token akun yang diotorisasi, simpan sebagai secret server.
- TIKTOK_BUSINESS_ID: nilai open_id dari pertukaran token akun, bukan username atau advertiser ID.
- TIKTOK_EXPIRES_AT: tanggal ISO kedaluwarsa token yang sebenarnya.

Jangan kirim token/secret di chat, commit, browser atau file konfigurasi publik. Jangan aktifkan di produksi sebelum pengujian.
Backend memakai pemeriksaan login administrator, host canonical dan konfigurasi preview Meta yang sudah ada. Pada setiap pembacaan TikTok, backend memverifikasi username melalui business/get sebelum membaca business/video/list atau business/comment/list.
Token hanya dikirim pada header Access-Token ke business-api.tiktok.com. Bila token berakhir, akses ditutup dan koneksi perlu diperbarui oleh administrator; belum refresh otomatis.
Scope yang perlu dikonfirmasi pada aplikasi TikTok: akses username akun, daftar posting milik akun, dan daftar komentar (user.info.username, video.list, comment.list), sesuai hasil persetujuan TikTok.
DM TikTok dan TikTok Ads/Instant Forms belum termasuk tahap ini.

## Keamanan dan verifikasi
Semua pembacaan sosial khusus administrator aktif. Tidak menerima URL provider, token, business ID atau ID media bebas dari browser.
Handle posting dan cursor terenkripsi, terikat provider/akun/revisi koneksi dan kedaluwarsa 15 menit. Pagination komentar terikat pada posting.
Data eksternal ditampilkan dengan textContent; tautan hanya HTTPS pada host Instagram/TikTok yang diizinkan. Tidak ada operasi kirim, balas, hapus atau sembunyikan komentar.
Cache service worker diperbarui; API autentikasi tetap no-store.
Tes otomatis: node --test tests/meta-backend.mjs tests/social-comments.mjs.
Uji live membaca akun sebenarnya masih memerlukan izin Instagram dan kredensial TikTok di atas. Pengujian browser desktop/HP belum dilakukan pada sesi tanpa lingkungan browser.

## Referensi resmi
- https://developers.facebook.com/documentation/instagram-platform/comment-moderation
- https://business-api.tiktok.com/portal/docs/accounts-api-overview/v1.3
- https://www.postman.com/tiktok/tiktok-api-for-business/request/7u65xdl/business-video-list
- https://www.postman.com/tiktok/tiktok-api-for-business/request/swn5ufv/business-user-get
- https://business-api.tiktok.com/gateway/docs/index?doc_id=1760232109619202
