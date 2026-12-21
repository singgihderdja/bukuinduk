# Buku Induk Digital — SD Negeri 1 Tejorejo (Frontend)

Frontend statis (HTML + CSS + JavaScript) untuk **GitHub Pages**.
Backend: Google Apps Script (REST API JSON) + Google Sheets + Google Drive.

## Struktur
```
index.html          halaman utama (harus berada di akar repository)
css/style.css       gaya tampilan
js/config.js        ← ISI GAS_URL DI SINI sebelum push
js/api.js           komunikasi dengan backend (fetch)
js/core.js          inti: state, navigasi, modal, form
js/siswa.js         dashboard & modul siswa
js/data-master.js   guru/tendik, mata pelajaran, wali kelas, kelulusan, alumni
js/impor.js         impor Excel/CSV siswa & nilai
js/pdf.js           PDF (laporan, daftar, buku induk) & kop sekolah
js/nilai.js         nilai semester & kehadiran
js/app.js           laporan, pengaturan, aksi, inisialisasi
img/logo-default.png
```

## Pasang
Ikuti `PANDUAN-INSTALASI.md`. Ringkasnya: deploy backend → salin URL `/exec` ke `js/config.js` → `git init` di folder ini → push → aktifkan GitHub Pages.

## Update setelah ada perubahan
```
git add .
git commit -m "Deskripsi singkat perubahan"
git push
```
Tekan **Ctrl+Shift+R** di peramban bila tampilan masih versi lama.

## Keamanan
Repository ini publik dan **tidak berisi data maupun kata sandi**. Seluruh data ada di Google Spreadsheet milik sekolah dan hanya dapat diakses setelah login.
