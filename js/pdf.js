'use strict';
/* =====================================================================
 *  PDF RAPI (jsPDF + AutoTable, dibuat di peramban) · KOP SEKOLAH
 *  Tabel punya judul kolom di tiap halaman, nomor halaman, dan blok tanda tangan.
 * ===================================================================== */
const PDF_LIBS = ['https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js', 'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js'];
const PDF_M = 15;
async function muatPdfLib() {
  for (const u of PDF_LIBS) await muatSkrip(u);
  if (!window.jspdf) throw new Error('Pustaka PDF gagal dimuat. Periksa koneksi internet Anda.');
}
const bersihPdf = s => String(s == null ? '' : s).replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\u2026/g, '...').replace(/[^\x09\x0A\x0D\x20-\x7E\u00A0-\u00FF]/g, '');
const warnaRgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
const fmtImg = d => /^data:image\/png/i.test(d) ? 'PNG' : 'JPEG';
const warnaPdf = s => { const p = HEX.test(s.warnaUtama) ? s.warnaUtama : '#1E3A5F'; return { prim: warnaRgb(p), on: warnaTeks(p) === '#FFFFFF' ? [255, 255, 255] : [0, 32, 28] }; };

/* ---------- Gambar kop & foto (diambil dari server sekali, lalu di-cache) ---------- */
async function muatKopGambar() {
  const s = S.DB.settings, id = s.kopGambarId;
  if (!id || id === 'pending') return S.kopImg ? S.kopImg.data : null;
  if (S.kopImg && S.kopImg.id === id) return S.kopImg.data;
  try { const c = JSON.parse(LS.get('bi_kop') || 'null'); if (c && c.id === id) { S.kopImg = c; return c.data; } } catch (e) { /* abaikan */ }
  try { const r = await rpc('ambilKop', S.tok); if (r && r.data) { S.kopImg = r; LS.set('bi_kop', JSON.stringify(r)); return r.data; } } catch (e) { /* abaikan */ }
  return null;
}
async function ambilFotoData(rec, jenis) {
  if (!rec.fotoUrl) return null;
  if (String(rec.fotoUrl).indexOf('data:') === 0) return rec.fotoUrl;
  S.fotoCache = S.fotoCache || {}; const k = fileId(rec.fotoUrl); if (k in S.fotoCache) return S.fotoCache[k];
  try { const d = await rpc('ambilFoto', S.tok, { jenis, id: rec.id }); S.fotoCache[k] = d; return d; } catch (e) { return null; }
}
async function siapPdf(opsi) {
  await muatPdfLib();
  const s = (opsi && opsi.s) || S.DB.settings;
  const kopImg = opsi && 'kopImg' in opsi ? opsi.kopImg : (s.kopMode === 'gambar' ? await muatKopGambar() : null);
  return { s, kopImg };
}

