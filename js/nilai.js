'use strict';
/* =====================================================================
 *  NILAI SEMESTER & KEHADIRAN (Kelas 1–6 × Semester 1–2 = 12 semester per siswa)
 *  • Grid per kelas & semester: seluruh mata pelajaran + sakit/izin/alpa dalam satu layar
 *  • Input manual atau impor Excel/CSV untuk satu kelas sekaligus
 *  • Hak akses: Admin semua · Wali Kelas semua mapel + kehadiran kelasnya · Guru hanya mapel yang diampu
 *  • Perubahan disimpan per batch; selama belum disimpan tetap aman walau pindah halaman
 * ===================================================================== */
S.nilai = {}; S.nilaiEdit = {}; S.nilaiSiswa = {};
const nlKey = (k, s) => k + '-' + s;
const nlDef = () => ({ kelas: hasRole('wali') ? S.me.kelas : 1, semester: 1, q: '', sumber: 'kelas' });
const nlAktif = () => { const u = ui('nilai', nlDef()); return { u, key: nlKey(u.kelas, u.semester) }; };
const nlMapel = kelas => sortBy(S.DB.mapel.filter(m => m.kelas === kelas), 'kode', 1);
function nlSiswa(u) {
  const q = (u.q || '').trim().toLowerCase();
  const a = S.DB.siswa.filter(s => (u.sumber === 'riwayat' && isAdmin()) ? (s.kelas >= u.kelas && (s.status === 'aktif' || s.status === 'lulus')) : (s.kelas === u.kelas && s.status === 'aktif'))
    .filter(s => !q || (s.nama || '').toLowerCase().includes(q) || String(s.nis).includes(q));
  return sortBy(a, 'nama', 1);
}
const nlAngka = v => { const t = String(v == null ? '' : v).trim().replace(',', '.'); if (t === '') return null; const n = Number(t); return isNaN(n) ? NaN : n; };
const nlSama = (a, b) => { const x = nlAngka(a), y = nlAngka(b); return (x === null && y === null) || (x !== null && y !== null && x === y); };
const nlBaris = (key, sid) => { const c = S.nilai[key]; return c ? c.rows[sid] : null; };
function nlVal(key, sid, mid) {
  const e = (S.nilaiEdit[key] || {})[sid]; if (e && mid in e.n) return e.n[mid];
  const r = nlBaris(key, sid), x = r && r.nilai.find(n => n.id === mid); return x ? String(x.v) : '';
}
function nlHadir(key, sid, f) {
  const e = (S.nilaiEdit[key] || {})[sid]; if (e && f in e.h) return e.h[f];
  const r = nlBaris(key, sid); return r && r[f] !== '' && r[f] != null ? String(r[f]) : '';
}
function nlRata(key, sid, mapel) {
  const vs = mapel.map(m => nlAngka(nlVal(key, sid, m.id))).filter(v => v !== null && !isNaN(v));
  return vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null;
}
const nlJumlahEdit = () => Object.keys(S.nilaiEdit).reduce((n, k) => n + Object.keys(S.nilaiEdit[k]).length, 0);
window.nilaiBelumSimpan = nlJumlahEdit;
const fmtNil = v => v === null || v === undefined || isNaN(v) ? '-' : (Math.round(v * 100) / 100).toString().replace('.', ',');

/* ---------- Memuat ---------- */
async function nlMuat(kelas, sem, paksa) {
  const key = nlKey(kelas, sem), c = S.nilai[key];
  if (c && !paksa && Date.now() - c.ts < 60000) return;
  try {
    const r = await rpc('ambilNilaiKelas', S.tok, { kelas, semester: sem }), rows = {}; r.rows.forEach(x => { rows[x.siswaId] = x; });
    S.nilai[key] = { rows, hak: r.hak, ts: Date.now() };
    if (nlAktif().key === key && S.view === 'nilai') nlGambar();
  } catch (e) { if (!c) toast(e.message, 'er', 6000); }
}

