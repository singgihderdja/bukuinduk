'use strict';
/* =====================================================================
 *  TAMPILAN: Guru & Tendik · Mata Pelajaran · Wali Kelas · Kelulusan · Alumni
 * ===================================================================== */

/* ---------- Guru & Tendik ---------- */
const STATUS_PEG = [['PNS', 'PNS'], ['PPPK', 'PPPK'], ['Honorer', 'Honorer']];
const pillJenis = j => j === 'guru' ? '<span class="pill p-info">Guru</span>' : '<span class="pill p-neu">Tendik</span>';
const PEG_DEF = () => ({ q: '', jenis: '', status: '', sort: 'nama', dir: 1, page: 1 });
VIEWS.pegawai = {
  title: 'Guru & Tendik',
  render(root) {
    const u = ui('pegawai', PEG_DEF());
    root.innerHTML = `
      <div class="toolbar"><div class="row"><h2 class="h-sm">Daftar Pegawai</h2><span class="pill p-neu tnum" id="pg-n"></span></div>
        <div class="acts">${btnDaftar('pegawai')}${isAdmin() ? `<button class="btn btn-p" data-act="pegawai-baru">${ic('plus', 'ic-s')}<span>Tambah Pegawai</span></button>` : ''}</div></div>
      <section class="card flat filters" aria-label="Filter Pegawai">
        <div class="srch">${ic('search')}<input class="in" type="search" placeholder="Cari nama, ID, atau jabatan..." aria-label="Cari pegawai" data-f="q" data-v="pegawai" value="${esc(u.q)}"></div>
        <select class="sel" aria-label="Filter Jenis" data-f="jenis" data-v="pegawai"><option value="">Semua Jenis</option><option value="guru" ${u.jenis === 'guru' ? 'selected' : ''}>Guru</option><option value="tendik" ${u.jenis === 'tendik' ? 'selected' : ''}>Tendik</option></select>
        <select class="sel" aria-label="Filter Status Kepegawaian" data-f="status" data-v="pegawai"><option value="">Semua Status Kepegawaian</option>${STATUS_PEG.map(s => `<option ${u.status === s[0] ? 'selected' : ''}>${s[0]}</option>`).join('')}</select>
        <button class="btn btn-o" data-act="reset" data-v="pegawai">Reset</button></section>
      <section class="card pad0" id="pg-body" aria-live="polite"></section>`;
    this.refresh(root);
  },
  refresh(root) {
    const u = ui('pegawai', PEG_DEF()), q = u.q.trim().toLowerCase();
    let a = S.DB.pegawai.filter(p => (!u.jenis || p.jenis === u.jenis) && (!u.status || p.statusKepegawaian === u.status) && (!q || (p.nama || '').toLowerCase().includes(q) || String(p.nip).toLowerCase().includes(q) || (p.jabatan || '').toLowerCase().includes(q)));
    a = sortBy(a, u.sort, u.dir); S.lastList = Object.assign(S.lastList || {}, { pegawai: a }); u.page = Math.min(u.page, Math.max(1, Math.ceil(a.length / PER)));
    const n = $('#pg-n', root); if (n) n.textContent = a.length + ' Pegawai';
    const adm = isAdmin();
    $('#pg-body', root).innerHTML = a.length ? `<div class="tw"><table class="tbl"><thead><tr>${thSort('pegawai', 'nip', 'ID / NIP', u)}${thSort('pegawai', 'nama', 'Nama Lengkap', u)}${thSort('pegawai', 'jenis', 'Jenis', u)}${thSort('pegawai', 'jabatan', 'Jabatan', u)}${thSort('pegawai', 'statusKepegawaian', 'Status Kepegawaian', u)}<th>Nomor HP</th>${adm ? '<th style="text-align:right">Aksi</th>' : ''}</tr></thead><tbody>${a.slice((u.page - 1) * PER, u.page * PER).map(p => `
      <tr><td data-l="ID / NIP" class="mono">${esc(p.nip)}</td><td class="nm"><div class="td-n"><span class="ava-s">${esc(initials(p.nama))}</span><b>${esc(p.nama)}</b></div></td><td data-l="Jenis">${pillJenis(p.jenis)}</td><td data-l="Jabatan">${esc(p.jabatan)}</td><td data-l="Status">${esc(p.statusKepegawaian)}</td><td data-l="Nomor HP" class="mono">${esc(p.hp)}</td>
      ${adm ? `<td class="ac"><div class="acell"><button class="icon-btn sm" data-act="pegawai-ubah" data-id="${p.id}" aria-label="Ubah ${esc(p.nama)}">${ic('pencil', 'ic-s')}</button><button class="icon-btn sm" style="color:var(--danger)" data-act="pegawai-hapus" data-id="${p.id}" aria-label="Hapus ${esc(p.nama)}">${ic('trash-2', 'ic-s')}</button></div></td>` : ''}</tr>`).join('')}</tbody></table></div>${pagerHTML(a.length, u.page, 'pegawai')}` : kosong('Tidak ada pegawai yang cocok.');
    icons();
  }
};
function defPegawai(id) {
  return [
    { k: 'nip', l: 'NIP / ID Pegawai', req: 1, mono: 1, max: 30, inputmode: 'text', v: v => S.DB.pegawai.some(p => p.nip === v && p.id !== id) ? 'NIP / ID ' + v + ' sudah digunakan.' : '' },
    { k: 'nama', l: 'Nama Lengkap', req: 1, max: 100 },
    { k: 'jenis', l: 'Jenis Pegawai', req: 1, t: 'radio', opts: [['guru', 'Guru'], ['tendik', 'Tendik']] },
    { k: 'jabatan', l: 'Jabatan', req: 1, max: 80 },
    { k: 'statusKepegawaian', l: 'Status Kepegawaian', req: 1, t: 'select', opts: STATUS_PEG, ph: 'Pilih status kepegawaian' },
    { k: 'hp', l: 'Nomor HP', req: 1, t: 'tel', mono: 1, max: 15, ph: '08xxxxxxxxxx', v: v => /^\d{8,15}$/.test(v) ? '' : 'Nomor HP hanya boleh berisi angka (8–15 digit).' },
    { k: 'keterangan', l: 'Keterangan', t: 'textarea', full: 1, ph: 'Catatan tambahan (opsional)' }
  ];
}
VIEWS['pegawai-form'] = {
  title: p => p.id ? 'Ubah Pegawai' : 'Tambah Pegawai', detail: true, always: true, admin: true, form: true,
  render(root, p) {
    const rec = p.id ? S.DB.pegawai.find(x => x.id === p.id) : null;
    S.formDefs = defPegawai(p.id || '');
    root.innerHTML = `<nav class="crumb" aria-label="Breadcrumb"><a data-act="back" tabindex="0" role="link">Guru &amp; Tendik</a><span>/</span><span>${rec ? 'Ubah Pegawai' : 'Tambah Pegawai'}</span></nav>
      <form class="card col gap-xl" id="frmPegawai" novalidate><div class="form-grid">${formHTML(S.formDefs, rec || { jenis: 'guru' }, 'p_')}</div>
      <div class="row" style="justify-content:flex-end;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-o" data-act="back">Batal</button><button type="submit" class="btn btn-p">${ic('check', 'ic-s')}<span>Simpan</span></button></div></form>`;
  }
};
function simpanPegawaiForm() {
  const root = $('#v-pegawai-form'), p = S.vp, { out, errs } = bacaForm(root, S.formDefs, 'p_');
  if (!tampilError(root, S.formDefs, errs, 'p_')) return;
  const baru = !p.id, now = new Date().toISOString(); let rec;
  if (baru) { rec = Object.assign({ id: uuid(), createdAt: now, updatedAt: now }, out); S.DB.pegawai.push(rec); }
  else { rec = S.DB.pegawai.find(x => x.id === p.id); Object.assign(rec, out, { updatedAt: now }); }
  const kirim = Object.assign({}, out, { id: rec.id });
  enqueue(() => rpc('simpanPegawai', S.tok, kirim, baru));
  sentuh(); toast(baru ? 'Pegawai berhasil ditambahkan.' : 'Data pegawai berhasil disimpan.');
  S.hist = S.hist.filter(h => h.id !== 'pegawai-form'); tampilkan('pegawai', {});
}
async function hapusPegawaiAksi(id) {
  const p = S.DB.pegawai.find(x => x.id === id); if (!p) return;
  if (!await konfirmasi({ title: 'Hapus Pegawai', msg: `Hapus data ${p.nama}? Penugasan wali kelas yang terkait akan kehilangan rujukan.`, ok: 'Hapus', danger: true })) return;
  S.DB.pegawai = S.DB.pegawai.filter(x => x.id !== id); sentuh(); enqueue(() => rpc('hapusPegawai', S.tok, id)); toast('Pegawai dihapus.');
}

