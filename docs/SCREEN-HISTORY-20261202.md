# Navigasi Back dan Forward

Pergantian menu dicatat dalam history aplikasi sehingga Back Android/browser kembali ke layar sebelumnya. Form/dialog, subform proses, menu Lainnya, dan detail Inbox di HP mendapat langkah sementara: Back menutup lapisan teratas sebelum berpindah menu. Dialog konfirmasi ditutup melalui event cancel (hasil false), bukan persetujuan.

Tutup/Batal biasa mengganti langkah sementara agar Back melewati langkah kosong. Forward tidak menghidupkan kembali form yang sudah ditutup, nilai input, maupun konfirmasi terdahulu. Pengaman form saat menyimpan tetap dihormati. Setelah keluar/berganti sesi, history sesi lama tidak membuka halaman terlindungi.

History hanya menyimpan nama route dan ID lapisan sementara; tidak menyimpan password, isi chat, nama konsumen, atau isian form. URL dan koneksi OAuth tidak diubah. Pada layar paling awal, Back tetap mengikuti perilaku normal browser/perangkat untuk keluar.

Validasi otomatis: 69 tes aplikasi lulus termasuk enam skenario history: pergantian halaman, lapisan bertingkat, Tutup manual, save guard, pergantian sesi, dan root exit. Pengujian perangkat Android/iPhone fisik belum dilakukan. APK TWA tetap memakai web terbaru; tidak perlu instal ulang.
