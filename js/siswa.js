'use strict';
/* =====================================================================
 *  TAMPILAN: Dashboard · Siswa · Detail · Form · Berkas
 * ===================================================================== */

/* ---------- Grafik batang (CSS murni: 0 ms, tooltip + angka selalu terlihat) ---------- */
function barsHTML(items, accent) {
  const mx = Math.max(1, ...items.map(i => i.v));
  return `<div class="bars" role="img" aria-label="Grafik batang" style="grid-template-columns:repeat(${items.length},minmax(0,1fr))">${items.map(i =>
    `<div class="bar ${accent ? 'a' : ''}" tabindex="0" title="${esc(i.l)}: ${i.v}" aria-label="${esc(i.l)}: ${i.v}"><span class="val">${i.v}</span><div class="b" style="height:calc((100% - 44px) * ${i.v / mx})"></div><span class="k">${esc(i.s || i.l)}</span></div>`).join('')}</div>`;
}
function dataGrafik() {
  const st = S.DB.stats;
  const kelas = st.perKelas.map((v, i) => ({ l: 'Kelas ' + (i + 1), s: 'Kls ' + (i + 1), v }));
  const th = Object.keys(st.alumniPerTahun).map(Number).sort((a, b) => a - b).slice(-6);
  const alumni = th.map(t => ({ l: 'Lulus ' + t, s: String(t), v: st.alumniPerTahun[t] }));
  return { kelas, alumni, th };
}
function kartuGrafik(judul, info, bars, accent, kosongMsg) {
  return `<article class="card col gap-l" style="justify-content:space-between"><header class="row between"><h2 class="h-sm">${judul}</h2><span class="lbl-sm muted">${info}</span></header>${bars.length ? barsHTML(bars, accent) : kosong(kosongMsg)}</article>`;
}

/* ---------- Wawasan otomatis (ringkasan cerdas dari data) ---------- */
function wawasan() {
  const D = S.DB, st = D.stats, out = [];
  if (st.aktif) {
    const mx = Math.max(...st.perKelas), mn = Math.min(...st.perKelas);
    out.push(`Kelas terbanyak: <b>Kelas ${st.perKelas.indexOf(mx) + 1}</b> (${mx} siswa); tersedikit: <b>Kelas ${st.perKelas.indexOf(mn) + 1}</b> (${mn} siswa).`);
  }
  if (isAdmin()) {
    const akt = D.siswa.filter(s => s.status === 'aktif'), l = akt.filter(s => s.jk === 'L').length;
    if (akt.length) out.push(`Komposisi siswa aktif: <b>${l}</b> laki-laki (${Math.round(l / akt.length * 100)}%) dan <b>${akt.length - l}</b> perempuan (${Math.round((akt.length - l) / akt.length * 100)}%).`);
    const pindah = D.siswa.filter(s => s.status === 'pindah').length;
    if (pindah) out.push(`Terdapat <b>${pindah}</b> siswa berstatus pindah yang perlu diarsipkan datanya.`);
    const k6 = st.perKelas[5];
    if (k6) out.push(`<b>${k6}</b> siswa Kelas 6 siap diproses pada menu <b>Proses Kelulusan</b> di akhir tahun ajaran.`);
  }
  const ta = D.settings.tahunAjaran, belum = [1, 2, 3, 4, 5, 6].filter(k => !D.wali.some(w => w.tahunAjaran === ta && w.kelas === k));
  out.push(belum.length ? `Wali kelas TA ${ta} belum ditugaskan untuk: <b>Kelas ${belum.join(', ')}</b>.` : `Seluruh kelas telah memiliki wali kelas untuk TA ${ta}.`);
  return out.slice(0, 4);
}