/* ---------- Kop ---------- */
function barisKop(s) {
  const a = [];
  if (s.kopBaris1) a.push({ t: s.kopBaris1.toUpperCase(), size: 11, b: 1 });
  if (s.kopBaris2) a.push({ t: s.kopBaris2.toUpperCase(), size: 12, b: 1 });
  a.push({ t: (s.namaSekolah || s.namaApp || '').toUpperCase(), size: 15, b: 1 });
  if (s.alamatSekolah) a.push({ t: s.alamatSekolah, size: 9, b: 0 });
  if (s.kopKontak) a.push({ t: s.kopKontak, size: 9, b: 0 });
  return a;
}
/** Hitung tata letak kop; mengembalikan {h, draw(y0)}. */
function susunKop(doc, s, kopImg) {
  const W = doc.internal.pageSize.getWidth(), M = PDF_M, L = W - 2 * M;
  const garis = y => { doc.setDrawColor(0); doc.setLineWidth(0.9); doc.line(M, y, W - M, y); doc.setLineWidth(0.25); doc.line(M, y + 1.3, W - M, y + 1.3); };
  if (s.kopMode === 'gambar' && kopImg) {
    const p = doc.getImageProperties(kopImg); let w = L, h = w * p.height / p.width;
    if (h > 42) { h = 42; w = h * p.width / p.height; }
    return { h: h + 4, draw(y0) { doc.addImage(kopImg, fmtImg(kopImg), M + (L - w) / 2, y0, w, h); } };   // gambar kop sudah punya desain sendiri: tanpa garis tambahan
  }
  const logo = s.logoData, lebarTeks = L - 2 * 27, items = []; let y = 0;
  barisKop(s).forEach(b => {
    doc.setFont('helvetica', b.b ? 'bold' : 'normal'); doc.setFontSize(b.size);
    doc.splitTextToSize(bersihPdf(b.t), lebarTeks).forEach(l => { y += b.size * 0.3528 * 1.2; items.push({ t: l, y, size: b.size, b: b.b }); });
    y += 0.6;
  });
  const hBlok = Math.max(y, logo ? 24 : 0), geser = (hBlok - y) / 2;
  return {
    h: hBlok + 5,
    draw(y0) {
      if (logo) { try { doc.addImage(logo, fmtImg(logo), M, y0 + (hBlok - 22) / 2, 22, 22); } catch (e) { /* logo rusak: lewati */ } }
      doc.setTextColor(0);
      items.forEach(it => { doc.setFont('helvetica', it.b ? 'bold' : 'normal'); doc.setFontSize(it.size); doc.text(it.t, W / 2, y0 + geser + it.y, { align: 'center' }); });
      garis(y0 + hBlok + 2);
    }
  };
}
function tulisJudul(doc, y, judul, sub) {
  const W = doc.internal.pageSize.getWidth(); doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(20);
  const t = bersihPdf(String(judul).toUpperCase()); doc.text(t, W / 2, y, { align: 'center' });
  const tw = doc.getTextWidth(t); doc.setLineWidth(0.3); doc.setDrawColor(20); doc.line(W / 2 - tw / 2, y + 1.2, W / 2 + tw / 2, y + 1.2); y += 6;
  if (sub) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(80); (Array.isArray(sub) ? sub : [sub]).filter(Boolean).forEach(l => { doc.text(bersihPdf(l), W / 2, y, { align: 'center' }); y += 4.5; }); }
  doc.setTextColor(20); return y + 2;
}
function footerPdf(doc, s) {
  const n = doc.getNumberOfPages(), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(120); doc.setDrawColor(200); doc.setLineWidth(0.2);
    doc.line(PDF_M, H - 12, W - PDF_M, H - 12);
    doc.text(bersihPdf(`${s.namaApp || ''} - Dicetak ${tglCetak()} oleh ${S.me ? S.me.nama : ''}`), PDF_M, H - 8);
    doc.text(`Halaman ${i} dari ${n}`, W - PDF_M, H - 8, { align: 'right' });
  }
}
function blokTtd(doc, y, kiri, kanan, s) {
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  if (y + 40 > H - 16) { doc.addPage(); y = 22; }
  const tgl = (s.kotaTtd ? s.kotaTtd + ', ' : '') + tglCetak();
  const kolom = (x, jabatan, nama, nip, bertanggal) => {
    let yy = y; doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(20);
    if (bertanggal) doc.text(bersihPdf(tgl), x, yy, { align: 'center' });
    yy += 5; doc.text(bersihPdf(jabatan + ','), x, yy, { align: 'center' }); yy += 24;
    doc.setFont('helvetica', 'bold'); const n = bersihPdf(nama || '................................'); doc.text(n, x, yy, { align: 'center' });
    const w = doc.getTextWidth(n); doc.setLineWidth(0.25); doc.line(x - w / 2, yy + 0.8, x + w / 2, yy + 0.8);
    doc.setFont('helvetica', 'normal'); if (nip) doc.text('NIP. ' + bersihPdf(nip), x, yy + 5, { align: 'center' });
  };
  if (kiri) kolom(PDF_M + 42, kiri.jabatan, kiri.nama, kiri.nip, false);
  if (kanan) kolom(W - PDF_M - 42, kanan.jabatan, kanan.nama, kanan.nip, true);
  return y + 40;
}
function simpanPdf(doc, nama) {
  const url = URL.createObjectURL(doc.output('blob')), a = document.createElement('a');
  a.href = url; a.download = String(nama).replace(/[^\w\-]+/g, '_') + '.pdf'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ---------- PDF tabel daftar/laporan ---------- */
async function pdfDaftar({ judul, sub, head, rows, nama, align = {}, ttd = true, opsi }) {
  const ov = overlay('Menyiapkan PDF…');
  try {
    const { s, kopImg } = await siapPdf(opsi), { jsPDF } = window.jspdf, M = PDF_M;
    const doc = new jsPDF({ orientation: head.length > 7 ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
    const W = doc.internal.pageSize.getWidth(), kop = susunKop(doc, s, kopImg), c = warnaPdf(s), ulang = s.kopSemuaHalaman === '1';
    kop.draw(10); let y = tulisJudul(doc, 10 + kop.h + 3, judul, (sub || []).concat([`Jumlah data: ${rows.length}`]));
    const gayaKolom = { 0: { cellWidth: 11, halign: 'center' } }; head.forEach((_, i) => { if (align[i]) gayaKolom[i + 1] = { halign: align[i] }; });
    doc.autoTable({
      head: [['No'].concat(head).map(bersihPdf)], body: rows.length ? rows.map((r, i) => [i + 1].concat(r).map(bersihPdf)) : [[{ content: 'Tidak ada data.', colSpan: head.length + 1, styles: { halign: 'center', textColor: [120, 120, 120] } }]],
      startY: y, margin: { left: M, right: M, top: ulang ? 10 + kop.h + 4 : 14, bottom: 16 }, theme: 'grid', showHead: 'everyPage',
      styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 1.8, lineColor: [180, 188, 200], lineWidth: 0.15, textColor: [26, 26, 46], overflow: 'linebreak', valign: 'middle' },
      headStyles: { fillColor: c.prim, textColor: c.on, fontStyle: 'bold', halign: 'center' }, alternateRowStyles: { fillColor: [245, 247, 250] }, columnStyles: gayaKolom,
      didDrawPage: d => { if (ulang && d.pageNumber > 1) kop.draw(10); }
    });
    y = doc.lastAutoTable.finalY + 8;
    if (ttd && s.ttdLaporan !== '0') blokTtd(doc, y, null, { jabatan: 'Kepala Sekolah', nama: s.kepalaSekolah, nip: s.nipKepsek }, s);
    footerPdf(doc, s); simpanPdf(doc, nama); toast('PDF berhasil dibuat.');
  } catch (e) { toast(e.message || 'Gagal membuat PDF.', 'er', 7000); } finally { ov.close(); }
}

/* ---------- PDF Buku Induk (siswa/alumni) ---------- */

/* ---------- Pratinjau layar (HTML) buku induk & kop ---------- */
function kopHTML(sIn, img) {
  const s = sIn || S.DB.settings;
  const garis = '<hr style="border:0;border-top:4px double #000;margin:6px 0 12px">';
  if (s.kopMode === 'gambar' && img) return `<div style="text-align:center"><img src="${img}" alt="Kop sekolah" style="max-width:100%;max-height:140px"></div>${garis}`;
  const l = barisKop(s).map(b => `<div style="font-size:${Math.round(b.size * 0.95)}px;font-weight:${b.b ? 700 : 400};line-height:1.3">${esc(b.t)}</div>`).join('');
  return `<table style="width:100%;border:0"><tr><td style="width:70px;border:0;vertical-align:middle"><img src="${esc(s.logoData)}" width="60" height="60" alt=""></td><td style="text-align:center;border:0;vertical-align:middle">${l}</td><td style="width:70px;border:0"></td></tr></table>${garis}`;
}

/* ---------- Tombol PDF/Excel pada daftar ---------- */
function infoDaftar(v) {
  const L = (S.lastList || {})[v] || [], ta = S.DB.settings.tahunAjaran, u = S.ui[v] || {}, f = [];
  const status = x => (STATUS_PILL[x] || [])[1] || x || '';
  if (v === 'siswa') {
    if (u.status) f.push('Status: ' + status(u.status)); if (u.jk) f.push('Jenis kelamin: ' + JK[u.jk]); if (u.tahun) f.push('Tahun masuk: ' + u.tahun); if (u.q) f.push('Pencarian: "' + u.q + '"');
    return { judul: 'Daftar Siswa Kelas ' + u.kelas, sub: [`Tahun Ajaran ${ta}`, f.join('  |  ')], head: ['NIS', 'NISN', 'Nama Lengkap', 'JK', 'Tahun Masuk', 'Status'], rows: L.map(s => [s.nis, s.nisn, s.nama, s.jk, s.tahunMasuk, status(s.status)]), align: { 3: 'center', 4: 'center', 5: 'center' }, nama: 'Daftar_Siswa_Kelas_' + u.kelas };
  }
  if (v === 'pegawai') {
    if (u.jenis) f.push('Jenis: ' + (u.jenis === 'guru' ? 'Guru' : 'Tendik')); if (u.status) f.push('Status: ' + u.status); if (u.q) f.push('Pencarian: "' + u.q + '"');
    return { judul: 'Daftar Guru dan Tenaga Kependidikan', sub: [f.join('  |  ')], head: ['ID / NIP', 'Nama Lengkap', 'Jenis', 'Jabatan', 'Status Kepegawaian', 'Nomor HP'], rows: L.map(p => [p.nip, p.nama, p.jenis === 'guru' ? 'Guru' : 'Tendik', p.jabatan, p.statusKepegawaian, p.hp]), align: { 2: 'center' }, nama: 'Daftar_Guru_Tendik' };
  }
  if (v === 'mapel') {
    return { judul: 'Daftar Mata Pelajaran Kelas ' + u.kelas, sub: [`Tahun Ajaran ${ta}`], head: ['Kode', 'Mata Pelajaran', 'Kelas', 'Guru Pengampu'], rows: L.map(m => [m.kode, m.nama, 'Kelas ' + m.kelas, guruList(m.guru).join(', ')]), align: { 2: 'center' }, nama: 'Daftar_Mapel_Kelas_' + u.kelas };
  }
  if (u.tahun) f.push('Tahun lulus: ' + u.tahun); if (u.q) f.push('Pencarian: "' + u.q + '"');
  return { judul: 'Daftar Alumni', sub: [f.join('  |  ')], head: ['NIS', 'NISN', 'Nama Lengkap', 'Tahun Masuk', 'Tahun Lulus', 'Nilai Ujian'], rows: L.map(a => [a.nis, a.nisn, a.nama, a.tahunMasuk, a.tahunLulus, num(a.nilaiUjian).toFixed(2)]), align: { 3: 'center', 4: 'center', 5: 'center' }, nama: 'Daftar_Alumni' };
}
const btnDaftar = v => `<button class="btn btn-o" data-act="daftar-xls" data-v="${v}">${ic('file-spreadsheet', 'ic-s')}<span>Excel</span></button><button class="btn btn-o" data-act="daftar-pdf" data-v="${v}">${ic('file-text', 'ic-s')}<span>PDF</span></button>`;
function daftarPdf(v) { const d = infoDaftar(v); pdfDaftar(d); }
function daftarXls(v) { const d = infoDaftar(v); ekspor(d.nama + '_' + new Date().toISOString().slice(0, 10), d.head, d.rows); }
function laporanPdf() {
  const d = lapData(), u = ui('laporan', LAP_DEF()), f = [];
  if (u.kelas) f.push('Kelas ' + u.kelas); if (u.status) f.push('Status: ' + u.status); if (u.jenis) f.push('Jenis: ' + u.jenis); if (u.tahun) f.push('Tahun lulus: ' + u.tahun); if (u.q) f.push('Pencarian: "' + u.q + '"');
  const rataTengah = {}; d.head.forEach((h, i) => { if (/^(JK|Kelas|Tahun|Jenis)/.test(h)) rataTengah[i] = 'center'; });
  pdfDaftar({ judul: d.judul, sub: [`Tahun Ajaran ${S.DB.settings.tahunAjaran}`, f.join('  |  ')], head: d.head, rows: d.rows, align: rataTengah, nama: d.judul.replace(/\s+/g, '_') + '_' + new Date().toISOString().slice(0, 10) });
}

/* ---------- Menu Pengaturan › Kop Sekolah ---------- */
const KOP_DEFS = [
  { k: 'kopBaris1', l: 'Baris 1 (instansi)', max: 150, inputmode: 'text', ph: 'PEMERINTAH KABUPATEN KENDAL' },
  { k: 'kopBaris2', l: 'Baris 2 (dinas)', max: 150, inputmode: 'text', ph: 'DINAS PENDIDIKAN DAN KEBUDAYAAN' },
  { k: 'kopKontak', l: 'Kontak (telepon, email, NPSN)', max: 150, full: 1, inputmode: 'text', ph: 'Telp. (0294) 000000 | Email: sdn1tejorejo@gmail.com | NPSN 20300000' },
  { k: 'kotaTtd', l: 'Kota untuk tanda tangan', max: 60, inputmode: 'text', ph: 'Kendal', hint: 'Tampil sebelum tanggal, contoh: "Kendal, 19 Desember 2026".' }
];
function htmlKopTab(s) {
  const gambar = s.kopMode === 'gambar';
  return `<form class="col gap-xl" id="frmKop" novalidate>
    <section class="card col gap-l"><h2 class="h-sm">Kop Sekolah</h2><p class="muted">Kop tampil di bagian atas semua unduhan PDF: laporan, daftar, dan buku induk. Nama sekolah, alamat, logo, serta nama Kepala Sekolah diatur di tab <a data-act="set-tab" data-val="identitas" role="link" tabindex="0" style="color:var(--link);font-weight:600;cursor:pointer">Identitas Aplikasi</a>.</p>
      <div class="radio-row" role="radiogroup" aria-label="Jenis kop"><label><input type="radio" name="kopMode" value="teks" ${gambar ? '' : 'checked'}>Kop otomatis (logo + teks)</label><label><input type="radio" name="kopMode" value="gambar" ${gambar ? 'checked' : ''}>Kop dari gambar sendiri</label></div>
      <div id="kopTeks" class="form-grid" ${gambar ? 'hidden' : ''}>${formHTML(KOP_DEFS, s, 'k_')}</div>
      <div id="kopGambar" class="col gap-l" ${gambar ? '' : 'hidden'}>
        <div class="row wrap"><button type="button" class="btn btn-o" data-act="kop-pilih">${ic('upload', 'ic-s')}<span>Unggah Gambar Kop</span></button><button type="button" class="btn btn-o" data-act="kop-hapus" style="color:var(--danger)">${ic('trash-2', 'ic-s')}<span>Hapus Gambar</span></button><span class="muted" id="kopStatus"></span></div>
        <span class="hint">PNG atau JPG, maksimal 3 MB (otomatis dikecilkan). Disarankan lebar sekitar 2000 px dengan perbandingan lebar : tinggi sekitar 6 : 1, sudah termasuk logo, nama, dan alamat sekolah.</span></div>
      <div class="col" style="gap:4px"><label class="row" style="min-height:44px;cursor:pointer"><input type="checkbox" class="chk" id="kop_semua" ${s.kopSemuaHalaman === '1' ? 'checked' : ''}><span>Ulangi kop di setiap halaman (bukan hanya halaman pertama)</span></label>
        <label class="row" style="min-height:44px;cursor:pointer"><input type="checkbox" class="chk" id="kop_ttd" ${s.ttdLaporan !== '0' ? 'checked' : ''}><span>Tampilkan tanda tangan Kepala Sekolah di akhir laporan</span></label></div>
    </section>
    <section class="card col gap-l"><h2 class="h-sm">Pratinjau Kop</h2><div class="paper" id="kopPrev"></div></section>
    <div class="row between wrap"><button type="button" class="btn btn-o" data-act="kop-contoh">${ic('file-text', 'ic-s')}<span>Unduh Contoh PDF</span></button><div class="acts"><button type="button" class="btn btn-o" data-act="set-batal">Batal</button><button type="submit" class="btn btn-p">${ic('check', 'ic-s')}<span>Simpan</span></button></div></div></form>`;
}
function kopDraft(root) {
  const o = bacaForm(root, KOP_DEFS, 'k_').out, m = root.querySelector('input[name=kopMode]:checked');
  const c1 = $('#kop_semua', root), c2 = $('#kop_ttd', root);
  return Object.assign({}, S.DB.settings, o, { kopMode: m ? m.value : 'teks', kopSemuaHalaman: c1 && c1.checked ? '1' : '0', ttdLaporan: c2 && c2.checked ? '1' : '0' });
}
const gambarKopAktif = () => S.kopPending ? S.kopPending.pratinjau : (S.kopHapus ? null : (S.kopImg ? S.kopImg.data : null));
function segarkanPratinjauKop() {
  const root = $('#v-pengaturan'); if (!root || !$('#kopPrev', root)) return;
  const d = kopDraft(root), img = gambarKopAktif();
  $('#kopTeks', root).hidden = d.kopMode === 'gambar'; $('#kopGambar', root).hidden = d.kopMode !== 'gambar';
  const st = $('#kopStatus', root); if (st) st.textContent = img ? 'Gambar kop terpasang.' : (S.DB.settings.kopGambarId && !S.kopHapus ? 'Memuat gambar…' : 'Belum ada gambar kop.');
  $('#kopPrev', root).innerHTML = kopHTML(d, img) + (d.kopMode === 'gambar' && !img ? '<p style="color:#b45309;font-size:12px">Belum ada gambar kop. Unggah gambar, atau pilih kop otomatis.</p>' : '') + '<p style="color:#666;font-size:11px;margin:0">Judul dan tabel laporan tampil di bawah kop.</p>';
}
async function pilihKop(file) {
  if (!/^image\/(png|jpeg)$/.test(file.type)) { toast('Gambar kop harus berformat PNG atau JPG.', 'er'); return; }
  if (file.size > 8 * 1024 * 1024) { toast('Ukuran gambar terlalu besar (maksimal 8 MB).', 'er'); return; }
  try {
    let d = '';
    for (const lebar of [2000, 1500, 1100]) { d = await perkecilGambar(file, lebar, 0.88); if (d.length * 0.75 < 2.6 * 1024 * 1024) break; }
    S.kopPending = { mime: 'image/jpeg', data: d.split(',')[1], pratinjau: d }; S.kopHapus = false; S.setDirty = true;
    const r = $('#v-pengaturan input[name=kopMode][value=gambar]'); if (r) r.checked = true;
    segarkanPratinjauKop(); toast('Gambar kop dipilih. Klik Simpan untuk menerapkannya.');
  } catch (e) { toast(e.message, 'er', 6000); }
}
async function simpanKop() {
  const root = $('#v-pengaturan'), d = kopDraft(root), s = S.DB.settings;
  if (d.kopMode === 'gambar' && !S.kopPending && (S.kopHapus || !s.kopGambarId)) { toast('Unggah gambar kop terlebih dahulu, atau pilih kop otomatis.', 'er', 6000); return; }
  const payload = { kopMode: d.kopMode, kopBaris1: d.kopBaris1, kopBaris2: d.kopBaris2, kopKontak: d.kopKontak, kotaTtd: d.kotaTtd, kopSemuaHalaman: d.kopSemuaHalaman, ttdLaporan: d.ttdLaporan };
  const lp = S.kopPending, hapus = S.kopHapus; S.kopPending = null; S.kopHapus = false;     // ambil SEBELUM sentuh()
  Object.assign(s, payload);
  if (lp) { s.kopGambarId = 'pending'; S.kopImg = { id: 'pending', data: lp.pratinjau }; } else if (hapus) { s.kopGambarId = ''; S.kopImg = null; LS.del('bi_kop'); }
  S.setDirty = false; sentuh();
  enqueue(() => rpc('simpanPengaturan', S.tok, payload));
  if (lp) enqueue(() => rpc('unggahKop', S.tok, { mime: lp.mime, data: lp.data }), { ok: r => { s.kopGambarId = r.kopGambarId; S.kopImg = { id: r.kopGambarId, data: lp.pratinjau }; LS.set('bi_kop', JSON.stringify(S.kopImg)); toast('Gambar kop berhasil disimpan.'); } });
  else if (hapus) enqueue(() => rpc('hapusKop', S.tok));
  toast(lp ? 'Kop disimpan. Sedang mengunggah gambar…' : 'Pengaturan kop sekolah disimpan.');
}
async function contohKop() {
  const root = $('#v-pengaturan'), d = kopDraft(root), img = d.kopMode === 'gambar' ? (S.kopPending ? S.kopPending.pratinjau : (S.kopHapus ? null : await muatKopGambar())) : null;
  const nama = ['Ahmad Fauzi', 'Siti Aminah', 'Budi Santoso', 'Dewi Lestari', 'Rizky Pratama', 'Nadia Putri'];
  const rows = Array.from({ length: 28 }, (_, i) => ['20260' + String(i + 1).padStart(2, '0'), '01' + String(10000000 + i * 7919), nama[i % 6] + ' ' + (i + 1), i % 2 ? 'P' : 'L', 'Kelas ' + (1 + i % 6), 'Aktif']);
  pdfDaftar({ judul: 'Contoh Laporan Data Siswa', sub: ['Pratinjau kop sekolah', 'Data pada tabel ini hanya contoh'], head: ['NIS', 'NISN', 'Nama Lengkap', 'JK', 'Kelas', 'Status'], rows, align: { 3: 'center', 4: 'center', 5: 'center' }, nama: 'Contoh_Kop_Sekolah', opsi: { s: d, kopImg: img } });
}
