/* =====================================================================
 *  API - komunikasi dengan backend Google Apps Script (REST JSON)
 *  ATURAN CORS GAS: POST wajib Content-Type "text/plain;charset=utf-8"
 *  (application/json memicu preflight OPTIONS yang ditolak Apps Script).
 * ===================================================================== */
'use strict';
const API_WAKTU_MS = 120000;
const urlBelumDiisi = () => !GAS_URL || /ISI_DENGAN|XXXX/.test(GAS_URL);

/** Panggil fungsi backend: rpc('nama', arg1, arg2, ...) -> Promise<data>. */
async function rpc(fn, ...args) {
  if (urlBelumDiisi()) { const e = new Error('URL backend belum diisi. Buka js/config.js lalu isi GAS_URL dengan URL Web App (/exec).'); e.logic = true; throw e; }
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), API_WAKTU_MS);
  let r;
  try {
    const res = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: fn, args }), signal: ac.signal, redirect: 'follow' });
    try { r = await res.json(); } catch (e) { const x = new Error('Server tidak mengirim jawaban yang valid. Pastikan Web App di-deploy dengan akses "Siapa saja" dan URL-nya benar.'); x.pesanSendiri = true; throw x; }
  } catch (er) {
    const e = new Error(er.name === 'AbortError' ? 'Server terlalu lama menjawab. Coba lagi.' : (er.pesanSendiri ? er.message : 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.'));
    e.net = true; throw e;
  } finally { clearTimeout(t); }
  if (r && r.success === false) {
    if (r.message === 'SESI_BERAKHIR') sesiBerakhir();
    const e = new Error(r.message === 'SESI_BERAKHIR' ? 'Sesi Anda telah berakhir. Silakan masuk kembali.' : (r.message || 'Terjadi kesalahan.')); e.logic = true; throw e;
  }
  return r ? r.data : null;
}

/** Ambil nama, logo, dan warna sekolah (publik) untuk tampilan login; sekaligus "membangunkan" server. */
async function muatPublik() {
  if (urlBelumDiisi()) return;
  try {
    const res = await fetch(GAS_URL + '?action=publik', { cache: 'no-store' }), r = await res.json();
    if (r && r.success && r.data) {
      BOOT = Object.assign({}, BOOT, r.data);
      try { localStorage.setItem('bi_pub', JSON.stringify(BOOT)); } catch (e) { /* penyimpanan penuh/diblokir */ }
      if (!S.tok) { applyColors(BOOT); applyIdentity(BOOT); }
    }
  } catch (e) { /* offline atau server belum siap: pakai tampilan tersimpan */ }
}
