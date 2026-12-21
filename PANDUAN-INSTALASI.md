# Panduan Instalasi — Backend Google Apps Script + Frontend GitHub Pages

Arsitektur: **GitHub Pages** (tampilan) ⇄ `fetch` ⇄ **Google Apps Script** (API JSON) ⇄ Google Sheets & Drive.

Anda akan mengerjakan 3 bagian, berurutan:
- **A. Backend** — memasang `Kode.gs` di Apps Script lalu deploy → hasilnya sebuah **URL berakhiran `/exec`**.
- **B. Frontend** — menempel URL itu ke `js/config.js`.
- **C. GitHub** — mengunggah frontend dan mengaktifkan GitHub Pages.

---

## A. Backend (Google Apps Script)

### A1. Pilih jalur
- **Jalur 1 — Anda sudah punya proyek Apps Script versi lama** (yang memakai Index.html/JavaScript.html). Pakai proyek yang **sama** agar Spreadsheet, folder Drive, dan data tetap terpakai. *Tidak perlu setup ulang.*
- **Jalur 2 — Baru mulai.** Buat proyek baru di https://script.google.com.

### A2. Ganti kode
1. Buka proyek → berkas **`Kode.gs`** → hapus seluruh isinya → tempel isi `Kode.gs` yang baru.
2. **Hapus berkas lama** dari proyek: `Index.html`, `Stylesheet.html`, `JavaScript.html` (klik titik tiga di samping nama berkas → **Hapus**). Backend sekarang murni API; tidak ada halaman HTML di dalamnya.
3. Buka **Pengaturan Proyek** (ikon roda gigi) → centang **Tampilkan berkas manifes "appsscript.json" di editor**. Buka `appsscript.json`, ganti seluruh isinya dengan `appsscript.json` yang baru.

### A3. Setup (hanya Jalur 2)
Pilih fungsi **`setupAppEnvironment`** di dropdown atas → **Jalankan** → setujui izin. Buka **Eksekusi** untuk membaca email dan kata sandi Admin awal. (Jalur 1 lewati langkah ini.)

### A4. Deploy
- **Jalur 1:** **Deploy → Kelola deployment** → ikon pensil → **Versi: Versi baru** → **Deploy**. URL `/exec` Anda **tetap sama**.
- **Jalur 2:** **Deploy → Deployment baru** → jenis **Aplikasi web** → *Jalankan sebagai:* **Saya** → *Yang memiliki akses:* **Siapa saja** → Deploy.

Salin **URL aplikasi web** (berakhiran `/exec`).

### A5. Tes backend
Tempel di peramban: `URL-ANDA/exec?action=ping`. Harus muncul teks JSON yang diawali `{"success":true`. Jika muncul halaman login Google atau error, lihat Troubleshooting.

### A6. Bersihkan deployment lama (penting)
Jika Anda membuat **Deployment baru** padahal sudah ada yang lama: **Deploy → Kelola deployment** → pada deployment versi lama klik ikon arsip/hapus supaya tidak ada dua pintu masuk.

---

## B. Frontend — isi URL backend

Di folder hasil ekstrak ZIP (`buku-induk-sdn1-tejorejo`), buka **`js/config.js`** dengan Notepad dan ganti baris:

```js
const GAS_URL = 'https://script.google.com/macros/s/ISI_DENGAN_ID_DEPLOYMENT_ANDA/exec';
```
dengan URL `/exec` dari langkah A4 (tetap di dalam tanda kutip). Simpan.

---

## C. GitHub Pages

> **Folder kerja Anda** adalah folder hasil ekstrak ZIP: **`buku-induk-sdn1-tejorejo`** — folder yang langsung berisi `index.html`, `css`, `js`, `img`. Di folder inilah perintah `git init` dijalankan. Bukan folder di atasnya, bukan folder lain.

### C1. Pasang Git
Windows: https://git-scm.com/download/win (pengaturan bawaan). Buka **PowerShell**, cek: `git --version`. Mac: ketik `git --version` di Terminal. Linux: `sudo apt install git`.

### C2. Akun GitHub
Daftar di https://github.com. Username Anda menjadi bagian alamat situs: `username.github.io`.

### C3. Identitas Git (sekali per komputer)
```bash
git config --global user.name "Nama Anda"
git config --global user.email "email@akun-github-anda.com"
```

### C4. Buat repository
GitHub → tombol **+** → **New repository** → nama misalnya `buku-induk` → **Public** → **jangan** centang README / .gitignore / license → **Create repository**. (Public diperlukan agar Pages gratis; aman karena tidak ada data di dalamnya.)