VIEWS.dashboard = {
  title: 'Dashboard',
  render(root) {
    const D = S.DB, st = D.stats, g = dataGrafik();
    const kartu = [['Siswa Aktif', st.aktif, 'users', 'a'], ['Guru', st.guru, 'book-open-check', ''], ['Tendik', st.tendik, 'briefcase', ''], ['Alumni', st.alumni, 'archive', 'i']];
    const terbaru = sortBy(D.siswa.filter(s => s.status === 'aktif'), 'createdAt', -1).slice(0, 5);
    root.innerHTML = `
      <section class="grid g4" aria-label="Ringkasan Data Sekolah">${kartu.map(k => `<article class="card hov stat"><div><div class="k">${k[0]}</div><div class="v tnum">${k[1]}</div></div><div class="ico ${k[3]}">${ic(k[2])}</div></article>`).join('')}</section>
      <section class="insight" aria-label="Ringkasan cerdas"><div class="ico">${ic('sparkles', 'ic-s')}</div><div><b>Ringkasan Cerdas</b><ul>${wawasan().map(w => `<li>${w}</li>`).join('')}</ul></div></section>
      <section class="grid g2" aria-label="Grafik Statistik">
        ${kartuGrafik('Jumlah Siswa per Kelas', `Total: ${st.aktif} Siswa`, g.kelas, false, 'Belum ada data siswa.')}
        ${kartuGrafik('Alumni per Tahun Lulus', g.th.length ? `${g.th[0]} – ${g.th[g.th.length - 1]}` : '—', g.alumni, true, 'Belum ada data alumni.')}
      </section>
      <section class="card pad0" aria-label="Siswa Terbaru">
        <header class="row between" style="padding:16px 20px;border-bottom:1px solid var(--line)"><h2 class="h-sm">Siswa Terbaru</h2><button class="btn btn-g sm" data-act="nav" data-id="siswa">Lihat semua</button></header>
        ${terbaru.length ? terbaru.map(s => `<button class="row" style="width:100%;padding:12px 20px;border-bottom:1px solid var(--line);text-align:left;min-height:56px" data-act="siswa-buka" data-id="${s.id}">${avatarHTML(s, 'ava-s')}<span class="grow"><b class="lbl">${esc(s.nama)}</b><br><span class="muted mono" style="font-size:12px">NIS ${esc(s.nis)} · Kelas ${s.kelas}</span></span>${pillStatus(s.status)}</button>`).join('') : kosong('Belum ada data siswa.')}
      </section>`;
  }
};