/* ---------- Tampilan grid ---------- */
VIEWS.nilai = {
  title: 'Nilai Semester', form: true, always: true,
  render(root) {
    const u = ui('nilai', nlDef()); if (hasRole('wali')) u.kelas = S.me.kelas;
    root.innerHTML = `
      <div class="toolbar"><div class="row wrap">
        <div class="field" style="flex-direction:row;align-items:center;gap:8px"><label for="nl_kelas" class="lbl">Kelas</label><select class="sel" id="nl_kelas" data-nl-f="kelas" style="width:auto" ${hasRole('wali') ? 'disabled' : ''}>${[1, 2, 3, 4, 5, 6].map(k => `<option value="${k}" ${u.kelas === k ? 'selected' : ''}>Kelas ${k}</option>`).join('')}</select></div>
        <div class="tabs" role="tablist" aria-label="Semester">${[1, 2].map(s => `<button role="tab" class="${u.semester === s ? 'on' : ''}" aria-selected="${u.semester === s}" data-act="nl-sem" data-val="${s}">Semester ${s}</button>`).join('')}</div>
        <span class="pill p-warn tnum" id="nl-pend" hidden></span></div>
        <div class="acts"><button class="btn btn-o" data-act="nl-template">${ic('file-spreadsheet', 'ic-s')}<span>Template</span></button><button class="btn btn-o" data-act="nl-impor">${ic('upload', 'ic-s')}<span>Impor Nilai</span></button><button class="btn btn-o" data-act="nl-xls">${ic('download', 'ic-s')}<span>Excel</span></button><button class="btn btn-o" data-act="nl-pdf">${ic('file-text', 'ic-s')}<span>PDF</span></button><button class="btn btn-a" data-act="nl-simpan" id="nl-simpan">${ic('check', 'ic-s')}<span>Simpan</span></button></div></div>
      <section class="card flat filters"><div class="srch">${ic('search')}<input class="in" type="search" placeholder="Cari nama atau NIS siswa..." aria-label="Cari siswa" data-nl-f="q" value="${esc(u.q)}"></div>
        ${isAdmin() ? `<select class="sel" aria-label="Sumber siswa" data-nl-f="sumber"><option value="kelas" ${u.sumber === 'kelas' ? 'selected' : ''}>Siswa kelas ${u.kelas} saja</option><option value="riwayat" ${u.sumber === 'riwayat' ? 'selected' : ''}>Termasuk siswa kelas lebih tinggi (input riwayat)</option></select>` : ''}</section>
      <div id="nl-info"></div><section class="card pad0" id="nl-body" aria-live="polite"></section>`;
    nlGambar(); nlMuat(u.kelas, u.semester, true);
  }
};
function nlPerbaruiBadge() {
  const n = nlJumlahEdit(), p = $('#nl-pend'); if (p) { p.hidden = !n; p.textContent = n + ' siswa belum disimpan'; }
}
function nlGambar() {
  const root = $('#v-nilai'); if (!root || !$('#nl-body', root)) return;
  const { u, key } = nlAktif(), c = S.nilai[key], mapel = nlMapel(u.kelas), body = $('#nl-body', root), info = $('#nl-info', root);
  info.innerHTML = ''; nlPerbaruiBadge();
  if (!mapel.length) { body.innerHTML = kosong(`Belum ada mata pelajaran untuk Kelas ${u.kelas}. Tambahkan lebih dulu di menu Mata Pelajaran.`, isAdmin() ? `<button class="btn btn-p" data-act="nav" data-id="mapel">Buka Mata Pelajaran</button>` : ''); return; }
  if (!c) { body.innerHTML = '<div class="empty"><p>Memuat nilai…</p></div>'; return; }
  const siswa = nlSiswa(u), bolehM = new Set(c.hak.mapel), bolehH = c.hak.hadir, bolehApa = bolehM.size > 0 || bolehH;
  const namaBoleh = mapel.filter(m => bolehM.has(m.id)).map(m => m.nama);
  info.innerHTML = bolehApa
    ? `<div class="note">${ic('info', 'ic-s')}<span>Anda dapat mengisi: <b>${bolehM.size === mapel.length ? 'seluruh mata pelajaran' : esc(namaBoleh.join(', ') || 'kehadiran saja')}</b>${bolehH ? ' dan <b>kehadiran</b> (sakit, izin, alpa)' : ''}. Nilai akhir 0–100. Klik <b>Simpan</b> setelah selesai; sel berwarna kuning belum disimpan.</span></div>`
    : `<div class="warn">${ic('alert-triangle', 'ic-s')}<span>Anda hanya dapat melihat nilai kelas ini. Hak mengisi ditentukan oleh mata pelajaran yang Anda ampu (diatur Admin di Pengaturan › Pengguna) atau peran Wali Kelas.</span></div>`;
  if (!siswa.length) { body.innerHTML = kosong(`Tidak ada siswa${u.q ? ' yang cocok' : ' aktif di Kelas ' + u.kelas}.`); return; }
  const E = S.nilaiEdit[key] || {};
  const sel = (sid, mid, boleh) => { const v = nlVal(key, sid, mid), ed = (E[sid] && mid in E[sid].n); const a = nlAngka(v); return `<td><input class="nl-in ${ed ? 'dirty' : ''} ${isNaN(a) || (a !== null && (a < 0 || a > 100)) ? 'bad' : ''}" type="text" inputmode="decimal" maxlength="6" data-nl="${sid}|${mid}" value="${esc(v)}" ${boleh ? '' : 'disabled'} aria-label="Nilai ${esc(mapel.find(m => m.id === mid).nama)}"></td>`; };
  const hd = (sid, f) => { const ed = (E[sid] && f in E[sid].h); return `<td class="nl-hd"><input class="nl-in ${ed ? 'dirty' : ''}" type="text" inputmode="numeric" maxlength="3" data-nh="${sid}|${f}" value="${esc(nlHadir(key, sid, f))}" ${bolehH ? '' : 'disabled'} aria-label="${f}"></td>`; };
  body.innerHTML = `<div class="nl-wrap"><table class="nl-grid"><thead><tr><th class="nl-n">Nama Siswa</th>${mapel.map(m => `<th title="${esc(m.nama)}">${esc(m.nama)}${bolehM.has(m.id) ? '' : ' <span aria-hidden="true">🔒</span>'}</th>`).join('')}<th>Rata-rata</th><th class="nl-hd">Sakit</th><th class="nl-hd">Izin</th><th class="nl-hd">Alpa</th></tr></thead>
    <tbody>${siswa.map(s => `<tr data-sid="${s.id}"><td class="nl-n"><b>${esc(s.nama)}</b>${s.kelas !== u.kelas ? ` <span class="pill p-neu">kls ${s.kelas}</span>` : ''}<div class="hint mono">${esc(s.nis)}</div></td>${mapel.map(m => sel(s.id, m.id, bolehM.has(m.id))).join('')}<td class="nl-rata" data-rata="${s.id}">${fmtNil(nlRata(key, s.id, mapel))}</td>${hd(s.id, 'sakit')}${hd(s.id, 'izin')}${hd(s.id, 'alpa')}</tr>`).join('')}</tbody></table></div>`;
}

