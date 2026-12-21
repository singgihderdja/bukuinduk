'use strict';
/* =====================================================================
 *  BUKU INDUK DIGITAL — JavaScript.html
 *  Arsitektur gas-instant-ux:
 *   • SPA: seluruh tampilan ada di DOM, pindah halaman = 0 ms (tanpa muat ulang halaman)
 *   • Data dimuat SEKALI (login/bootstrap) → filter, cari, urut, hitung statistik di klien
 *   • Optimistic UI: perubahan tampil seketika, disinkronkan ke server lewat antrean latar
 *   • Stale-while-revalidate: cache localStorage tampil dulu, data segar menyusul
 * ===================================================================== */

/* ---------- Utilitas ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (n, c = '') => `<i data-lucide="${n}" class="${c}" aria-hidden="true"></i>`;
const icons = () => { try { if (window.lucide) lucide.createIcons(); } catch (e) { /* ikon gagal: abaikan */ } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const idle = fn => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 60));
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const uuid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
const LS = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* penuh/diblokir */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* abaikan */ } }
};
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const fmtTgl = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? `${+m[3]} ${BULAN[+m[2] - 1]} ${m[1]}` : (s || '—'); };
const initials = n => String(n || '?').replace(/[^A-Za-z\u00C0-\u024F ]/g, '').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
const JK = { L: 'Laki-laki', P: 'Perempuan' };
const PERAN = { admin: 'Admin', wali: 'Wali Kelas', guru: 'Guru / Tendik' };
const STATUS_PILL = { aktif: ['p-ok', 'Aktif'], pindah: ['p-warn', 'Pindah'], lulus: ['p-info', 'Lulus'] };
const pillStatus = s => { const p = STATUS_PILL[s] || ['p-neu', s || '—']; return `<span class="pill ${p[0]}">${p[1]}</span>`; };
const fileId = u => { const m = String(u || '').match(/[-\w]{25,}/); return m ? m[0] : ''; };
const fotoSrc = u => !u ? '' : (String(u).indexOf('data:') === 0 ? u : `https://drive.google.com/thumbnail?id=${fileId(u)}&sz=w400`);
const avatarHTML = (rec, cls) => rec.fotoUrl ? `<span class="${cls}"><img src="${esc(fotoSrc(rec.fotoUrl))}" alt="" loading="lazy" referrerpolicy="no-referrer"></span>` : `<span class="${cls}">${esc(initials(rec.nama))}</span>`;
const thisYear = () => new Date().getFullYear();
const num = v => (v === '' || v == null || isNaN(v)) ? 0 : Number(v);
function sortBy(arr, k, dir) {
  return arr.slice().sort((a, b) => {
    const x = a[k], y = b[k];
    const c = (typeof x === 'number' && typeof y === 'number') ? x - y : String(x == null ? '' : x).localeCompare(String(y == null ? '' : y), 'id', { numeric: true, sensitivity: 'base' });
    return c * dir;
  });
}

/* ---------- State ---------- */
const S = { tok: null, me: null, DB: null, view: null, vp: {}, hist: [], ui: {}, hash: '', lastLoad: 0, pendingBoot: null };
const Q = [];
let drainRunning = false;
const hasRole = (...r) => S.me && r.indexOf(S.me.peran) >= 0;
const isAdmin = () => hasRole('admin');

