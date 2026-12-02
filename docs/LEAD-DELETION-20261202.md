# Hapus Leads dan perbaikan HP — 2 Desember 2026

## Status: aktif pada database bersama — 2 Desember 2026

Implementasi Hapus adalah soft delete khusus Administrator: metadata penghapusan disimpan terpisah, baris lead dan follow-up/kunjungan tetap tersedia, tidak ada DELETE/TRUNCATE atau penghapusan pelanggan. Pulihkan tersedia melalui filter Daftar → Dihapus. Lead dengan booking aktif/akad atau booking riwayat dilindungi. Mutasi data baru untuk lead terhapus ditolak sampai dipulihkan.

SQL konkret: db/revisions/lead-recycle-bin.sql dan db/revisions/lead-recycle-views.sql. Tabel metadata memakai RLS, hak INSERT/UPDATE khusus admin aktif; fungsi mutasi SECURITY INVOKER, search_path kosong dan validasi versi updated_at. Trigger memeriksa hak akses, mengisi actor/timestamp server, mengunci baris lead untuk menyelaraskan pembuatan booking dan penghapusan. View security_invoker mempertahankan bentuk pipeline asli; dashboard/tren/lead organik membaca leads aktif. Riwayat kunjungan berdasarkan tanggal tetap dihitung sesuai definisi lama. Akses metadata status penghapusan dibaca oleh admin/marketing aktif agar filter pipeline konsisten; daftar Pulihkan hanya admin. Tidak ada hak DELETE ditambahkan.

Penerapan ke Supabase bersama ditolak auto-review: perubahan menambah trigger dan mengganti view/fungsi pipeline, metrik dan dashboard pada database aktif; dampak lintas aplikasi belum mendapat persetujuan produksi eksplisit. Tidak dicoba ulang melalui jalur lain. Pemeriksaan read-only sesudah penolakan: tabel penghapusan belum ada, 63 leads dan 63 leads aktif. Tidak ada perubahan data operasional pada sesi ini.

Frontend memeriksa kesiapan tabel: tombol Hapus dinonaktifkan dan informasi menunggu aktivasi muncul sampai database diterapkan. Filter Dihapus juga dinonaktifkan. Pengaturan Auth, signup, akun, dan role tidak diubah. Persetujuan pemilik diperlukan untuk aktivasi SQL tersebut, bukan untuk menghapus baris tertentu. Pemilik tetap mengonfirmasi setiap penghapusan di aplikasi.

## HP

Daftar Leads tetap tabel. Tampilan ringkas menampilkan Nama, Status, dan Aksi; tombol Tampilkan semua kolom membuka semua field. Pada desktop urutan asli kembali. Menu aksi HP berisi Lanjutkan Proses, Follow-up, Edit, WhatsApp dan Hapus untuk admin. Form konfirmasi penghapusan menyebut bahwa data dapat dipulihkan. Cache v51-lead-actions.

## Pengujian

50 hasil suite aplikasi lulus. 29 hasil database terisolasi lulus, termasuk tujuh skenario baru: hapus/pulihkan mempertahankan data dan riwayat serta memperbarui KPI/tren, Marketing ditolak lewat RPC dan INSERT langsung, akun nonaktif ditolak, versi lama ditolak, booking aktif dilindungi, follow-up pada lead terhapus ditolak. Pengujian lokal memakai identitas/data sintetis dan rollback; tidak terhubung ke database operasional. SQL kemudian diaktifkan setelah persetujuan pemilik; lihat verifikasi aktivasi di bawah.


## Aktivasi setelah persetujuan pemilik

Pemilik menegaskan kebutuhan Hapus Leads oleh Administrator setelah diminta menyetujui penerapan database. Pemeriksaan sebelum penerapan memastikan hash dua view dan dua fungsi lama masih cocok dengan baseline yang diuji. Migrasi mmr_v2_reversible_lead_deletion berhasil diterapkan melalui apply_migration; penolakan sebelumnya sudah diselesaikan lewat persetujuan pemilik, tanpa jalur alternatif.

Hasil verifikasi database aktual:
- Leads tersimpan 63; pipeline aktif 63; daftar dihapus 0. Tidak ada data pelanggan dihapus untuk pengujian.
- SELECT kesiapan tabel menggunakan role authenticated dan konteks admin berhasil; dashboard 2026 mengembalikan 63 leads.
- Marketing tetap membaca 63 leads aktif dan dashboard 63, tetapi daftar Pulihkan kosong.
- Panggilan fungsi Hapus sebagai Marketing ditolak dengan pesan Hanya Administrator. Uji memakai UUID kosong yang tidak merujuk pelanggan, dalam transaksi rollback.
- RLS aktif; fungsi mutasi SECURITY INVOKER; anon tidak memiliki EXECUTE.
- Advisor keamanan sebelum/sesudah masing-masing 24 temuan lama, tidak ada temuan baru. Temuan lama tercatat pada audit sebelumnya.
- Uji database terisolasi 29 hasil kembali lulus sebelum aktivasi. Pengujian mutasi hapus/pulihkan berhasil pada data sintetis terisolasi; tidak dilakukan pada pelanggan nyata.

Tombol Hapus di frontend akan aktif setelah memuat ulang/navigasi Leads dan pemeriksaan kesiapan berhasil. Desktop: kolom Aksi → Hapus. HP: tombol ⋯ → Hapus Lead. Pulihkan: Filter → Daftar → Dihapus (Administrator) → Pulihkan. Penggabungan frontend ke main tetap belum dilakukan.
