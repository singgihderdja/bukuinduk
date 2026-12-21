/* =====================================================================
 *  KONFIGURASI FRONTEND - ISI SEBELUM PUSH KE GITHUB
 *  Ganti GAS_URL dengan URL Web App Apps Script Anda (berakhiran /exec).
 *  URL ini memang publik; semua data tetap dilindungi login dan token.
 * ===================================================================== */
'use strict';
const GAS_URL = 'https://script.google.com/macros/s/AKfycbx7z-8Gnyl4knqmvbkmV9hA-eOv6YM8uufusc70EbGhYo8-87TgwK2n2cDrL61Cvj4j/exec';
const APP_VERSI = '20261221';

/* Tampilan awal halaman login (sebelum data dari server tiba). Diperbarui otomatis dari server & disimpan di perangkat. */
let BOOT = { namaApp: 'Buku Induk SD Negeri 1 Tejorejo', namaSekolah: 'SD Negeri 1 Tejorejo', logoData: 'img/logo-default.png', warnaUtama: '#1E3A5F', warnaSekunder: '#F5F7FA', warnaAksen: '#2A9D8F' };
try { const c = JSON.parse(localStorage.getItem('bi_pub') || 'null'); if (c && c.namaApp) BOOT = Object.assign(BOOT, c); } catch (e) { /* abaikan */ }