/* ---------- Siswa: daftar per kelas ---------- */
const SISWA_DEF = () => ({ kelas: hasRole('wali') ? S.me.kelas : 1, q: '', status: '', jk: '', tahun: '', sort: 'nama', dir: 1, page: 1 });
VIEWS.siswa = {
  title: 'Siswa',
  render(root) {
    const u = ui('siswa', SISWA_DEF()); if (hasRole('wali')) u.kelas = S.me.kelas;
    const tabs = hasRole('wali') ? [S.me.kelas] : [1, 2, 3, 4, 5, 6];
    const tahun = Array.from(new Set(S.DB.siswa.map(s => s.tahunMasuk).filter(Boolean))).sort((a, b) => b - a);
    root.innerHTML = `
      <div class="toolbar">
        <div class="tabs" role="tablist" aria-label="Pilih Kelas">${tabs.map(k => `<button role="tab" class="${u.kelas === k ? 'on' : ''}" aria-selected="${u.kelas === k}" data-act="tab" data-v="siswa" data-k="kelas" data-val="${k}">Kelas ${k}</button>`).join('')}</div>
        <div class="acts">${btnDaftar('siswa')}${isAdmin() ? `<button class="btn btn-o" data-act="siswa-impor">${ic('upload', 'ic-s')}<span>Impor Siswa</span></button><button class="btn btn-p" data-act="siswa-baru">${ic('plus', 'ic-s')}<span>Tambah Siswa</span></button>` : ''}</div>
      </div>
      <section class="card flat filters" aria-label="Filter Data Siswa">
        <div class="srch">${ic('search')}<input class="in" type="search" placeholder="Cari nama, NIS, atau NISN..." aria-label="Cari siswa" data-f="q" data-v="siswa" value="${esc(u.q)}"></div>
        <select class="sel" aria-label="Filter Status" data-f="status" data-v="siswa"><option value="">Semua Status</option>${['aktif', 'pindah', 'lulus'].map(x => `<option value="${x}" ${u.status === x ? 'selected' : ''}>${STATUS_PILL[x][1]}</option>`).join('')}</select>
        <select class="sel" aria-label="Filter Jenis Kelamin" data-f="jk" data-v="siswa"><option value="">Semua Gender</option><option value="L" ${u.jk === 'L' ? 'selected' : ''}>Laki-laki</option><option value="P" ${u.jk === 'P' ? 'selected' : ''}>Perempuan</option></select>
        <select class="sel" aria-label="Filter Tahun Masuk" data-f="tahun" data-v="siswa"><option value="">Semua Tahun Masuk</option>${tahun.map(t => `<option value="${t}" ${String(u.tahun) === String(t) ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <button class="btn btn-o" data-act="reset" data-v="siswa">Reset</button>
      </section>
      <section class="card pad0" id="sw-body" aria-live="polite"></section>`;
    this.refresh(root);
  },
  refresh(root) {
    const u = ui('siswa', SISWA_DEF()), q = u.q.trim().toLowerCase();
    let a = S.DB.siswa.filter(s => s.kelas === u.kelas && (!u.status || s.status === u.status) && (!u.jk || s.jk === u.jk) && (!u.tahun || String(s.tahunMasuk) === String(u.tahun)) &&
      (!q || (s.nama || '').toLowerCase().includes(q) || String(s.nis).includes(q) || String(s.nisn).includes(q)));
    a = sortBy(a, u.sort, u.dir); S.lastList = Object.assign(S.lastList || {}, { siswa: a });
    u.page = Math.min(u.page, Math.max(1, Math.ceil(a.length / PER)));
    const rows = a.slice((u.page - 1) * PER, u.page * PER);
    $('#sw-body', root).innerHTML = a.length ? `<div class="tw"><table class="tbl"><thead><tr>${thSort('siswa', 'nama', 'Nama Lengkap', u)}${thSort('siswa', 'nis', 'NIS', u)}${thSort('siswa', 'nisn', 'NISN', u)}${thSort('siswa', 'jk', 'JK', u)}${thSort('siswa', 'tahunMasuk', 'Tahun Masuk', u)}${thSort('siswa', 'status', 'Status', u)}<th style="text-align:right">Aksi</th></tr></thead><tbody>${rows.map(s => `
      <tr class="click" data-act="siswa-buka" data-id="${s.id}"><td class="nm"><div class="td-n">${avatarHTML(s, 'ava-s')}<b>${esc(s.nama)}</b></div></td><td data-l="NIS" class="mono">${esc(s.nis)}</td><td data-l="NISN" class="mono">${esc(s.nisn)}</td><td data-l="JK">${s.jk === 'L' ? 'L' : 'P'}</td><td data-l="Tahun Masuk" class="tnum">${s.tahunMasuk || '—'}</td><td data-l="Status">${pillStatus(s.status)}</td>
      <td class="ac"><div class="acell"><button class="icon-btn sm" data-act="siswa-buka" data-id="${s.id}" aria-label="Lihat ${esc(s.nama)}">${ic('eye', 'ic-s')}</button>${bisaUbahSiswa(s) ? `<button class="icon-btn sm" data-act="siswa-ubah" data-id="${s.id}" aria-label="Ubah ${esc(s.nama)}">${ic('pencil', 'ic-s')}</button>` : ''}${isAdmin() ? `<button class="icon-btn sm" style="color:var(--danger)" data-act="siswa-hapus" data-id="${s.id}" aria-label="Hapus ${esc(s.nama)}">${ic('trash-2', 'ic-s')}</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div>${pagerHTML(a.length, u.page, 'siswa')}`
      : kosong(S.DB.siswa.some(s => s.kelas === u.kelas) ? 'Tidak ada siswa yang cocok dengan filter.' : `Belum ada data siswa Kelas ${u.kelas}.`, isAdmin() ? `<div class="acts" style="justify-content:center"><button class="btn btn-o" data-act="siswa-impor">${ic('upload', 'ic-s')}<span>Impor Siswa</span></button><button class="btn btn-p" data-act="siswa-baru">${ic('plus', 'ic-s')}<span>Tambah Siswa</span></button></div>` : '');
    icons();
  }
};

/* ---------- Berkas: foto & dokumen (gambar dikecilkan di klien → payload ringan) ---------- */
const bacaFile = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error('Gagal membaca berkas.')); r.readAsDataURL(f); });
async function perkecilGambar(file, maks, q = .82, tipe = 'image/jpeg') {
  const url = await bacaFile(file);
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Berkas bukan gambar yang valid.')); i.src = url; });
  const k = Math.min(1, maks / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  const x = c.getContext('2d'); if (tipe === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
  x.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL(tipe, q);
}
const parseDok = s => { try { const a = JSON.parse(s || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
const rekam = (jenis, id) => jenis === 'alumni' ? alumniById(id) : siswaById(id);

async function ubahFoto(jenis, id, file) {
  const rec = rekam(jenis, id); if (!rec || !file) return;
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { toast('Foto harus berformat JPG, PNG, atau WebP.', 'er'); return; }
  try {
    const d = await perkecilGambar(file, 640);
    rec.fotoUrl = d; sentuh();
    enqueue(() => rpc('unggahBerkas', S.tok, { jenis, id, tipe: 'foto', nama: file.name, mime: 'image/jpeg', data: d.split(',')[1], label: 'foto' }), { ok: r => { rec.fotoUrl = r.fotoUrl; sentuh(); } });
    toast('Foto diperbarui.');
  } catch (e) { toast(e.message, 'er'); }
}
function dialogDokumen(jenis, id) {
  const jn = ['Akta Kelahiran', 'Kartu Keluarga', 'Rapor', 'Ijazah', 'Lainnya'];
  const m = modal({
    title: 'Unggah Dokumen Pendukung',
    body: `<div class="col gap-l"><div class="field" id="dk_j_f"><label for="dk_j">Jenis dokumen</label><select class="sel" id="dk_j">${jn.map(j => `<option>${j}</option>`).join('')}</select></div>
      <div class="field" id="dk_n_f" hidden><label for="dk_n">Nama dokumen</label><input class="in" id="dk_n" maxlength="60" placeholder="Contoh: Surat Keterangan"></div>
      <div class="field" id="dk_f_f"><label for="dk_f">Berkas (PDF, JPG, PNG, WebP — maks. 5 MB)</label><input class="in" id="dk_f" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" style="padding-top:8px"><p class="err" id="dk_e" role="alert" hidden></p></div></div>`,
    foot: `<button class="btn btn-o" data-m="no">Batal</button><button class="btn btn-p" data-m="ok">${ic('upload', 'ic-s')}<span>Unggah</span></button>`
  });
  m.$('#dk_j').onchange = e => { m.$('#dk_n_f').hidden = e.target.value !== 'Lainnya'; };
  m.$('[data-m=no]').onclick = m.close;
  m.$('[data-m=ok]').onclick = async () => {
    const f = m.$('#dk_f').files[0], er = m.$('#dk_e'), jns = m.$('#dk_j').value;
    const gagal = t => { er.hidden = false; er.textContent = t; m.$('#dk_f_f').classList.add('bad'); };
    if (!f) return gagal('Pilih berkas terlebih dahulu.');
    if (!/^(application\/pdf|image\/(jpeg|png|webp))$/.test(f.type)) return gagal('Format berkas harus PDF, JPG, PNG, atau WebP.');
    if (f.size > 5 * 1024 * 1024) return gagal('Ukuran berkas maksimal 5 MB.');
    const nama = (jns === 'Lainnya' ? m.$('#dk_n').value.trim() : jns) || 'Dokumen';
    const btn = m.$('[data-m=ok]'); btn.disabled = true;
    try {
      let mime = f.type, data;
      if (f.type === 'application/pdf') data = (await bacaFile(f)).split(',')[1];
      else { data = (await perkecilGambar(f, 1600, .85)).split(',')[1]; mime = 'image/jpeg'; }
      const rec = rekam(jenis, id), tmp = 'tmp-' + uuid().slice(0, 8);
      const dok = parseDok(rec.dokumen); dok.push({ id: tmp, nama, url: '', mime, tgl: new Date().toISOString().slice(0, 10), pending: true });
      rec.dokumen = JSON.stringify(dok); sentuh(); m.close();
      enqueue(() => rpc('unggahBerkas', S.tok, { jenis, id, tipe: 'dokumen', nama: f.name, mime, data, label: nama }), { ok: r => { rec.dokumen = r.dokumen; sentuh(); toast('Dokumen berhasil diunggah.'); } });
    } catch (e) { btn.disabled = false; gagal(e.message); }
  };
}
function pratinjau(url, nama, mime) {
  const id = fileId(url);
  const isi = /^image\//.test(mime) ? `<div style="text-align:center"><img src="https://drive.google.com/thumbnail?id=${id}&sz=w1200" alt="${esc(nama)}" style="max-width:100%;max-height:70vh;border-radius:8px" referrerpolicy="no-referrer"></div>` : `<iframe class="prev-frame" src="https://drive.google.com/file/d/${id}/preview" title="${esc(nama)}"></iframe>`;
  modal({ title: nama, size: 'lg', body: isi, foot: `<a class="btn btn-o" href="https://drive.google.com/uc?export=download&id=${id}" target="_blank" rel="noopener">${ic('download', 'ic-s')}<span>Unduh</span></a><button class="btn btn-p" data-m="x2">Tutup</button>`, onOpen: m => { m.$('[data-m=x2]').onclick = m.close; } });
}
async function hapusDok(jenis, id, docId) {
  const rec = rekam(jenis, id); if (!rec) return;
  if (String(docId).indexOf('tmp-') === 0) { toast('Tunggu hingga unggahan selesai.', 'er'); return; }
  if (!await konfirmasi({ title: 'Hapus Dokumen', msg: 'Dokumen akan dihapus dari buku induk dan Google Drive. Lanjutkan?', ok: 'Hapus', danger: true })) return;
  rec.dokumen = JSON.stringify(parseDok(rec.dokumen).filter(d => d.id !== docId)); sentuh();
  enqueue(() => rpc('hapusDokumen', S.tok, { jenis, id, docId }));
  toast('Dokumen dihapus.');
}

/* ---------- Detail buku induk (siswa & alumni memakai kerangka yang sama) ---------- */
function dl(pairs) { return `<dl class="dl">${pairs.map(p => `<div${p[2] ? ' style="grid-column:1/-1"' : ''}><dt>${esc(p[0])}</dt><dd>${p[1] === '' || p[1] == null ? '<span class="muted">—</span>' : p[1]}</dd></div>`).join('')}</dl>`; }
function detailHTML(r, jenis) {
  const alumni = jenis === 'alumni', ubah = alumni ? isAdmin() : bisaUbahSiswa(r), terbatas = !alumni && hasRole('guru');
  const dok = parseDok(r.dokumen);
  const foto = r.fotoUrl ? `<div class="photo"><img src="${esc(fotoSrc(r.fotoUrl))}" alt="Foto ${esc(r.nama)}" referrerpolicy="no-referrer"></div>` : `<div class="photo">${esc(initials(r.nama))}</div>`;
  const status = alumni ? '<span class="pill p-info">Lulus</span>' : pillStatus(r.status);
  const sub = alumni ? `Tahun Masuk ${r.tahunMasuk} · Lulus Tahun ${r.tahunLulus}` : `Kelas ${r.kelas} · Tahun Masuk ${r.tahunMasuk}`;
  const pribadi = terbatas ? [['Jenis Kelamin', JK[r.jk] || '']] : [['Jenis Kelamin', JK[r.jk] || ''], ['Tempat, Tanggal Lahir', esc((r.tempatLahir ? r.tempatLahir + ', ' : '') + fmtTgl(r.tglLahir))], ['Agama', esc(r.agama)], ['Nama Orang Tua / Wali', esc(r.namaWali)], ['Nomor HP Wali', r.hpWali ? `<span class="mono">${esc(r.hpWali)}</span>` : ''], ['Alamat', esc(r.alamat), 1]];
  const akad = alumni ? [['Tahun Masuk', r.tahunMasuk], ['Tahun Lulus', r.tahunLulus], ['Nilai Ujian Sekolah', `<b class="mono" style="font-size:18px">${num(r.nilaiUjian).toFixed(2)}</b>`], ['Catatan', esc(r.catatan), 1]] : [['Kelas', 'Kelas ' + r.kelas], ['Tahun Masuk', r.tahunMasuk], ['Status', pillStatus(r.status)], ['Tahun Lulus', r.tahunLulus], ['Keterangan', esc(r.keterangan), 1]];
  const key = jenis + '-ubah';
  return `<div class="grid g-sp" style="align-items:start">
    <div class="col gap-xl">
      <section class="card row wrap gap-xl" style="justify-content:space-between">
        <div class="row gap-xl" style="min-width:0">${foto}<div class="col" style="gap:4px;min-width:0">
          <div class="row wrap"><h2 class="h-md">${esc(r.nama)}</h2>${status}</div>
          <div class="row wrap gap-l muted mono"><span>NIS: ${esc(r.nis)}</span><span>NISN: ${esc(r.nisn)}</span></div><span class="muted">${sub}</span>
          ${ubah ? `<button class="btn btn-g sm" style="align-self:flex-start;margin-left:-12px" data-act="foto-ganti" data-jenis="${jenis}" data-id="${r.id}">${ic('camera', 'ic-s')}<span>${r.fotoUrl ? 'Ganti Foto' : 'Unggah Foto'}</span></button>` : ''}
        </div></div>
      </section>
      ${terbatas ? `<div class="note">${ic('info', 'ic-s')}<span>Akses Anda terbatas. Data pribadi dan dokumen hanya dapat dilihat oleh Admin dan Wali Kelas yang bersangkutan.</span></div>` : ''}
      <section class="card col gap-l"><h3 class="h-sm">Data Pribadi &amp; Orang Tua</h3>${dl(pribadi)}</section>
      <section class="card col gap-l"><h3 class="h-sm">${alumni ? 'Ringkasan Kelulusan' : 'Data Akademik'}</h3>${dl(akad)}</section>
      <section class="card col gap-l"><div class="row between wrap"><h3 class="h-sm">Nilai &amp; Kehadiran per Semester</h3>${alumni ? '' : `<button class="btn btn-o sm" data-act="nav" data-id="nilai">${ic('notebook-pen', 'ic-s')}<span>Input Nilai</span></button>`}</div><div id="nl-ringkas"></div></section>
    </div>
    <div class="col gap-xl">
      ${terbatas ? '' : `<section class="card col gap-l"><div class="row between"><h3 class="h-sm">Dokumen Pendukung</h3>${ubah ? `<button class="btn btn-o sm" data-act="dok-tambah" data-jenis="${jenis}" data-id="${r.id}">${ic('upload', 'ic-s')}<span>Unggah</span></button>` : ''}</div>
        ${dok.length ? dok.map(d => `<div class="doc"><div class="ico">${ic(/^image\//.test(d.mime) ? 'image' : 'file-text', 'ic-s')}</div><div class="t"><b>${esc(d.nama)}</b><span class="muted" style="font-size:12px">${d.pending ? 'Mengunggah…' : fmtTgl(d.tgl)}</span></div>
          ${d.pending ? '<span class="spin" style="width:16px;height:16px;border:2px solid var(--text-2);border-right-color:transparent;border-radius:9999px;animation:rot .7s linear infinite"></span>' : `<button class="icon-btn sm" data-act="dok-lihat" data-url="${esc(d.url)}" data-nama="${esc(d.nama)}" data-mime="${esc(d.mime)}" aria-label="Lihat ${esc(d.nama)}">${ic('eye', 'ic-s')}</button>${ubah ? `<button class="icon-btn sm" style="color:var(--danger)" data-act="dok-hapus" data-jenis="${jenis}" data-id="${r.id}" data-doc="${d.id}" aria-label="Hapus ${esc(d.nama)}">${ic('trash-2', 'ic-s')}</button>` : ''}`}</div>`).join('') : `<div class="empty" style="padding:24px 8px"><p>Belum ada dokumen. ${ubah ? 'Unggah akta kelahiran, KK, atau rapor.' : ''}</p></div>`}
      </section>`}
    </div></div>`;
}
VIEWS['siswa-detail'] = {
  title: 'Buku Induk Siswa', detail: true,
  render(root, p) {
    const r = siswaById(p.id);
    if (!r) { root.innerHTML = `<div class="card">${kosong('Data siswa tidak ditemukan atau telah dihapus.', '<button class="btn btn-p" data-act="back">Kembali</button>')}</div>`; return; }
    const lanjut = isAdmin() || hasRole('wali');
    root.innerHTML = `<div class="page-h"><nav class="crumb" aria-label="Breadcrumb"><a data-act="nav" data-id="siswa" tabindex="0" role="link">Siswa</a><span>/</span><span>Buku Induk Siswa</span></nav>
      <div class="acts">${bisaUbahSiswa(r) ? `<button class="btn btn-o" data-act="siswa-ubah" data-id="${r.id}">${ic('pencil', 'ic-s')}<span>Ubah</span></button>` : ''}${lanjut ? `<button class="btn btn-o" data-act="excel1" data-jenis="siswa" data-id="${r.id}">${ic('file-spreadsheet', 'ic-s')}<span>Unduh Excel</span></button>` : ''}<button class="btn btn-p" data-act="cetak" data-jenis="siswa" data-id="${r.id}">${ic('printer', 'ic-s')}<span>Cetak PDF</span></button></div></div>${detailHTML(r, 'siswa')}`;
    isiRingkasNilai(r, 'siswa');
  }
};

/* ---------- Form siswa (tambah / ubah) ---------- */
function unik(k, v, id) {
  const d = S.DB.siswa.concat(S.DB.alumni).find(s => String(s[k]) === v && s.id !== id);
  return d ? `${k.toUpperCase()} ${v} sudah digunakan oleh ${d.nama}.` : '';
}
const AGAMA = ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'].map(a => [a, a]);
function tahunOpsi(dari, ke) { const o = []; for (let y = ke; y >= dari; y--) o.push([y, y]); return o; }
function defSiswa(id, edit, rec) {
  const wali = hasRole('wali'), lulus = rec && rec.status === 'lulus';
  return [
    { k: 'nis', l: 'NIS', req: 1, mono: 1, max: 20, ph: 'Contoh: 2024001', v: v => vAngka(3, 20, 'NIS')(v) || unik('nis', v, id) },
    { k: 'nisn', l: 'NISN', req: 1, mono: 1, max: 10, ph: '10 digit', v: v => vAngka(10, 10, 'NISN')(v) || unik('nisn', v, id) },
    { k: 'nama', l: 'Nama Lengkap', req: 1, max: 100, full: 1 },
    { k: 'jk', l: 'Jenis Kelamin', req: 1, t: 'radio', opts: [['L', 'Laki-laki'], ['P', 'Perempuan']] },
    { k: 'agama', l: 'Agama', req: 1, t: 'select', opts: AGAMA, ph: 'Pilih agama' },
    { k: 'tempatLahir', l: 'Tempat Lahir', req: 1, max: 60 },
    { k: 'tglLahir', l: 'Tanggal Lahir', req: 1, t: 'date', v: v => (isNaN(new Date(v)) || new Date(v) > new Date()) ? 'Tanggal lahir tidak valid.' : '' },
    { k: 'namaWali', l: 'Nama Orang Tua / Wali', req: 1, max: 100 },
    { k: 'hpWali', l: 'Nomor HP Wali', req: 1, t: 'tel', mono: 1, max: 15, ph: '08xxxxxxxxxx', v: v => /^\d{8,15}$/.test(v) ? '' : 'Nomor HP hanya boleh berisi angka (8–15 digit).' },
    { k: 'alamat', l: 'Alamat', req: 1, t: 'textarea', full: 1, max: 250 },
    { k: 'kelas', l: 'Kelas', req: 1, t: 'select', opts: [1, 2, 3, 4, 5, 6].map(k => [k, 'Kelas ' + k]), dis: wali && edit },
    { k: 'tahunMasuk', l: 'Tahun Masuk', req: 1, t: 'select', opts: tahunOpsi(thisYear() - 12, thisYear() + 1) },
    { k: 'status', l: 'Status', req: 1, t: 'select', opts: lulus ? [['lulus', 'Lulus']] : [['aktif', 'Aktif'], ['pindah', 'Pindah']], dis: lulus },
    { k: 'keterangan', l: 'Keterangan', t: 'textarea', full: 1, max: 250, ph: 'Catatan tambahan (opsional)' }
  ];
}
VIEWS['siswa-form'] = {
  title: p => p.id ? 'Ubah Siswa' : 'Tambah Siswa', detail: true, always: true, form: true,
  render(root, p) {
    const rec = p.id ? siswaById(p.id) : null;
    if (p.id && !rec) { root.innerHTML = `<div class="card">${kosong('Data siswa tidak ditemukan.')}</div>`; return; }
    S.formFoto = null; S.formDefs = defSiswa(p.id || '', !!rec, rec);
    const vals = rec || { status: 'aktif', kelas: ui('siswa', SISWA_DEF()).kelas || 1, tahunMasuk: thisYear(), agama: 'Islam' };
    root.innerHTML = `<nav class="crumb" aria-label="Breadcrumb"><a data-act="back" tabindex="0" role="link">Siswa</a><span>/</span><span>${rec ? 'Ubah Siswa' : 'Tambah Siswa'}</span></nav>
      <form class="card col gap-xl" id="frmSiswa" novalidate>
        <div class="row gap-xl wrap"><div class="photo" id="fPrev">${rec && rec.fotoUrl ? `<img src="${esc(fotoSrc(rec.fotoUrl))}" alt="" referrerpolicy="no-referrer">` : esc(rec ? initials(rec.nama) : '+')}</div>
          <div class="col" style="gap:4px"><span class="lbl">Foto Siswa</span><span class="hint">JPG/PNG/WebP, otomatis dikecilkan agar ringan.</span><div><button type="button" class="btn btn-o sm" data-act="foto-form">${ic('camera', 'ic-s')}<span>Pilih Foto</span></button></div><input type="file" id="fFoto" accept="image/jpeg,image/png,image/webp" hidden></div></div>
        <div class="form-grid">${formHTML(S.formDefs, vals, 'f_')}</div>
        <div class="row" style="justify-content:flex-end;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-o" data-act="back">Batal</button><button type="submit" class="btn btn-p">${ic('check', 'ic-s')}<span>Simpan</span></button></div>
      </form>`;
  }
};
function simpanSiswaForm() {
  const root = $('#v-siswa-form'), p = S.vp, defs = S.formDefs;
  const { out, errs } = bacaForm(root, defs, 'f_');
  if (!tampilError(root, defs, errs, 'f_')) return;
  const baru = !p.id, now = new Date().toISOString();
  const f = { nis: out.nis, nisn: out.nisn, nama: out.nama, jk: out.jk, tempatLahir: out.tempatLahir, tglLahir: out.tglLahir, agama: out.agama, alamat: out.alamat, namaWali: out.namaWali, hpWali: out.hpWali, kelas: +out.kelas, tahunMasuk: +out.tahunMasuk, status: out.status, keterangan: out.keterangan };
  let rec;
  if (baru) { rec = Object.assign({ id: uuid(), tahunLulus: '', fotoUrl: S.formFoto || '', dokumen: '[]', createdAt: now, updatedAt: now }, f); S.DB.siswa.push(rec); }
  else { rec = siswaById(p.id); if (hasRole('wali')) f.kelas = rec.kelas; Object.assign(rec, f, { updatedAt: now }); }
  const foto = S.formFoto, kirim = Object.assign({ id: rec.id }, f);
  enqueue(() => rpc('simpanSiswa', S.tok, kirim, baru));
  if (foto) enqueue(() => rpc('unggahBerkas', S.tok, { jenis: 'siswa', id: rec.id, tipe: 'foto', nama: 'foto.jpg', mime: 'image/jpeg', data: foto.split(',')[1], label: 'foto' }), { ok: r => { rec.fotoUrl = r.fotoUrl; sentuh(); } });
  if (isAdmin()) ui('siswa', SISWA_DEF()).kelas = rec.kelas;
  sentuh(); toast(baru ? 'Siswa berhasil ditambahkan.' : 'Data siswa berhasil disimpan.');
  tampilkan('siswa-detail', { id: rec.id });
}
async function hapusSiswaAksi(id) {
  const s = siswaById(id); if (!s) return;
  if (!await konfirmasi({ title: 'Hapus Siswa', msg: `Hapus data ${s.nama} (NIS ${s.nis}) secara permanen? Tindakan ini tidak dapat dibatalkan.`, ok: 'Hapus', danger: true })) return;
  S.DB.siswa = S.DB.siswa.filter(x => x.id !== id);
  const dariDetail = S.view === 'siswa-detail';
  sentuh(); if (dariDetail) kembali('siswa');
  enqueue(() => rpc('hapusSiswa', S.tok, id)); toast('Data siswa dihapus.');
}