/* ---------- Tema & warna ---------- */
function setTema(t, simpan) {
  document.documentElement.dataset.theme = t;
  if (simpan) LS.set('bi_tema', t);
  const b = $('[data-act=tema]'); if (b) { b.innerHTML = ic(t === 'dark' ? 'sun' : 'moon'); icons(); }
  const m = $('meta[name=theme-color]'); if (m) m.content = t === 'dark' ? '#0F1B2D' : getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#1E3A5F';
}
function initTema() {
  const mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  const simpan = LS.get('bi_tema');
  setTema(simpan || (mq && mq.matches ? 'dark' : 'light'), false);
  if (mq && mq.addEventListener) mq.addEventListener('change', e => { if (!LS.get('bi_tema')) setTema(e.matches ? 'dark' : 'light', false); });
}
const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const kontras = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const warnaTeks = hex => kontras(hex, '#FFFFFF') >= kontras(hex, '#00201C') ? '#FFFFFF' : '#00201C';
const HEX = /^#[0-9a-fA-F]{6}$/;
const WARNA_BAWAAN = { warnaUtama: '#1E3A5F', warnaSekunder: '#F5F7FA', warnaAksen: '#2A9D8F' };
function applyColors(s) {
  const r = document.documentElement.style;
  const u = HEX.test(s.warnaUtama) ? s.warnaUtama : WARNA_BAWAAN.warnaUtama, a = HEX.test(s.warnaAksen) ? s.warnaAksen : WARNA_BAWAAN.warnaAksen, b = HEX.test(s.warnaSekunder) ? s.warnaSekunder : WARNA_BAWAAN.warnaSekunder;
  r.setProperty('--primary', u); r.setProperty('--on-primary', warnaTeks(u));
  r.setProperty('--accent', a); r.setProperty('--on-accent', warnaTeks(a)); r.setProperty('--bg-user', b);
}
function applyIdentity(s) {
  const app = s.namaApp || 'Buku Induk', sek = s.namaSekolah || '';
  document.title = app;
  const logo = s.logoData || '';
  ['#lgLogo', '#sbLogo'].forEach(q => { const i = $(q); if (i && i.getAttribute('src') !== logo) i.src = logo; });
  const lower = app.toLowerCase().indexOf(sek.toLowerCase());
  let t1 = app, t2 = sek;
  if (sek && lower >= 0) { t1 = (app.slice(0, lower) + app.slice(lower + sek.length)).trim() || app; }
  const sb = $('#sbName'); if (sb) { sb.textContent = t2 || t1; sb.previousElementSibling.textContent = t1; }
  $('#lgTitle').textContent = t1 === app && !sek ? app : (t1 === 'Buku Induk' ? 'Buku Induk Digital' : t1);
  $('#lgSub').textContent = sek || '';
}

/* ---------- Toast, modal, konfirmasi ---------- */
function toast(msg, type = 'ok', ms = 3800) {
  const t = document.createElement('div');
  t.className = 'toast ' + (type === 'er' ? 'er' : 'ok'); t.setAttribute('role', type === 'er' ? 'alert' : 'status');
  t.innerHTML = `${ic(type === 'er' ? 'alert-triangle' : 'check', 'ic-s')}<span>${esc(msg)}</span>`;
  $('#toasts').appendChild(t); icons();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 220); }, ms);
}
const modalStack = [];
function modal({ title, body, foot = '', size = '', onOpen }) {
  const w = document.createElement('div');
  w.className = 'mwrap'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
  w.innerHTML = `<div class="modal ${size}"><div class="m-h"><h2 class="h-sm">${esc(title)}</h2><button class="icon-btn sm" data-m="x" aria-label="Tutup">${ic('x')}</button></div><div class="m-b">${body}</div>${foot ? `<div class="m-f">${foot}</div>` : ''}</div>`;
  const prev = document.activeElement;
  const m = { el: w, close() { w.remove(); modalStack.splice(modalStack.indexOf(m), 1); if (prev && prev.focus) try { prev.focus(); } catch (e) { /* abaikan */ } }, $: q => $(q, w) };
  w.addEventListener('mousedown', e => { if (e.target === w) m.close(); });
  w.querySelector('[data-m=x]').onclick = m.close;
  $('#modalRoot').appendChild(w); modalStack.push(m); icons();
  const f = w.querySelector('input:not([type=hidden]),select,textarea,.btn'); if (f && matchMedia('(hover:hover)').matches) f.focus();
  if (onOpen) onOpen(m);
  return m;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && modalStack.length) modalStack[modalStack.length - 1].close(); });
