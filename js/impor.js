'use strict';
/* =====================================================================
 *  IMPOR DATA: Siswa (Excel/CSV) · Nilai Ujian Sekolah (Excel/CSV)
 *  Berkas dibaca & divalidasi di peramban → pratinjau instan → kirim batch ke server.
 * ===================================================================== */
const XLSX_URL = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
const normKey = s => String(s == null ? '' : s).toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '');
const teks = x => x == null ? '' : String(x).trim();
const angkaStr = x => typeof x === 'number' ? String(Math.round(x)) : teks(x).replace(/\.0+$/, '');

/* ---------- Membaca berkas → tabel 2D ---------- */
function parseCSV(t) {
  const baris1 = t.split(/\r?\n/)[0] || '', d = baris1.split(';').length > baris1.split(',').length ? ';' : ',';
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === d) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); cur = ''; rows.push(row); row = []; }
    else cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(c => teks(c) !== ''));
}
async function bacaTabel(file) {
  const nama = file.name.toLowerCase();
  if (file.size > 5 * 1024 * 1024) throw new Error('Ukuran berkas maksimal 5 MB.');
  if (/\.(csv|txt)$/.test(nama)) return parseCSV((await file.text()).replace(/^\uFEFF/, ''));
  if (!/\.(xlsx|xls)$/.test(nama)) throw new Error('Format berkas harus .xlsx, .xls, atau .csv.');
  await muatSkrip(XLSX_URL);
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: true, blankrows: false });
}
/** Cari baris judul kolom & petakan ke kunci baku lewat sinonim. */
function petaKolom(tabel, sinonim, wajibAda) {
  for (let r = 0; r < Math.min(tabel.length, 15); r++) {
    const map = {}, kunci = tabel[r].map(normKey);
    Object.keys(sinonim).forEach(k => { const i = kunci.findIndex(x => x && sinonim[k].indexOf(x) >= 0); if (i >= 0) map[k] = i; });
    if (wajibAda.every(k => map[k] !== undefined)) return { baris: r, map };
  }
  return null;
}
async function unduhTemplate(nama, judulSheet, header, contoh, petunjuk) {
  const ov = overlay('Menyiapkan template…');
  try {
    await muatSkrip(XLSX_URL);
    const ws = XLSX.utils.aoa_to_sheet([header].concat(contoh));
    ws['!cols'] = header.map((h, i) => ({ wch: Math.max(14, String(h).length + 4, ...contoh.map(r => String(r[i] == null ? '' : r[i]).length + 2)) }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, judulSheet);
    if (petunjuk) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(petunjuk.map(p => [p])), 'Petunjuk');
    XLSX.writeFile(wb, nama + '.xlsx'); toast('Template berhasil diunduh.');
  } catch (e) { toast(e.message, 'er', 6000); } finally { ov.close(); }
}

/* ---------- Normalisasi nilai sel ---------- */
const BLN_MAP = { januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6, juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12, jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, agu: 8, agt: 8, sep: 9, okt: 10, nov: 11, des: 12 };
const isoTgl = (y, m, d) => y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
function parseTgl(v) {
  if (v === '' || v == null) return '';
  if (typeof v === 'number') { const d = new Date(Math.round((v - 25569) * 86400000)); return isNaN(d) ? '' : isoTgl(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); }
  const s = teks(v); let m;
  if ((m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(s))) return isoTgl(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/.exec(s))) return isoTgl(+m[3], +m[2], +m[1]);
  if ((m = /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec(s)) && BLN_MAP[m[2].toLowerCase()]) return isoTgl(+m[3], BLN_MAP[m[2].toLowerCase()], +m[1]);
  return s;
}
const tglBenar = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (!m) return false; const d = new Date(s + 'T00:00:00'); return !isNaN(d) && d.getMonth() + 1 === +m[2] && d.getDate() === +m[3] && d <= new Date(); };

