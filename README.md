# Buku Keuangan Digital

Aplikasi pembukuan organisasi umum dengan pendekatan **offline-first / hybrid**, dibangun sebagai web app statis yang dapat di-host melalui GitHub Pages.

## Fitur pada versi awal profesional
- Dashboard saldo, pemasukan, pengeluaran, dan transaksi menunggu persetujuan.
- Pencatatan pemasukan dan pengeluaran; transaksi pengeluaran menunggu persetujuan.
- Lampiran bukti transaksi (disimpan lokal pada perangkat).
- Anggaran kegiatan dan pemantauan realisasi.
- Laporan bulanan, ekspor CSV, dan cetak / simpan PDF melalui browser.
- Jejak aktivitas lokal, backup dan pemulihan JSON.
- PWA + service worker untuk cache aplikasi dan membuka kerangka aplikasi kembali saat offline.
- Form konfigurasi Supabase dan login email/password; sinkronisasi awal menarik transaksi dari server.

## Deploy GitHub Pages
1. Buka repository > **Settings** > **Pages**.
2. Pada Build and deployment pilih **Deploy from a branch**.
3. Pilih branch `main` dan folder `/ (root)`, lalu tekan **Save**.
4. Setelah proses deployment selesai, buka URL Pages repository.

## Cara kerja mode offline
Aplikasi menyimpan transaksi pada localStorage browser. Setiap perangkat memiliki penyimpanan lokal sendiri. Gunakan menu Pengaturan > Backup secara berkala. Data lokal **tidak otomatis tersedia pada perangkat lain**. Jangan menghapus data browser sebelum membuat backup.

## Menyiapkan Supabase (fondasi sinkronisasi online)
1. Buat project Supabase.
2. Buka **SQL Editor** dan jalankan seluruh isi `supabase/schema.sql`.
3. Buat organisasi pada tabel `organizations` dan catat UUID-nya.
4. Buat akun melalui Authentication > Users (email/password).
5. Tambahkan baris `profiles` untuk akun tersebut dengan `id` sama dengan UUID user, `organization_id` UUID organisasi, dan role sesuai kebutuhan. Untuk tahap awal, gunakan role `owner` atau `treasurer`.
6. Di aplikasi, buka Pengaturan > Sinkronisasi online, isi Project URL, anon/publishable key, dan Organization ID.
7. Login dengan email/password akun yang sudah dibuat, lalu klik **Sinkronkan**.

**Keamanan:** hanya gunakan anon/publishable key di browser. Jangan pernah memasukkan `service_role` key. Jangan menonaktifkan Row Level Security. Uji dengan akun berbeda dan data uji sebelum penggunaan nyata.

## Batasan yang perlu diketahui
Versi ini adalah fondasi aplikasi profesional, bukan sistem keuangan multi-pengguna yang sudah siap produksi.
- Sinkronisasi transaksi saat ini masih tahap awal dan bersifat **tarik data server ke perangkat**. Perubahan lokal belum dikirim ke server; antrean offline, resolusi konflik edit multi-perangkat, dan sinkronisasi dua arah belum diaktifkan.
- Lampiran bukti dan audit log pada mode lokal tersimpan di perangkat. Audit lokal dapat diubah/dihapus oleh pengguna perangkat dan bukan bukti audit server yang immutable.
- Pengelolaan pengguna dan pembatasan peran penuh belum tersedia dari UI. Skema RLS awal disediakan sebagai fondasi, dan harus ditinjau serta diuji sebelum dipakai.
- Lampiran belum diunggah ke Supabase Storage.
- Jangan gunakan untuk menyimpan data keuangan sensitif/riil sampai konfigurasi backend, kebijakan akses, proses persetujuan, backup server, dan pengujian keamanan selesai.

## Struktur repository
- `index.html`: kerangka antarmuka
- `styles.css`: tampilan responsif
- `app.js`: logika aplikasi
- `sw.js`: cache offline
- `manifest.webmanifest`: metadata PWA
- `icon.svg`: ikon aplikasi
- `supabase/schema.sql`: skema awal dan kebijakan Row Level Security