/* ---------- Penyuntingan ---------- */
function nlUbah(el) {
  const { key } = nlAktif(), u = ui('nilai', nlDef()), isN = el.dataset.nl !== undefined, [sid, f] = (isN ? el.dataset.nl : el.dataset.nh).split('|');
  let v = el.value.replace(',', '.').replace(isN ? /[^0-9.]/g : /[^0-9]/g, ''); if (el.value !== v) el.value = v;
  const E = S.nilaiEdit[key] = S.nilaiEdit[key] || {}, r = E[sid] = E[sid] || { n: {}, h: {} }, bag = isN ? r.n : r.h;
  const c = S.nilai[key], sudah = c && c.rows[sid]; let asli = '';
  if (isN) { const x = sudah && sudah.nilai.find(n => n.id === f); asli = x ? String(x.v) : ''; } else asli = sudah && sudah[f] !== '' && sudah[f] != null ? String(sudah[f]) : '';
  if (nlSama(v, asli)) delete bag[f]; else bag[f] = v;
  if (!Object.keys(r.n).length && !Object.keys(r.h).length) delete E[sid]; if (!Object.keys(E).length) delete S.nilaiEdit[key];
  const a = nlAngka(v); el.classList.toggle('dirty', f in bag); el.classList.toggle('bad', isN && (isNaN(a) || (a !== null && (a < 0 || a > 100))));
  const cell = $(`[data-rata="${sid}"]`); if (cell) cell.textContent = fmtNil(nlRata(key, sid, nlMapel(u.kelas)));
  nlPerbaruiBadge();
}
async function nlSimpan() {
  const { u, key } = nlAktif(), E = S.nilaiEdit[key];
  if (!E || !Object.keys(E).length) { toast('Tidak ada perubahan untuk disimpan.'); return; }
  const rows = []; let salah = null;
  Object.keys(E).forEach(sid => {
    const o = { siswaId: sid, nilai: {} };
    Object.keys(E[sid].n).forEach(mid => { const a = nlAngka(E[sid].n[mid]); if (isNaN(a) || (a !== null && (a < 0 || a > 100))) salah = salah || $(`[data-nl="${sid}|${mid}"]`); o.nilai[mid] = a; });
    Object.keys(E[sid].h).forEach(f => { const t = E[sid].h[f]; o[f] = t === '' ? '' : +t; });
    rows.push(o);
  });
  if (salah) { toast('Ada nilai yang tidak valid. Nilai harus berupa angka 0–100.', 'er'); salah.focus(); return; }
  const cadangan = JSON.parse(JSON.stringify(E)), c = S.nilai[key], mapel = nlMapel(u.kelas);
  rows.forEach(o => {   // pembaruan lokal seketika (optimistik)
    const lama = c.rows[o.siswaId] || { siswaId: o.siswaId, kelas: u.kelas, semester: u.semester, tahunAjaran: '', nilai: [], sakit: '', izin: '', alpa: '' }, peta = {};
    lama.nilai.forEach(x => { peta[x.id] = x; });
    Object.keys(o.nilai).forEach(mid => { if (o.nilai[mid] === null) delete peta[mid]; else peta[mid] = { id: mid, nm: (mapel.find(m => m.id === mid) || {}).nama || '', v: o.nilai[mid] }; });
    c.rows[o.siswaId] = Object.assign({}, lama, { nilai: Object.keys(peta).map(k => peta[k]) }, ['sakit', 'izin', 'alpa'].reduce((a, f) => { if (f in o) a[f] = o[f]; return a; }, {}));
  });
  delete S.nilaiEdit[key]; nlGambar(); toast('Nilai disimpan.');
  enqueue(() => rpc('simpanNilaiKelas', S.tok, { kelas: u.kelas, semester: u.semester, rows }), {
    ok: r => {
      r.rows.forEach(x => { c.rows[x.siswaId] = x; });
      if (r.gagal && r.gagal.length) {
        const nm = id => (S.DB.siswa.find(s => s.id === id) || {}).nama || id; S.nilaiEdit[key] = S.nilaiEdit[key] || {};
        r.gagal.forEach(g => { if (cadangan[g.siswaId]) S.nilaiEdit[key][g.siswaId] = cadangan[g.siswaId]; });
        modal({ title: 'Sebagian nilai tidak tersimpan', body: `<ul style="margin:0;padding-left:18px">${r.gagal.slice(0, 40).map(g => `<li><b>${esc(nm(g.siswaId))}</b>: ${esc(g.pesan)}</li>`).join('')}</ul><p class="hint" style="margin-top:8px">Isian yang gagal tetap ditampilkan (kuning) agar dapat diperbaiki.</p>`, foot: '<button class="btn btn-p" data-m="x2">Mengerti</button>', onOpen: m => { m.$('[data-m=x2]').onclick = m.close; } });
      }
      S.nilaiSiswa = {}; if (S.view === 'nilai') nlGambar();
    },
    fail: () => { S.nilaiEdit[key] = Object.assign(S.nilaiEdit[key] || {}, cadangan); nlMuat(u.kelas, u.semester, true); if (S.view === 'nilai') nlGambar(); }
  });
}