/* ---------- Mata Pelajaran ---------- */
const guruList = s => String(s || '').split(';').map(x => x.trim()).filter(Boolean);
VIEWS.mapel = {
  title: 'Mata Pelajaran',
  render(root) {
    const u = ui('mapel', { kelas: 1, q: '', sort: 'kode', dir: 1, page: 1 });
    root.innerHTML = `
      <div class="toolbar"><div class="tabs" role="tablist" aria-label="Pilih Kelas">${[1, 2, 3, 4, 5, 6].map(k => `<button role="tab" class="${u.kelas === k ? 'on' : ''}" aria-selected="${u.kelas === k}" data-act="tab" data-v="mapel" data-k="kelas" data-val="${k}">Kelas ${k}</button>`).join('')}</div>
        <div class="acts">${btnDaftar('mapel')}${isAdmin() ? `<button class="btn btn-p" data-act="mapel-baru">${ic('plus', 'ic-s')}<span>Tambah Mata Pelajaran</span></button>` : ''}</div></div>
      <section class="card flat filters"><div class="srch">${ic('search')}<input class="in" type="search" placeholder="Cari kode, mata pelajaran, atau guru..." aria-label="Cari mata pelajaran" data-f="q" data-v="mapel" value="${esc(u.q)}"></div></section>
      <section class="card pad0" id="mp-body" aria-live="polite"></section>`;
    this.refresh(root);
  },
  refresh(root) {
    const u = ui('mapel', {}), q = (u.q || '').trim().toLowerCase(), adm = isAdmin();
    const a = sortBy(S.DB.mapel.filter(m => m.kelas === u.kelas && (!q || (m.nama || '').toLowerCase().includes(q) || String(m.kode).toLowerCase().includes(q) || (m.guru || '').toLowerCase().includes(q))), u.sort || 'kode', u.dir || 1);
    S.lastList = Object.assign(S.lastList || {}, { mapel: a });
    $('#mp-body', root).innerHTML = a.length ? `<div class="tw"><table class="tbl"><thead><tr>${thSort('mapel', 'kode', 'Kode', u)}${thSort('mapel', 'nama', 'Nama Mata Pelajaran', u)}<th>Kelas</th><th>Guru Pengampu</th>${adm ? '<th style="text-align:right">Aksi</th>' : ''}</tr></thead><tbody>${a.map(m => `
      <tr><td data-l="Kode" class="mono">${esc(m.kode)}</td><td class="nm"><b>${esc(m.nama)}</b></td><td data-l="Kelas">Kelas ${m.kelas}</td><td data-l="Guru">${guruList(m.guru).map(esc).join(', ') || '<span class="muted">—</span>'}</td>
      ${adm ? `<td class="ac"><div class="acell"><button class="icon-btn sm" data-act="mapel-ubah" data-id="${m.id}" aria-label="Ubah ${esc(m.nama)}">${ic('pencil', 'ic-s')}</button><button class="icon-btn sm" style="color:var(--danger)" data-act="mapel-hapus" data-id="${m.id}" aria-label="Hapus ${esc(m.nama)}">${ic('trash-2', 'ic-s')}</button></div></td>` : ''}</tr>`).join('')}</tbody></table></div>` : kosong(`Belum ada mata pelajaran untuk Kelas ${u.kelas}.`);
    icons();
  }
};
function dialogMapel(id) {
  const rec = id ? S.DB.mapel.find(m => m.id === id) : null, kelasAktif = ui('mapel', {}).kelas || 1;
  const defs = [
    { k: 'kode', l: 'Kode', req: 1, mono: 1, max: 20, inputmode: 'text', ph: 'MP-401' },
    { k: 'nama', l: 'Nama Mata Pelajaran', req: 1, max: 80 },
    { k: 'kelas', l: 'Kelas', req: 1, t: 'select', opts: [1, 2, 3, 4, 5, 6].map(k => [k, 'Kelas ' + k]) }
  ];
  const pilih = new Set(guruList(rec ? rec.guru : '')), guru = S.DB.pegawai.filter(p => p.jenis === 'guru');
  const m = modal({
    title: rec ? 'Ubah Mata Pelajaran' : 'Tambah Mata Pelajaran',
    body: `<form class="col gap-l" id="mpForm" novalidate>${formHTML(defs, rec || { kelas: kelasAktif }, 'm_')}
      <div class="field"><span class="lb">Guru Pengampu</span><div style="max-height:200px;overflow:auto;border:1px solid var(--line-input);border-radius:8px;padding:4px 12px">${guru.length ? guru.map(g => `<label class="row" style="min-height:44px"><input type="checkbox" class="chk" value="${esc(g.nama)}" ${pilih.has(g.nama) ? 'checked' : ''}><span>${esc(g.nama)}</span></label>`).join('') : '<p class="muted" style="padding:12px 0">Belum ada data guru.</p>'}</div></div></form>`,
    foot: `<button class="btn btn-o" data-m="no">Batal</button><button class="btn btn-p" data-m="ok">${ic('check', 'ic-s')}<span>Simpan</span></button>`
  });
  const simpan = () => {
    const { out, errs } = bacaForm(m.el, defs, 'm_');
    if (!errs.kode && S.DB.mapel.some(x => x.id !== (rec && rec.id) && x.kode === out.kode && String(x.kelas) === out.kelas)) errs.kode = `Kode ${out.kode} sudah ada di Kelas ${out.kelas}.`;
    if (!tampilError(m.el, defs, errs, 'm_')) return;
    const guruTerpilih = $$('input.chk:checked', m.el).map(c => c.value).join('; '), now = new Date().toISOString(), baru = !rec;
    const f = { kode: out.kode, nama: out.nama, kelas: +out.kelas, guru: guruTerpilih };
    let r; if (baru) { r = Object.assign({ id: uuid(), createdAt: now, updatedAt: now }, f); S.DB.mapel.push(r); } else { r = rec; Object.assign(r, f, { updatedAt: now }); }
    ui('mapel', {}).kelas = f.kelas; m.close(); sentuh();
    enqueue(() => rpc('simpanMapel', S.tok, Object.assign({ id: r.id }, f), baru)); toast('Mata pelajaran disimpan.');
  };
  m.$('[data-m=no]').onclick = m.close; m.$('[data-m=ok]').onclick = simpan; m.$('#mpForm').onsubmit = e => { e.preventDefault(); simpan(); };
}
async function hapusMapelAksi(id) {
  const m = S.DB.mapel.find(x => x.id === id); if (!m) return;
  if (!await konfirmasi({ title: 'Hapus Mata Pelajaran', msg: `Hapus ${m.nama} (${m.kode}) dari Kelas ${m.kelas}?`, ok: 'Hapus', danger: true })) return;
  S.DB.mapel = S.DB.mapel.filter(x => x.id !== id); sentuh(); enqueue(() => rpc('hapusMapel', S.tok, id)); toast('Mata pelajaran dihapus.');
}

