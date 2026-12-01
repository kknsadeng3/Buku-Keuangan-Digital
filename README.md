# Buku Keuangan Digital

Aplikasi pembukuan organisasi berbasis web. Target: satu aplikasi untuk banyak organisasi dengan akun terpisah dan akses lintas perangkat.

## Fitur pembukuan
- Dashboard kas, transaksi, persetujuan, laporan, dan jejak aktivitas.
- Pencatatan pemasukan/pengeluaran per kegiatan.
- Agenda surat masuk dan surat keluar.
- Empat peran: Ketua, Bendahara, Sekretaris, dan Anggota.
- Backup/pemulihan JSON, ekspor CSV, cetak/PDF, dan PWA.

## Koneksi akun Supabase
- Frontend sudah dikonfigurasi ke project Supabase melalui `supabase-config.js`.
- Login/pendaftaran menggunakan email dan password Supabase Auth.
- Pengguna dapat membuat organisasi melalui fungsi database `create_organization`; pembuat menjadi Ketua.
- Akun dapat memiliki beberapa keanggotaan organisasi dan memilih ruang organisasi.

## Status penting: sinkronisasi pembukuan belum selesai
Login Supabase dan pemilihan organisasi sudah dihubungkan, tetapi **data pembukuan (transaksi, kegiatan, anggaran, surat, bukti, dan audit) pada aplikasi saat ini masih disimpan secara lokal di browser**, dengan penyimpanan lokal terpisah per ID organisasi pada perangkat tersebut. Data belum tersinkron antar-HP. Jangan gunakan aplikasi ini sebagai sistem pembukuan online bersama sampai sinkronisasi tabel dan pengujian keamanan selesai.

Skema backend tersedia di `supabase/schema.sql`. Jalankan skema pada SQL Editor Supabase. RLS diaktifkan untuk tabel organisasi dan pembukuan. Setiap perubahan skema berikutnya perlu dijalankan sesuai instruksi.

## Pengaturan Supabase
1. URL project dan publishable/anon key berada di `supabase-config.js`. Publishable key memang boleh digunakan pada frontend; jangan pernah menaruh service-role key atau database password di repository.
2. Supabase Authentication harus mengizinkan metode Email.
3. Atur Site URL dan Redirect URL ke alamat GitHub Pages.
4. Jika konfirmasi email aktif, pengguna harus memverifikasi email sebelum login.

## Keamanan dan batasan
- Login email ditangani Supabase Auth.
- Pembatasan data server-side bergantung pada RLS.
- Menu peran pada frontend bukan pengganti RLS.
- Audit log lokal dapat diubah oleh pemilik perangkat.
- Data lokal lama tidak otomatis dipindahkan; unduh backup JSON sebelum migrasi.

## Deploy
Repository dipublikasikan melalui GitHub Pages. Setelah perubahan, muat ulang dengan `Ctrl + Shift + R`.
