# Setup Supabase untuk multi-organisasi

1. Buat satu project Supabase untuk aplikasi Buku Keuangan Digital.
2. Buka **SQL Editor → New query**, tempel seluruh isi `schema.sql`, lalu tekan **Run**.
3. Buka **Project Settings → API** dan catat **Project URL** serta **publishable/anon key**. Jangan pernah memasukkan `service_role` key ke website.
4. Di Authentication → URL Configuration, masukkan URL GitHub Pages sebagai Site URL dan Redirect URL.
5. Aktifkan metode Email. Untuk uji coba, atur konfirmasi email sesuai kebijakan organisasi; produksi sebaiknya tetap memakai verifikasi email.
6. Pengguna mendaftar dengan email dan password masing-masing. Setelah login, pengguna dapat membuat organisasi melalui RPC `create_organization`; pembuat otomatis menjadi Ketua.
7. Penambahan anggota organisasi perlu dilakukan melalui undangan aman (akan diaktifkan pada tahap integrasi anggota). Jangan membuat akun bersama.

## Model keamanan
- Setiap tabel bisnis memiliki `organization_id`.
- Row Level Security aktif pada seluruh tabel.
- Anggota hanya dapat membaca data organisasi tempat ia terdaftar.
- Ketua/Bendahara mengelola transaksi, kegiatan, dan anggaran; Ketua/Sekretaris mengelola surat.
- Jangan pernah menonaktifkan RLS atau menaruh service-role key pada frontend.

## Penting
File SQL ini menyiapkan database multi-organisasi dan kebijakan isolasi data. Website yang sedang berjalan belum otomatis memakai database ini sampai integrasi frontend selesai. Data lokal lama tidak otomatis berpindah ke Supabase. Buat backup JSON terlebih dahulu sebelum migrasi.