### C5. Masuk ke folder kerja & verifikasi
Di Windows: buka folder `buku-induk-sdn1-tejorejo` di File Explorer → klik address bar → ketik `powershell` → Enter. Lalu:
```powershell
dir
```
**Wajib terlihat `index.html`, `css`, `js`, `img`** langsung di daftar. Jika yang terlihat hanya satu folder lagi bernama sama, masuk dulu: `cd buku-induk-sdn1-tejorejo`, lalu `dir` lagi. **Jangan lanjut sebelum `index.html` terlihat.**

Pastikan juga `js\config.js` sudah berisi URL Anda (langkah B).

### C6. Push pertama (satu per satu)
```bash
git init
git add .
git commit -m "Upload pertama"
git branch -M main
git remote add origin https://github.com/USERNAME/NAMA-REPO.git
git push -u origin main
```
Ganti `USERNAME` dan `NAMA-REPO`. Titik pada `git add .` wajib ada. Saat diminta **Password**, tempel **Personal Access Token** (bukan password akun). Layar tidak menampilkan apa pun saat Anda menempel — itu normal; tekan Enter.

**Membuat token:** https://github.com/settings/tokens → *Generate new token (classic)* → centang **repo** → Generate → salin `ghp_...` (hanya tampil sekali).
Alternatif tanpa token: **GitHub Desktop** (https://desktop.github.com) → Add Local Repository → Publish.

### C7. Aktifkan Pages
Repo di GitHub → **Settings → Pages** → *Source:* **Deploy from a branch** → *Branch:* **main** dan **/ (root)** → **Save** → centang **Enforce HTTPS**. Tunggu 1–2 menit; alamat situs muncul: `https://USERNAME.github.io/NAMA-REPO/`.

Buka alamat itu dan login dengan akun Admin.

### C8. Update di kemudian hari
```bash
git add .
git commit -m "Deskripsi perubahan"
git push
```
Lalu **Ctrl+Shift+R** di peramban.

---

## Setelah online
1. Login Admin → ganti kata sandi (klik nama → Ubah Kata Sandi).
2. Isi **Pengaturan** (identitas sekolah, logo, kop), lalu masukkan data guru, mata pelajaran, siswa.
3. Jalankan `hapusDataContoh` (dari editor Apps Script) bila ingin mengosongkan data contoh.

## Troubleshooting
| Gejala | Penyebab | Solusi |
|---|---|---|
| "URL backend belum diisi" | `js/config.js` masih bertuliskan `ISI_DENGAN_ID_DEPLOYMENT_ANDA` | Isi `GAS_URL`, lalu `git add . && git commit -m "isi url" && git push` |
| "Tidak dapat terhubung ke server" | URL salah, belum deploy, atau tidak ada internet | Tes `URL/exec?action=ping` di peramban; periksa A4 |
| "Server tidak mengirim jawaban yang valid" | Web App tidak diatur "Siapa saja", atau yang disalin bukan URL `/exec` | Deploy ulang dengan akses **Siapa saja**; pakai URL berakhiran `/exec` |
| `?action=ping` menampilkan halaman login Google | Akses Web App bukan "Siapa saja" | Kelola deployment → edit → akses **Siapa saja** |
| Perubahan `Kode.gs` tidak berpengaruh | Belum membuat **Versi baru** | Deploy → Kelola deployment → pensil → Versi baru → Deploy |
| Pertama dibuka lambat 3–8 detik | Server Apps Script "bangun" dari tidur | Normal; berikutnya cepat |
| Halaman 404 di GitHub Pages | `index.html` tidak di akar repo (salah folder saat `git init`) | Buka repo di GitHub: harus terlihat `index.html` di akar. Jika terlihat folder lain, ulangi dari C5 di folder yang benar lalu `git push -u origin main --force` |
| Halaman tanpa warna/tata letak | Folder `css/` atau `js/` tidak ikut terunggah | Pastikan push lewat terminal dari folder kerja (bukan "Upload files" di web) |
| `Password authentication is not supported` | GitHub menolak password biasa | Pakai Personal Access Token (C6) |
| `remote origin already exists` | Sudah pernah disambungkan | Lewati, lanjut `git push -u origin main` |
| `LF will be replaced by CRLF` | Peringatan format baris Windows | Abaikan |
| Tampilan lama setelah push | Cache peramban | Ctrl+Shift+R atau jendela Incognito |

## Keamanan
- Repository publik hanya berisi HTML/CSS/JS — tanpa data dan tanpa kata sandi.
- Hanya fungsi yang terdaftar di `API_ROUTES` (Kode.gs) yang dapat dipanggil dari luar. Fungsi pemeliharaan (`setupAppEnvironment`, `resetSandiAdmin`, `aturAdmin`, `hapusDataContoh`) hanya dapat dijalankan dari editor Apps Script.
- Semua data dilindungi login; token berlaku 8 jam. Percobaan login gagal dibatasi 5 kali per 5 menit per email.
