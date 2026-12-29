# Form Omzet Kecamatan KDMP

Aplikasi input laporan omzet mingguan tingkat kecamatan untuk banyak titik KDMP desa.

## Fitur
- Master titik KDMP desa yang dapat ditambah/dihapus.
- Input omzet transfer/QRIS dan tunai untuk Senin–Minggu.
- Upload foto bukti transfer dan foto struk close shift.
- Status belum operasional.
- Penyimpanan otomatis pada browser (localStorage).
- Ekspor PDF ukuran F4 landscape, 3 halaman: Senin+Selasa, Rabu+Kamis, Jumat+Sabtu+Minggu.
- Progressive Web App (PWA): dapat dipasang di perangkat dan membuka kerangka aplikasi saat offline setelah kunjungan online pertama.

## Menjalankan lokal
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
```

## Instalasi PWA
Buka website melalui HTTPS. Pada Android gunakan menu browser **Tambahkan ke layar utama / Install app**. Pada desktop gunakan ikon instalasi di bilah alamat browser jika tersedia.

## Penyimpanan data
Versi saat ini menyimpan data di browser/perangkat yang digunakan. PWA offline tidak berarti data otomatis tersinkronisasi. Database bersama lintas perangkat akan disiapkan menggunakan Cloudflare D1 dan Pages Functions setelah kebijakan akses petugas ditentukan.