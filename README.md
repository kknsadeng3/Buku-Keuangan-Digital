# Buku Keuangan Digital

Aplikasi pembukuan organisasi berbasis web yang berjalan **secara lokal/offline** melalui browser. Tidak menggunakan Supabase dan tidak memiliki sinkronisasi online.

## Fitur
- Login lokal dengan empat peran: Ketua, Bendahara, Sekretaris, dan Anggota.
- Pemisahan menu dan tindakan berdasarkan peran.
- Bendahara mengelola daftar kegiatan dan mencatat pemasukan/pengeluaran yang wajib dikaitkan dengan kegiatan aktif.\n- Rekap per kegiatan menampilkan pemasukan, pengeluaran, saldo bersih, dan jumlah transaksi tertunda. Laporan bulanan dapat difilter berdasarkan kegiatan dan diekspor ke CSV.\n- Transaksi lama yang dibuat sebelum fitur kegiatan tersedia akan tampil sebagai “Belum dikategorikan” pada laporan keseluruhan.
- Ketua meninjau, menyetujui, atau menolak transaksi pengeluaran.
- Sekretaris mengelola agenda surat masuk dan surat keluar.
- Anggota melihat dashboard, laporan, dan agenda surat.
- Jejak aktivitas lokal, backup/pemulihan JSON, ekspor CSV, cetak/PDF.
- PWA/service worker untuk membuka aplikasi kembali saat offline.

## Login pertama kali
1. Buka aplikasi. Pada penggunaan pertama, halaman akan meminta pembuatan empat akun.
2. Buat username dan kata sandi berbeda untuk Ketua, Bendahara, Sekretaris, dan Anggota.
3. Setelah akun dibuat, login menggunakan username dan kata sandi sesuai peran.
4. Untuk penggunaan harian, setiap pengguna keluar dari akun sebelum perangkat dipakai pengguna lain.

## Hak akses
- **Ketua:** dashboard, persetujuan transaksi, laporan, jejak audit, pengaturan organisasi, dan agenda surat (lihat).
- **Bendahara:** dashboard, daftar kegiatan, transaksi, anggaran, laporan, jejak audit, dan agenda surat (lihat).
- **Sekretaris:** dashboard dan pengelolaan surat masuk/keluar.
- **Anggota:** dashboard, laporan, dan agenda surat (lihat).

## Data dan batasan keamanan
Aplikasi ini sengaja tidak menggunakan sinkronisasi Supabase. Seluruh akun, transaksi, surat, bukti, dan audit disimpan pada localStorage browser di perangkat yang digunakan. Data tidak otomatis dibagikan ke perangkat lain. Lakukan backup JSON berkala dan simpan salinannya di tempat aman.

**Penting:** login dan pembatasan peran pada versi lokal ini ditujukan untuk pemisahan penggunaan sederhana pada satu perangkat, bukan autentikasi keamanan tingkat server. Pengguna yang memiliki akses teknis ke browser/perangkat dapat memodifikasi data lokal. Untuk penggunaan lintas perangkat atau data keuangan yang memerlukan kontrol akses kuat, diperlukan backend dan pengamanan server (yang tidak termasuk versi ini).

## Deploy GitHub Pages
1. Buka repository > Settings > Pages.
2. Pilih Deploy from a branch, branch `main`, folder `/ (root)`, lalu Save.
3. Tunggu deployment dan buka URL Pages repository.

## Backup
Gunakan tombol Backup di bagian atas atau Pengaturan > Backup & pemulihan untuk mengunduh file JSON. Pulihkan melalui input Pulihkan backup JSON.