function konfirmasi({ title, msg, ok = 'Ya, Lanjutkan', danger = false, html = '' }) {
  return new Promise(res => {
    const m = modal({
      title, body: `<p>${esc(msg)}</p>${html}`,
      foot: `<button class="btn btn-o" data-m="no">Batal</button><button class="btn ${danger ? 'btn-d' : 'btn-p'}" data-m="ok">${esc(ok)}</button>`
    });
    let selesai = false;
    const tutup = v => { if (selesai) return; selesai = true; m.close(); res(v); };
    m.$('[data-m=ok]').onclick = () => tutup(true); m.$('[data-m=no]').onclick = () => tutup(false);
    m.$('[data-m=x]').onclick = () => tutup(false);
    m.el.addEventListener('mousedown', e => { if (e.target === m.el) tutup(false); });
  });
}
function overlay(msg) {
  const o = document.createElement('div'); o.className = 'ovl'; o.setAttribute('role', 'alert');
  o.innerHTML = `<div class="big"></div><p class="lbl" id="ovlMsg">${esc(msg)}</p>`; document.body.appendChild(o);
  return { set: t => { const e = $('#ovlMsg', o); if (e) e.textContent = t; }, close: () => o.remove() };
}

/* ---------- Form builder (validasi klien, pesan di bawah field) ---------- */
function fieldHTML(f, v, pre) {
  const id = pre + f.k, val = v == null ? '' : v, req = f.req ? '<span class="req" aria-hidden="true"> *</span>' : '';
  const dis = f.dis ? 'disabled' : '';
  let ctl = '';
  if (f.t === 'radio') {
    ctl = `<div class="radio-row" role="radiogroup" aria-labelledby="${id}_l">${f.opts.map(o => `<label><input type="radio" name="${id}" value="${esc(o[0])}" ${String(val) === String(o[0]) ? 'checked' : ''} ${dis}>${esc(o[1])}</label>`).join('')}</div>`;
    return `<div class="field ${f.full ? 'full' : ''}" id="${id}_f"><span class="lb" id="${id}_l">${esc(f.l)}${req}</span>${ctl}<p class="err" id="${id}_e" role="alert" hidden></p></div>`;
  }
  if (f.t === 'select') ctl = `<select class="sel" id="${id}" ${dis}>${f.ph ? `<option value="">${esc(f.ph)}</option>` : ''}${f.opts.map(o => `<option value="${esc(o[0])}" ${String(val) === String(o[0]) ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
  else if (f.t === 'textarea') ctl = `<textarea class="ta" id="${id}" maxlength="${f.max || 250}" placeholder="${esc(f.ph || '')}" ${dis}>${esc(val)}</textarea>`;
  else ctl = `<input class="in ${f.mono ? 'mono' : ''}" id="${id}" type="${f.t || 'text'}" value="${esc(val)}" placeholder="${esc(f.ph || '')}" ${f.t === 'tel' || f.inputmode ? `inputmode="${f.inputmode || 'numeric'}"` : ''} ${f.max ? `maxlength="${f.max}"` : ''} ${f.t === 'date' ? `max="${new Date().toISOString().slice(0, 10)}"` : ''} ${f.t === 'number' ? `min="${f.min || 0}" max="${f.maxn || 100}" step="${f.step || 1}"` : ''} autocomplete="off" ${dis}>`;
  return `<div class="field ${f.full ? 'full' : ''}" id="${id}_f"><label for="${id}">${esc(f.l)}${req}</label>${ctl}${f.hint ? `<span class="hint">${esc(f.hint)}</span>` : ''}<p class="err" id="${id}_e" role="alert" hidden></p></div>`;
}
const formHTML = (defs, vals, pre) => defs.map(f => fieldHTML(f, vals[f.k], pre)).join('');
function bacaForm(root, defs, pre) {
  const out = {}, errs = {};
  defs.forEach(f => {
    let v;
    if (f.t === 'radio') { const r = root.querySelector(`input[name="${pre + f.k}"]:checked`); v = r ? r.value : ''; }
    else { const el = root.querySelector('#' + pre + f.k); v = el ? el.value : ''; }
    out[f.k] = String(v).trim();
  });
  defs.forEach(f => {
    const v = out[f.k]; let e = '';
    if (f.req && !v) e = f.l + ' wajib diisi.';
    else if (v && f.v) e = f.v(v, out) || '';
    if (e) errs[f.k] = e;
  });
  return { out, errs };
}
function tampilError(root, defs, errs, pre) {
  let first = null;
  defs.forEach(f => {
    const fe = root.querySelector('#' + pre + f.k + '_f'), pe = root.querySelector('#' + pre + f.k + '_e'); if (!fe) return;
    const e = errs[f.k]; fe.classList.toggle('bad', !!e); pe.hidden = !e; pe.innerHTML = e ? `${ic('alert-triangle', 'ic-s')}<span>${esc(e)}</span>` : '';
    if (e && !first) first = root.querySelector('#' + pre + f.k) || fe.querySelector('input');
  });
  icons(); if (first) first.focus();
  return !first;
}
const vAngka = (min, max, label) => v => /^\d+$/.test(v) && v.length >= min && v.length <= max ? '' : `${label} hanya boleh berisi angka${min === max ? ' (' + min + ' digit)' : ''}.`;

/* ---------- Sinkronisasi (antrean latar, optimistik) ---------- */
function setSync(state) {
  const el = $('#sync'); if (!el) return;
  const busy = Q.length > 0;
  el.className = 'sync' + (state === 'err' ? ' err' : busy ? ' busy' : '');
  el.querySelector('.tx').textContent = state === 'err' ? 'Gagal sinkron' : busy ? 'Menyimpan…' : 'Tersinkron';
}
function enqueue(run, { ok, fail } = {}) { Q.push({ run, ok, fail, n: 0 }); setSync(); drain(); }
async function drain() {
  if (drainRunning) return; drainRunning = true;
  while (Q.length) {
    const op = Q[0];
    try { const r = await op.run(); Q.shift(); if (op.ok) op.ok(r); setSync(); }
    catch (e) {
      if (e.net && op.n < 2) { op.n++; await sleep(1200 * op.n); continue; }
      Q.shift(); if (op.fail) op.fail(e);
      toast(e.message, 'er', 6000); setSync('err'); setTimeout(() => setSync(), 4000);
      Q.length = 0; await muatData(true);
    }
  }
  drainRunning = false; setSync();
  if (S.pendingBoot) { const d = S.pendingBoot; S.pendingBoot = null; terapkanData(d); }
}
window.addEventListener('beforeunload', e => { if (Q.length || (window.nilaiBelumSimpan && window.nilaiBelumSimpan())) { e.preventDefault(); e.returnValue = ''; } });

/* ---------- Data: terapkan, cache, muat ---------- */
function hitungStatistik() {
  const D = S.DB, st = D.stats;
  st.guru = D.pegawai.filter(p => p.jenis === 'guru').length; st.tendik = D.pegawai.filter(p => p.jenis === 'tendik').length;
  if (isAdmin()) {
    const pk = [0, 0, 0, 0, 0, 0]; D.siswa.forEach(s => { if (s.status === 'aktif' && s.kelas >= 1 && s.kelas <= 6) pk[s.kelas - 1]++; });
    st.perKelas = pk; st.aktif = pk.reduce((a, b) => a + b, 0); st.alumni = D.alumni.length;
    const pt = {}; D.alumni.forEach(a => { pt[a.tahunLulus] = (pt[a.tahunLulus] || 0) + 1; }); st.alumniPerTahun = pt;
  }
}
const simpanCache = debounce(() => { if (S.DB) LS.set('bi_cache', JSON.stringify(S.DB)); }, 500);
function terapkanData(d) {
  const h = JSON.stringify(d, (k, v) => k === 'ver' ? undefined : v);
  const pertama = !S.DB;
  if (!pertama && h === S.hash) { S.lastLoad = Date.now(); return; }
  const roleBerubah = !S.me || S.me.peran !== d.me.peran || S.me.kelas !== d.me.kelas;
  S.hash = h; S.DB = d; S.me = d.me; S.lastLoad = Date.now();
  LS.set('bi_cache', JSON.stringify(d));
  applyColors(d.settings); applyIdentity(d.settings);
  if (pertama || roleBerubah) { bangunNav(); }
  perbaruiUser(); sentuh();
}
async function muatData(diam) {
  try {
    const d = await rpc('bootstrap', S.tok);
    if (Q.length) { S.pendingBoot = d; return; }
    terapkanData(d);
  } catch (e) { if (!diam && !e.logic) toast('Tidak dapat memuat data terbaru. Menampilkan data tersimpan.', 'er'); }
}
/** Tandai semua tampilan kedaluwarsa; segarkan yang sedang tampil. */
function sentuh() {
  if (!S.DB) return;
  hitungStatistik(); simpanCache();
  $$('.view').forEach(v => { v.dataset.dirty = '1'; });
  badges();
  if (S.view) {
    const V = VIEWS[S.view], r = $('#v-' + S.view); if (!V || !r) return;
    const ae = document.activeElement, mengetik = ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && r.contains(ae) && !ae.hasAttribute('data-f');
    if (V.form || (mengetik && !V.refresh)) { r.dataset.dirty = '1'; return; }   // jangan hapus isian yang sedang diketik
    if (V.refresh && r.dataset.r) V.refresh(r, S.vp); else V.render(r, S.vp);
    r.dataset.dirty = '0'; r.dataset.r = '1'; icons();
  }
}

/* ---------- Autentikasi ---------- */
const tokenExp = t => { try { const p = JSON.parse(atob(String(t).split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))); return p.x; } catch (e) { return 0; } };
function sesiBerakhir() {
  if (!S.tok) return; keluarBersih(); toast('Sesi Anda telah berakhir. Silakan masuk kembali.', 'er', 6000);
}
function keluarBersih() {
  S.tok = null; S.me = null; S.DB = null; S.hash = ''; S.view = null; S.hist = []; S.ui = {}; Q.length = 0;
  LS.del('bi_tok'); LS.del('bi_cache'); LS.del('bi_kop'); S.kopImg = null; S.fotoCache = {}; S.nilai = {}; S.nilaiEdit = {}; S.nilaiSiswa = {};
  $$('.view').forEach(v => { v.innerHTML = ''; delete v.dataset.r; v.classList.remove('on'); });
  $('#app').hidden = true; $('#login').hidden = false; $('#lgPass').value = ''; $('#userPop').hidden = true;
  const s = BOOT; applyColors(s); applyIdentity(s);
}
async function prosesLogin(e) {
  e.preventDefault();
  const em = $('#lgEmail').value.trim(), pw = $('#lgPass').value, err = $('#lgErr');
  const tampil = m => { err.hidden = !m; err.textContent = m || ''; $('#lgPassF').classList.toggle('bad', !!m); };
  tampil('');
  if (!em || !pw) { tampil('Email dan kata sandi wajib diisi.'); return; }
  const b = $('#lgBtn'); b.disabled = true; b.innerHTML = '<span class="spin"></span><span>Memeriksa…</span>';
  try {
    const d = await rpc('login', em, pw);
    S.tok = d.token; LS.set('bi_tok', d.token); delete d.token;
    masukAplikasi(d);
  } catch (er) { tampil(er.message); $('#lgPass').focus(); }
  finally { b.disabled = false; b.innerHTML = '<span>Masuk</span>'; }
}
function masukAplikasi(d) {
  $('#login').hidden = true; $('#app').hidden = false;
  if (d) terapkanData(d);
  S.hist = []; go('dashboard', {}, { noHist: true }); setTema(document.documentElement.dataset.theme, false); icons(); siapkanIdle();
}
async function keluar() {
  const ya = Q.length ? await konfirmasi({ title: 'Keluar', msg: 'Masih ada perubahan yang sedang disimpan. Tetap keluar?', ok: 'Keluar', danger: true }) : true;
  if (ya) keluarBersih();
}