const SINONIM_SISWA = {
  nis: ['nis', 'nipd', 'nomorinduksiswa', 'nomorinduk', 'noinduk'], nisn: ['nisn'], nama: ['nama', 'namalengkap', 'namasiswa'],
  jk: ['jk', 'jeniskelamin', 'gender', 'lp', 'kelamin'], tempatLahir: ['tempatlahir', 'tempat', 'tmplahir', 'tmptlahir'],
  tglLahir: ['tanggallahir', 'tgllahir', 'tanggal', 'tgllhr'], agama: ['agama'], alamat: ['alamat'],
  namaWali: ['namawali', 'namaorangtua', 'orangtua', 'orangtuawali', 'namaorangtuawali', 'namaortu', 'ortu', 'wali'],
  hpWali: ['hpwali', 'nomorhpwali', 'nomorhp', 'nohp', 'hp', 'telepon', 'nomorwa', 'nowa', 'teleponseluler', 'handphone'],
  kelas: ['kelas', 'rombelsaatini', 'rombel', 'tingkat'], tahunMasuk: ['tahunmasuk', 'thnmasuk', 'angkatan'], status: ['status', 'statussiswa'], keterangan: ['keterangan', 'catatan']
};
function normSiswa(raw) {
  const o = {};
  o.nis = angkaStr(raw.nis).replace(/\s/g, '');
  o.nisn = angkaStr(raw.nisn).replace(/\D/g, ''); if (o.nisn && o.nisn.length < 10) o.nisn = o.nisn.padStart(10, '0');
  o.nama = teks(raw.nama).replace(/\s+/g, ' ');
  const j = teks(raw.jk).toLowerCase(); o.jk = /^(l|laki|pria|male)/.test(j) ? 'L' : /^(p|perempuan|wanita|female)/.test(j) ? 'P' : '';
  o.tempatLahir = teks(raw.tempatLahir); o.tglLahir = parseTgl(raw.tglLahir);
  const ag = AGAMA.find(a => a[0].toLowerCase() === teks(raw.agama).toLowerCase()); o.agama = ag ? ag[0] : teks(raw.agama);
  o.alamat = teks(raw.alamat); o.namaWali = teks(raw.namaWali);
  let hp = angkaStr(raw.hpWali).replace(/\D/g, ''); if (/^62/.test(hp)) hp = '0' + hp.slice(2); else if (/^8/.test(hp)) hp = '0' + hp; o.hpWali = hp;
  o.kelas = (String(raw.kelas == null ? '' : raw.kelas).match(/\d/) || [''])[0];
  o.tahunMasuk = (String(raw.tahunMasuk == null ? '' : raw.tahunMasuk).match(/\d{4}/) || [''])[0];
  o.status = teks(raw.status).toLowerCase() || 'aktif'; o.keterangan = teks(raw.keterangan);
  return o;
}
function cekSiswaImpor(o, longgar) {
  const e = [];
  if (!o.nis) e.push('NIS kosong'); else if (!/^\d{3,20}$/.test(o.nis)) e.push('NIS harus angka');
  if (!o.nisn) e.push('NISN kosong'); else if (!/^\d{10}$/.test(o.nisn)) e.push('NISN harus 10 digit');
  if (!o.nama) e.push('Nama kosong');
  if (!o.jk) e.push('Jenis kelamin harus L atau P');
  if (!o.tempatLahir && !longgar) e.push('Tempat lahir kosong');
  if (!o.tglLahir) e.push('Tanggal lahir kosong'); else if (!tglBenar(o.tglLahir)) e.push('Tanggal lahir tidak valid (gunakan YYYY-MM-DD)');
  if ((o.agama || !longgar) && !AGAMA.some(a => a[0] === o.agama)) e.push('Agama tidak dikenali');
  if (!o.alamat && !longgar) e.push('Alamat kosong');
  if (!o.namaWali && !longgar) e.push('Nama orang tua/wali kosong');
  if ((o.hpWali || !longgar) && !/^\d{8,15}$/.test(o.hpWali)) e.push('Nomor HP harus 8–15 digit angka');
  if (!(+o.kelas >= 1 && +o.kelas <= 6)) e.push('Kelas harus 1–6');
  if (!(+o.tahunMasuk >= 2000 && +o.tahunMasuk <= thisYear() + 1)) e.push('Tahun masuk tidak valid');
  if (['aktif', 'pindah'].indexOf(o.status) < 0) e.push('Status harus aktif atau pindah');
  return e;
}
/** Siapkan baris dari tabel 2D. Mengembalikan {rows:[{baris,o}]} atau melempar Error informatif. */
function siapkanBarisSiswa(tabel) {
  const p = petaKolom(tabel, SINONIM_SISWA, ['nis', 'nama']);
  if (!p) throw new Error('Kolom "NIS" dan "Nama Lengkap" tidak ditemukan. Gunakan template yang disediakan.');
  const rows = [], dapodik = normKey(tabel[p.baris][p.map.nis]) === 'nipd', ta = parseInt(S.DB.settings.tahunAjaran);
  for (let i = p.baris + 1; i < tabel.length; i++) {
    const r = tabel[i]; if (!r || r.every(c => teks(c) === '')) continue;
    const raw = {}; Object.keys(p.map).forEach(k => { raw[k] = r[p.map[k]]; });
    const o = normSiswa(raw); if (dapodik && !o.tahunMasuk && /^[1-6]$/.test(o.kelas)) o.tahunMasuk = String(ta - (+o.kelas - 1));
    rows.push({ baris: i + 1, o });
  }
  if (!rows.length) throw new Error('Berkas tidak berisi data siswa.');
  if (rows.length > 2000) throw new Error('Maksimal 2.000 baris per berkas. Bagi menjadi beberapa berkas.');
  return { rows, dapodik };
}
/** Klasifikasi tiap baris: baru / ubah / lewati / gagal (mirip aturan server). */
function klasifikasiSiswa(rows, mode, opsi) {
  opsi = opsi || {};
  const byNis = {}, byNisn = {}, alNis = {}, alNisn = {}, lihatNis = {}, lihatNisn = {};
  S.DB.siswa.forEach(s => { byNis[s.nis] = s; byNisn[s.nisn] = s; }); S.DB.alumni.forEach(a => { alNis[a.nis] = 1; alNisn[a.nisn] = 1; });
  return rows.map(r => {
    const o = r.o, x = { baris: r.baris, o, status: '', pesan: '' }, e = cekSiswaImpor(o, opsi.longgar);
    if (e.length) { x.status = 'gagal'; x.pesan = e.join('; '); return x; }
    if (lihatNis[o.nis]) { x.status = 'gagal'; x.pesan = `NIS duplikat dengan baris ${lihatNis[o.nis]}`; return x; }
    if (lihatNisn[o.nisn]) { x.status = 'gagal'; x.pesan = `NISN duplikat dengan baris ${lihatNisn[o.nisn]}`; return x; }
    lihatNis[o.nis] = r.baris; lihatNisn[o.nisn] = r.baris;
    if (alNis[o.nis] || alNisn[o.nisn]) { x.status = 'gagal'; x.pesan = 'NIS/NISN sudah terdaftar di Alumni'; return x; }
    let ada = byNis[o.nis]; if (!ada && opsi.cocokNisn && byNisn[o.nisn]) ada = byNisn[o.nisn];
    if (ada) {
      if (ada.status === 'lulus') { x.status = 'gagal'; x.pesan = 'Siswa sudah lulus'; }
      else if (mode === 'lewati') { x.status = 'lewati'; x.pesan = 'Sudah ada'; }
      else if (byNisn[o.nisn] && byNisn[o.nisn].id !== ada.id) { x.status = 'gagal'; x.pesan = 'NISN dipakai siswa lain'; }
      else if (byNis[o.nis] && byNis[o.nis].id !== ada.id) { x.status = 'gagal'; x.pesan = 'NIS dipakai siswa lain'; }
      else x.status = 'ubah';
    } else if (byNisn[o.nisn]) { x.status = 'gagal'; x.pesan = 'NISN dipakai ' + byNisn[o.nisn].nama; }
    else x.status = 'baru';
    return x;
  });
}