/* ---------- Template, impor, ekspor ---------- */
const SIN_NILAI = { nis: ['nis', 'nipd', 'nomorinduk'], nisn: ['nisn'], nama: ['nama', 'namalengkap', 'namasiswa'], sakit: ['sakit', 's'], izin: ['izin', 'i'], alpa: ['alpa', 'alpha', 'tanpaketerangan', 'tk', 'a'] };
function nlHeaderMapel(mapel) { const lihat = {}; return mapel.map(m => { let h = m.nama; if (lihat[h]) h = `${m.nama} (${m.kode})`; lihat[h] = 1; return h; }); }
function nlBarisSheet(u, key, siswa, mapel) {
  return siswa.map(s => [s.nis, s.nisn, s.nama].concat(mapel.map(m => { const v = nlVal(key, s.id, m.id); return v === '' ? '' : Number(v); }), ['sakit', 'izin', 'alpa'].map(f => { const v = nlHadir(key, s.id, f); return v === '' ? '' : Number(v); })));
}
function nlTemplate() {
  const { u, key } = nlAktif(), mapel = nlMapel(u.kelas), siswa = nlSiswa(Object.assign({}, u, { q: '' }));
  if (!mapel.length || !siswa.length) { toast('Belum ada mata pelajaran atau siswa untuk kelas ini.', 'er'); return; }
  unduhTemplate(`Template_Nilai_Kelas_${u.kelas}_Semester_${u.semester}`, 'Nilai', ['NIS', 'NISN', 'Nama Lengkap'].concat(nlHeaderMapel(mapel), ['Sakit', 'Izin', 'Alpa']), nlBarisSheet(u, key, siswa, mapel),
    [`TEMPLATE NILAI KELAS ${u.kelas} SEMESTER ${u.semester}`, 'Isi nilai akhir (0-100, boleh desimal, contoh 85,5) pada kolom mata pelajaran. Kolom Sakit, Izin, Alpa diisi jumlah hari (bilangan bulat).', 'Jangan mengubah judul kolom NIS dan nama mata pelajaran. Siswa dicocokkan lewat NIS, lalu NISN, lalu nama.', 'Sel kosong tidak mengubah data. Anda hanya dapat mengisi mata pelajaran yang menjadi hak Anda; kolom lain diabaikan.', 'Setelah impor, periksa grid lalu klik Simpan.']);
}
function nlTerapkanImpor(tabel) {
  const { u, key } = nlAktif(), c = S.nilai[key]; if (!c) throw new Error('Data nilai belum selesai dimuat. Coba lagi sesaat lagi.');
  const mapel = nlMapel(u.kelas), siswa = nlSiswa(Object.assign({}, u, { q: '' }));
  const p = petaKolom(tabel, SIN_NILAI, ['nis']) || petaKolom(tabel, SIN_NILAI, ['nisn']) || petaKolom(tabel, SIN_NILAI, ['nama']);
  if (!p) throw new Error('Kolom "NIS" (atau NISN / Nama) tidak ditemukan. Gunakan template yang disediakan.');
  const judul = tabel[p.baris], kolomMapel = {}, tidakDikenal = [], dipakai = new Set(Object.values(p.map));
  judul.forEach((h, j) => {
    if (dipakai.has(j) || !teks(h)) return; const k = normKey(h);
    const m = mapel.find(x => normKey(x.nama) === k || normKey(x.kode) === k); if (m) kolomMapel[j] = m; else if (!/^(no|jumlah|rata|ratarata|total)$/.test(k)) tidakDikenal.push(teks(h));
  });
  if (!Object.keys(kolomMapel).length && p.map.sakit === undefined) throw new Error('Tidak ada kolom mata pelajaran kelas ' + u.kelas + ' yang dikenali. Pastikan judul kolom sama dengan nama mata pelajaran.');
  const byNis = {}, byNisn = {}, byNama = {}; siswa.forEach(s => { byNis[s.nis] = s; byNisn[s.nisn] = s; byNama[teks(s.nama).toLowerCase()] = s; });
  const bolehM = new Set(c.hak.mapel), hasil = { siswa: 0, sel: 0, diabaikan: 0, tidakDitemukan: [], tidakValid: [], tidakDikenal };
  const ambilSel = (r, k) => p.map[k] === undefined ? '' : r[p.map[k]];
  for (let i = p.baris + 1; i < tabel.length; i++) {
    const r = tabel[i]; if (!r || r.every(x => teks(x) === '')) continue;
    const s = byNis[angkaStr(ambilSel(r, 'nis'))] || byNisn[angkaStr(ambilSel(r, 'nisn')).padStart(10, '0')] || byNama[teks(ambilSel(r, 'nama')).toLowerCase()];
    if (!s) { hasil.tidakDitemukan.push(teks(ambilSel(r, 'nama')) || angkaStr(ambilSel(r, 'nis')) || 'baris ' + (i + 1)); continue; }
    const E = S.nilaiEdit[key] = S.nilaiEdit[key] || {}, e = E[s.id] = E[s.id] || { n: {}, h: {} }; let adaIsi = false;
    Object.keys(kolomMapel).forEach(j => {
      const m = kolomMapel[j], mentah = r[j]; if (teks(mentah) === '') return;
      if (!bolehM.has(m.id)) { hasil.diabaikan++; return; }
      const a = typeof mentah === 'number' ? mentah : nlAngka(mentah);
      if (a === null || isNaN(a) || a < 0 || a > 100) { hasil.tidakValid.push(`${s.nama} - ${m.nama} (${teks(mentah)})`); return; }
      const asli = (nlBaris(key, s.id) || { nilai: [] }).nilai.find(x => x.id === m.id);
      if (asli && nlSama(asli.v, a)) { delete e.n[m.id]; } else e.n[m.id] = String(Math.round(a * 100) / 100);
      hasil.sel++; adaIsi = true;
    });
    ['sakit', 'izin', 'alpa'].forEach(f => {
      const mentah = ambilSel(r, f); if (teks(mentah) === '') return;
      if (!c.hak.hadir) { hasil.diabaikan++; return; }
      const a = nlAngka(mentah); if (a === null || isNaN(a) || a < 0 || a > 366 || Math.floor(a) !== a) { hasil.tidakValid.push(`${s.nama} - ${f} (${teks(mentah)})`); return; }
      const lama = nlBaris(key, s.id); if (lama && lama[f] !== '' && Number(lama[f]) === a) delete e.h[f]; else e.h[f] = String(a);
      hasil.sel++; adaIsi = true;
    });
    if (adaIsi) hasil.siswa++;
    if (!Object.keys(e.n).length && !Object.keys(e.h).length) delete E[s.id]; if (!Object.keys(E).length) delete S.nilaiEdit[key];
  }
  return hasil;
}
function nlImpor() {
  pilihFile('.xlsx,.xls,.csv,text/csv', async f => {
    const ov = overlay('Membaca berkas nilai…');
    try {
      const h = nlTerapkanImpor(await bacaTabel(f)); ov.close(); nlGambar();
      const daftar = (j, a) => a.length ? `<p class="lbl" style="margin-top:12px">${j} (${a.length})</p><p class="hint" style="margin-top:4px">${a.slice(0, 10).map(esc).join('; ')}${a.length > 10 ? '; …' : ''}</p>` : '';
      modal({
        title: 'Hasil Impor Nilai', foot: '<button class="btn btn-p" data-m="x2">Tutup</button>', onOpen: m => { m.$('[data-m=x2]').onclick = m.close; },
        body: `<div class="row wrap" style="gap:8px"><span class="pill p-ok tnum">${h.siswa} siswa terisi</span><span class="pill p-info tnum">${h.sel} nilai/kehadiran dibaca</span>${h.diabaikan ? `<span class="pill p-neu tnum">${h.diabaikan} diabaikan (di luar hak Anda)</span>` : ''}</div>
          <p class="hint" style="margin-top:8px">Data belum tersimpan. Periksa grid (sel kuning) lalu klik <b>Simpan</b>.</p>${daftar('Siswa tidak ditemukan', h.tidakDitemukan)}${daftar('Nilai tidak valid', h.tidakValid)}${daftar('Kolom tidak dikenali (diabaikan)', h.tidakDikenal)}`
      });
    } catch (e) { ov.close(); toast(e.message, 'er', 7000); }
  });
}
function nlTabel() {
  const { u, key } = nlAktif(), mapel = nlMapel(u.kelas), siswa = nlSiswa(Object.assign({}, u, { q: '' }));
  const head = ['NIS', 'Nama Lengkap'].concat(mapel.map(m => m.nama), ['Rata-rata', 'Sakit', 'Izin', 'Alpa']);
  const rows = siswa.map(s => [s.nis, s.nama].concat(mapel.map(m => nlVal(key, s.id, m.id) === '' ? '-' : nlVal(key, s.id, m.id).replace('.', ',')), [fmtNil(nlRata(key, s.id, mapel))], ['sakit', 'izin', 'alpa'].map(f => nlHadir(key, s.id, f) || '-')));
  return { u, head, rows };
}
function nlXls() { const t = nlTabel(); if (!t.rows.length) { toast('Tidak ada data untuk diunduh.', 'er'); return; } ekspor(`Rekap_Nilai_Kelas_${t.u.kelas}_Semester_${t.u.semester}`, t.head, t.rows); }
function nlPdf() {
  const t = nlTabel(); if (!t.rows.length) { toast('Tidak ada data untuk diunduh.', 'er'); return; }
  const rata = {}; t.head.forEach((_, i) => { if (i >= 2) rata[i] = 'center'; });
  pdfDaftar({ judul: `Rekap Nilai Kelas ${t.u.kelas} Semester ${t.u.semester}`, sub: [`Tahun Ajaran ${S.DB.settings.tahunAjaran}`], head: t.head, rows: t.rows, align: rata, nama: `Rekap_Nilai_Kelas_${t.u.kelas}_Semester_${t.u.semester}` });
}

