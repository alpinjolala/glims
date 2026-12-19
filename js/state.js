/**
 * State terpusat, utilitas pemformatan, modal, lightbox, changelog versi,
 * dan kontrol antarmuka GLiMS v1.0.0.
 */
window.AppState = {
  version: '1.0.0',
  user: null,
  token: '',
  opac: null,
  member: null,
  admin: null,
  biblioCache: null,
  circCache: null,
  membersCache: null,
  beritaCache: null,
  route: { path: '/opac', param: '' },
  theme: localStorage.getItem('glims_theme') || localStorage.getItem('sp_theme') || 'light',
  sidebarOpen: false,
  sidebarCollapsed: localStorage.getItem('glims_sidebar_collapsed') === '1',
  captchaAnswer: 0
};

window.UI = (function () {
  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtRp(n) {
    const sym = (window.AppState.opac && window.AppState.opac.settings && window.AppState.opac.settings.MATA_UANG_SIMBOL) || 'Rp';
    return sym + ' ' + Math.round(Number(n || 0)).toLocaleString('id-ID');
  }

  function fmtDate(d) {
    if (!d) return '-';
    const s = String(d).slice(0, 10);
    const p = s.split('-');
    if (p.length !== 3) return s;
    const bln = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    return Number(p[2]) + ' ' + (bln[Number(p[1]) - 1] || p[1]) + ' ' + p[0];
  }

  function terbilang(n) {
    n = Math.floor(Math.abs(Number(n || 0)));
    const s = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
    if (n < 12) return s[n];
    if (n < 20) return terbilang(n - 10) + ' belas';
    if (n < 100) return terbilang(Math.floor(n / 10)) + ' puluh ' + terbilang(n % 10);
    if (n < 200) return 'seratus ' + terbilang(n - 100);
    if (n < 1000) return terbilang(Math.floor(n / 100)) + ' ratus ' + terbilang(n % 100);
    if (n < 2000) return 'seribu ' + terbilang(n - 1000);
    if (n < 1000000) return terbilang(Math.floor(n / 1000)) + ' ribu ' + terbilang(n % 1000);
    if (n < 1000000000) return terbilang(Math.floor(n / 1000000)) + ' juta ' + terbilang(n % 1000000);
    return String(n);
  }

  function copyrightText() {
    return '\u00A9 ' + new Date().getFullYear() + ' GLiMS oleh Muhammad Alfin Ramadhan, M.A.';
  }

  function getChangelogList() {
    const fromOpac = window.AppState.opac && window.AppState.opac.changelog;
    const fromAdmin = window.AppState.admin && window.AppState.admin.changelog;
    if (Array.isArray(fromAdmin) && fromAdmin.length) return fromAdmin;
    if (Array.isArray(fromOpac) && fromOpac.length) return fromOpac;
    return [{
      version: '1.0.0',
      date: '2026-12-19',
      title: 'Rilis Perdana Gemini Library Management System (GLiMS)',
      items: [
        'Identitas resmi Gemini Library Management System (GLiMS) v1.0.0.',
        'Login Google OAuth 2.0, Banner Slider/Video, dan Standar Bibliografi ISBD 8 Daerah.',
        'Perbaikan Buku Tamu live + Asal Institusi + pilihan keperluan Lainnya.',
        'Modul Berita Perpustakaan, Chat Pustakawan ber-penilaian + rekap email, serta kustomisasi Kop Surat dan Peta Footer.',
        'Cetak label punggung buku berwarna presisi (7,5x4 cm, 6x3 cm, 6x4 cm) dan barcode multi-ukuran.'
      ]
    }];
  }

  function openChangelog() {
    const list = getChangelogList();
    const html = '<div style="display:flex;flex-direction:column;gap:14px">' +
      list.map(function (c) {
        return '<div style="border:1px solid var(--border-color);border-left:4px solid var(--brand-blue);border-radius:10px;padding:14px 16px;background:var(--bg-canvas)">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px">' +
            '<strong>GLiMS v' + esc(c.version) + ' : ' + esc(c.title) + '</strong>' +
            '<span class="badge badge-blue tabular">' + fmtDate(c.date) + '</span>' +
          '</div>' +
          '<ul style="margin:8px 0 0;padding-left:18px;color:var(--text-secondary);font-size:13.5px;display:flex;flex-direction:column;gap:5px">' +
            (c.items || []).map(function (it) { return '<li>' + esc(it) + '</li>'; }).join('') +
          '</ul>' +
        '</div>';
      }).join('') +
    '</div>';
    openModal('Catatan Pembaruan Versi GLiMS', html, '<button type="button" class="btn btn-primary btn-sm" onclick="UI.closeModal()">Tutup</button>');
  }

  function toast(msg, type) {
    const c = document.getElementById('toast-container');
    if (!c) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');
    const iconName = type === 'success' ? 'check' : (type === 'error' ? 'x' : 'bell');
    el.innerHTML = '<span>' + window.Icons.get(iconName, 17) + '</span><div>' + esc(msg) + '</div>';
    c.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transition = 'opacity 180ms ease';
      setTimeout(function () { el.remove(); }, 200);
    }, 3600);
  }

  function openModal(title, bodyHtml, footerHtml, sizeClass) {
    const root = document.getElementById('modal-root');
    root.classList.remove('hidden');
    root.setAttribute('aria-hidden', 'false');
    root.innerHTML = '<div class="modal-box ' + (sizeClass || '') + '" role="dialog" aria-modal="true" onclick="event.stopPropagation()">' +
      '<div class="modal-header"><h3 style="font-size:17px">' + esc(title) + '</h3>' +
      '<button type="button" class="btn-icon" onclick="UI.closeModal()" aria-label="Tutup jendela">' + window.Icons.get('x', 18) + '</button></div>' +
      '<div class="modal-body">' + bodyHtml + '</div>' +
      (footerHtml ? '<div class="modal-footer">' + footerHtml + '</div>' : '') +
      '</div>';
    root.onclick = function (e) { if (e.target === root) closeModal(); };
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.classList.add('hidden');
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = '';
  }

  function openBuktiLightbox(imgUrl, caption) {
    const lb = document.getElementById('bukti-lightbox');
    lb.classList.remove('hidden');
    lb.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;width:100%;max-width:780px;margin-bottom:14px;color:#FFFFFF">' +
      '<strong>' + esc(caption || 'Bukti Transfer Pembayaran') + '</strong>' +
      '<button type="button" class="btn btn-sm btn-secondary" onclick="UI.closeBuktiLightbox()">' + window.Icons.get('x', 15) + ' Tutup</button></div>' +
      '<img class="lightbox-img" src="' + esc(imgUrl) + '" alt="Pratinjau bukti transfer">';
    lb.onclick = function (e) { if (e.target === lb) closeBuktiLightbox(); };
  }

  function closeBuktiLightbox() {
    const lb = document.getElementById('bukti-lightbox');
    if (!lb) return;
    lb.classList.add('hidden');
    lb.innerHTML = '';
  }

  function debounce(fn, wait) {
    let t;
    return function () {
      const ctx = this, args = arguments;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, wait || 220);
    };
  }

  function downloadCsv(filename, columns, rows) {
    const escapeCell = function (v) {
      const s = String(v === undefined || v === null ? '' : v).replace(/"/g, '""');
      return /[",\n]/.test(s) ? '"' + s + '"' : s;
    };
    const lines = [columns.map(escapeCell).join(',')].concat(rows.map(function (r) { return r.map(escapeCell).join(','); }));
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
  }

  function parseCsv(text) {
    const lines = String(text || '').replace(/\r/g, '').split('\n').filter(Boolean);
    if (lines.length < 2) return [];
    const headers = lines[0].split(',').map(function (h) { return h.replace(/^"|"$/g, '').trim(); });
    return lines.slice(1).map(function (line) {
      const cols = line.split(',').map(function (c) { return c.replace(/^"|"$/g, '').trim(); });
      const obj = {};
      headers.forEach(function (h, i) { obj[h] = cols[i] || ''; });
      return obj;
    });
  }

  function readFileAsBase64(file) {
    return new Promise(function (resolve, reject) {
      const fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = reject;
      fr.readAsDataURL(file);
    });
  }

  function canAccess(mod) {
    const u = window.AppState.user;
    if (!u) return false;
    if (u.role === 'SUPER_ADMIN') return true;
    return Array.isArray(u.modules) && u.modules.indexOf(mod) > -1;
  }

  function toggleTheme() {
    window.AppState.theme = window.AppState.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', window.AppState.theme);
    localStorage.setItem('glims_theme', window.AppState.theme);
  }

  function toggleSidebarDesktop() {
    window.AppState.sidebarCollapsed = !window.AppState.sidebarCollapsed;
    document.body.classList.toggle('sidebar-collapsed', window.AppState.sidebarCollapsed);
    localStorage.setItem('glims_sidebar_collapsed', window.AppState.sidebarCollapsed ? '1' : '0');
    const btn = document.getElementById('btn-toggle-sidebar');
    if (btn) {
      btn.setAttribute('aria-expanded', String(!window.AppState.sidebarCollapsed));
      btn.setAttribute('title', window.AppState.sidebarCollapsed ? 'Tampilkan Menu Samping' : 'Sembunyikan Menu Samping');
    }
  }

  function go(hash) {
    if (location.hash === hash) {
      if (window.App && window.App.renderRoute) window.App.renderRoute();
    } else {
      location.hash = hash;
    }
  }

  function badgeStatus(st) {
    const s = String(st || '');
    if (/Tersedia|Aktif|Lunas|Terverifikasi|TERBIT|Terbit|Terkirim|Selesai|Bebas Denda|Terdaftar/i.test(s)) {
      return '<span class="badge badge-green">' + esc(s) + '</span>';
    }
    if (/Dipinjam|Direservasi|Siap Diambil|Berjalan|DISETUJUI/i.test(s)) {
      return '<span class="badge badge-blue">' + esc(s) + '</span>';
    }
    if (/Menunggu|Antri|DRAF|Draf|Belum Dicek|H-3/i.test(s)) {
      return '<span class="badge badge-amber">' + esc(s) + '</span>';
    }
    if (/Terlambat|Belum Lunas|Belum Bayar|Gagal|Ditolak|DITARIK|Rusak|Hilang|Kadaluarsa|Ditangguhkan|Dibatalkan/i.test(s)) {
      return '<span class="badge badge-red">' + esc(s) + '</span>';
    }
    return '<span class="badge badge-gray">' + esc(s) + '</span>';
  }

  function brandLogoHtml(size) {
    const s = (window.AppState.opac && window.AppState.opac.settings) ||
              (window.AppState.admin && window.AppState.admin.settings) || {};
    if (s.LOGO_URL) {
      return '<span class="brand-icon"><img src="' + esc(s.LOGO_URL) + '" alt="Logo perpustakaan"></span>';
    }
    return '<span class="brand-icon">' + window.Icons.get('books', size || 18) + '</span>';
  }

  return {
    esc: esc, fmtRp: fmtRp, fmtDate: fmtDate, terbilang: terbilang,
    copyrightText: copyrightText, getChangelogList: getChangelogList, openChangelog: openChangelog,
    toast: toast, openModal: openModal, closeModal: closeModal,
    openBuktiLightbox: openBuktiLightbox, closeBuktiLightbox: closeBuktiLightbox,
    debounce: debounce, downloadCsv: downloadCsv, parseCsv: parseCsv,
    readFileAsBase64: readFileAsBase64, canAccess: canAccess,
    toggleTheme: toggleTheme, toggleSidebarDesktop: toggleSidebarDesktop,
    go: go, badgeStatus: badgeStatus, brandLogoHtml: brandLogoHtml
  };
})();