/* ---------- Dialog: Impor Siswa ---------- */
const PILL_IMPOR = { baru: ['p-ok', 'Baru'], ubah: ['p-info', 'Perbarui'], lewati: ['p-neu', 'Lewati'], gagal: ['p-danger', 'Bermasalah'] };
function unduhTemplateSiswa() {
  unduhTemplate('Template_Impor_Siswa', 'Siswa',
    ['NIS', 'NISN', 'Nama Lengkap', 'Jenis Kelamin (L/P)', 'Tempat Lahir', 'Tanggal Lahir (YYYY-MM-DD)', 'Agama', 'Alamat', 'Nama Orang Tua / Wali', 'Nomor HP Wali', 'Kelas (1-6)', 'Tahun Masuk', 'Status (aktif/pindah)', 'Keterangan'],
    [['2026001', '0123456789', 'Contoh Siswa Satu', 'L', 'Kendal', '2019-03-14', 'Islam', 'Dusun Krajan RT 01/RW 02', 'Bapak Contoh', '081234567890', '1', String(thisYear()), 'aktif', ''],
     ['2026002', '0123456790', 'Contoh Siswa Dua', 'P', 'Kendal', '2019-07-02', 'Islam', 'Dusun Sidomulyo RT 03/RW 01', 'Ibu Contoh', '085712345678', '1', String(thisYear()), 'aktif', '']],
    ['PETUNJUK PENGISIAN', 'Hapus 2 baris contoh sebelum mengisi data sebenarnya. Jangan mengubah judul kolom.',
     'NIS: angka, unik. NISN: 10 digit angka (nol di depan dipertahankan; jika hilang akan dilengkapi otomatis).',
     'Jenis Kelamin: L atau P. Tanggal Lahir: YYYY-MM-DD (contoh 2019-03-14); format 14/03/2019 dan 14 Maret 2019 juga dikenali.',
     'Agama: Islam, Kristen, Katolik, Hindu, Buddha, Konghucu. Nomor HP: angka saja (awalan 62 atau 8 akan diubah menjadi 08).',
     'Kelas: 1–6. Status: aktif atau pindah (status lulus hanya lewat menu Proses Kelulusan).',
     'Tips: format kolom NIS, NISN, dan Nomor HP sebagai Teks agar angka 0 di depan tidak hilang.']);
}
function dialogImporSiswa() {
  const st = { rows: [], hasil: [], mode: 'perbarui', longgar: false };
  const opsiKlas = () => ({ longgar: st.longgar, cocokNisn: st.longgar });
  const m = modal({
    title: 'Impor Data Siswa', size: 'lg',
    body: `<div class="col gap-l">
      <div class="note">${ic('info', 'ic-s')}<span><b>1.</b> Unduh template lalu isi data siswa. <b>2.</b> Pilih berkas (.xlsx, .xls, atau .csv). <b>3.</b> Periksa pratinjau, lalu impor. Kolom wajib: NIS, NISN, nama, jenis kelamin, tempat dan tanggal lahir, agama, alamat, orang tua/wali, nomor HP, kelas, tahun masuk.</span></div>
      <div class="row wrap"><button class="btn btn-o" data-i="tpl">${ic('file-spreadsheet', 'ic-s')}<span>Unduh Template</span></button><button class="btn btn-p" data-i="pilih">${ic('upload', 'ic-s')}<span>Pilih Berkas</span></button><span class="muted" id="im_nama"></span></div>
      <div id="im_hasil"></div></div>`,
    foot: `<button class="btn btn-o" data-m="no">Batal</button><button class="btn btn-a" data-m="ok" disabled>${ic('check', 'ic-s')}<span>Impor</span></button>`
  });
  const tombol = m.$('[data-m=ok]');
  const gambar = () => {
    const h = st.hasil, n = k => h.filter(x => x.status === k).length;
    const siap = n('baru') + n('ubah');
    m.$('#im_hasil').innerHTML = `${st.longgar ? `<div class="note" style="margin-bottom:12px">${ic('info', 'ic-s')}<span>Terdeteksi berkas ekspor <b>Dapodik</b>. Kolom yang kosong (alamat, nomor HP, dan lain-lain) diizinkan, siswa dicocokkan juga lewat NISN, dan data yang sudah ada tidak ditimpa dengan nilai kosong.</span></div>` : ''}
      <div class="row wrap" style="gap:8px"><span class="pill p-neu tnum">${h.length} baris</span><span class="pill p-ok tnum">${n('baru')} baru</span><span class="pill p-info tnum">${n('ubah')} diperbarui</span><span class="pill p-neu tnum">${n('lewati')} dilewati</span><span class="pill p-danger tnum">${n('gagal')} bermasalah</span></div>
      <div class="radio-row" role="radiogroup" aria-label="Jika NIS sudah ada" style="margin-top:12px"><label><input type="radio" name="im_mode" value="perbarui" ${st.mode === 'perbarui' ? 'checked' : ''}>Perbarui data jika NIS sudah ada</label><label><input type="radio" name="im_mode" value="lewati" ${st.mode === 'lewati' ? 'checked' : ''}>Lewati jika NIS sudah ada</label></div>
      <div class="tw" style="max-height:280px;overflow:auto;border:1px solid var(--line);border-radius:8px;margin-top:12px"><table class="tbl"><thead><tr><th>Baris</th><th>NIS</th><th>Nama</th><th>Kelas</th><th>Hasil</th></tr></thead><tbody>${h.slice(0, 300).map(x => `<tr><td data-l="Baris" class="tnum">${x.baris}</td><td data-l="NIS" class="mono">${esc(x.o.nis)}</td><td class="nm">${esc(x.o.nama)}</td><td data-l="Kelas">${esc(x.o.kelas)}</td><td data-l="Hasil"><span class="pill ${PILL_IMPOR[x.status][0]}">${PILL_IMPOR[x.status][1]}</span>${x.pesan ? `<div class="hint" style="margin-top:4px;text-align:left;max-width:360px">${esc(x.pesan)}</div>` : ''}</td></tr>`).join('')}</tbody></table></div>
      ${h.length > 300 ? `<p class="hint">Menampilkan 300 baris pertama dari ${h.length}.</p>` : ''}
      ${n('gagal') ? `<p class="hint">Baris bermasalah tidak akan diimpor. Perbaiki di berkas lalu impor ulang bila perlu.</p>` : ''}`;
    $$('input[name=im_mode]', m.el).forEach(r => { r.onchange = () => { st.mode = r.value; st.hasil = klasifikasiSiswa(st.rows, st.mode, opsiKlas()); gambar(); }; });
    tombol.disabled = !siap; tombol.querySelector('span').textContent = siap ? `Impor ${siap} Data` : 'Impor'; icons();
  };
  m.$('[data-i=tpl]').onclick = unduhTemplateSiswa;
  m.$('[data-i=pilih]').onclick = () => pilihFile('.xlsx,.xls,.csv,text/csv', async f => {
    m.$('#im_nama').textContent = f.name; m.$('#im_hasil').innerHTML = '<p class="muted">Membaca berkas…</p>'; tombol.disabled = true;
    try { const sp = siapkanBarisSiswa(await bacaTabel(f)); st.rows = sp.rows; st.longgar = sp.dapodik; st.hasil = klasifikasiSiswa(st.rows, st.mode, opsiKlas()); gambar(); }
    catch (e) { m.$('#im_hasil').innerHTML = `<div class="warn">${ic('alert-triangle', 'ic-s')}<span>${esc(e.message)}</span></div>`; icons(); }
  });
  m.$('[data-m=no]').onclick = m.close;
  tombol.onclick = async () => {
    const kirim = st.hasil.filter(x => x.status === 'baru' || x.status === 'ubah').map(x => Object.assign({ _baris: x.baris }, x.o));
    if (!kirim.length) return;
    while (Q.length) await sleep(200);
    m.close(); const ov = overlay('Mengimpor data siswa…'), tot = { tambah: 0, ubah: 0, lewati: 0, gagal: [] };
    try {
      for (let i = 0; i < kirim.length; i += 500) {
        ov.set(`Mengimpor data siswa… ${Math.min(i + 500, kirim.length)} dari ${kirim.length}`);
        const r = await rpc('imporSiswa', S.tok, { rows: kirim.slice(i, i + 500), mode: st.mode, longgar: st.longgar, cocokNisn: st.longgar });
        tot.tambah += r.tambah; tot.ubah += r.ubah; tot.lewati += r.lewati; tot.gagal = tot.gagal.concat(r.gagal);
        r.records.forEach(rec => { const k = S.DB.siswa.findIndex(s => s.id === rec.id); if (k >= 0) S.DB.siswa[k] = rec; else S.DB.siswa.push(rec); });
      }
      ov.close(); sentuh();
      toast(`Impor selesai: ${tot.tambah} baru, ${tot.ubah} diperbarui${tot.gagal.length ? ', ' + tot.gagal.length + ' ditolak server' : ''}.`);
      if (tot.gagal.length) modal({ title: 'Baris yang ditolak server', body: `<ul style="margin:0;padding-left:18px">${tot.gagal.slice(0, 50).map(g => `<li>Baris ${g.baris}: ${esc(g.pesan)}</li>`).join('')}</ul>` });
    } catch (e) { ov.close(); toast(e.message, 'er', 7000); muatData(true); }
  };
}