/* ---------- Ringkasan nilai pada halaman detail siswa/alumni ---------- */
async function nlRowsSiswa(rec, jenis, paksa) {
  const k = jenis + ':' + rec.id, c = S.nilaiSiswa[k]; if (c && !paksa && Date.now() - c.ts < 60000) return c.rows;
  const r = await rpc('ambilNilaiSiswa', S.tok, { id: rec.id, jenis }); S.nilaiSiswa[k] = { rows: r.rows, ts: Date.now() }; return r.rows;
}
const kelasAkhir = (rec, jenis) => (jenis === 'alumni' || rec.status === 'lulus') ? 6 : rec.kelas;
function taKlien(rec, jenis, K) {
  const lulus = jenis === 'alumni' || rec.status === 'lulus', mulai = (lulus && rec.tahunLulus) ? (rec.tahunLulus - 1) - (6 - K) : parseInt(S.DB.settings.tahunAjaran) - ((lulus ? 6 : rec.kelas) - K);
  return mulai + '/' + (mulai + 1);
}
const rataBaris = r => { const v = (r && r.nilai || []).map(x => x.v); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
async function isiRingkasNilai(rec, jenis) {
  const el = $('#nl-ringkas'); if (!el) return;
  el.innerHTML = '<div class="sk" style="height:120px"></div>';
  try {
    const rows = await nlRowsSiswa(rec, jenis), akhir = kelasAkhir(rec, jenis), baris = []; const e2 = $('#nl-ringkas'); if (!e2) return;
    for (let K = 1; K <= akhir; K++) for (let s = 1; s <= 2; s++) {
      const r = rows.find(x => x.kelas === K && x.semester === s), ada = r && (r.nilai.length || r.sakit !== '' || r.izin !== '' || r.alpa !== '');
      baris.push(`<tr><td data-l="Semester">Kelas ${K} · Semester ${s}</td><td data-l="Tahun Ajaran" class="tnum">${esc((r && r.tahunAjaran) || taKlien(rec, jenis, K))}</td><td data-l="Rata-rata" class="mono">${r && r.nilai.length ? fmtNil(rataBaris(r)) : '-'}</td><td data-l="Sakit" class="tnum">${r && r.sakit !== '' ? r.sakit : '-'}</td><td data-l="Izin" class="tnum">${r && r.izin !== '' ? r.izin : '-'}</td><td data-l="Alpa" class="tnum">${r && r.alpa !== '' ? r.alpa : '-'}</td><td class="ac">${ada && r.nilai.length ? `<button class="btn btn-g sm" data-act="nl-lihat" data-jenis="${jenis}" data-id="${rec.id}" data-k="${K}" data-s="${s}">${ic('eye', 'ic-s')}<span>Lihat</span></button>` : ''}</td></tr>`);
    }
    e2.innerHTML = rows.length || baris.length ? `<div class="tw"><table class="tbl"><thead><tr><th>Semester</th><th>Tahun Ajaran</th><th>Rata-rata</th><th>Sakit</th><th>Izin</th><th>Alpa</th><th></th></tr></thead><tbody>${baris.join('')}</tbody></table></div>${rows.length ? '' : '<p class="hint" style="padding:8px 4px">Belum ada nilai. Isi lewat menu Nilai Semester.</p>'}` : kosong('Belum ada data semester.');
    icons();
  } catch (e) { const e2 = $('#nl-ringkas'); if (e2) e2.innerHTML = `<p class="hint">${esc(e.message)}</p>`; }
}
function nlLihat(jenis, id, K, s) {
  const rec = rekam(jenis, id), c = S.nilaiSiswa[jenis + ':' + id], r = c && c.rows.find(x => x.kelas === K && x.semester === s); if (!r) return;
  modal({
    title: `${rec.nama} · Kelas ${K} Semester ${s}`, foot: '<button class="btn btn-p" data-m="x2">Tutup</button>', onOpen: m => { m.$('[data-m=x2]').onclick = m.close; },
    body: `<p class="muted">Tahun Ajaran ${esc(r.tahunAjaran)}</p><div class="tw"><table class="tbl"><thead><tr><th>Mata Pelajaran</th><th style="text-align:center">Nilai Akhir</th></tr></thead><tbody>${r.nilai.map(x => `<tr><td class="nm">${esc(x.nm)}</td><td data-l="Nilai" class="mono" style="text-align:center">${fmtNil(x.v)}</td></tr>`).join('')}<tr><td class="nm"><b>Rata-rata</b></td><td data-l="Rata-rata" class="mono" style="text-align:center"><b>${fmtNil(rataBaris(r))}</b></td></tr></tbody></table></div>
      <p class="hint" style="margin-top:8px">Kehadiran: Sakit ${r.sakit === '' ? '-' : r.sakit} · Izin ${r.izin === '' ? '-' : r.izin} · Alpa ${r.alpa === '' ? '-' : r.alpa}</p>`
  });
}

/* ---------- Unduh Buku Induk (pilih isi: identitas & riwayat · nilai · kehadiran) ---------- */
function cetakBuku(jenis, id) {
  const r = rekam(jenis, id); if (!r) return;
  const baris = (i, j, d, on) => `<label class="doc" style="cursor:pointer;align-items:flex-start"><input type="checkbox" class="chk" id="bk_${i}" ${on ? 'checked' : ''} style="margin-top:3px"><span class="t"><b style="white-space:normal">${j}</b><span class="hint">${d}</span></span></label>`;
  const m = modal({
    title: 'Unduh Buku Induk', body: `<p class="muted" style="margin-bottom:12px">${esc(r.nama)} · NIS ${esc(r.nis)}</p><div class="col gap-s">
      ${baris('identitas', 'Data identitas dan riwayat siswa', 'Identitas, orang tua/wali, data akademik, dan riwayat kelas serta wali kelas per tahun ajaran.', true)}
      ${baris('nilai', 'Nilai akhir per semester', 'Daftar nilai akhir seluruh mata pelajaran, Kelas 1–6 Semester 1 dan 2, lengkap dengan rata-rata.', true)}
      ${baris('hadir', 'Kehadiran per semester', 'Rekap sakit, izin, dan alpa tiap semester beserta totalnya.', true)}</div>
      <p class="hint" style="margin-top:12px">Kop sekolah diatur di Pengaturan › Kop Sekolah. Pilihan yang dicentang digabung dalam satu berkas PDF.</p>`,
    foot: `<button class="btn btn-o" data-m="no">Tutup</button><button class="btn btn-p" data-m="pdf">${ic('download', 'ic-s')}<span>Unduh PDF</span></button>`
  });
  m.$('[data-m=no]').onclick = m.close;
  m.$('[data-m=pdf]').onclick = () => { const op = { identitas: m.$('#bk_identitas').checked, nilai: m.$('#bk_nilai').checked, hadir: m.$('#bk_hadir').checked }; if (!op.identitas && !op.nilai && !op.hadir) { toast('Pilih minimal satu data untuk diunduh.', 'er'); return; } m.close(); pdfBukuLengkap(jenis, id, op); };
}
const cekHal = (doc, y, perlu) => { const H = doc.internal.pageSize.getHeight(); if (y + perlu > H - 18) { doc.addPage(); return 20; } return y; };
function judulBagian(doc, y, teksJudul, c) {
  const W = doc.internal.pageSize.getWidth(); y = cekHal(doc, y, 30);
  doc.setFillColor(c.prim[0], c.prim[1], c.prim[2]); doc.rect(PDF_M, y - 4.6, W - 2 * PDF_M, 7, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(c.on[0], c.on[1], c.on[2]); doc.text(bersihPdf(teksJudul), PDF_M + 2.5, y); doc.setTextColor(20); return y + 6;
}
async function pdfBukuLengkap(jenis, id, op) {
  const r = rekam(jenis, id); if (!r) return;
  const ov = overlay('Menyiapkan PDF…');
  try {
    const { s, kopImg } = await siapPdf(), { jsPDF } = window.jspdf, M = PDF_M, alumni = jenis === 'alumni', terbatas = !alumni && hasRole('guru');
    let nilai = []; try { nilai = await nlRowsSiswa(r, jenis, true); } catch (e) { nilai = []; }
    const foto = op.identitas ? await ambilFotoData(r, jenis) : null;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' }), W = doc.internal.pageSize.getWidth(), kop = susunKop(doc, s, kopImg), c = warnaPdf(s), akhir = kelasAkhir(r, jenis);
    const baris = (a, b) => [bersihPdf(a), bersihPdf(b == null || b === '' ? '-' : b)];
    const gaya = { font: 'helvetica', fontSize: 9.5, cellPadding: 2.2, lineColor: [180, 188, 200], lineWidth: 0.15, textColor: [26, 26, 46], valign: 'middle' };
    const kolom = { 0: { fontStyle: 'bold', fillColor: [238, 243, 249], cellWidth: 48 } };
    const bagian = t => [{ content: bersihPdf(t), colSpan: 2, styles: { fillColor: c.prim, textColor: c.on, fontStyle: 'bold', halign: 'left' } }];
    kop.draw(10); let y = tulisJudul(doc, 10 + kop.h + 3, alumni ? 'Buku Induk Alumni' : 'Buku Induk Siswa', null) + 2;

    /* 1. Identitas & riwayat */
    if (op.identitas) {
      let lebarFoto = 0; const yFoto = y;
      if (foto) { try { doc.addImage(foto, fmtImg(foto), W - M - 30, y, 30, 40); doc.setDrawColor(150); doc.setLineWidth(0.25); doc.rect(W - M - 30, y, 30, 40); lebarFoto = 34; } catch (e) { lebarFoto = 0; } }
      const A = [bagian(alumni ? 'IDENTITAS ALUMNI' : 'IDENTITAS SISWA'), baris('NIS', r.nis), baris('NISN', r.nisn), baris('Nama Lengkap', r.nama), baris('Jenis Kelamin', JK[r.jk] || '-')];
      if (!terbatas) A.push(baris('Tempat, Tanggal Lahir', (r.tempatLahir ? r.tempatLahir + ', ' : '') + fmtTgl(r.tglLahir)), baris('Agama', r.agama));
      doc.autoTable({ body: A, startY: y, margin: { left: M, right: M + lebarFoto, bottom: 16 }, theme: 'grid', styles: gaya, columnStyles: kolom });
      y = Math.max(doc.lastAutoTable.finalY, foto ? yFoto + 40 : 0) + 4;
      const B = [];
      if (!terbatas) B.push(bagian('DATA ORANG TUA / WALI'), baris('Nama Orang Tua / Wali', r.namaWali), baris('Nomor HP Wali', r.hpWali), baris('Alamat', r.alamat));
      B.push(bagian('DATA AKADEMIK'));
      if (alumni) B.push(baris('Tahun Masuk', r.tahunMasuk), baris('Tahun Lulus', r.tahunLulus), baris('Nilai Ujian Sekolah', num(r.nilaiUjian).toFixed(2)), baris('Status', 'Lulus'), baris('Catatan', r.catatan));
      else { B.push(baris('Kelas', 'Kelas ' + r.kelas), baris('Tahun Masuk', r.tahunMasuk), baris('Status', (STATUS_PILL[r.status] || [])[1] || r.status)); if (r.tahunLulus) B.push(baris('Tahun Lulus', r.tahunLulus)); B.push(baris('Keterangan', r.keterangan)); }
      if (!terbatas) B.push(bagian('DOKUMEN PENDUKUNG'), baris('Dokumen terlampir', parseDok(r.dokumen).map(d => d.nama).join(', ')));
      doc.autoTable({ body: B, startY: y, margin: { left: M, right: M, top: 14, bottom: 16 }, theme: 'grid', styles: gaya, columnStyles: kolom });
      y = doc.lastAutoTable.finalY + 6;
      const rw = [];
      for (let K = 1; K <= akhir; K++) {
        const rs = nilai.filter(x => x.kelas === K), ta = (rs[0] && rs[0].tahunAjaran) || taKlien(r, jenis, K), w = S.DB.wali.find(x => x.tahunAjaran === ta && x.kelas === K);
        rw.push([bersihPdf(ta), 'Kelas ' + K, bersihPdf(w ? w.nama : '-'), rs.length ? rs.map(x => 'Smt ' + x.semester).join(', ') : '-']);
      }
      y = judulBagian(doc, y, 'RIWAYAT KELAS DAN WALI KELAS', c);
      doc.autoTable({ head: [['Tahun Ajaran', 'Kelas', 'Wali Kelas', 'Semester Tercatat']], body: rw, startY: y, margin: { left: M, right: M, top: 14, bottom: 16 }, theme: 'grid', styles: Object.assign({}, gaya, { fontSize: 9 }), headStyles: { fillColor: [238, 243, 249], textColor: [26, 26, 46], fontStyle: 'bold', halign: 'center' }, columnStyles: { 0: { halign: 'center', cellWidth: 30 }, 1: { halign: 'center', cellWidth: 24 }, 3: { halign: 'center', cellWidth: 38 } } });
      y = doc.lastAutoTable.finalY + 8;
    } else {
      doc.autoTable({ body: [baris('Nama Lengkap', r.nama), baris('NIS / NISN', r.nis + ' / ' + r.nisn), baris(alumni ? 'Tahun Lulus' : 'Kelas', alumni ? r.tahunLulus : 'Kelas ' + r.kelas)], startY: y, margin: { left: M, right: M, bottom: 16 }, theme: 'grid', styles: gaya, columnStyles: kolom });
      y = doc.lastAutoTable.finalY + 8;
    }

    /* 2. Nilai akhir per semester */
    if (op.nilai) {
      y = judulBagian(doc, y, 'NILAI AKHIR PER SEMESTER', c); let ada = false;
      for (let K = 1; K <= akhir; K++) {
        const r1 = nilai.find(x => x.kelas === K && x.semester === 1), r2 = nilai.find(x => x.kelas === K && x.semester === 2);
        if (!(r1 && r1.nilai.length) && !(r2 && r2.nilai.length)) continue; ada = true;
        const urut = [], nama = {}; [r1, r2].forEach(x => (x ? x.nilai : []).forEach(n => { if (!(n.id in nama)) { nama[n.id] = n.nm; urut.push(n.id); } }));
        const v = (x, id2) => { const n = x && x.nilai.find(z => z.id === id2); return n ? fmtNil(n.v) : '-'; };
        const body = urut.map((i2, n) => [n + 1, bersihPdf(nama[i2]), v(r1, i2), v(r2, i2)]);
        body.push([{ content: 'Jumlah', colSpan: 2, styles: { fontStyle: 'bold', halign: 'right', fillColor: [238, 243, 249] } }, { content: r1 && r1.nilai.length ? fmtNil(r1.nilai.reduce((a, b) => a + b.v, 0)) : '-', styles: { fontStyle: 'bold', fillColor: [238, 243, 249] } }, { content: r2 && r2.nilai.length ? fmtNil(r2.nilai.reduce((a, b) => a + b.v, 0)) : '-', styles: { fontStyle: 'bold', fillColor: [238, 243, 249] } }],
          [{ content: 'Rata-rata', colSpan: 2, styles: { fontStyle: 'bold', halign: 'right', fillColor: [238, 243, 249] } }, { content: r1 && r1.nilai.length ? fmtNil(rataBaris(r1)) : '-', styles: { fontStyle: 'bold', fillColor: [238, 243, 249] } }, { content: r2 && r2.nilai.length ? fmtNil(rataBaris(r2)) : '-', styles: { fontStyle: 'bold', fillColor: [238, 243, 249] } }]);
        y = cekHal(doc, y, 40); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(20);
        doc.text(bersihPdf(`Kelas ${K} - Tahun Ajaran ${(r1 || r2).tahunAjaran || taKlien(r, jenis, K)}`), M, y); y += 2;
        doc.autoTable({ head: [['No', 'Mata Pelajaran', 'Semester 1', 'Semester 2']], body, startY: y, margin: { left: M, right: M, top: 14, bottom: 16 }, theme: 'grid', styles: Object.assign({}, gaya, { fontSize: 9, cellPadding: 1.8 }), headStyles: { fillColor: c.prim, textColor: c.on, fontStyle: 'bold', halign: 'center' }, columnStyles: { 0: { cellWidth: 11, halign: 'center' }, 2: { halign: 'center', cellWidth: 32 }, 3: { halign: 'center', cellWidth: 32 } } });
        y = doc.lastAutoTable.finalY + 7;
      }
      if (!ada) { doc.setFont('helvetica', 'italic'); doc.setFontSize(9); doc.setTextColor(110); doc.text('Belum ada nilai yang tercatat.', M, y); doc.setTextColor(20); y += 8; }
    }

    /* 3. Kehadiran per semester */
    if (op.hadir) {
      y = judulBagian(doc, y, 'KEHADIRAN PER SEMESTER', c); const body = []; let ts = 0, ti = 0, ta = 0;
      for (let K = 1; K <= akhir; K++) for (let sm = 1; sm <= 2; sm++) {
        const x = nilai.find(z => z.kelas === K && z.semester === sm); if (!x || (x.sakit === '' && x.izin === '' && x.alpa === '')) continue;
        const a = +x.sakit || 0, b = +x.izin || 0, d = +x.alpa || 0; ts += a; ti += b; ta += d;
        body.push([`Kelas ${K}`, sm, bersihPdf(x.tahunAjaran), x.sakit === '' ? '-' : x.sakit, x.izin === '' ? '-' : x.izin, x.alpa === '' ? '-' : x.alpa, a + b + d]);
      }
      if (body.length) {
        const jum = { fontStyle: 'bold', fillColor: [238, 243, 249], halign: 'center' };
        body.push([{ content: 'Total', colSpan: 3, styles: Object.assign({}, jum, { halign: 'right' }) }, { content: ts, styles: jum }, { content: ti, styles: jum }, { content: ta, styles: jum }, { content: ts + ti + ta, styles: jum }]);
        doc.autoTable({ head: [['Kelas', 'Semester', 'Tahun Ajaran', 'Sakit', 'Izin', 'Alpa', 'Jumlah (hari)']], body, startY: y, margin: { left: M, right: M, top: 14, bottom: 16 }, theme: 'grid', styles: Object.assign({}, gaya, { fontSize: 9, cellPadding: 1.8, halign: 'center' }), headStyles: { fillColor: c.prim, textColor: c.on, fontStyle: 'bold', halign: 'center' } });
        y = doc.lastAutoTable.finalY + 8;
      } else { doc.setFont('helvetica', 'italic'); doc.setFontSize(9); doc.setTextColor(110); doc.text('Belum ada data kehadiran yang tercatat.', M, y); doc.setTextColor(20); y += 8; }
    }

    /* Tanda tangan */
    const wali = !alumni && r.status === 'aktif' && S.DB.wali.find(w => w.tahunAjaran === s.tahunAjaran && w.kelas === r.kelas), pg = wali && pegById(wali.pegawaiId);
    blokTtd(doc, y + 2, wali ? { jabatan: 'Wali Kelas ' + r.kelas, nama: wali.nama, nip: pg && pg.jenis === 'guru' ? pg.nip : '' } : null, { jabatan: 'Kepala Sekolah', nama: s.kepalaSekolah, nip: s.nipKepsek }, s);
    footerPdf(doc, s);
    const sufiks = (op.identitas && op.nilai && op.hadir) ? '' : [op.identitas ? '_Identitas' : '', op.nilai ? '_Nilai' : '', op.hadir ? '_Kehadiran' : ''].join('');
    simpanPdf(doc, 'Buku_Induk_' + String(r.nama).replace(/\s+/g, '_') + sufiks); toast('PDF berhasil dibuat.');
  } catch (e) { toast(e.message || 'Gagal membuat PDF.', 'er', 7000); } finally { ov.close(); }
}

/* ---------- Event ---------- */
function pasangNilai() {
  document.addEventListener('input', e => {
    const el = e.target; if (!el.dataset) return;
    if (el.dataset.nl !== undefined || el.dataset.nh !== undefined) nlUbah(el);
    else if (el.dataset.nlF === 'q') { ui('nilai', nlDef()).q = el.value; clearTimeout(nlTimer); nlTimer = setTimeout(nlGambar, 180); }
  });
  document.addEventListener('change', e => {
    const el = e.target; if (!el.dataset || !el.dataset.nlF || el.dataset.nlF === 'q') return;
    const u = ui('nilai', nlDef()); u[el.dataset.nlF] = el.dataset.nlF === 'kelas' ? +el.value : el.value;
    if (el.dataset.nlF === 'kelas') { VIEWS.nilai.render($('#v-nilai')); } else { nlGambar(); }
  });
  Object.assign(ACT, {
    'nl-sem'(el) { ui('nilai', nlDef()).semester = +el.dataset.val; VIEWS.nilai.render($('#v-nilai')); icons(); },
    'nl-simpan'() { nlSimpan(); }, 'nl-template'() { nlTemplate(); }, 'nl-impor'() { nlImpor(); }, 'nl-xls'() { nlXls(); }, 'nl-pdf'() { nlPdf(); },
    'nl-lihat'(el) { nlLihat(el.dataset.jenis, el.dataset.id, +el.dataset.k, +el.dataset.s); }
  });
}
let nlTimer = null;