/* ---------- Penugasan Wali Kelas ---------- */
VIEWS.wali = {
  title: 'Penugasan Wali Kelas',
  render(root) {
    const D = S.DB, aktif = D.settings.tahunAjaran, list = daftarTA(), u = ui('wali', { ta: aktif });
    if (list.indexOf(u.ta) < 0) u.ta = aktif;
    root.innerHTML = `<div class="toolbar"><div class="row wrap"><div class="field" style="flex-direction:row;align-items:center;gap:8px"><label for="wl_ta" class="lbl">Tahun Ajaran:</label><select class="sel" id="wl_ta" data-f="ta" data-v="wali" style="width:auto">${list.map(t => `<option ${t === u.ta ? 'selected' : ''}>${t}</option>`).join('')}</select></div>${u.ta === aktif ? '<span class="pill p-ok">Aktif</span>' : '<span class="pill p-neu">Riwayat</span>'}</div></div>
      <section class="grid g3" aria-label="Wali kelas per kelas">${[1, 2, 3, 4, 5, 6].map(k => {
        const w = D.wali.find(x => x.tahunAjaran === u.ta && x.kelas === k), p = w && pegById(w.pegawaiId), nama = p ? p.nama : (w ? w.nama : '');
        const jml = u.ta === aktif ? D.stats.perKelas[k - 1] + ' Siswa' : '';
        return `<article class="card hov kelas-card"><div class="top"><h3 class="h-sm">Kelas ${k}</h3><span class="lbl-sm muted tnum">${jml}</span></div>
          <div class="row"><span class="ava-s">${nama ? esc(initials(nama)) : ic('user', 'ic-s')}</span><div class="grow"><span class="lbl-sm muted">Wali Kelas</span><br><b class="lbl">${nama ? esc(nama) : '<span class="muted" style="font-weight:400">Belum ditugaskan</span>'}</b></div></div>
          ${isAdmin() ? `<button class="btn btn-o sm" data-act="wali-ubah" data-kelas="${k}" data-ta="${esc(u.ta)}">${ic('pencil', 'ic-s')}<span>${nama ? 'Ubah' : 'Tugaskan'}</span></button>` : ''}</article>`;
      }).join('')}</section>
      ${isAdmin() ? '<p class="hint">Riwayat penugasan tahun ajaran sebelumnya tetap tersimpan. Tambah tahun ajaran baru di Pengaturan &rsaquo; Tahun Ajaran.</p>' : ''}`;
  },
  refresh(root) { this.render(root); }
};
function dialogWali(kelas, ta) {
  const w = S.DB.wali.find(x => x.tahunAjaran === ta && x.kelas === kelas), guru = S.DB.pegawai.filter(p => p.jenis === 'guru');
  const m = modal({
    title: `Wali Kelas ${kelas} · TA ${ta}`,
    body: `<div class="field"><label for="wl_p">Pilih guru</label><select class="sel" id="wl_p"><option value="">— Belum ditugaskan —</option>${sortBy(guru, 'nama', 1).map(g => `<option value="${g.id}" ${w && w.pegawaiId === g.id ? 'selected' : ''}>${esc(g.nama)}</option>`).join('')}</select><span class="hint">Pilih "Belum ditugaskan" untuk mengosongkan penugasan.</span></div>`,
    foot: `<button class="btn btn-o" data-m="no">Batal</button><button class="btn btn-p" data-m="ok">${ic('check', 'ic-s')}<span>Simpan</span></button>`
  });
  m.$('[data-m=no]').onclick = m.close;
  m.$('[data-m=ok]').onclick = () => {
    const pid = m.$('#wl_p').value, p = pegById(pid), now = new Date().toISOString();
    S.DB.wali = S.DB.wali.filter(x => !(x.tahunAjaran === ta && x.kelas === kelas));
    if (p) S.DB.wali.push({ id: (w && w.id) || uuid(), tahunAjaran: ta, kelas, pegawaiId: p.id, nama: p.nama, createdAt: now, updatedAt: now });
    m.close(); sentuh(); toast('Penugasan wali kelas disimpan.');
    enqueue(() => rpc('simpanWali', S.tok, { tahunAjaran: ta, kelas, pegawaiId: pid }));
  };
}