/* ---------- Navigasi SPA ---------- */
const VIEWS = {};
const MENU = [
  { id: 'dashboard', t: 'Dashboard', i: 'layout-dashboard' },
  { id: 'siswa', t: 'Siswa', i: 'users', b: () => S.DB.stats.aktif },
  { id: 'pegawai', t: 'Guru & Tendik', i: 'briefcase' },
  { id: 'mapel', t: 'Mata Pelajaran', i: 'book-open' },
  { id: 'wali', t: 'Wali Kelas', i: 'user-check' },
  { id: 'nilai', t: 'Nilai Semester', i: 'notebook-pen' },
  { sep: 1 },
  { id: 'kelulusan', t: 'Proses Kelulusan', i: 'graduation-cap', r: ['admin'] },
  { id: 'alumni', t: 'Alumni', i: 'archive', r: ['admin'], b: () => S.DB.stats.alumni },
  { id: 'laporan', t: 'Laporan', i: 'chart-column' },
  { id: 'pengaturan', t: 'Pengaturan', i: 'settings', r: ['admin'] }
];
const INDUK = { 'siswa-detail': 'siswa', 'siswa-form': 'siswa', 'pegawai-form': 'pegawai', 'alumni-detail': 'alumni' };
const menuUser = () => MENU.filter(m => m.sep || !m.r || m.r.indexOf(S.me.peran) >= 0);
function bangunNav() {
  const items = menuUser();
  $('#nav').innerHTML = items.map(m => m.sep ? '<hr>' : `<a role="button" tabindex="0" data-act="nav" data-id="${m.id}" data-nav="${m.id}"><span class="l">${ic(m.i)}<span>${esc(m.t)}</span></span>${m.b ? `<span class="nav-badge tnum" data-badge="${m.id}"></span>` : ''}</a>`).join('');
  const utama = ['dashboard', 'siswa', 'pegawai', isAdmin() ? 'alumni' : 'nilai'];
  const peta = Object.fromEntries(MENU.filter(m => m.id).map(m => [m.id, m]));
  const label = { dashboard: 'Home', siswa: 'Siswa', pegawai: 'Guru', alumni: 'Alumni', nilai: 'Nilai' };
  $('#bnav').innerHTML = utama.map(id => `<button data-act="nav" data-id="${id}" data-nav="${id}" aria-label="${esc(peta[id].t)}">${ic(peta[id].i)}<span>${label[id]}</span></button>`).join('') + `<button data-act="lainnya" aria-label="Menu lainnya">${ic('ellipsis')}<span>Lainnya</span></button>`;
  icons(); badges(); tandaiNav();
}
function badges() {
  if (!S.DB) return;
  menuUser().forEach(m => { if (m.b) { const e = $(`[data-badge="${m.id}"]`); if (e) e.textContent = m.b() || ''; if (e) e.hidden = !m.b(); } });
}
function tandaiNav() {
  const induk = INDUK[S.view] || S.view;
  $$('[data-nav]').forEach(a => { const on = a.dataset.nav === induk; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
}
function perbaruiUser() {
  const m = S.me; if (!m) return;
  $('#uNama').textContent = m.nama; $('#uAva').textContent = initials(m.nama);
  $('#uPeran').textContent = m.peran === 'wali' ? `Wali Kelas ${m.kelas}` : PERAN[m.peran];
  $('#tbTA').textContent = 'TA ' + S.DB.settings.tahunAjaran;
}
function go(id, params = {}, opt = {}) {
  if (!VIEWS[id] || !S.me) return;
  if (S.view && !opt.noHist && S.view !== id) S.hist.push({ id: S.view, params: S.vp });
  tampilkan(id, params);
}
function tampilkan(id, params) {
  const lama = S.view; if (lama && VIEWS[lama] && VIEWS[lama].leave) VIEWS[lama].leave();
  S.view = id; S.vp = params;
  const V = VIEWS[id], root = $('#v-' + id);
  $$('.view').forEach(v => v.classList.toggle('on', v === root));
  $('#tbTitle').textContent = typeof V.title === 'function' ? V.title(params) : V.title;
  if (!root.dataset.r || root.dataset.dirty === '1' || V.always) { V.render(root, params); root.dataset.r = '1'; root.dataset.dirty = '0'; icons(); }
  $('#btnBack').hidden = !V.detail;
  tandaiNav(); tutupMenu(); window.scrollTo(0, 0);
}
function kembali(fallback = 'dashboard') {
  const h = S.hist.pop();
  if (h) tampilkan(h.id, h.params); else tampilkan(fallback, {});
}
function tutupMenu() { $('#sidebar').classList.remove('open'); $('#scrim').classList.remove('on'); }
function siapkanIdle() {
  ['siswa', 'pegawai', 'mapel', 'wali', 'alumni', 'laporan'].forEach((id, i) => idle(() => {
    const r = $('#v-' + id), V = VIEWS[id];
    if (r && V && S.DB && !r.dataset.r && !(V.admin && !isAdmin())) { try { V.render(r, {}); r.dataset.r = '1'; r.dataset.dirty = '0'; icons(); } catch (e) { /* render awal gagal: dirender saat dibuka */ } }
  }));
}

/* ---------- Tabel generik: pager, sort ---------- */
const PER = 20;
function pagerHTML(total, page, v) {
  const n = Math.max(1, Math.ceil(total / PER)); page = Math.min(page, n);
  const dari = total ? (page - 1) * PER + 1 : 0, ke = Math.min(total, page * PER);
  const p = [];
  for (let i = 1; i <= n; i++) if (i === 1 || i === n || Math.abs(i - page) <= 1) p.push(i); else if (p[p.length - 1] !== '…') p.push('…');
  return `<div class="pager"><span class="muted tnum">Menampilkan ${dari}–${ke} dari ${total}</span><div class="pg" role="navigation" aria-label="Halaman">
    <button data-act="page" data-v="${v}" data-p="${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="Sebelumnya">${ic('chevron-left', 'ic-s')}</button>
    ${p.map(i => i === '…' ? '<span class="muted" style="padding:6px">…</span>' : `<button class="${i === page ? 'on' : ''}" data-act="page" data-v="${v}" data-p="${i}" ${i === page ? 'aria-current="page"' : ''}>${i}</button>`).join('')}
    <button data-act="page" data-v="${v}" data-p="${page + 1}" ${page >= n ? 'disabled' : ''} aria-label="Berikutnya">${ic('chevron-right', 'ic-s')}</button></div></div>`;
}
const thSort = (v, k, label, u) => `<th class="sort" data-act="sort" data-v="${v}" data-k="${k}" aria-sort="${u.sort === k ? (u.dir > 0 ? 'ascending' : 'descending') : 'none'}">${label}${u.sort === k ? ' ' + (u.dir > 0 ? '↑' : '↓') : ''}</th>`;
const kosong = (msg, cta = '') => `<div class="empty"><div class="ico">${ic('search')}</div><p>${esc(msg)}</p>${cta}</div>`;
const ui = (k, def) => (S.ui[k] = S.ui[k] || def);
const pegById = id => S.DB.pegawai.find(p => p.id === id);
const siswaById = id => S.DB.siswa.find(s => s.id === id);
const alumniById = id => S.DB.alumni.find(s => s.id === id);
function bisaUbahSiswa(s) { return isAdmin() || (hasRole('wali') && s.kelas === S.me.kelas); }
function daftarTA() {
  const set = {}; set[S.DB.settings.tahunAjaran] = 1;
  S.DB.wali.forEach(w => set[w.tahunAjaran] = 1);
  try { JSON.parse(S.DB.settings.daftarTA || '[]').forEach(t => set[t] = 1); } catch (e) { /* abaikan */ }
  return Object.keys(set).sort().reverse();
}
