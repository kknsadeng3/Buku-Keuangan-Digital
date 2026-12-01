# Buku Keuangan Digital

Aplikasi pembukuan organisasi berbasis web. Target pengembangan: satu website yang dapat digunakan banyak organisasi dengan data terisolasi, akun pengurus masing-masing, dan akses lintas perangkat.

## Fitur aplikasi saat ini
- Dashboard kas, transaksi, persetujuan, laporan, dan jejak aktivitas.
- Kegiatan dengan rekap pemasukan/pengeluaran per kegiatan.
- Agenda surat masuk dan surat keluar.
- Empat peran lokal: Ketua, Bendahara, Sekretaris, dan Anggota.
- Backup/pemulihan JSON, ekspor CSV, cetak/PDF, dan PWA.

## Status multi-organisasi dan sinkronisasi
Fondasi database Supabase multi-organisasi sudah ditambahkan di folder `supabase/`:
- `schema.sql`: tabel organisasi, keanggotaan, transaksi, kegiatan, anggaran, surat, audit, RLS, dan penyimpanan bukti privat.
- `SETUP.md`: panduan menyiapkan project Supabase dan menjalankan skema.

**Penting: integrasi frontend ke Supabase belum selesai.** Website yang dipublikasikan masih memakai penyimpanan lokal browser; membuat database Supabase saja belum membuat data tersinkron antar-HP. Jangan gunakan data produksi atau menganggap data sudah dibagikan sebelum integrasi dan pengujian selesai.

## Menyiapkan Supabase
Ikuti langkah pada [supabase/SETUP.md](supabase/SETUP.md). Jangan pernah menaruh secret/service-role key di website. Hanya URL project dan publishable/anon key yang boleh digunakan pada frontend setelah RLS diverifikasi.

## Login dan data lokal versi saat ini
Pada versi transisi, aplikasi membuat akun lokal untuk Ketua, Bendahara, Sekretaris, dan Anggota. Akun serta transaksi tersimpan di localStorage browser dan tidak otomatis tersedia di perangkat lain.

## Keamanan dan batasan
- Skema Supabase menggunakan Row Level Security untuk membatasi data berdasarkan organisasi dan peran.
- Login lokal versi saat ini bukan autentikasi server dan bukan kontrol keamanan produksi.
- Audit lokal dapat diubah oleh pemilik perangkat. Audit server baru akan berlaku setelah integrasi frontend.
- Data lama tidak otomatis dipindahkan. Unduh backup JSON sebelum migrasi.

## Deploy GitHub Pages
Repository menggunakan GitHub Pages. Setelah perubahan frontend, lakukan hard refresh (`Ctrl + Shift + R`) jika browser masih menampilkan cache lama.