/* ---------- Proses Kelulusan ---------- */
VIEWS.kelulusan = {
  title: 'Proses Kelulusan', admin: true,
  render(root) {
    const u = ui('lulus', { tahun: thisYear(), sel: {}, nilai: {} });
    const k6 = sortBy(S.DB.siswa.filter(s => s.kelas === 6 && s.status === 'aktif'), 'nama', 1);
    Object.keys(u.sel).forEach(id => { if (!k6.some(s => s.id === id)) delete u.sel[id]; });
    root.innerHTML = `<div class="note">${ic('info', 'ic-s')}<span>Proses ini mengubah status siswa menjadi <b>Lulus</b>, membuat data <b>Alumni</b>, dan memindahkan berkas ke folder Alumni. Periksa kembali sebelum melanjutkan.</span></div>
      <section class="card row wrap gap-l"><div class="field" style="min-width:160px"><label for="lu_tahun">Tahun Lulus</label><select class="sel" id="lu_tahun" data-lulus-tahun>${tahunOpsi(thisYear() - 1, thisYear() + 1).map(t => `<option ${String(u.tahun) === String(t[0]) ? 'selected' : ''}>${t[0]}</option>`).join('')}</select></div>
        <div class="field" style="min-width:160px"><span class="lb">Tahun Ajaran</span><div class="in tnum" style="display:flex;align-items:center;background:var(--surface-2)">${esc(S.DB.settings.tahunAjaran)}</div></div></section>
      <section class="card pad0"><header class="row between wrap" style="padding:14px 20px;border-bottom:1px solid var(--line)"><label class="row" style="min-height:44px;cursor:pointer"><input type="checkbox" class="chk" data-lulus-all ${k6.length && k6.every(s => u.sel[s.id]) ? 'checked' : ''} ${k6.length ? '' : 'disabled'}><span class="lbl">Pilih Semua Siswa Kelas 6</span></label><div class="acts"><button class="btn btn-o sm" data-act="nilai-template">${ic('file-spreadsheet', 'ic-s')}<span>Template Nilai</span></button><button class="btn btn-o sm" data-act="nilai-impor">${ic('upload', 'ic-s')}<span>Impor Nilai</span></button></div><span class="muted tnum" id="lu_cnt"></span></header>
      ${k6.length ? `<div class="tw"><table class="tbl"><thead><tr><th style="width:48px"></th><th>NIS</th><th>Nama Lengkap</th><th style="min-width:200px">Nilai Ujian Sekolah</th></tr></thead><tbody>${k6.map(s => `
        <tr><td class="cb"><input type="checkbox" class="chk" data-lulus="${s.id}" aria-label="Pilih ${esc(s.nama)}" ${u.sel[s.id] ? 'checked' : ''}></td><td data-l="NIS" class="mono">${esc(s.nis)}</td><td class="nm"><div class="td-n">${avatarHTML(s, 'ava-s')}<b>${esc(s.nama)}</b></div></td>
        <td data-l="Nilai"><div class="field" id="nl_${s.id}_f" style="min-width:120px"><input class="in mono" type="number" inputmode="decimal" min="0" max="100" step="0.01" placeholder="0–100" aria-label="Nilai ujian ${esc(s.nama)}" data-nilai="${s.id}" value="${esc(u.nilai[s.id] || '')}"><p class="err" id="nl_${s.id}_e" hidden></p></div></td></tr>`).join('')}</tbody></table></div>` : kosong('Tidak ada siswa aktif di Kelas 6.')}</section>
      <section class="card sum row between wrap" style="gap:12px"><span id="lu_sum" class="lbl"></span><button class="btn btn-a" data-act="lulus-proses" id="lu_btn">${ic('graduation-cap', 'ic-s')}<span>Proses Kelulusan</span></button></section>`;
    ringkasLulus(root);
  }
};
function ringkasLulus(root) {
  root = root || $('#v-kelulusan'); const u = ui('lulus', {}), n = Object.keys(u.sel).filter(k => u.sel[k]).length;
  const c = $('#lu_cnt', root), s = $('#lu_sum', root), b = $('#lu_btn', root);
  if (c) c.textContent = n + ' siswa dipilih'; if (s) s.textContent = n ? `${n} siswa akan diluluskan tahun ${u.tahun}` : 'Belum ada siswa dipilih'; if (b) b.disabled = !n;
}
async function prosesLulus() {
  const u = ui('lulus', {}), root = $('#v-kelulusan'), ids = Object.keys(u.sel).filter(k => u.sel[k]);
  let ok = true, first = null;
  ids.forEach(id => {
    const v = String(u.nilai[id] == null ? '' : u.nilai[id]).trim(), e = $('#nl_' + id + '_e', root), f = $('#nl_' + id + '_f', root);
    const salah = v === '' || isNaN(v) || +v < 0 || +v > 100;
    if (f) f.classList.toggle('bad', salah); if (e) { e.hidden = !salah; e.textContent = salah ? 'Nilai 0–100 wajib diisi.' : ''; }
    if (salah) { ok = false; if (!first) first = $('[data-nilai="' + id + '"]', root); }
  });
  if (!ok) { toast('Lengkapi nilai ujian untuk semua siswa yang dipilih.', 'er'); if (first) first.focus(); return; }
  const ya = await konfirmasi({ title: 'Proses Kelulusan', msg: `${ids.length} siswa Kelas 6 akan diluluskan pada tahun ${u.tahun}. Status berubah menjadi Lulus, data masuk ke Alumni, dan berkas dipindahkan. Tindakan ini memengaruhi banyak data. Lanjutkan?`, ok: 'Ya, Proses Kelulusan', danger: true });
  if (!ya) return;
  while (Q.length) await sleep(200);
  const ov = overlay('Memproses kelulusan… mohon jangan menutup halaman.');
  try {
    const r = await rpc('prosesKelulusan', S.tok, { tahunLulus: u.tahun, items: ids.map(id => ({ id, nilai: u.nilai[id] })) });
    r.alumni.forEach(a => { const s = siswaById(a.id); if (s) { s.status = 'lulus'; s.tahunLulus = a.tahunLulus; } if (!alumniById(a.id)) S.DB.alumni.push(a); });
    u.sel = {}; u.nilai = {}; ov.close(); sentuh();
    toast(`${r.jumlah} siswa berhasil diluluskan dan masuk ke Alumni.`);
    if (r.tertunda && r.tertunda.length) lanjutPindah(r.tertunda);
    ui('alumni', ALUMNI_DEF()).tahun = String(u.tahun); S.hist = []; tampilkan('alumni', {});
  } catch (e) { ov.close(); toast(e.message, 'er', 7000); muatData(true); }
}
async function lanjutPindah(ids) {
  for (let i = 0; i < 6 && ids.length; i++) { try { const r = await rpc('lanjutPindahBerkas', S.tok, ids); ids = r.tertunda || []; } catch (e) { break; } }
}

