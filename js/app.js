'use strict';
/* =====================================================================
 *  TAMPILAN: Laporan · Pengaturan · Cetak/Ekspor · Aksi · Inisialisasi
 * ===================================================================== */

/* ---------- Cetak & ekspor ---------- */
const tglCetak = () => { const d = new Date(); return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`; };
function barisBuku(r, jenis) {
  const alumni = jenis === 'alumni', terbatas = !alumni && hasRole('guru');
  const a = [['NIS', r.nis], ['NISN', r.nisn], ['Nama Lengkap', r.nama], ['Jenis Kelamin', JK[r.jk] || '']];
  if (!terbatas) a.push(['Tempat, Tanggal Lahir', (r.tempatLahir ? r.tempatLahir + ', ' : '') + fmtTgl(r.tglLahir)], ['Agama', r.agama], ['Nama Orang Tua / Wali', r.namaWali], ['Nomor HP Wali', r.hpWali], ['Alamat', r.alamat]);
  if (alumni) a.push(['Tahun Masuk', r.tahunMasuk], ['Tahun Lulus', r.tahunLulus], ['Nilai Ujian Sekolah', num(r.nilaiUjian).toFixed(2)], ['Status', 'Lulus'], ['Catatan', r.catatan]);
  else { a.push(['Kelas', 'Kelas ' + r.kelas], ['Tahun Masuk', r.tahunMasuk], ['Status', (STATUS_PILL[r.status] || [])[1] || r.status]); if (r.tahunLulus) a.push(['Tahun Lulus', r.tahunLulus]); a.push(['Keterangan', r.keterangan]); }
  return a.map(x => [x[0], x[1] == null ? '' : String(x[1])]);
}
const skripCache = {};
function muatSkrip(src) {
  return new Promise((ok, no) => {
    if (skripCache[src]) return ok();
    const s = document.createElement('script'); s.src = src; s.onload = () => { skripCache[src] = 1; ok(); };
    s.onerror = () => no(new Error('Gagal memuat pustaka dari internet. Periksa koneksi Anda lalu coba lagi.')); document.head.appendChild(s);
  });
}
async function ekspor(nama, head, rows) {
  const ov = overlay('Menyiapkan file Excel…');
  try {
    await muatSkrip('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js');
    const aoa = head ? [head].concat(rows) : rows, ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = (aoa[0] || []).map((_, i) => ({ wch: Math.min(40, Math.max(10, ...aoa.map(r => String(r[i] == null ? '' : r[i]).length + 2))) }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Data'); XLSX.writeFile(wb, nama + '.xlsx');
    toast('File Excel berhasil diunduh.');
  } catch (e) { toast(e.message, 'er', 6000); } finally { ov.close(); }
}

/* ---------- Laporan ---------- */
const LAP_TABS = [['siswa', 'Siswa'], ['pegawai', 'Guru & Tendik'], ['mapel', 'Mata Pelajaran'], ['alumni', 'Alumni']];
const LAP_DEF = () => ({ tab: 'siswa', q: '', kelas: '', status: '', jenis: '', tahun: '', page: 1 });
function lapData() {
  const u = ui('laporan', LAP_DEF()), q = u.q.trim().toLowerCase(), D = S.DB; let head, rows, judul;
  if (u.tab === 'siswa') {
    judul = 'Laporan Data Siswa'; head = ['NIS', 'NISN', 'Nama Lengkap', 'JK', 'Kelas', 'Tahun Masuk', 'Status'];
    rows = sortBy(D.siswa.filter(s => (!u.kelas || String(s.kelas) === u.kelas) && (!u.status || s.status === u.status) && (!q || (s.nama || '').toLowerCase().includes(q) || String(s.nis).includes(q) || String(s.nisn).includes(q))), 'kelas', 1).map(s => [s.nis, s.nisn, s.nama, s.jk, 'Kelas ' + s.kelas, s.tahunMasuk, (STATUS_PILL[s.status] || [])[1] || s.status]);
  } else if (u.tab === 'pegawai') {
    judul = 'Laporan Guru dan Tenaga Kependidikan'; head = ['ID / NIP', 'Nama Lengkap', 'Jenis', 'Jabatan', 'Status Kepegawaian', 'Nomor HP'];
    rows = sortBy(D.pegawai.filter(p => (!u.jenis || p.jenis === u.jenis) && (!u.status || p.statusKepegawaian === u.status) && (!q || (p.nama || '').toLowerCase().includes(q) || String(p.nip).toLowerCase().includes(q))), 'nama', 1).map(p => [p.nip, p.nama, p.jenis === 'guru' ? 'Guru' : 'Tendik', p.jabatan, p.statusKepegawaian, p.hp]);
  } else if (u.tab === 'mapel') {
    judul = 'Laporan Mata Pelajaran'; head = ['Kode', 'Mata Pelajaran', 'Kelas', 'Guru Pengampu'];
    rows = sortBy(D.mapel.filter(m => (!u.kelas || String(m.kelas) === u.kelas) && (!q || (m.nama || '').toLowerCase().includes(q) || String(m.kode).toLowerCase().includes(q) || (m.guru || '').toLowerCase().includes(q))), 'kelas', 1).map(m => [m.kode, m.nama, 'Kelas ' + m.kelas, guruList(m.guru).join(', ')]);
  } else {
    judul = 'Laporan Data Alumni'; head = ['NIS', 'NISN', 'Nama Lengkap', 'Tahun Masuk', 'Tahun Lulus', 'Nilai Ujian'];
    rows = sortBy(D.alumni.filter(a => (!u.tahun || String(a.tahunLulus) === u.tahun) && (!q || (a.nama || '').toLowerCase().includes(q) || String(a.nisn).includes(q) || String(a.nis).includes(q))), 'tahunLulus', -1).map(a => [a.nis, a.nisn, a.nama, a.tahunMasuk, a.tahunLulus, num(a.nilaiUjian).toFixed(2)]);
  }
  return { head, rows, judul };
}
function filterLap(u) {
  const opt = (v, arr) => arr.map(a => `<option value="${a[0]}" ${String(v) === String(a[0]) ? 'selected' : ''}>${a[1]}</option>`).join('');
  const kelas = `<select class="sel" aria-label="Filter Kelas" data-f="kelas" data-v="laporan"><option value="">Semua Kelas</option>${opt(u.kelas, [1, 2, 3, 4, 5, 6].map(k => [k, 'Kelas ' + k]))}</select>`;
  if (u.tab === 'siswa') return kelas + `<select class="sel" aria-label="Filter Status" data-f="status" data-v="laporan"><option value="">Semua Status</option>${opt(u.status, [['aktif', 'Aktif'], ['pindah', 'Pindah'], ['lulus', 'Lulus']])}</select>`;
  if (u.tab === 'pegawai') return `<select class="sel" aria-label="Filter Jenis" data-f="jenis" data-v="laporan"><option value="">Semua Jenis</option>${opt(u.jenis, [['guru', 'Guru'], ['tendik', 'Tendik']])}</select><select class="sel" aria-label="Filter Status" data-f="status" data-v="laporan"><option value="">Semua Status Kepegawaian</option>${opt(u.status, STATUS_PEG)}</select>`;
  if (u.tab === 'mapel') return kelas;
  const th = Array.from(new Set(S.DB.alumni.map(a => a.tahunLulus))).sort((a, b) => b - a);
  return `<select class="sel" aria-label="Filter Tahun Lulus" data-f="tahun" data-v="laporan"><option value="">Semua Tahun Lulus</option>${opt(u.tahun, th.map(t => [t, t]))}</select>`;
}
VIEWS.laporan = {
  title: 'Laporan',
  render(root) {
    const u = ui('laporan', LAP_DEF()), g = dataGrafik(), st = S.DB.stats;
    if (u.tab === 'alumni' && !isAdmin()) u.tab = 'siswa';
    root.innerHTML = `
      <div class="toolbar"><div class="tabs" role="tablist" aria-label="Jenis laporan">${LAP_TABS.filter(t => t[0] !== 'alumni' || isAdmin()).map(t => `<button role="tab" class="${u.tab === t[0] ? 'on' : ''}" aria-selected="${u.tab === t[0]}" data-act="tab" data-full="1" data-v="laporan" data-k="tab" data-val="${t[0]}">${t[1]}</button>`).join('')}</div>
        <div class="acts"><button class="btn btn-o" data-act="lap-excel">${ic('file-spreadsheet', 'ic-s')}<span>Unduh Excel</span></button><button class="btn btn-p" data-act="lap-pdf">${ic('file-text', 'ic-s')}<span>Unduh PDF</span></button></div></div>
      <section class="card flat filters" aria-label="Filter laporan"><div class="srch">${ic('search')}<input class="in" type="search" placeholder="Cari..." aria-label="Cari data laporan" data-f="q" data-v="laporan" value="${esc(u.q)}"></div>${filterLap(u)}<button class="btn btn-o" data-act="reset" data-v="laporan">Reset</button></section>
      <section class="card pad0" id="lp-body" aria-live="polite"></section>
      <section class="grid g2" aria-label="Grafik statistik">${kartuGrafik('Jumlah Siswa per Kelas', `Total: ${st.aktif} Siswa`, g.kelas, false, 'Belum ada data siswa.')}${kartuGrafik('Alumni per Tahun Lulus', g.th.length ? `${g.th[0]} – ${g.th[g.th.length - 1]}` : '—', g.alumni, true, 'Belum ada data alumni.')}</section>`;
    this.refresh(root);
  },
  refresh(root) {
    const u = ui('laporan', LAP_DEF()), d = lapData(); u.page = Math.min(u.page, Math.max(1, Math.ceil(d.rows.length / PER)));
    const rows = d.rows.slice((u.page - 1) * PER, u.page * PER);
    $('#lp-body', root).innerHTML = d.rows.length ? `<div class="tw"><table class="tbl"><thead><tr>${d.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td ${i === 0 ? 'class="mono nm"' : `data-l="${esc(d.head[i])}"`} ${i === 0 ? '' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${pagerHTML(d.rows.length, u.page, 'laporan')}` : kosong('Tidak ada data yang cocok dengan filter.');
  }
};

/* ---------- Pengaturan ---------- */
const SET_DEFS = () => [
  { k: 'namaApp', l: 'Nama Aplikasi', req: 1, max: 80, inputmode: 'text', hint: 'Tampil di judul halaman, header, dan kop cetak.' },
  { k: 'namaSekolah', l: 'Nama Sekolah', req: 1, max: 100, inputmode: 'text' },
  { k: 'alamatSekolah', l: 'Alamat Sekolah (untuk kop cetak)', t: 'textarea', full: 1, max: 200 },
  { k: 'kepalaSekolah', l: 'Nama Kepala Sekolah', max: 100, inputmode: 'text' },
  { k: 'nipKepsek', l: 'NIP Kepala Sekolah', mono: 1, max: 30, inputmode: 'text' }
];
const WARNA_LABEL = { warnaUtama: 'Warna Utama', warnaSekunder: 'Warna Sekunder (latar)', warnaAksen: 'Warna Aksen' };
function infoKontras(k, hex) {
  if (!HEX.test(hex)) return '<div class="warn">Format warna harus HEX, contoh #1E3A5F.</div>';
  const r = k === 'warnaSekunder' ? kontras(hex, '#1A1A2E') : kontras(hex, warnaTeks(hex));
  return r < 4.5 ? `<div class="warn">${ic('alert-triangle', 'ic-s')}<span>Kontras teks rendah (${r.toFixed(1)}:1, minimal 4,5:1). Pilih warna yang lebih gelap atau lebih terang.</span></div>` : `<span class="hint tnum">Kontras teks ${r.toFixed(1)}:1 ✓</span>`;
}
VIEWS.pengaturan = {
  title: 'Pengaturan', admin: true,
  render(root) {
    const u = ui('set', { tab: 'identitas' });
    root.innerHTML = `<div class="tabs" role="tablist" aria-label="Pengaturan">${[['identitas', 'Identitas Aplikasi'], ['kop', 'Kop Sekolah'], ['pengguna', 'Pengguna & Peran'], ['ta', 'Tahun Ajaran']].map(t => `<button role="tab" class="${u.tab === t[0] ? 'on' : ''}" aria-selected="${u.tab === t[0]}" data-act="set-tab" data-val="${t[0]}">${t[1]}</button>`).join('')}</div><div id="set-body" class="col gap-xl"></div>`;
    this.refresh(root);
  },
  refresh(root) {
    if (S.setDirty) return;
    const u = ui('set', { tab: 'identitas' }), b = $('#set-body', root), s = S.DB.settings;
    S.logoPending = null; S.kopPending = null; S.kopHapus = false; S.draft = { warnaUtama: s.warnaUtama, warnaSekunder: s.warnaSekunder, warnaAksen: s.warnaAksen };
    if (u.tab === 'identitas') {
      b.innerHTML = `<form class="card col gap-xl" id="frmSet" novalidate><h2 class="h-sm">Identitas Aplikasi</h2>
        <div class="form-grid">${formHTML(SET_DEFS(), s, 's_')}</div>
        <div class="field"><span class="lb">Logo Sekolah</span><div class="row gap-l wrap"><div class="logo-box" style="width:80px;height:80px"><img id="logoPrev" src="${esc(s.logoData)}" alt="Pratinjau logo"></div><div class="col" style="gap:4px"><button type="button" class="btn btn-o sm" data-act="logo-pilih">${ic('upload', 'ic-s')}<span>Unggah Logo</span></button><span class="hint">PNG atau JPG, maks. 2 MB, disarankan persegi.</span><p class="err" id="logoErr" role="alert" hidden></p></div></div></div>
        <div class="col gap-l"><span class="lb">Warna Aplikasi</span><div class="grid g3">${['warnaUtama', 'warnaSekunder', 'warnaAksen'].map(k => `<div class="field"><label for="w_${k}">${WARNA_LABEL[k]}</label><div class="swatch"><input type="color" id="w_${k}" data-warna="${k}" value="${esc(s[k])}" aria-label="${WARNA_LABEL[k]}"><input class="in mono" data-warna-hex="${k}" value="${esc(s[k]).toUpperCase()}" maxlength="7" aria-label="Kode HEX ${WARNA_LABEL[k]}" style="max-width:120px"></div><div id="kt_${k}">${infoKontras(k, s[k])}</div></div>`).join('')}</div>
          <p class="hint">Perubahan warna langsung dipratinjau pada seluruh aplikasi. Klik Simpan untuk menyimpannya.</p></div>
        <div class="row between wrap"><button type="button" class="btn btn-o" data-act="warna-reset">${ic('rotate-ccw', 'ic-s')}<span>Kembali ke Warna Bawaan</span></button><div class="acts"><button type="button" class="btn btn-o" data-act="set-batal">Batal</button><button type="submit" class="btn btn-p">${ic('check', 'ic-s')}<span>Simpan</span></button></div></div></form>`;
    } else if (u.tab === 'kop') {
      b.innerHTML = htmlKopTab(s); segarkanPratinjauKop(); muatKopGambar().then(() => segarkanPratinjauKop());
    } else if (u.tab === 'pengguna') {
      const a = sortBy(S.DB.pengguna, 'nama', 1);
      b.innerHTML = `<div class="toolbar"><h2 class="h-sm">Pengguna &amp; Peran</h2><button class="btn btn-p" data-act="pengguna-baru">${ic('plus', 'ic-s')}<span>Tambah Pengguna</span></button></div>
        <section class="card pad0"><div class="tw"><table class="tbl"><thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Kelas</th><th>Status</th><th style="text-align:right">Aksi</th></tr></thead><tbody>${a.map(p => `
        <tr><td class="nm"><div class="td-n"><span class="ava-s">${esc(initials(p.nama))}</span><b>${esc(p.nama)}</b></div></td><td data-l="Email">${esc(p.email)}</td><td data-l="Peran">${PERAN[p.peran]}</td><td data-l="Kelas">${p.peran === 'wali' ? 'Kelas ' + p.kelas : '—'}</td><td data-l="Status">${p.status === 'aktif' ? '<span class="pill p-ok">Aktif</span>' : '<span class="pill p-neu">Nonaktif</span>'}</td>
        <td class="ac"><div class="acell"><button class="icon-btn sm" data-act="pengguna-ubah" data-id="${p.id}" aria-label="Ubah ${esc(p.nama)}">${ic('pencil', 'ic-s')}</button>${p.id !== S.DB.me.id && p.email !== S.me.email ? `<button class="icon-btn sm" style="color:var(--danger)" data-act="pengguna-hapus" data-id="${p.id}" aria-label="Hapus ${esc(p.nama)}">${ic('trash-2', 'ic-s')}</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div></section>
        <div class="note">${ic('info', 'ic-s')}<span><b>Admin</b>: akses penuh. <b>Wali Kelas</b>: melihat dan mengubah data kelasnya. <b>Guru / Tendik</b>: hanya melihat (data siswa terbatas).</span></div>`;
    } else {
      const list = daftarTA();
      b.innerHTML = `<section class="card col gap-l"><h2 class="h-sm">Tahun Ajaran</h2><div class="form-grid"><div class="field"><label for="ta_aktif">Tahun ajaran aktif</label><select class="sel" id="ta_aktif">${list.map(t => `<option ${t === s.tahunAjaran ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="field" id="ta_n_f"><label for="ta_baru">Tambah tahun ajaran</label><div class="row"><input class="in mono" id="ta_baru" placeholder="2027/2028" maxlength="9" inputmode="numeric"><button class="btn btn-o" data-act="ta-tambah">${ic('plus', 'ic-s')}<span>Tambah</span></button></div><p class="err" id="ta_n_e" role="alert" hidden></p></div></div>
        <div class="row" style="justify-content:flex-end"><button class="btn btn-p" data-act="ta-aktif">${ic('check', 'ic-s')}<span>Jadikan Aktif</span></button></div>
        <p class="hint">Riwayat penugasan wali kelas tiap tahun ajaran tetap tersimpan.</p></section>`;
    }
    icons();
  },
  leave() { if (S.setDirty) { S.setDirty = false; applyColors(S.DB.settings); } }
};
async function simpanIdentitas() {
  const root = $('#v-pengaturan'), defs = SET_DEFS(), { out, errs } = bacaForm(root, defs, 's_');
  let warnaOk = true; ['warnaUtama', 'warnaSekunder', 'warnaAksen'].forEach(k => { if (!HEX.test(S.draft[k])) warnaOk = false; });
  if (!tampilError(root, defs, errs, 's_')) return;
  if (!warnaOk) { toast('Format warna harus HEX, contoh #1E3A5F.', 'er'); return; }
  const payload = Object.assign({}, out, S.draft), s = S.DB.settings;
  const lp = S.logoPending; S.logoPending = null;           // ambil SEBELUM sentuh() (yang me-reset form)
  Object.assign(s, payload); if (lp) s.logoData = lp.kecil;
  S.setDirty = false; applyColors(s); applyIdentity(s); sentuh();
  enqueue(() => rpc('simpanPengaturan', S.tok, payload), { ok: r => { Object.assign(S.DB.settings, { namaApp: r.namaApp }); } });
  if (lp) enqueue(() => rpc('unggahLogo', S.tok, lp), { ok: r => { s.logoData = r.logoData; s.logoId = r.logoId; applyIdentity(s); sentuh(); toast('Logo berhasil disimpan.'); } });
  toast(lp ? 'Identitas disimpan. Sedang mengunggah logo…' : 'Identitas aplikasi disimpan.');
}
async function pilihLogo(file) {
  const er = $('#logoErr'), gagal = t => { er.hidden = false; er.textContent = t; toast(t, 'er', 6000); };
  er.hidden = true;
  if (!/^image\/(png|jpeg)$/.test(file.type)) return gagal('Logo harus berformat PNG atau JPG.');
  if (file.size > 2 * 1024 * 1024) return gagal('Ukuran logo maksimal 2 MB.');
  try {
    let kecil = '';
    for (const [tipe, ukuran] of [['image/png', 112], ['image/png', 80], ['image/jpeg', 112]]) { kecil = await perkecilGambar(file, ukuran, .85, tipe); if (kecil.length < 44000) break; }
    if (kecil.length >= 44000) return gagal('Logo terlalu kompleks. Gunakan gambar yang lebih sederhana.');
    const data = (await bacaFile(file)).split(',')[1];
    S.logoPending = { mime: file.type, data, kecil }; S.setDirty = true; $('#logoPrev').src = kecil; toast('Logo dipilih. Klik tombol Simpan di bawah untuk menerapkannya.');
  } catch (e) { gagal(e.message); }
}
function dialogPengguna(id) {
  const rec = id ? S.DB.pengguna.find(x => x.id === id) : null;
  const defs = [
    { k: 'nama', l: 'Nama Lengkap', req: 1, max: 100, inputmode: 'text' },
    { k: 'email', l: 'Email', req: 1, t: 'email', inputmode: 'email', max: 100, v: v => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'Format email tidak valid.' : (S.DB.pengguna.some(x => x.email === v.toLowerCase() && x.id !== id) ? 'Email sudah terdaftar.' : '') },
    { k: 'peran', l: 'Peran', req: 1, t: 'select', opts: [['admin', 'Admin'], ['wali', 'Wali Kelas'], ['guru', 'Guru / Tendik']] },
    { k: 'kelas', l: 'Kelas yang dikelola', t: 'select', ph: 'Pilih kelas', opts: [1, 2, 3, 4, 5, 6].map(k => [k, 'Kelas ' + k]) },
    { k: 'pegawaiId', l: 'Terhubung dengan data guru', t: 'select', ph: '- Tidak terhubung -', opts: sortBy(S.DB.pegawai.filter(p => p.jenis === 'guru'), 'nama', 1).map(p => [p.id, p.nama]), hint: 'Menentukan mata pelajaran yang boleh diisi nilainya. Bila kosong, dicocokkan lewat kesamaan nama.' },
    { k: 'status', l: 'Status', req: 1, t: 'select', opts: [['aktif', 'Aktif'], ['nonaktif', 'Nonaktif']] },
    { k: 'sandi', l: rec ? 'Kata Sandi Baru' : 'Kata Sandi', t: 'password', req: !rec, inputmode: 'text', max: 60, hint: rec ? 'Kosongkan jika tidak ingin mengubah.' : 'Minimal 8 karakter.', v: v => v.length < 8 ? 'Kata sandi minimal 8 karakter.' : '' }
  ];
  const m = modal({
    title: rec ? 'Ubah Pengguna' : 'Tambah Pengguna', body: `<form id="usForm" class="col gap-l" novalidate autocomplete="off">${formHTML(defs, rec || { peran: 'guru', status: 'aktif' }, 'u_')}</form>`,
    foot: `<button class="btn btn-o" data-m="no">Batal</button><button class="btn btn-p" data-m="ok">${ic('check', 'ic-s')}<span>Simpan</span></button>`
  });
  const atur = () => { m.$('#u_kelas_f').hidden = m.$('#u_peran').value !== 'wali'; m.$('#u_pegawaiId_f').hidden = m.$('#u_peran').value === 'admin'; }; atur(); m.$('#u_peran').onchange = atur;
  const simpan = () => {
    const { out, errs } = bacaForm(m.el, defs, 'u_'); if (out.peran !== 'wali') delete errs.kelas; else if (!out.kelas) errs.kelas = 'Pilih kelas yang dikelola Wali Kelas.';
    if (!tampilError(m.el, defs, errs, 'u_')) return;
    const baru = !rec, f = { email: out.email.toLowerCase(), nama: out.nama, peran: out.peran, kelas: out.peran === 'wali' ? +out.kelas : '', status: out.status, pegawaiId: out.peran === 'admin' ? '' : out.pegawaiId };
    const kirim = Object.assign({ id: rec ? rec.id : uuid(), sandi: out.sandi }, f);
    const btn = m.$('[data-m=ok]'); btn.disabled = true;
    rpc('simpanPengguna', S.tok, kirim, baru).then(r => {
      if (baru) S.DB.pengguna.push(r); else Object.assign(rec, r);
      m.close(); S.setDirty = false; sentuh(); toast('Pengguna disimpan.');
    }).catch(e => { btn.disabled = false; toast(e.message, 'er', 6000); });
  };
  m.$('[data-m=no]').onclick = m.close; m.$('[data-m=ok]').onclick = simpan; m.$('#usForm').onsubmit = e => { e.preventDefault(); simpan(); };
}
function dialogSandi() {
  const defs = [
    { k: 'lama', l: 'Kata Sandi Lama', req: 1, t: 'password', inputmode: 'text', max: 60 },
    { k: 'baru', l: 'Kata Sandi Baru', req: 1, t: 'password', inputmode: 'text', max: 60, hint: 'Minimal 8 karakter.', v: v => v.length < 8 ? 'Kata sandi baru minimal 8 karakter.' : '' },
    { k: 'ulang', l: 'Ulangi Kata Sandi Baru', req: 1, t: 'password', inputmode: 'text', max: 60, v: (v, o) => v !== o.baru ? 'Konfirmasi kata sandi tidak sama.' : '' }
  ];
  const m = modal({ title: 'Ubah Kata Sandi', body: `<form id="sdForm" class="col gap-l" novalidate>${formHTML(defs, {}, 'k_')}</form>`, foot: `<button class="btn btn-o" data-m="no">Batal</button><button class="btn btn-p" data-m="ok"><span>Simpan</span></button>` });
  const simpan = () => {
    const { out, errs } = bacaForm(m.el, defs, 'k_'); if (!tampilError(m.el, defs, errs, 'k_')) return;
    const b = m.$('[data-m=ok]'); b.disabled = true;
    rpc('ubahSandiSaya', S.tok, out.lama, out.baru).then(() => { m.close(); toast('Kata sandi berhasil diubah.'); }).catch(e => { b.disabled = false; toast(e.message, 'er', 6000); });
  };
  m.$('[data-m=no]').onclick = m.close; m.$('[data-m=ok]').onclick = simpan; m.$('#sdForm').onsubmit = e => { e.preventDefault(); simpan(); };
}

/* ---------- Aksi (delegasi event: 1 listener untuk seluruh aplikasi) ---------- */
function pilihFile(accept, cb) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
  i.onchange = () => { const f = i.files[0]; i.remove(); if (f) cb(f); };
  i.addEventListener('cancel', () => i.remove()); document.body.appendChild(i); i.click();
}
function sheetLainnya() {
  const utama = ['dashboard', 'siswa', 'pegawai', isAdmin() ? 'alumni' : 'nilai'], items = menuUser().filter(m => m.id && utama.indexOf(m.id) < 0);
  const w = document.createElement('div'); w.className = 'sheet-wrap';
  w.innerHTML = `<div class="sheet" role="dialog" aria-label="Menu Lainnya"><h3 class="h-sm">Menu Lainnya</h3>${items.map(m => `<button class="sheet-i" data-act="nav" data-id="${m.id}">${ic(m.i)}<span>${esc(m.t)}</span></button>`).join('')}<button class="sheet-i" data-act="tema">${ic('moon')}<span>Mode Terang / Gelap</span></button><button class="sheet-i" data-act="gantisandi">${ic('key-round')}<span>Ubah Kata Sandi</span></button><button class="sheet-i" data-act="logout" style="color:var(--danger)">${ic('log-out')}<span>Keluar</span></button></div>`;
  w.addEventListener('mousedown', e => { if (e.target === w) w.remove(); }); document.body.appendChild(w); icons();
}
const RESET_DEF = { siswa: SISWA_DEF, pegawai: PEG_DEF, alumni: ALUMNI_DEF, laporan: LAP_DEF };
const ACT = {
  nav(el) { const id = el.dataset.id; if (id === S.view) { tutupMenu(); return; } S.hist = []; tampilkan(id, {}); },
  back() { kembali(); }, menu() { $('#sidebar').classList.toggle('open'); $('#scrim').classList.toggle('on', $('#sidebar').classList.contains('open')); },
  lainnya() { sheetLainnya(); }, tema() { setTema(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true); },
  usermenu() { const p = $('#userPop'); p.hidden = !p.hidden; }, logout() { keluar(); },
  refresh() { $('#userPop').hidden = true; toast('Memuat ulang data…'); muatData(false); }, gantisandi() { $('#userPop').hidden = true; dialogSandi(); },
  lupa() { modal({ title: 'Lupa Kata Sandi', body: '<p>Hubungi Admin sekolah untuk mengatur ulang kata sandi Anda melalui menu <b>Pengaturan › Pengguna &amp; Peran</b>.</p>', foot: '<button class="btn btn-p" data-m="x2">Mengerti</button>', onOpen: m => { m.$('[data-m=x2]').onclick = m.close; } }); },
  tab(el) {
    const v = el.dataset.v, k = el.dataset.k, u = S.ui[v], root = $('#v-' + v); let val = el.dataset.val; if (k === 'kelas') val = +val;
    u[k] = val; u.page = 1; if (v === 'laporan') { u.q = ''; u.kelas = ''; u.status = ''; u.jenis = ''; u.tahun = ''; }
    $$('.tabs button', root).forEach(b => { const on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    if (el.dataset.full) VIEWS[v].render(root); else VIEWS[v].refresh(root); icons();
  },
  sort(el) { const u = S.ui[el.dataset.v], k = el.dataset.k; if (u.sort === k) u.dir *= -1; else { u.sort = k; u.dir = 1; } VIEWS[el.dataset.v].refresh($('#v-' + el.dataset.v)); },
  page(el) { S.ui[el.dataset.v].page = +el.dataset.p; VIEWS[el.dataset.v].refresh($('#v-' + el.dataset.v)); const r = $('#v-' + el.dataset.v); r.scrollIntoView({ block: 'start', behavior: 'smooth' }); },
  reset(el) { const v = el.dataset.v, k = S.ui[v].kelas, t = S.ui[v].tab; S.ui[v] = RESET_DEF[v](); if (k) S.ui[v].kelas = k; if (t) S.ui[v].tab = t; VIEWS[v].render($('#v-' + v)); icons(); },
  'siswa-buka'(el) { go('siswa-detail', { id: el.dataset.id }); }, 'siswa-baru'() { go('siswa-form', {}); }, 'siswa-impor'() { dialogImporSiswa(); }, 'nilai-impor'() { imporNilai(); }, 'nilai-template'() { unduhTemplateNilai(); }, 'siswa-ubah'(el) { go('siswa-form', { id: el.dataset.id }); }, 'siswa-hapus'(el) { hapusSiswaAksi(el.dataset.id); },
  'foto-ganti'(el) { const j = el.dataset.jenis, id = el.dataset.id; pilihFile('image/jpeg,image/png,image/webp', f => ubahFoto(j, id, f)); },
  'foto-form'() { pilihFile('image/jpeg,image/png,image/webp', async f => { try { S.formFoto = await perkecilGambar(f, 640); $('#fPrev').innerHTML = `<img src="${S.formFoto}" alt="Pratinjau foto">`; } catch (e) { toast(e.message, 'er'); } }); },
  'dok-tambah'(el) { dialogDokumen(el.dataset.jenis, el.dataset.id); }, 'dok-lihat'(el) { pratinjau(el.dataset.url, el.dataset.nama, el.dataset.mime); }, 'dok-hapus'(el) { hapusDok(el.dataset.jenis, el.dataset.id, el.dataset.doc); },
  cetak(el) { cetakBuku(el.dataset.jenis, el.dataset.id); },
  excel1(el) { const r = rekam(el.dataset.jenis, el.dataset.id); if (r) ekspor('BukuInduk_' + String(r.nama).replace(/\s+/g, '_'), null, [['Buku Induk', r.nama]].concat(barisBuku(r, el.dataset.jenis))); },
  'pegawai-baru'() { go('pegawai-form', {}); }, 'pegawai-ubah'(el) { go('pegawai-form', { id: el.dataset.id }); }, 'pegawai-hapus'(el) { hapusPegawaiAksi(el.dataset.id); },
  'mapel-baru'() { dialogMapel(); }, 'mapel-ubah'(el) { dialogMapel(el.dataset.id); }, 'mapel-hapus'(el) { hapusMapelAksi(el.dataset.id); },
  'wali-ubah'(el) { dialogWali(+el.dataset.kelas, el.dataset.ta); },
  'lulus-proses'() { prosesLulus(); },
  'alumni-buka'(el) { go('alumni-detail', { id: el.dataset.id }); }, 'alumni-ubah'(el) { dialogAlumni(el.dataset.id); },
  'lap-excel'() { const d = lapData(); ekspor(d.judul.replace(/\s+/g, '_') + '_' + new Date().toISOString().slice(0, 10), d.head, d.rows); },
  'lap-pdf'() { laporanPdf(); }, 'daftar-pdf'(el) { daftarPdf(el.dataset.v); }, 'daftar-xls'(el) { daftarXls(el.dataset.v); },
  'kop-pilih'() { pilihFile('image/png,image/jpeg', pilihKop); }, 'kop-hapus'() { S.kopPending = null; S.kopHapus = true; S.setDirty = true; segarkanPratinjauKop(); }, 'kop-contoh'() { contohKop(); },
  'set-tab'(el) { if (S.setDirty && !confirm_tinggalkan()) return; S.setDirty = false; applyColors(S.DB.settings); ui('set', {}).tab = el.dataset.val; VIEWS.pengaturan.render($('#v-pengaturan')); },
  'set-batal'() { S.setDirty = false; applyColors(S.DB.settings); VIEWS.pengaturan.refresh($('#v-pengaturan')); toast('Perubahan dibatalkan.'); },
  'warna-reset'() { Object.keys(WARNA_BAWAAN).forEach(k => { S.draft[k] = WARNA_BAWAAN[k]; const c = $(`[data-warna="${k}"]`), h = $(`[data-warna-hex="${k}"]`); if (c) c.value = WARNA_BAWAAN[k]; if (h) h.value = WARNA_BAWAAN[k]; $('#kt_' + k).innerHTML = infoKontras(k, WARNA_BAWAAN[k]); }); applyColors(S.draft); S.setDirty = true; icons(); },
  'logo-pilih'() { pilihFile('image/png,image/jpeg', pilihLogo); },
  'pengguna-baru'() { dialogPengguna(); }, 'pengguna-ubah'(el) { dialogPengguna(el.dataset.id); },
  async 'pengguna-hapus'(el) {
    const p = S.DB.pengguna.find(x => x.id === el.dataset.id); if (!p) return;
    if (!await konfirmasi({ title: 'Hapus Pengguna', msg: `Hapus akun ${p.nama} (${p.email})?`, ok: 'Hapus', danger: true })) return;
    try { await rpc('hapusPengguna', S.tok, p.id); S.DB.pengguna = S.DB.pengguna.filter(x => x.id !== p.id); S.setDirty = false; sentuh(); toast('Pengguna dihapus.'); } catch (e) { toast(e.message, 'er', 6000); }
  },
  'ta-tambah'() {
    const v = $('#ta_baru').value.trim(), er = $('#ta_n_e'), m = /^(\d{4})\/(\d{4})$/.exec(v), ok = m && +m[2] === +m[1] + 1;
    er.hidden = !!ok; er.textContent = ok ? '' : 'Format harus 2027/2028 (tahun berurutan).'; $('#ta_n_f').classList.toggle('bad', !ok); if (!ok) return;
    const list = daftarTA(); if (list.indexOf(v) < 0) list.push(v);
    S.DB.settings.daftarTA = JSON.stringify(list); sentuh(); enqueue(() => rpc('simpanPengaturan', S.tok, { daftarTA: JSON.stringify(list) })); toast('Tahun ajaran ditambahkan.');
  },
  'ta-aktif'() {
    const v = $('#ta_aktif').value; if (v === S.DB.settings.tahunAjaran) { toast('Tahun ajaran tersebut sudah aktif.'); return; }
    const list = daftarTA(); S.DB.settings.tahunAjaran = v; S.DB.settings.daftarTA = JSON.stringify(list); perbaruiUser(); sentuh();
    enqueue(() => rpc('simpanPengaturan', S.tok, { tahunAjaran: v, daftarTA: JSON.stringify(list) })); toast('Tahun ajaran aktif diubah ke ' + v + '.');
  }
};
function confirm_tinggalkan() { return window.confirm('Perubahan belum disimpan akan hilang. Lanjutkan?'); }

function filterBerubah(el) {
  const v = el.dataset.v, u = S.ui[v]; if (!u) return; u[el.dataset.f] = el.value; u.page = 1;
  const r = $('#v-' + v); VIEWS[v].refresh(r); if (v === 'wali') icons();
}
const filterTunda = debounce(filterBerubah, 180);

function pasangEvent() {
  pasangNilai();
  document.addEventListener('click', e => {
    if (!e.target.closest('#userPop,[data-act=usermenu]')) { const p = $('#userPop'); if (p) p.hidden = true; }
    const el = e.target.closest('[data-act]'); if (!el) return;
    const fn = ACT[el.dataset.act]; if (!fn) return;
    if (el.tagName === 'A') e.preventDefault();
    const sheet = el.closest('.sheet-wrap'); if (sheet) sheet.remove();
    fn(el, e);
  });
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role=button][data-act],[role=link][data-act],.bar')) { if (e.target.dataset.act) { e.preventDefault(); e.target.click(); } }
  });
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.f && el.tagName === 'INPUT') filterTunda(el);
    else if (el.dataset.nilai) ui('lulus', {}).nilai[el.dataset.nilai] = el.value;
    else if (el.dataset.warna || el.dataset.warnaHex) {
      const k = el.dataset.warna || el.dataset.warnaHex; let v = el.value.trim(); if (el.dataset.warnaHex && v[0] !== '#') v = '#' + v;
      S.draft[k] = v; S.setDirty = true; $('#kt_' + k).innerHTML = infoKontras(k, v); icons();
      if (HEX.test(v)) { applyColors(S.draft); const c = $(`[data-warna="${k}"]`), h = $(`[data-warna-hex="${k}"]`); if (el.dataset.warna && h) h.value = v.toUpperCase(); if (el.dataset.warnaHex && c) c.value = v; }
    } else if (el.closest('#frmSet,#frmKop')) { S.setDirty = true; if (el.closest('#frmKop')) segarkanPratinjauKop(); }
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.f && el.tagName === 'SELECT') filterBerubah(el);
    else if (el.dataset.lulus) { ui('lulus', {}).sel[el.dataset.lulus] = el.checked; const all = $('[data-lulus-all]'), cb = $$('[data-lulus]'); if (all) all.checked = cb.length > 0 && cb.every(c => c.checked); ringkasLulus(); }
    else if (el.hasAttribute('data-lulus-all')) { const u = ui('lulus', {}); $$('[data-lulus]').forEach(c => { c.checked = el.checked; u.sel[c.dataset.lulus] = el.checked; }); ringkasLulus(); }
    else if (el.hasAttribute('data-lulus-tahun')) { ui('lulus', {}).tahun = +el.value; ringkasLulus(); }
    else if (el.closest('#frmSet,#frmKop')) { S.setDirty = true; if (el.closest('#frmKop')) segarkanPratinjauKop(); }
  });
  document.addEventListener('submit', e => {
    const id = e.target.id; if (!id) return;
    if (id === 'lgForm') prosesLogin(e);
    else if (id === 'frmSiswa') { e.preventDefault(); simpanSiswaForm(); }
    else if (id === 'frmPegawai') { e.preventDefault(); simpanPegawaiForm(); }
    else if (id === 'frmSet') { e.preventDefault(); simpanIdentitas(); }
    else if (id === 'frmKop') { e.preventDefault(); simpanKop(); }
  });
  $('#lgEye').onclick = () => { const i = $('#lgPass'), s = i.type === 'password'; i.type = s ? 'text' : 'password'; $('#lgEye').setAttribute('aria-label', s ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'); $('#lgEye').innerHTML = ic(s ? 'eye-off' : 'eye', 'ic-s'); icons(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.tok && S.DB && Date.now() - S.lastLoad > 90000) muatData(true); });
  setInterval(() => { if (!document.hidden && S.tok && S.DB && Date.now() - S.lastLoad > 180000 && !Q.length) muatData(true); }, 60000);
}

/* ---------- Inisialisasi ---------- */
(function init() {
  initTema(); applyColors(BOOT); applyIdentity(BOOT); muatPublik(); $('#lgYear').textContent = thisYear();
  pasangEvent(); window.addEventListener('load', icons);
  const tok = LS.get('bi_tok');
  if (tok && tokenExp(tok) > Date.now()) {
    S.tok = tok; let cache = null; try { cache = JSON.parse(LS.get('bi_cache') || 'null'); } catch (e) { cache = null; }
    $('#app').hidden = false;
    if (cache && cache.me) { terapkanData(cache); S.hist = []; go('dashboard', {}, { noHist: true }); icons(); siapkanIdle(); muatData(true); }
    else {
      $('#v-dashboard').classList.add('on'); $('#v-dashboard').innerHTML = `<div class="grid g4">${'<div class="sk" style="height:88px"></div>'.repeat(4)}</div><div class="sk" style="height:260px"></div>`;
      rpc('bootstrap', S.tok).then(d => { terapkanData(d); S.hist = []; $('#v-dashboard').innerHTML = ''; go('dashboard', {}, { noHist: true }); icons(); siapkanIdle(); }).catch(() => { keluarBersih(); $('#login').hidden = false; });
    }
  } else { LS.del('bi_tok'); LS.del('bi_cache'); $('#login').hidden = false; }
})();