/* ---------- Impor Nilai Ujian Sekolah (Proses Kelulusan) ---------- */
const SINONIM_NILAI = { nis: ['nis', 'nomorinduksiswa', 'nomorinduk'], nisn: ['nisn'], nama: ['nama', 'namalengkap', 'namasiswa'], nilai: ['nilai', 'nilaiujian', 'nilaiujiansekolah', 'nilaiakhir', 'nilaius', 'nilaisekolah'] };
const kelas6Aktif = () => sortBy(S.DB.siswa.filter(s => s.kelas === 6 && s.status === 'aktif'), 'nama', 1);
function unduhTemplateNilai() {
  const u = ui('lulus', {});
  unduhTemplate('Template_Nilai_Ujian_Kelas6', 'Nilai', ['NIS', 'NISN', 'Nama Lengkap', 'Nilai Ujian Sekolah (0-100)'],
    kelas6Aktif().map(s => [s.nis, s.nisn, s.nama, u.nilai[s.id] || '']),
    ['PETUNJUK', 'Isi kolom Nilai Ujian Sekolah (0–100, boleh desimal, contoh 85,5). Jangan mengubah NIS/NISN.', 'Siswa dicocokkan berdasarkan NIS, lalu NISN, lalu nama lengkap.']);
}
/** Murni (mudah diuji): cocokkan tabel nilai dengan daftar siswa. */
function cocokkanNilai(tabel, siswa) {
  const p = petaKolom(tabel, SINONIM_NILAI, ['nilai']);
  if (!p || (p.map.nis === undefined && p.map.nisn === undefined && p.map.nama === undefined)) throw new Error('Kolom "Nilai" beserta NIS / NISN / Nama tidak ditemukan. Gunakan template yang disediakan.');
  const byNis = {}, byNisn = {}, byNama = {}; siswa.forEach(s => { byNis[s.nis] = s; byNisn[s.nisn] = s; byNama[teks(s.nama).toLowerCase()] = s; });
  const hasil = { terisi: [], tidakDitemukan: [], tidakValid: [], kosong: 0 }, sudah = {};
  for (let i = p.baris + 1; i < tabel.length; i++) {
    const r = tabel[i]; if (!r || r.every(c => teks(c) === '')) continue;
    const g = k => p.map[k] === undefined ? '' : r[p.map[k]];
    const label = teks(g('nama')) || angkaStr(g('nis')) || angkaStr(g('nisn')) || ('baris ' + (i + 1));
    const s = byNis[angkaStr(g('nis'))] || byNisn[angkaStr(g('nisn')).padStart(10, '0')] || byNama[teks(g('nama')).toLowerCase()];
    const mentah = g('nilai');
    if (teks(mentah) === '') { if (s) hasil.kosong++; else hasil.tidakDitemukan.push(label); continue; }
    if (!s) { hasil.tidakDitemukan.push(label); continue; }
    const v = typeof mentah === 'number' ? mentah : Number(teks(mentah).replace(',', '.'));
    if (isNaN(v) || v < 0 || v > 100) { hasil.tidakValid.push(`${s.nama} (${teks(mentah)})`); continue; }
    if (sudah[s.id]) { hasil.tidakValid.push(`${s.nama} (duplikat)`); continue; }
    sudah[s.id] = 1; hasil.terisi.push({ id: s.id, nilai: String(Math.round(v * 100) / 100) });
  }
  return hasil;
}
function imporNilai() {
  pilihFile('.xlsx,.xls,.csv,text/csv', async f => {
    const ov = overlay('Membaca berkas nilai…');
    try {
      const siswa = kelas6Aktif(); if (!siswa.length) throw new Error('Tidak ada siswa aktif di Kelas 6.');
      const h = cocokkanNilai(await bacaTabel(f), siswa), u = ui('lulus', {});
      h.terisi.forEach(x => { u.nilai[x.id] = x.nilai; u.sel[x.id] = true; });
      ov.close(); VIEWS.kelulusan.render($('#v-kelulusan')); icons();
      const daftar = (judul, arr) => arr.length ? `<p class="lbl" style="margin-top:12px">${judul} (${arr.length})</p><p class="hint" style="margin-top:4px">${arr.slice(0, 10).map(esc).join(', ')}${arr.length > 10 ? ', …' : ''}</p>` : '';
      modal({
        title: 'Hasil Impor Nilai', foot: '<button class="btn btn-p" data-m="x2">Tutup</button>', onOpen: mm => { mm.$('[data-m=x2]').onclick = mm.close; },
        body: `<div class="row wrap" style="gap:8px"><span class="pill p-ok tnum">${h.terisi.length} nilai terisi</span><span class="pill p-neu tnum">${siswa.length - h.terisi.length} siswa belum bernilai</span></div><p class="hint" style="margin-top:8px">Siswa yang nilainya terisi otomatis dicentang. Periksa kembali sebelum menekan Proses Kelulusan.</p>${daftar('Tidak ditemukan di Kelas 6', h.tidakDitemukan)}${daftar('Nilai tidak valid / duplikat', h.tidakValid)}`
      });
    } catch (e) { ov.close(); toast(e.message, 'er', 7000); }
  });
}