/* ---------- Alumni ---------- */
const ALUMNI_DEF = () => ({ q: '', tahun: '', sort: 'nama', dir: 1, page: 1 });
VIEWS.alumni = {
  title: 'Alumni', admin: true,
  render(root) {
    const u = ui('alumni', ALUMNI_DEF()), th = Array.from(new Set(S.DB.alumni.map(a => a.tahunLulus))).sort((a, b) => b - a);
    root.innerHTML = `<div class="toolbar"><div class="row"><h2 class="h-sm">Daftar Alumni</h2><span class="pill p-neu tnum" id="al-n"></span></div><div class="acts">${btnDaftar('alumni')}</div></div>
      <section class="card flat filters"><div class="srch">${ic('search')}<input class="in" type="search" placeholder="Cari nama, NISN, atau tahun lulus..." aria-label="Cari alumni" data-f="q" data-v="alumni" value="${esc(u.q)}"></div>
        <select class="sel" aria-label="Filter Tahun Lulus" data-f="tahun" data-v="alumni"><option value="">Semua Tahun Lulus</option>${th.map(t => `<option value="${t}" ${String(u.tahun) === String(t) ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <button class="btn btn-o" data-act="reset" data-v="alumni">Reset</button></section>
      <section class="card pad0" id="al-body" aria-live="polite"></section>`;
    this.refresh(root);
  },
  refresh(root) {
    const u = ui('alumni', ALUMNI_DEF()), q = u.q.trim().toLowerCase();
    let a = S.DB.alumni.filter(x => (!u.tahun || String(x.tahunLulus) === String(u.tahun)) && (!q || (x.nama || '').toLowerCase().includes(q) || String(x.nisn).includes(q) || String(x.nis).includes(q) || String(x.tahunLulus).includes(q)));
    a = sortBy(a, u.sort, u.dir); S.lastList = Object.assign(S.lastList || {}, { alumni: a }); u.page = Math.min(u.page, Math.max(1, Math.ceil(a.length / PER)));
    const n = $('#al-n', root); if (n) n.textContent = a.length + ' Alumni';
    $('#al-body', root).innerHTML = a.length ? `<div class="tw"><table class="tbl"><thead><tr>${thSort('alumni', 'nis', 'NIS', u)}${thSort('alumni', 'nisn', 'NISN', u)}${thSort('alumni', 'nama', 'Nama Lengkap', u)}${thSort('alumni', 'tahunMasuk', 'Tahun Masuk', u)}${thSort('alumni', 'tahunLulus', 'Tahun Lulus', u)}${thSort('alumni', 'nilaiUjian', 'Nilai Ujian', u)}<th>Status</th><th style="text-align:right">Aksi</th></tr></thead><tbody>${a.slice((u.page - 1) * PER, u.page * PER).map(x => `
      <tr class="click" data-act="alumni-buka" data-id="${x.id}"><td data-l="NIS" class="mono">${esc(x.nis)}</td><td data-l="NISN" class="mono">${esc(x.nisn)}</td><td class="nm"><div class="td-n">${avatarHTML(x, 'ava-s')}<b>${esc(x.nama)}</b></div></td><td data-l="Tahun Masuk" class="tnum">${x.tahunMasuk}</td><td data-l="Tahun Lulus" class="tnum">${x.tahunLulus}</td><td data-l="Nilai Ujian" class="mono">${num(x.nilaiUjian).toFixed(1)}</td><td data-l="Status"><span class="pill p-info">Lulus</span></td>
      <td class="ac"><div class="acell"><button class="icon-btn sm" data-act="alumni-buka" data-id="${x.id}" aria-label="Lihat ${esc(x.nama)}">${ic('eye', 'ic-s')}</button></div></td></tr>`).join('')}</tbody></table></div>${pagerHTML(a.length, u.page, 'alumni')}` : kosong(S.DB.alumni.length ? 'Tidak ada alumni yang cocok dengan pencarian.' : 'Belum ada data alumni. Data alumni dibuat otomatis dari menu Proses Kelulusan.');
    icons();
  }
};
VIEWS['alumni-detail'] = {
  title: 'Buku Induk Alumni', detail: true, admin: true,
  render(root, p) {
    const r = alumniById(p.id);
    if (!r) { root.innerHTML = `<div class="card">${kosong('Data alumni tidak ditemukan.', '<button class="btn btn-p" data-act="back">Kembali</button>')}</div>`; return; }
    root.innerHTML = `<div class="page-h"><nav class="crumb" aria-label="Breadcrumb"><a data-act="nav" data-id="alumni" tabindex="0" role="link">Alumni</a><span>/</span><span>Buku Induk Alumni</span></nav>
      <div class="acts"><button class="btn btn-o" data-act="alumni-ubah" data-id="${r.id}">${ic('pencil', 'ic-s')}<span>Ubah</span></button><button class="btn btn-o" data-act="excel1" data-jenis="alumni" data-id="${r.id}">${ic('file-spreadsheet', 'ic-s')}<span>Unduh Excel</span></button><button class="btn btn-p" data-act="cetak" data-jenis="alumni" data-id="${r.id}">${ic('printer', 'ic-s')}<span>Cetak PDF</span></button></div></div>
      <div class="note">${ic('info', 'ic-s')}<span>Data alumni bersifat arsip dan hanya dapat diubah oleh Admin.</span></div>${detailHTML(r, 'alumni')}`;
    isiRingkasNilai(r, 'alumni');
  }
};
function defAlumni(id) {
  const base = defSiswa(id, true, { status: 'lulus' }), pick = k => base.find(f => f.k === k);
  return ['nis', 'nisn', 'nama', 'jk', 'agama', 'tempatLahir', 'tglLahir', 'namaWali', 'hpWali', 'alamat', 'tahunMasuk'].map(pick).concat([
    { k: 'tahunLulus', l: 'Tahun Lulus', req: 1, t: 'select', opts: tahunOpsi(2000, thisYear() + 1) },
    { k: 'nilaiUjian', l: 'Nilai Ujian Sekolah', req: 1, t: 'number', min: 0, maxn: 100, step: .01, mono: 1, v: v => (+v >= 0 && +v <= 100) ? '' : 'Nilai harus antara 0 dan 100.' },
    { k: 'catatan', l: 'Catatan', t: 'textarea', full: 1 }]);
}
function dialogAlumni(id) {
  const rec = alumniById(id); if (!rec) return; const defs = defAlumni(id);
  const m = modal({
    title: 'Ubah Data Alumni', size: 'lg', body: `<form id="alForm" novalidate><div class="form-grid">${formHTML(defs, rec, 'a_')}</div></form>`,
    foot: `<button class="btn btn-o" data-m="no">Batal</button><button class="btn btn-p" data-m="ok">${ic('check', 'ic-s')}<span>Simpan</span></button>`
  });
  const simpan = () => {
    const { out, errs } = bacaForm(m.el, defs, 'a_'); if (!tampilError(m.el, defs, errs, 'a_')) return;
    const f = Object.assign({}, out, { tahunMasuk: +out.tahunMasuk, tahunLulus: +out.tahunLulus, nilaiUjian: Math.round(+out.nilaiUjian * 100) / 100 });
    Object.assign(rec, f, { updatedAt: new Date().toISOString() }); m.close(); sentuh(); toast('Data alumni disimpan.');
    enqueue(() => rpc('simpanAlumni', S.tok, Object.assign({ id: rec.id }, f)));
  };
  m.$('[data-m=no]').onclick = m.close; m.$('[data-m=ok]').onclick = simpan; m.$('#alForm').onsubmit = e => { e.preventDefault(); simpan(); };
}
