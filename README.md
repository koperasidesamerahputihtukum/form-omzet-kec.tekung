# Form Omzet Kecamatan KDMP

Aplikasi input laporan omzet mingguan tingkat kecamatan untuk banyak titik KDMP desa.

## Fitur
- Master titik KDMP desa yang dapat ditambah/dihapus.
- Input omzet transfer/QRIS dan tunai untuk Senin–Minggu.
- Upload foto bukti transfer dan foto struk close shift.
- Status belum operasional.
- Penyimpanan otomatis pada browser (localStorage).
- Ekspor PDF ukuran F4 landscape, 3 halaman: Senin+Selasa, Rabu+Kamis, Jumat+Sabtu+Minggu.

## Menjalankan lokal
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
```

Catatan: versi awal menyimpan data di browser/perangkat yang digunakan. Sinkronisasi antarperangkat dan akun pengguna dapat ditambahkan pada tahap berikutnya.