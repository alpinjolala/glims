/**
 * Portal publik GLiMS v1.0.0: Beranda dengan Banner Slider/Video, Katalog OPAC ISBD 8 Daerah,
 * Berita Perpustakaan, Buku Tamu Live (Asal Institusi + Lainnya), Login Google OAuth 2.0,
 * Verifikasi QR Publik, Footer Peta Lokasi, dan Widget Chat Pustakawan.
 */
window.ViewsOpac = (function () {
  const UI = window.UI;
  const Icons = window.Icons;

  const catalogFilter = { q: '', field: 'all', ddc: '', type: '', availOnly: false, sort: 'newest', view: 'grid' };
  let bannerTimer = null;
  let bannerPaused = false;
  let bannerIndex = 0;

  let chatState = (function () {
    try {
      const saved = sessionStorage.getItem('glims_chat_session');
      if (saved) return Object.assign({ open: false, ratingMode: false, ratingVal: 5, messages: [] }, JSON.parse(saved));
    } catch (e) {}
    return { open: false, id_sesi: '', sessionKey: '', nama: '', email: '', topik: '', status: '', ratingMode: false, ratingVal: 5, messages: [] };
  })();
  let chatPollTimer = null;
  let gsiScriptPromise = null;

  function saveChatState() {
    try {
      sessionStorage.setItem('glims_chat_session', JSON.stringify({
        id_sesi: chatState.id_sesi,
        sessionKey: chatState.sessionKey,
        nama: chatState.nama,
        email: chatState.email,
        topik: chatState.topik,
        status: chatState.status
      }));
    } catch (e) {}
  }

  function stopBannerTimer() {
    if (bannerTimer) {
      clearInterval(bannerTimer);
      bannerTimer = null;
    }
  }

  function renderNavbar(activeTab) {
    const s = (window.AppState.opac && window.AppState.opac.settings) || {};
    const u = window.AppState.user;
    const brand = s.NAMA_PERPUSTAKAAN || 'GLiMS';

    const userBtn = u
      ? '<button type="button" class="btn btn-primary btn-sm" onclick="UI.go(\'' + (u.role === 'ANGGOTA' ? '#/member' : '#/admin') + '\')">' +
          Icons.get('user', 15) + ' ' + UI.esc(u.nama.split(' ')[0]) + '</button>'
      : '<button type="button" class="btn btn-primary btn-sm" onclick="UI.go(\'#/login\')">Masuk</button>';

    return '<header class="opac-navbar">' +
      '<div class="opac-nav-inner">' +
        '<a class="brand-mark" href="#/opac">' +
          UI.brandLogoHtml(18) +
          '<span>' + UI.esc(brand) + '</span>' +
        '</a>' +
        '<nav class="opac-nav-links" aria-label="Navigasi utama">' +
          '<a class="opac-nav-link ' + (activeTab === 'home' ? 'active' : '') + '" href="#/opac">Beranda</a>' +
          '<a class="opac-nav-link ' + (activeTab === 'katalog' ? 'active' : '') + '" href="#/katalog">Katalog</a>' +
          '<a class="opac-nav-link ' + (activeTab === 'berita' ? 'active' : '') + '" href="#/berita">Berita</a>' +
          '<a class="opac-nav-link ' + (activeTab === 'buku-tamu' ? 'active' : '') + '" href="#/buku-tamu">Buku Tamu</a>' +
          '<a class="opac-nav-link ' + (activeTab === 'info' ? 'active' : '') + '" href="#/info">Info Layanan</a>' +
        '</nav>' +
        '<div class="opac-nav-actions">' +
          '<button type="button" class="btn-icon" aria-label="Ganti mode terang atau gelap" title="Ganti Tema" onclick="UI.toggleTheme();App.renderRoute()">' +
            Icons.get(window.AppState.theme === 'dark' ? 'sun' : 'moon', 17) +
          '</button>' +
          userBtn +
        '</div>' +
      '</div>' +
    '</header>';
  }

  function renderMobileBar(activeTab) {
    const u = window.AppState.user;
    return '<nav class="opac-mobile-nav" aria-label="Menu seluler">' +
      '<button type="button" class="' + (activeTab === 'home' ? 'active' : '') + '" onclick="UI.go(\'#/opac\')">' + Icons.get('home', 18) + '<span>Beranda</span></button>' +
      '<button type="button" class="' + (activeTab === 'katalog' ? 'active' : '') + '" onclick="UI.go(\'#/katalog\')">' + Icons.get('search', 18) + '<span>Katalog</span></button>' +
      '<button type="button" class="' + (activeTab === 'berita' ? 'active' : '') + '" onclick="UI.go(\'#/berita\')">' + Icons.get('newspaper', 18) + '<span>Berita</span></button>' +
      '<button type="button" class="' + (activeTab === 'buku-tamu' ? 'active' : '') + '" onclick="UI.go(\'#/buku-tamu\')">' + Icons.get('users', 18) + '<span>Tamu</span></button>' +
      '<button type="button" class="' + (activeTab === 'login' ? 'active' : '') + '" onclick="UI.go(\'' + (u ? (u.role === 'ANGGOTA' ? '#/member' : '#/admin') : '#/login') + '\')">' + Icons.get('user', 18) + '<span>' + (u ? 'Akun' : 'Masuk') + '</span></button>' +
    '</nav>';
  }

  function parseMapEmbedSrc(raw) {
    const val = String(raw || '').trim();
    if (!val) return '';
    const iframeMatch = val.match(/src=["']([^"']+)["']/i);
    const src = iframeMatch ? iframeMatch[1] : val;
    if (/^https:\/\/(www\.)?google\.com\/maps\/embed/i.test(src) || /^https:\/\/maps\.google\.com\/maps\?/i.test(src)) {
      return src;
    }
    if (/^https:\/\/www\.openstreetmap\.org\/export\/embed/i.test(src)) {
      return src;
    }
    return '';
  }

  function renderFooter() {
    const s = (window.AppState.opac && window.AppState.opac.settings) || {};
    const mapSrc = parseMapEmbedSrc(s.MAPS_EMBED_URL);
    const alamat = s.ALAMAT_PERPUSTAKAAN || '';
    const fallbackMapQuery = alamat ? ('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(alamat)) : '';

    return '<footer class="opac-footer">' +
      '<div class="opac-footer-inner">' +
        // Kolom kiri bawah: Lokasi Perpustakaan & Peta Kustom (Item #12)
        '<div>' +
          '<div class="brand-mark" style="margin-bottom:8px">' + UI.brandLogoHtml(17) + '<span>' + UI.esc(s.NAMA_PERPUSTAKAAN || 'Gemini Library Management System (GLiMS)') + '</span></div>' +
          '<p style="color:var(--text-secondary);margin:0 0 8px;font-size:13.5px">' + UI.esc(s.SUBJUDUL_PERPUSTAKAAN || 'Portal katalog perpustakaan dan layanan pemustaka terpadu.') + '</p>' +
          '<div style="font-size:12.5px;font-weight:700;color:var(--text-primary);display:flex;align-items:center;gap:6px;margin-top:10px">' +
            Icons.get('mapPin', 15) + ' ' + UI.esc(s.MAPS_LABEL || 'Lokasi Perpustakaan') +
          '</div>' +
          (mapSrc
            ? '<div class="footer-map-box"><iframe title="Peta lokasi perpustakaan" src="' + UI.esc(mapSrc) + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div>'
            : '<div style="margin-top:8px;padding:12px 14px;border-radius:10px;border:1px solid var(--border-color);background:var(--bg-card);font-size:13px;color:var(--text-secondary)">' +
                '<div>' + UI.esc(alamat || 'Alamat perpustakaan belum diatur di Pengaturan Sistem.') + '</div>' +
                (fallbackMapQuery ? '<a href="' + UI.esc(fallbackMapQuery) + '" target="_blank" rel="noopener" style="display:inline-block;margin-top:6px;font-weight:600">Buka di Google Maps</a>' : '') +
              '</div>') +
        '</div>' +

        // Kolom tengah: Navigasi Cepat
        '<div>' +
          '<h4 style="margin-bottom:10px;font-size:14.5px">Navigasi Layanan</h4>' +
          '<div style="display:flex;flex-direction:column;gap:8px;font-size:13.5px">' +
            '<a href="#/opac">Beranda Perpustakaan</a>' +
            '<a href="#/katalog">Penelusuran Katalog (OPAC)</a>' +
            '<a href="#/berita">Berita & Kegiatan</a>' +
            '<a href="#/buku-tamu">Buku Tamu Digital</a>' +
            '<a href="#/info">Profil & Verifikasi Dokumen</a>' +
            '<a href="#/login">Portal Anggota & Staf</a>' +
          '</div>' +
        '</div>' +

        // Kolom kanan: Jam Layanan & Kontak
        '<div>' +
          '<h4 style="margin-bottom:10px;font-size:14.5px">Jam Layanan & Kontak</h4>' +
          '<div style="color:var(--text-secondary);font-size:13.5px;display:flex;flex-direction:column;gap:6px">' +
            '<span>Senin s.d. Jumat: <strong style="color:var(--text-primary)">' + UI.esc(s.OPAC_JAM_SENIN_JUMAT || '08:00 - 16:30') + '</strong></span>' +
            '<span>Sabtu: <strong style="color:var(--text-primary)">' + UI.esc(s.OPAC_JAM_SABTU || '09:00 - 14:00') + '</strong></span>' +
            '<span>Minggu & Libur: <strong style="color:var(--text-primary)">' + UI.esc(s.OPAC_JAM_MINGGU || 'Tutup') + '</strong></span>' +
            (s.TELEPON_PERPUSTAKAAN ? '<span style="margin-top:6px">Telp/WA: ' + UI.esc(s.TELEPON_PERPUSTAKAAN) + '</span>' : '') +
            (s.EMAIL_PERPUSTAKAAN ? '<span>Email: ' + UI.esc(s.EMAIL_PERPUSTAKAAN) + '</span>' : '') +
          '</div>' +
        '</div>' +
      '</div>' +

      // Baris Hak Cipta & Keterangan Versi (Item #9 & #14)
      '<div class="footer-copyright">' +
        '<span>' + UI.esc(UI.copyrightText()) + '</span>' +
        '<button type="button" class="btn btn-ghost btn-xs" onclick="UI.openChangelog()" aria-label="Lihat catatan pembaruan versi">' +
          Icons.get('info', 14) + ' GLiMS v' + UI.esc(s.APP_VERSION || window.AppState.version) + ' (Catatan Pembaruan)' +
        '</button>' +
      '</div>' +
    '</footer>';
  }

  function bookCardHtml(b) {
    const avail = Number(b.tersedia || 0);
    const badge = avail > 0
      ? '<span class="badge badge-green book-cover-badge">Tersedia (' + avail + ')</span>'
      : '<span class="badge badge-blue book-cover-badge">Dipinjam</span>';
    const ebook = b.has_ebook ? '<span class="badge badge-yellow book-cover-ebook">E-Book</span>' : '';
    const defaultCover = (window.AppState.opac && window.AppState.opac.settings && window.AppState.opac.settings.DEFAULT_COVER_URL) || '';
    const cover = b.url_sampul || defaultCover || Icons.bookCoverDataUri(b.judul, b.pengarang, b.klasifikasi_ddc, 0);
    return '<article class="book-card" tabindex="0" role="button" onclick="UI.go(\'#/buku/' + UI.esc(b.id_biblio) + '\')" onkeydown="if(event.key===\'Enter\')UI.go(\'#/buku/' + UI.esc(b.id_biblio) + '\')">' +
      '<div class="book-cover-wrap"><img loading="lazy" width="300" height="400" src="' + UI.esc(cover) + '" alt="Sampul ' + UI.esc(b.judul) + '">' + badge + ebook + '</div>' +
      '<div class="book-title">' + UI.esc(b.judul) + '</div>' +
      '<div class="book-author">' + UI.esc(b.pengarang || 'Tanpa pengarang') + '</div>' +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-top:auto;padding-top:4px">' +
        '<span class="badge badge-gray mono">' + UI.esc(b.no_panggil_dasar || b.klasifikasi_ddc || '000') + '</span>' +
        '<span style="font-size:12px;color:var(--text-muted)">' + UI.esc(b.tahun_terbit || '') + '</span>' +
      '</div>' +
    '</article>';
  }

  // Banner Otomatis (Slider Gambar dengan Jeda) atau Mode Video Non-Geser (Item #6)
  function parseVideoEmbed(url) {
    const u = String(url || '').trim();
    if (!u) return null;
    const yt = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/);
    if (yt) return { type: 'iframe', src: 'https://www.youtube.com/embed/' + yt[1] + '?rel=0' };
    const gd = u.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{20,})/);
    if (gd) return { type: 'iframe', src: 'https://drive.google.com/file/d/' + gd[1] + '/preview' };
    return { type: 'video', src: u };
  }

  function renderHeroBanner(s) {
    const mode = String(s.OPAC_BANNER_MODE || 'slider').toLowerCase();
    const videoInfo = mode === 'video' ? parseVideoEmbed(s.OPAC_BANNER_VIDEO_URL) : null;

    if (videoInfo) {
      return '<section class="hero-banner-wrap" aria-label="Banner video perpustakaan">' +
        '<div class="hero-banner-stage">' +
          (videoInfo.type === 'iframe'
            ? '<iframe class="hero-video-frame" src="' + UI.esc(videoInfo.src) + '" title="Video profil perpustakaan" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>'
            : '<video class="hero-video-frame" src="' + UI.esc(videoInfo.src) + '" controls playsinline muted loop></video>') +
        '</div>' +
      '</section>';
    }

    let slides = [];
    try {
      const parsed = JSON.parse(s.OPAC_BANNER_JSON || '[]');
      if (Array.isArray(parsed)) slides = parsed.filter(function (sl) { return sl && (sl.url || sl.judul); });
    } catch (e) {}

    if (!slides.length) {
      slides = [
        {
          url: Icons.defaultBannerDataUri(0),
          judul: s.OPAC_HERO_JUDUL || 'Selamat Datang di Gemini Library Management System (GLiMS)',
          subjudul: s.OPAC_HERO_SUBJUDUL || 'Akses katalog bibliografi standar ISBD, buku tamu digital, dan layanan referensi pustakawan dalam satu portal.',
          tautan: '#/katalog',
          labelTautan: 'Buka Katalog Koleksi'
        },
        {
          url: Icons.defaultBannerDataUri(1),
          judul: 'Layanan Konsultasi Referensi & Berita Perpustakaan',
          subjudul: 'Diskusikan kebutuhan literatur langsung dengan pustakawan atau simak pengumuman kegiatan terbaru.',
          tautan: '#/berita',
          labelTautan: 'Baca Berita Terbaru'
        }
      ];
    }

    if (bannerIndex >= slides.length) bannerIndex = 0;

    return '<section class="hero-banner-wrap" aria-label="Banner sorotan perpustakaan" data-slide-count="' + slides.length + '">' +
      '<div class="hero-banner-stage">' +
        slides.map(function (sl, i) {
          const imgSrc = sl.url || Icons.defaultBannerDataUri(i);
          const isFirst = i === 0;
          return '<div class="hero-slide ' + (i === bannerIndex ? 'active' : '') + '" data-slide-idx="' + i + '">' +
            '<img src="' + UI.esc(imgSrc) + '" alt="' + UI.esc(sl.judul || ('Banner ' + (i + 1))) + '" width="1440" height="480"' + (isFirst ? ' fetchpriority="high"' : ' loading="lazy"') + '>' +
            ((sl.judul || sl.subjudul)
              ? '<div class="hero-slide-scrim"><div class="hero-slide-content">' +
                  (sl.judul ? '<h2>' + UI.esc(sl.judul) + '</h2>' : '') +
                  (sl.subjudul ? '<p>' + UI.esc(sl.subjudul) + '</p>' : '') +
                  (sl.tautan ? '<a class="btn btn-accent-yellow btn-sm" href="' + UI.esc(sl.tautan) + '">' + UI.esc(sl.labelTautan || 'Lihat Detail') + '</a>' : '') +
                '</div></div>'
              : '') +
          '</div>';
        }).join('') +
        (slides.length > 1
          ? '<div class="hero-banner-dots">' +
              slides.map(function (_, i) {
                return '<button type="button" class="banner-dot ' + (i === bannerIndex ? 'active' : '') + '" data-dot="' + i + '" aria-label="Tampilkan slide ' + (i + 1) + '"></button>';
              }).join('') +
            '</div>' +
            '<div class="hero-banner-controls">' +
              '<button type="button" class="banner-ctrl-btn" id="bn-prev" aria-label="Slide sebelumnya">' + Icons.get('chevronLeft', 18) + '</button>' +
              '<button type="button" class="banner-ctrl-btn" id="bn-pause" aria-label="' + (bannerPaused ? 'Putar pergeseran otomatis' : 'Jeda pergeseran otomatis') + '">' + Icons.get(bannerPaused ? 'play' : 'pause', 16) + '</button>' +
              '<button type="button" class="banner-ctrl-btn" id="bn-next" aria-label="Slide berikutnya">' + Icons.get('chevronRight', 18) + '</button>' +
            '</div>'
          : '') +
      '</div>' +
    '</section>';
  }

  function wireHeroBanner(s) {
    stopBannerTimer();
    const wrap = document.querySelector('.hero-banner-wrap[data-slide-count]');
    if (!wrap) return;
    const count = Number(wrap.getAttribute('data-slide-count') || 0);
    if (count <= 1) return;

    function goSlide(idx) {
      bannerIndex = (idx + count) % count;
      wrap.querySelectorAll('.hero-slide').forEach(function (el, i) { el.classList.toggle('active', i === bannerIndex); });
      wrap.querySelectorAll('.banner-dot').forEach(function (el, i) { el.classList.toggle('active', i === bannerIndex); });
    }

    const prev = document.getElementById('bn-prev');
    const next = document.getElementById('bn-next');
    const pause = document.getElementById('bn-pause');
    if (prev) prev.onclick = function () { goSlide(bannerIndex - 1); };
    if (next) next.onclick = function () { goSlide(bannerIndex + 1); };
    wrap.querySelectorAll('[data-dot]').forEach(function (d) {
      d.onclick = function () { goSlide(Number(d.dataset.dot)); };
    });

    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) bannerPaused = true;

    const intervalMs = Math.max(3000, Math.min(15000, (Number(s.OPAC_BANNER_INTERVAL) || 6) * 1000));
    function startAuto() {
      stopBannerTimer();
      if (!bannerPaused) {
        bannerTimer = setInterval(function () { goSlide(bannerIndex + 1); }, intervalMs);
      }
    }

    if (pause) {
      pause.onclick = function () {
        bannerPaused = !bannerPaused;
        pause.innerHTML = Icons.get(bannerPaused ? 'play' : 'pause', 16);
        pause.setAttribute('aria-label', bannerPaused ? 'Putar pergeseran otomatis' : 'Jeda pergeseran otomatis');
        startAuto();
      };
    }
    startAuto();
  }

  // 1. BERANDA FRONTOFFICE (#/opac)
  function renderHome(root) {
    if (!window.Api.isLiveMode()) {
      root.innerHTML = '<div class="opac-shell">' + renderNavbar('home') +
        '<main class="opac-container"><div class="card empty-state" style="max-width:640px;margin:24px auto">' +
          Icons.get('settings', 44) +
          '<h2>Koneksi Backend Belum Dikonfigurasi</h2>' +
          '<p>Isi URL Web App Google Apps Script (<code>GAS_URL</code>) di berkas <code>frontend/js/config.js</code> untuk menghubungkan GLiMS ke database spreadsheet Anda.</p>' +
        '</div></main>' + renderFooter() + renderMobileBar('home') + '</div>';
      return;
    }

    const boot = window.AppState.opac;
    if (!boot) {
      root.innerHTML = '<div class="opac-shell">' + renderNavbar('home') +
        '<div class="opac-container"><div class="skeleton" style="height:260px;margin-bottom:20px"></div>' +
        '<div class="grid-4"><div class="skeleton" style="height:96px"></div><div class="skeleton" style="height:96px"></div><div class="skeleton" style="height:96px"></div><div class="skeleton" style="height:96px"></div></div></div></div>';
      return;
    }

    const s = boot.settings || {};
    const st = boot.stats || {};
    const cat = boot.catalog || [];
    const berita = boot.berita || [];
    const newest = cat.slice(0, 4);
    const popular = cat.slice().sort(function (a, b) { return (b.total_dipinjam || 0) - (a.total_dipinjam || 0); }).slice(0, 4);
    const chips = [
      { code: '000', label: '000 Ilmu Komputer' }, { code: '100', label: '100 Filsafat & Psikologi' },
      { code: '200', label: '200 Agama' }, { code: '300', label: '300 Ilmu Sosial' },
      { code: '500', label: '500 Sains Murni' }, { code: '600', label: '600 Teknologi' },
      { code: '800', label: '800 Kesusastraan' }, { code: '900', label: '900 Sejarah' }
    ];

    root.innerHTML = '<div class="opac-shell">' +
      renderNavbar('home') +
      renderHeroBanner(s) +

      '<section class="opac-search-band">' +
        '<div class="opac-search-inner">' +
          '<h1>' + UI.esc(s.OPAC_HERO_JUDUL || 'Telusuri Koleksi Perpustakaan') + '</h1>' +
          '<p>' + UI.esc(s.OPAC_HERO_SUBJUDUL || 'Temukan buku cetak, referensi ilmiah, dan e-book berdasarkan judul, pengarang, ISBN, atau subjek.') + '</p>' +
          '<form id="opac-hero-form" class="hero-search-pill">' +
            '<select id="hero-field" aria-label="Pilih bidang pencarian">' +
              '<option value="all">Semua Bidang</option><option value="judul">Judul</option><option value="pengarang">Pengarang</option><option value="isbn">ISBN / ISSN</option><option value="subjek">Subjek</option>' +
            '</select>' +
            '<input id="hero-q" type="search" aria-label="Kata kunci pencarian koleksi" placeholder="Cari judul buku, pengarang, ISBN, atau subjek...">' +
            '<button type="submit" class="btn btn-primary">Cari Koleksi</button>' +
          '</form>' +
          '<div class="chip-row">' +
            chips.map(function (c) {
              return '<button type="button" class="chip" onclick="ViewsOpac.quickDdc(\'' + c.code + '\')">' + c.label + '</button>';
            }).join('') +
          '</div>' +
        '</div>' +
      '</section>' +

      '<main class="opac-container">' +
        '<div class="grid-4" style="margin-bottom:28px">' +
          statCard('book', st.total_judul || 0, 'Total Judul Koleksi', 'var(--blue-bg)', 'var(--blue-text)') +
          statCard('books', st.total_eksemplar || 0, 'Total Eksemplar', 'var(--blue-bg)', 'var(--blue-text)') +
          statCard('users', st.total_anggota || 0, 'Anggota Terdaftar', 'var(--green-bg)', 'var(--green-text)') +
          statCard('download', st.total_ebook || 0, 'Koleksi E-Book', 'var(--amber-bg)', 'var(--amber-text)') +
        '</div>' +

        // Pengumuman & Jam Layanan (Asimetris 1.35fr / 1fr)
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:20px;margin-bottom:36px">' +
          '<div class="card" style="display:flex;flex-direction:column;justify-content:space-between;border-top:3px solid var(--brand-blue)">' +
            '<div>' +
              '<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">' +
                '<span class="badge badge-yellow">' + UI.fmtDate(s.OPAC_PENGUMUMAN_TGL) + '</span>' +
                '<span style="font-size:11.5px;font-weight:700;color:var(--text-muted);text-transform:uppercase">Pengumuman Perpustakaan</span>' +
              '</div>' +
              '<h2 style="font-size:20px;margin-bottom:8px">' + UI.esc(s.OPAC_PENGUMUMAN_JUDUL || 'Informasi Layanan Perpustakaan') + '</h2>' +
              '<p style="color:var(--text-secondary);margin:0">' + UI.esc(s.OPAC_PENGUMUMAN_ISI || 'Belum ada pengumuman aktif.') + '</p>' +
            '</div>' +
            '<div style="margin-top:16px"><a href="#/info" style="font-weight:700">Lihat Profil & Jam Layanan</a></div>' +
          '</div>' +

          '<div class="card" style="background:var(--brand-surface);border-color:var(--brand-border)">' +
            '<div class="card-head" style="margin-bottom:12px">' +
              '<div class="card-title">' + Icons.get('clock', 18) + ' Jam Layanan & Buku Tamu</div>' +
              '<span class="badge badge-green">Pengunjung Hari Ini: ' + (st.pengunjung_hari_ini || 0) + '</span>' +
            '</div>' +
            '<div style="display:flex;flex-direction:column;gap:8px">' +
              hourRow('Senin s.d. Jumat', s.OPAC_JAM_SENIN_JUMAT || '08:00 - 16:30') +
              hourRow('Sabtu', s.OPAC_JAM_SABTU || '09:00 - 14:00') +
              hourRow('Minggu & Libur', s.OPAC_JAM_MINGGU || 'Tutup') +
            '</div>' +
            '<div style="display:flex;align-items:center;justify-content:space-between;margin-top:14px;padding-top:12px;border-top:1px solid var(--brand-border)">' +
              '<span style="font-size:13px;color:var(--text-secondary)">Berkunjung ke perpustakaan hari ini?</span>' +
              '<a href="#/buku-tamu" class="btn btn-primary btn-xs">Isi Buku Tamu</a>' +
            '</div>' +
          '</div>' +
        '</div>' +

        // Koleksi Terbaru
        '<section style="margin-bottom:36px">' +
          '<div class="card-head"><div><div style="font-size:11.5px;font-weight:700;color:var(--blue-text);text-transform:uppercase">Katalog Terbaru</div><h2 style="font-size:22px">Koleksi Baru Ditambahkan</h2></div>' +
          '<a href="#/katalog" style="font-weight:700">Lihat Semua Koleksi</a></div>' +
          (newest.length
            ? '<div class="grid-4">' + newest.map(bookCardHtml).join('') + '</div>'
            : '<div class="card empty-state"><p>Belum ada koleksi bibliografi yang tercatat.</p></div>') +
        '</section>' +

        // Paling Sering Dipinjam
        '<section style="margin-bottom:36px">' +
          '<div class="card-head"><div><div style="font-size:11.5px;font-weight:700;color:var(--amber-text);text-transform:uppercase">Pilihan Pemustaka</div><h2 style="font-size:22px">Koleksi Paling Sering Dipinjam</h2></div>' +
          '<a href="#/katalog" style="font-weight:700">Telusuri Katalog</a></div>' +
          (popular.length
            ? '<div class="grid-4">' + popular.map(bookCardHtml).join('') + '</div>'
            : '<div class="card empty-state"><p>Data sirkulasi koleksi belum tersedia.</p></div>') +
        '</section>' +

        // Berita Perpustakaan (Item #16)
        '<section>' +
          '<div class="card-head"><div><div style="font-size:11.5px;font-weight:700;color:var(--green-text);text-transform:uppercase">Kabar & Artikel</div><h2 style="font-size:22px">Berita Perpustakaan</h2></div>' +
          '<a href="#/berita" style="font-weight:700">Semua Berita</a></div>' +
          (berita.length
            ? '<div class="grid-3">' + berita.slice(0, 3).map(newsCardHtml).join('') + '</div>'
            : '<div class="card empty-state" style="padding:28px"><p style="margin:0">Belum ada artikel berita yang diterbitkan. Pustakawan dapat menerbitkan berita melalui menu Berita Perpustakaan.</p></div>') +
        '</section>' +
      '</main>' +
      renderFooter() + renderMobileBar('home') +
    '</div>';

    wireHeroBanner(s);

    document.getElementById('opac-hero-form').onsubmit = function (e) {
      e.preventDefault();
      catalogFilter.q = document.getElementById('hero-q').value.trim();
      catalogFilter.field = document.getElementById('hero-field').value;
      catalogFilter.ddc = '';
      UI.go('#/katalog');
    };
  }

  function newsCardHtml(a) {
    const img = a.url_gambar || Icons.defaultBannerDataUri(0);
    return '<article class="news-card" tabindex="0" role="button" onclick="UI.go(\'#/berita/' + UI.esc(a.id_berita) + '\')" onkeydown="if(event.key===\'Enter\')UI.go(\'#/berita/' + UI.esc(a.id_berita) + '\')">' +
      '<img class="news-thumb" loading="lazy" width="640" height="360" src="' + UI.esc(img) + '" alt="' + UI.esc(a.judul) + '">' +
      '<div class="news-body">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px">' +
          '<span class="badge badge-blue">' + UI.esc(a.kategori || 'Berita') + '</span>' +
          '<span style="color:var(--text-muted)">' + UI.fmtDate(a.published_at) + '</span>' +
        '</div>' +
        '<h3 style="font-size:16px;line-height:1.35">' + UI.esc(a.judul) + '</h3>' +
        '<p style="color:var(--text-secondary);font-size:13.5px;margin:0;flex:1">' + UI.esc(a.ringkasan || '') + '</p>' +
        '<div style="font-size:12px;color:var(--text-muted);padding-top:6px;border-top:1px solid var(--border-color)">Oleh ' + UI.esc(a.penulis_nama || 'Pustakawan') + '</div>' +
      '</div>' +
    '</article>';
  }

  function statCard(icon, val, label, bg, color) {
    return '<div class="kpi-card" style="flex-direction:row;align-items:center;gap:14px">' +
      '<div class="kpi-icon" style="background:' + bg + ';color:' + color + '">' + Icons.get(icon, 20) + '</div>' +
      '<div><div class="kpi-val tabular">' + Number(val || 0).toLocaleString('id-ID') + '</div><div class="kpi-label">' + label + '</div></div>' +
    '</div>';
  }

  function hourRow(day, hrs) {
    return '<div style="display:flex;justify-content:space-between;background:var(--bg-card);padding:9px 13px;border-radius:8px;font-size:13.5px;border:1px solid var(--border-color)">' +
      '<span style="font-weight:600">' + day + '</span><span class="tabular" style="color:var(--text-secondary)">' + UI.esc(hrs) + '</span></div>';
  }

  function quickDdc(code) {
    catalogFilter.ddc = code;
    catalogFilter.q = '';
    UI.go('#/katalog');
  }

  // 2. KATALOG OPAC (#/katalog)
  function renderCatalog(root) {
    const boot = window.AppState.opac || { catalog: [] };
    const ddcGroups = [
      ['', 'Semua Kelas DDC'], ['000', '000 Ilmu Komputer & Umum'], ['100', '100 Filsafat & Psikologi'],
      ['200', '200 Agama'], ['300', '300 Ilmu Sosial & Ekonomi'], ['400', '400 Bahasa'],
      ['500', '500 Sains Murni'], ['600', '600 Teknologi & Terapan'],
      ['700', '700 Seni & Arsitektur'], ['800', '800 Sastra'], ['900', '900 Sejarah & Geografi']
    ];

    root.innerHTML = '<div class="opac-shell">' +
      renderNavbar('katalog') +
      '<main class="opac-container">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:20px">' +
          '<div><h1 style="font-size:24px">Katalog Koleksi Perpustakaan</h1><p style="color:var(--text-secondary);margin:4px 0 0">Telusuri buku berdasarkan judul, pengarang, ISBN, seri, atau klasifikasi DDC.</p></div>' +
          '<div style="display:flex;gap:8px;align-items:center">' +
            '<select id="cat-sort" class="select select-sm" aria-label="Urutkan katalog" style="width:auto">' +
              '<option value="newest"' + (catalogFilter.sort === 'newest' ? ' selected' : '') + '>Terbaru</option>' +
              '<option value="popular"' + (catalogFilter.sort === 'popular' ? ' selected' : '') + '>Paling Sering Dipinjam</option>' +
              '<option value="title"' + (catalogFilter.sort === 'title' ? ' selected' : '') + '>Judul A - Z</option>' +
            '</select>' +
            '<div class="tabs"><button type="button" class="tab-btn ' + (catalogFilter.view === 'grid' ? 'active' : '') + '" id="v-grid">Grid</button>' +
            '<button type="button" class="tab-btn ' + (catalogFilter.view === 'list' ? 'active' : '') + '" id="v-list">Daftar</button></div>' +
          '</div>' +
        '</div>' +

        '<div class="grid-catalog">' +
          '<aside class="card">' +
            '<div class="card-head" style="margin-bottom:12px"><div class="card-title">Filter Katalog</div>' +
            '<button type="button" class="btn btn-ghost btn-xs" id="cat-reset">Reset</button></div>' +
            '<div class="field"><label for="cat-q">Kata Kunci</label><input id="cat-q" class="input input-sm" type="search" value="' + UI.esc(catalogFilter.q) + '" placeholder="Judul, pengarang, ISBN..."></div>' +
            '<div class="field"><label for="cat-ddc">Klasifikasi DDC</label><select id="cat-ddc" class="select select-sm">' +
              ddcGroups.map(function (g) { return '<option value="' + g[0] + '"' + (catalogFilter.ddc === g[0] ? ' selected' : '') + '>' + g[1] + '</option>'; }).join('') +
            '</select></div>' +
            '<div class="field"><label for="cat-type">Tipe Koleksi</label><select id="cat-type" class="select select-sm">' +
              '<option value="">Semua Tipe</option><option value="Buku Teks"' + (catalogFilter.type === 'Buku Teks' ? ' selected' : '') + '>Buku Teks</option>' +
              '<option value="Referensi"' + (catalogFilter.type === 'Referensi' ? ' selected' : '') + '>Referensi</option>' +
              '<option value="Fiksi"' + (catalogFilter.type === 'Fiksi' ? ' selected' : '') + '>Fiksi</option>' +
              '<option value="Jurnal"' + (catalogFilter.type === 'Jurnal' ? ' selected' : '') + '>Jurnal</option>' +
            '</select></div>' +
            '<label class="switch" style="margin-top:6px"><input type="checkbox" id="cat-avail"' + (catalogFilter.availOnly ? ' checked' : '') + '><span class="switch-track"></span><span style="font-size:13px;font-weight:600">Hanya yang Tersedia</span></label>' +
          '</aside>' +
          '<div><div id="cat-count" style="font-size:13px;color:var(--text-secondary);margin-bottom:12px"></div><div id="cat-results"></div></div>' +
        '</div>' +
      '</main>' +
      renderFooter() + renderMobileBar('katalog') +
    '</div>';

    function paintResults() {
      const q = catalogFilter.q.toLowerCase();
      const list = (boot.catalog || []).filter(function (b) {
        if (catalogFilter.availOnly && Number(b.tersedia || 0) <= 0) return false;
        if (catalogFilter.type && b.tipe_koleksi !== catalogFilter.type) return false;
        if (catalogFilter.ddc && String(b.klasifikasi_ddc || '0').charAt(0) !== catalogFilter.ddc.charAt(0)) return false;
        if (q) {
          const hay = (b.judul + ' ' + b.anak_judul + ' ' + b.pengarang + ' ' + b.isbn_issn + ' ' + b.subjek + ' ' + b.penerbit + ' ' + (b.seri || '')).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      if (catalogFilter.sort === 'popular') list.sort(function (a, b) { return (b.total_dipinjam || 0) - (a.total_dipinjam || 0); });
      else if (catalogFilter.sort === 'title') list.sort(function (a, b) { return String(a.judul).localeCompare(String(b.judul)); });

      document.getElementById('cat-count').textContent = 'Menampilkan ' + list.length + ' koleksi';
      const box = document.getElementById('cat-results');
      if (!list.length) {
        box.innerHTML = '<div class="card empty-state">' + Icons.get('search', 40) +
          '<h3>Koleksi tidak ditemukan</h3><p>Gunakan kata kunci lebih umum atau atur ulang filter pencarian.</p>' +
          '<button type="button" class="btn btn-primary btn-sm" onclick="document.getElementById(\'cat-reset\').click()">Reset Filter</button></div>';
        return;
      }

      if (catalogFilter.view === 'grid') {
        box.innerHTML = '<div class="grid-3">' + list.map(bookCardHtml).join('') + '</div>';
      } else {
        box.innerHTML = '<div style="display:flex;flex-direction:column;gap:12px">' + list.map(function (b) {
          const cover = b.url_sampul || Icons.bookCoverDataUri(b.judul, b.pengarang, b.klasifikasi_ddc, 0);
          return '<div class="card card-compact" style="display:flex;gap:16px;align-items:center;cursor:pointer" onclick="UI.go(\'#/buku/' + UI.esc(b.id_biblio) + '\')">' +
            '<img src="' + UI.esc(cover) + '" alt="Sampul ' + UI.esc(b.judul) + '" width="74" height="100" style="width:74px;height:100px;object-fit:cover;border-radius:8px;flex-shrink:0">' +
            '<div style="flex:1;min-width:0">' +
              '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:5px">' +
                (b.tersedia > 0 ? '<span class="badge badge-green">Tersedia (' + b.tersedia + '/' + b.total_eksemplar + ')</span>' : '<span class="badge badge-blue">Dipinjam</span>') +
                '<span class="badge badge-gray mono">' + UI.esc(b.no_panggil_dasar || b.klasifikasi_ddc) + '</span>' +
                (b.has_ebook ? '<span class="badge badge-yellow">E-Book</span>' : '') +
              '</div>' +
              '<h3 style="font-size:16px;margin-bottom:4px">' + UI.esc(b.judul) + '</h3>' +
              '<div style="font-size:13px;color:var(--text-secondary)">' + UI.esc(b.pengarang) + ' | ' + UI.esc(b.penerbit || '-') + ' (' + UI.esc(b.tahun_terbit || '-') + ') | ISBN ' + UI.esc(b.isbn_issn || '-') + '</div>' +
            '</div>' +
            '<button type="button" class="btn btn-secondary btn-sm desktop-only">Detail ISBD</button>' +
          '</div>';
        }).join('') + '</div>';
      }
    }

    paintResults();
    document.getElementById('cat-q').oninput = UI.debounce(function (e) { catalogFilter.q = e.target.value.trim(); paintResults(); }, 150);
    document.getElementById('cat-ddc').onchange = function (e) { catalogFilter.ddc = e.target.value; paintResults(); };
    document.getElementById('cat-type').onchange = function (e) { catalogFilter.type = e.target.value; paintResults(); };
    document.getElementById('cat-avail').onchange = function (e) { catalogFilter.availOnly = e.target.checked; paintResults(); };
    document.getElementById('cat-sort').onchange = function (e) { catalogFilter.sort = e.target.value; paintResults(); };
    document.getElementById('v-grid').onclick = function () { catalogFilter.view = 'grid'; renderCatalog(root); };
    document.getElementById('v-list').onclick = function () { catalogFilter.view = 'list'; renderCatalog(root); };
    document.getElementById('cat-reset').onclick = function () {
      catalogFilter.q = ''; catalogFilter.ddc = ''; catalogFilter.type = ''; catalogFilter.availOnly = false;
      renderCatalog(root);
    };
  }

  // 3. DETAIL BIBLIOGRAFI STANDAR ISBD 8 DAERAH (#/buku/:id) (Item #7)
  async function renderBookDetail(root, idBiblio) {
    root.innerHTML = '<div class="opac-shell">' + renderNavbar('katalog') +
      '<main class="opac-container"><div class="skeleton" style="height:340px"></div></main></div>';

    const res = await window.Api.call('opac.detail', { id_biblio: idBiblio });
    if (!res || !res.success) {
      root.innerHTML = '<div class="opac-shell">' + renderNavbar('katalog') +
        '<main class="opac-container"><div class="card empty-state"><h3>Koleksi tidak ditemukan</h3><button type="button" class="btn btn-primary btn-sm" onclick="UI.go(\'#/katalog\')">Kembali ke Katalog</button></div></main>' + renderFooter() + '</div>';
      return;
    }

    const b = res.data.biblio;
    const items = res.data.eksemplar || [];
    const u = window.AppState.user;

    const area1 = [b.judul, b.anak_judul ? (': ' + b.anak_judul) : '', b.pengarang ? (' / ' + b.pengarang) : ''].join('').trim() || '-';
    const area2 = b.edisi || '-';
    const area3 = b.rincian_khusus || 'Tidak ada rincian khusus sumber daya';
    const area4 = [b.tempat_terbit, b.penerbit, b.tahun_terbit].filter(Boolean).join(', ') || '-';
    const area5 = b.deskripsi_fisik || '-';
    const area6 = b.seri || '-';
    const area7 = [b.abstrak, b.subjek ? ('Subjek: ' + b.subjek) : '', b.bahasa ? ('Bahasa: ' + b.bahasa) : ''].filter(Boolean).join(' | ') || '-';
    const area8 = [b.isbn_issn ? ('ISBN/ISSN: ' + b.isbn_issn) : '', b.ketentuan_ketersediaan || ''].filter(Boolean).join(' | ') || '-';

    const isbdAreas = [
      ['Daerah 1: Judul & Pernyataan Tanggung Jawab', area1],
      ['Daerah 2: Edisi', area2],
      ['Daerah 3: Rincian Khusus Bahan / Sumber Daya', area3],
      ['Daerah 4: Publikasi, Produksi & Distribusi', area4],
      ['Daerah 5: Deskripsi Fisik (Kolasi)', area5],
      ['Daerah 6: Seri', area6],
      ['Daerah 7: Catatan & Abstrak', area7],
      ['Daerah 8: Pengenal Sumber Daya & Ketersediaan', area8]
    ];

    root.innerHTML = '<div class="opac-shell">' +
      renderNavbar('katalog') +
      '<main class="opac-container">' +
        '<div style="margin-bottom:16px;font-size:13px;color:var(--text-secondary)">' +
          '<a href="#/opac">Beranda</a> / <a href="#/katalog">Katalog</a> / <span>' + UI.esc(b.judul) + '</span>' +
        '</div>' +
        '<div class="grid-detail" style="margin-bottom:24px">' +
          '<div class="card" style="text-align:center">' +
            '<img src="' + UI.esc(b.url_sampul || Icons.bookCoverDataUri(b.judul, b.pengarang, b.klasifikasi_ddc, 0)) + '" alt="Sampul ' + UI.esc(b.judul) + '" width="250" height="333" style="width:100%;max-width:250px;aspect-ratio:3/4;object-fit:cover;border-radius:10px;margin:0 auto 16px">' +
            '<button type="button" class="btn btn-primary btn-block" style="margin-bottom:10px" id="btn-reserve">' + Icons.get('bookmark', 16) + ' ' + (u ? 'Reservasi Koleksi Ini' : 'Masuk untuk Reservasi') + '</button>' +
            (b.has_ebook
              ? '<button type="button" class="btn btn-secondary btn-block" id="btn-ebook">' + Icons.get(u ? 'download' : 'lock', 16) + ' ' + (u ? 'Unduh E-Book (PDF)' : 'Masuk untuk Unduh E-Book') + '</button>'
              : '<div class="badge badge-gray" style="width:100%;justify-content:center;padding:8px">Koleksi Cetak Fisik</div>') +
          '</div>' +
          '<div class="card">' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">' +
              '<span class="badge badge-blue">' + UI.esc(b.tipe_koleksi || 'Buku Teks') + '</span>' +
              '<span class="badge badge-gray mono">DDC ' + UI.esc(b.klasifikasi_ddc || '000') + '</span>' +
              '<span class="badge badge-gray mono">No. Panggil ' + UI.esc(b.no_panggil_dasar || '-') + '</span>' +
              '<span class="badge badge-green">' + UI.esc(b.bahasa || 'Indonesia') + '</span>' +
            '</div>' +
            '<h1 style="font-size:25px;margin-bottom:6px">' + UI.esc(b.judul) + '</h1>' +
            (b.anak_judul ? '<p style="color:var(--text-secondary);font-size:15px;margin:0 0 10px">' + UI.esc(b.anak_judul) + '</p>' : '') +
            '<div style="font-weight:700;color:var(--blue-text);margin-bottom:18px">' + UI.esc(b.pengarang || '-') + '</div>' +

            '<h2 style="font-size:15px;margin-bottom:10px">Deskripsi Bibliografi Standar ISBD (8 Daerah)</h2>' +
            '<div class="isbd-grid">' +
              isbdAreas.map(function (a) {
                return '<div class="isbd-area"><div class="isbd-area-num">' + UI.esc(a[0]) + '</div><div class="isbd-area-val">' + UI.esc(a[1]) + '</div></div>';
              }).join('') +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="card card-flush">' +
          '<div style="padding:16px 20px;border-bottom:1px solid var(--border-color);display:flex;justify-content:space-between;align-items:center">' +
            '<h3 style="font-size:16px">Ketersediaan Eksemplar Fisik (' + items.length + ' Unit)</h3>' +
          '</div>' +
          '<div class="table-wrap"><table class="table"><thead><tr><th>Kode Barcode</th><th>Nomor Panggil</th><th>Lokasi Rak</th><th>Status</th><th>Keterangan</th></tr></thead><tbody>' +
            (items.length ? items.map(function (it) {
              return '<tr><td class="mono" style="font-weight:700">' + UI.esc(it.kode_eksemplar) + '</td>' +
                '<td class="mono">' + UI.esc(it.no_panggil_lengkap || '-') + '</td>' +
                '<td>' + UI.esc(it.lokasi_rak || '-') + '</td>' +
                '<td>' + UI.badgeStatus(it.status_eksemplar) + '</td>' +
                '<td style="color:var(--text-secondary)">' + (it.jatuh_tempo ? ('Jatuh tempo: ' + UI.fmtDate(it.jatuh_tempo)) : 'Tersedia di rak') + '</td></tr>';
            }).join('') : '<tr><td colspan="5" style="text-align:center;color:var(--text-secondary)">Belum ada unit eksemplar fisik terdaftar.</td></tr>') +
          '</tbody></table></div>' +
        '</div>' +
      '</main>' +
      renderFooter() + renderMobileBar('katalog') +
    '</div>';

    document.getElementById('btn-reserve').onclick = async function () {
      if (!u) { UI.toast('Silakan masuk sebagai anggota terlebih dahulu untuk reservasi.', 'info'); UI.go('#/login'); return; }
      const r = await window.Api.call('opac.reserve', { id_biblio: b.id_biblio });
      UI.toast(r.message || (r.success ? 'Reservasi berhasil dicatat.' : 'Gagal membuat reservasi.'), r.success ? 'success' : 'error');
    };
    const eb = document.getElementById('btn-ebook');
    if (eb) {
      eb.onclick = async function () {
        if (!u) { UI.toast('Unduhan e-book hanya tersedia bagi anggota terdaftar. Silakan masuk terlebih dahulu.', 'warning'); UI.go('#/login'); return; }
        const r = await window.Api.call('opac.downloadEbook', { id_biblio: b.id_biblio });
        if (r.success && r.data && r.data.url) {
          UI.toast('Membuka berkas e-book digital.', 'success');
          window.open(r.data.url, '_blank');
        } else UI.toast(r.message || 'Gagal mengunduh e-book.', 'error');
      };
    }
  }

  // 4. BERITA PERPUSTAKAAN PUBLIK (#/berita & #/berita/:id) (Item #16)
  async function renderNewsList(root) {
    root.innerHTML = '<div class="opac-shell">' + renderNavbar('berita') +
      '<main class="opac-container"><div class="skeleton" style="height:260px"></div></main></div>';
    const r = await window.Api.call('berita.list', {});
    const list = (r && r.data) || (window.AppState.opac && window.AppState.opac.berita) || [];

    root.innerHTML = '<div class="opac-shell">' +
      renderNavbar('berita') +
      '<main class="opac-container">' +
        '<div style="margin-bottom:22px"><h1 style="font-size:26px">Berita & Kegiatan Perpustakaan</h1><p style="color:var(--text-secondary);margin:4px 0 0">Artikel informasi layanan, pengumuman kegiatan, dan kabar terbaru dari pustakawan.</p></div>' +
        (list.length
          ? '<div class="grid-3">' + list.map(newsCardHtml).join('') + '</div>'
          : '<div class="card empty-state">' + Icons.get('newspaper', 42) + '<h3>Belum ada artikel berita</h3><p>Berita perpustakaan yang diterbitkan pustakawan akan tampil di halaman ini.</p></div>') +
      '</main>' +
      renderFooter() + renderMobileBar('berita') +
    '</div>';
  }

  async function renderNewsDetail(root, idBerita) {
    root.innerHTML = '<div class="opac-shell">' + renderNavbar('berita') +
      '<main class="opac-container"><div class="skeleton" style="height:320px"></div></main></div>';
    const r = await window.Api.call('berita.detail', { id_berita: idBerita });
    if (!r || !r.success || !r.data) {
      root.innerHTML = '<div class="opac-shell">' + renderNavbar('berita') +
        '<main class="opac-container"><div class="card empty-state"><h3>Artikel berita tidak ditemukan</h3><button type="button" class="btn btn-primary btn-sm" onclick="UI.go(\'#/berita\')">Kembali ke Daftar Berita</button></div></main>' + renderFooter() + '</div>';
      return;
    }
    const a = r.data;
    const paragraphs = String(a.isi || '').split(/\n+/).filter(Boolean);

    root.innerHTML = '<div class="opac-shell">' +
      renderNavbar('berita') +
      '<main class="opac-container">' +
        '<article class="card" style="max-width:860px;margin:0 auto;padding:28px">' +
          '<div style="margin-bottom:14px;font-size:13px"><a href="#/berita">Kembali ke Berita Perpustakaan</a></div>' +
          '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px">' +
            '<span class="badge badge-blue">' + UI.esc(a.kategori || 'Berita') + '</span>' +
            '<span style="font-size:13px;color:var(--text-muted)">Diterbitkan ' + UI.fmtDate(a.published_at) + ' oleh ' + UI.esc(a.penulis_nama || 'Pustakawan') + '</span>' +
          '</div>' +
          '<h1 style="font-size:28px;margin-bottom:16px">' + UI.esc(a.judul) + '</h1>' +
          (a.url_gambar ? '<img src="' + UI.esc(a.url_gambar) + '" alt="' + UI.esc(a.judul) + '" style="width:100%;max-height:420px;object-fit:cover;border-radius:10px;margin-bottom:20px">' : '') +
          '<div style="font-size:15.5px;line-height:1.75;color:var(--text-primary);display:flex;flex-direction:column;gap:12px">' +
            paragraphs.map(function (p) { return '<p style="margin:0">' + UI.esc(p) + '</p>'; }).join('') +
          '</div>' +
        '</article>' +
      '</main>' +
      renderFooter() + renderMobileBar('berita') +
    '</div>';
  }

  // 5. BUKU TAMU DIGITAL (#/buku-tamu): Live Counter + Asal Institusi + Keperluan Lainnya (Items #5 & #22)
  function renderGuestbook(root) {
    let tab = 'Anggota';
    let verifiedMember = null;
    let liveStats = Object.assign({
      pengunjung_hari_ini: 0,
      pengunjung_anggota_hari_ini: 0,
      pengunjung_tamu_hari_ini: 0
    }, (window.AppState.opac && window.AppState.opac.stats) || {});

    const a = Math.floor(Math.random() * 8) + 2;
    const b = Math.floor(Math.random() * 7) + 1;
    window.AppState.captchaAnswer = a + b;

    function updateCounterDom() {
      const elTot = document.getElementById('gb-live-total');
      const elMem = document.getElementById('gb-live-mem');
      const elGst = document.getElementById('gb-live-guest');
      if (elTot) elTot.textContent = Number(liveStats.pengunjung_hari_ini || 0).toLocaleString('id-ID');
      if (elMem) elMem.textContent = Number(liveStats.pengunjung_anggota_hari_ini || 0).toLocaleString('id-ID');
      if (elGst) elGst.textContent = Number(liveStats.pengunjung_tamu_hari_ini || 0).toLocaleString('id-ID');
    }

    async function syncLiveStats() {
      const r = await window.Api.call('opac.guestStats', {}, { silent: true });
      if (r && r.success && r.data) {
        liveStats = r.data;
        if (window.AppState.opac && window.AppState.opac.stats) {
          Object.assign(window.AppState.opac.stats, r.data);
        }
        updateCounterDom();
      }
    }

    function paint() {
      root.innerHTML = '<div class="opac-shell">' +
        renderNavbar('buku-tamu') +
        '<div class="center-screen">' +
          '<div class="card" style="width:100%;max-width:540px;padding:28px">' +
            '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:18px;gap:10px">' +
              '<div><div style="font-size:11.5px;font-weight:700;color:var(--blue-text);text-transform:uppercase">Presensi Kunjungan</div><h1 style="font-size:22px;margin-top:2px">Buku Tamu Perpustakaan</h1></div>' +
              '<span class="badge badge-blue tabular" id="kiosk-clock">' + new Date().toLocaleTimeString('id-ID') + '</span>' +
            '</div>' +
            '<div class="tabs" style="width:100%;margin-bottom:18px">' +
              '<button type="button" class="tab-btn ' + (tab === 'Anggota' ? 'active' : '') + '" style="flex:1" id="gb-tab-m">Anggota Perpustakaan</button>' +
              '<button type="button" class="tab-btn ' + (tab === 'Tamu' ? 'active' : '') + '" style="flex:1" id="gb-tab-g">Tamu / Non-Anggota</button>' +
            '</div>' +
            '<form id="gb-form">' +
              (tab === 'Anggota'
                ? '<div class="field"><label for="gb-mid">ID Anggota</label>' +
                    '<div style="display:flex;gap:8px"><input id="gb-mid" class="input" placeholder="Masukkan ID anggota Anda" value="' + UI.esc(verifiedMember ? verifiedMember.id_anggota : '') + '" required>' +
                    '<button type="button" class="btn btn-secondary" id="gb-lookup">Cek</button></div></div>' +
                    (verifiedMember
                      ? '<div style="display:flex;align-items:center;justify-content:space-between;background:var(--brand-surface);border:1px solid var(--brand-border);padding:12px 14px;border-radius:10px;margin-bottom:14px">' +
                          '<div><div style="font-weight:700">' + UI.esc(verifiedMember.nama_lengkap) + '</div><div style="font-size:12.5px;color:var(--text-secondary)">' + UI.esc(verifiedMember.id_anggota) + '</div></div>' +
                          '<span class="badge badge-green">Terverifikasi</span></div>'
                      : '') +
                    '<div class="field"><label for="gb-instansi">Asal Institusi / Fakultas / Prodi</label><input id="gb-instansi" class="input" placeholder="Contoh: Fakultas Tarbiyah / Prodi Ilmu Perpustakaan" value="' + UI.esc(verifiedMember ? (verifiedMember.instansi || '') : '') + '" required></div>'
                : '<div class="field"><label for="gb-nama">Nama Lengkap</label><input id="gb-nama" class="input" placeholder="Masukkan nama lengkap Anda" required></div>' +
                  '<div class="field"><label for="gb-instansi">Asal Institusi / Sekolah / Umum</label><input id="gb-instansi" class="input" placeholder="Contoh: UIN Antasari / SMAN 1 / Masyarakat Umum" required></div>') +

              '<div class="field"><label for="gb-keperluan">Keperluan Kunjungan</label>' +
                '<select id="gb-keperluan" class="select">' +
                  '<option value="Membaca dan Belajar Mandiri">Membaca dan Belajar Mandiri</option>' +
                  '<option value="Peminjaman atau Pengembalian Buku">Peminjaman atau Pengembalian Buku</option>' +
                  '<option value="Riset dan Penelusuran Referensi">Riset dan Penelusuran Referensi</option>' +
                  '<option value="Akses Koleksi Digital / Wi-Fi">Akses Koleksi Digital / Wi-Fi</option>' +
                  '<option value="Kunjungan Studi">Kunjungan Studi</option>' +
                  '<option value="Lainnya">Lainnya (tulis manual)</option>' +
                '</select>' +
              '</div>' +

              '<div class="field hidden" id="gb-lainnya-wrap">' +
                '<label for="gb-keperluan-lainnya">Tuliskan Keperluan Kunjungan Anda</label>' +
                '<input id="gb-keperluan-lainnya" class="input" placeholder="Contoh: Konsultasi tugas akhir / wawancara pustakawan">' +
              '</div>' +

              '<div class="field"><label for="gb-cap">Verifikasi Keamanan</label>' +
                '<div style="display:flex;gap:10px;align-items:center">' +
                  '<div style="padding:10px 16px;background:var(--brand-surface);border:1px solid var(--brand-border);border-radius:8px;font-weight:800;font-size:16px;white-space:nowrap">' + a + ' + ' + b + ' = ?</div>' +
                  '<input id="gb-cap" class="input" type="number" placeholder="Jawaban" required>' +
                '</div></div>' +

              '<button type="submit" id="gb-submit-btn" class="btn btn-primary btn-block btn-lg">Catat Kehadiran Sekarang</button>' +
            '</form>' +

            '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:20px;padding-top:14px;border-top:1px solid var(--border-color);font-size:13px;flex-wrap:wrap;gap:8px">' +
              '<span>Pengunjung Hari Ini: <strong class="tabular" id="gb-live-total">' + Number(liveStats.pengunjung_hari_ini || 0) + '</strong></span>' +
              '<span style="color:var(--text-secondary)">Anggota: <strong class="tabular" id="gb-live-mem">' + Number(liveStats.pengunjung_anggota_hari_ini || 0) + '</strong> | Tamu: <strong class="tabular" id="gb-live-guest">' + Number(liveStats.pengunjung_tamu_hari_ini || 0) + '</strong></span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        renderFooter() + renderMobileBar('buku-tamu') +
      '</div>';

      document.getElementById('gb-tab-m').onclick = function () { tab = 'Anggota'; paint(); };
      document.getElementById('gb-tab-g').onclick = function () { tab = 'Tamu'; verifiedMember = null; paint(); };

      const kepSel = document.getElementById('gb-keperluan');
      const lainWrap = document.getElementById('gb-lainnya-wrap');
      const lainInp = document.getElementById('gb-keperluan-lainnya');
      kepSel.onchange = function () {
        const isOther = kepSel.value === 'Lainnya';
        lainWrap.classList.toggle('hidden', !isOther);
        lainInp.required = isOther;
        if (isOther) lainInp.focus();
      };

      const btnLookup = document.getElementById('gb-lookup');
      if (btnLookup) {
        btnLookup.onclick = async function () {
          const mid = document.getElementById('gb-mid').value.trim();
          if (!mid) { UI.toast('Masukkan ID anggota terlebih dahulu.', 'warning'); return; }
          const r = await window.Api.call('opac.guestLookup', { id_anggota: mid });
          if (r.success) { verifiedMember = r.data; paint(); }
          else UI.toast(r.message || 'ID anggota tidak ditemukan.', 'error');
        };
      }

      document.getElementById('gb-form').onsubmit = async function (e) {
        e.preventDefault();
        if (Number(document.getElementById('gb-cap').value) !== window.AppState.captchaAnswer) {
          UI.toast('Jawaban verifikasi keamanan salah.', 'error');
          return;
        }
        const btn = document.getElementById('gb-submit-btn');
        btn.disabled = true;
        btn.textContent = 'Menyimpan kehadiran...';
        const payload = {
          jenis_pengunjung: tab,
          id_anggota: tab === 'Anggota' ? document.getElementById('gb-mid').value.trim() : '',
          nama_pengunjung: tab === 'Tamu' ? document.getElementById('gb-nama').value.trim() : '',
          instansi_asal: document.getElementById('gb-instansi').value.trim(),
          keperluan: kepSel.value,
          keperluan_lainnya: kepSel.value === 'Lainnya' ? lainInp.value.trim() : ''
        };
        const r = await window.Api.call('opac.guestCheckin', payload);
        btn.disabled = false;
        btn.textContent = 'Catat Kehadiran Sekarang';
        if (r.success) {
          UI.toast(r.message, 'success');
          if (r.data && r.data.todayStats) {
            liveStats = r.data.todayStats;
            if (window.AppState.opac && window.AppState.opac.stats) {
              Object.assign(window.AppState.opac.stats, r.data.todayStats);
            }
          }
          window.Api.Store.invalidate('opac_boot');
          verifiedMember = null;
          renderGuestbook(root);
        } else {
          UI.toast(r.message || 'Gagal mencatat kunjungan.', 'error');
        }
      };
    }

    paint();
    syncLiveStats();
  }

  // 6. LOGIN TERPADU + GOOGLE OAUTH 2.0 (#/login) (Item #1, tanpa tombol demo Item #21)
  function loadGoogleIdentityScript() {
    if (window.google && window.google.accounts && window.google.accounts.id) {
      return Promise.resolve(true);
    }
    if (gsiScriptPromise) return gsiScriptPromise;
    gsiScriptPromise = new Promise(function (resolve) {
      const sc = document.createElement('script');
      sc.src = 'https://accounts.google.com/gsi/client';
      sc.async = true;
      sc.defer = true;
      sc.onload = function () { resolve(true); };
      sc.onerror = function () { resolve(false); };
      document.body.appendChild(sc);
    });
    return gsiScriptPromise;
  }

  function renderLogin(root) {
    let mode = 'member';
    const capCode = Math.random().toString(36).slice(2, 7).toUpperCase();
    const s = (window.AppState.opac && window.AppState.opac.settings) || {};
    let googleClientId = s.GOOGLE_CLIENT_ID || '';

    async function mountGoogleButton() {
      const box = document.getElementById('google-oauth-box');
      if (!box) return;
      if (!googleClientId && window.Api.isLiveMode()) {
        const cfg = await window.Api.call('auth.config', {}, { silent: true });
        if (cfg && cfg.success && cfg.data && cfg.data.googleClientId) {
          googleClientId = cfg.data.googleClientId;
        }
      }
      if (!googleClientId) {
        box.innerHTML = '<div style="font-size:12px;color:var(--text-muted);text-align:center;padding:8px 10px;background:var(--bg-subtle);border-radius:8px">' +
          'Masuk dengan Google OAuth 2.0 akan tampil otomatis setelah Super Admin mengatur <code>GOOGLE_CLIENT_ID</code> di Pengaturan Kunci Integrasi.' +
        '</div>';
        return;
      }

      const loaded = await loadGoogleIdentityScript();
      if (!loaded || !window.google || !window.google.accounts || !window.google.accounts.id) {
        box.innerHTML = '<div class="field-error">Gagal memuat layanan Google Sign-In. Gunakan login ID/kata sandi.</div>';
        return;
      }

      box.innerHTML = '<div id="g-id-btn-host" style="display:flex;justify-content:center"></div>';
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async function (resp) {
          if (!resp || !resp.credential) return;
          const errBox = document.getElementById('lg-err');
          if (errBox) errBox.classList.add('hidden');
          const r = await window.Api.call('auth.login', { mode: mode, googleIdToken: resp.credential });
          if (r && r.success) {
            window.App.onLoginSuccess(r.data);
          } else if (errBox) {
            errBox.textContent = (r && r.message) || 'Login Google gagal.';
            errBox.classList.remove('hidden');
          }
        }
      });
      window.google.accounts.id.renderButton(document.getElementById('g-id-btn-host'), {
        theme: window.AppState.theme === 'dark' ? 'filled_black' : 'outline',
        size: 'large',
        width: 380,
        text: 'signin_with',
        locale: 'id'
      });
    }

    function paint() {
      const isStaff = mode === 'staff';
      root.innerHTML = '<div class="opac-shell">' +
        renderNavbar('login') +
        '<div class="center-screen">' +
          '<div class="card auth-card">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;gap:10px">' +
              '<div class="brand-mark">' + UI.brandLogoHtml(18) +
              '<div><div style="font-size:17px;line-height:1.15">GLiMS</div><div style="font-size:11.5px;font-weight:500;color:var(--text-secondary)">Masuk Akun Perpustakaan</div></div></div>' +
              '<span class="badge ' + (isStaff ? 'badge-yellow' : 'badge-blue') + '">' + (isStaff ? 'Staf & Pustakawan' : 'Anggota') + '</span>' +
            '</div>' +
            '<div class="tabs" style="width:100%;margin-bottom:18px">' +
              '<button type="button" class="tab-btn ' + (!isStaff ? 'active' : '') + '" style="flex:1" id="lg-member">Anggota</button>' +
              '<button type="button" class="tab-btn ' + (isStaff ? 'active' : '') + '" style="flex:1" id="lg-staff">Staf / Pustakawan</button>' +
            '</div>' +

            '<div id="google-oauth-box" style="margin-bottom:14px"></div>' +

            '<div style="display:flex;align-items:center;gap:10px;margin:14px 0;color:var(--text-muted);font-size:12px">' +
              '<span style="flex:1;height:1px;background:var(--border-color)"></span><span>atau masuk dengan kredensial</span><span style="flex:1;height:1px;background:var(--border-color)"></span>' +
            '</div>' +

            '<form id="login-form">' +
              '<div class="field"><label for="lg-user">' + (isStaff ? 'Username atau Email Staf' : 'ID Anggota atau Email') + '</label>' +
                '<input id="lg-user" class="input" placeholder="' + (isStaff ? 'Masukkan username atau email staf' : 'Masukkan ID anggota atau email') + '" required></div>' +
              '<div class="field"><label for="lg-pass">Kata Sandi</label>' +
                '<div style="position:relative"><input id="lg-pass" type="password" class="input" placeholder="Masukkan kata sandi" style="padding-right:44px" required>' +
                '<button type="button" id="lg-eye" aria-label="Tampilkan atau sembunyikan kata sandi" style="position:absolute;right:8px;top:6px;width:32px;height:30px;border:0;background:none;color:var(--text-muted)">' + Icons.get('eye', 18) + '</button></div></div>' +
              '<div class="field"><label for="lg-cap">Kode Keamanan</label>' +
                '<div style="display:flex;gap:10px"><div class="mono" style="padding:10px 16px;background:var(--bg-subtle);border:1px solid var(--border-color);border-radius:8px;font-weight:800;letter-spacing:0.16em;user-select:none">' + capCode + '</div>' +
                '<input id="lg-cap" class="input" placeholder="Ketik kode di samping" required></div></div>' +
              '<div id="lg-err" class="field-error hidden" style="margin-bottom:12px"></div>' +
              '<button type="submit" id="lg-submit" class="btn btn-primary btn-block btn-lg">Masuk ke Portal</button>' +
            '</form>' +
            '<div style="text-align:center;margin-top:16px;padding-top:14px;border-top:1px solid var(--border-color)">' +
              '<a href="#/opac" style="font-size:13px;font-weight:600;color:var(--text-secondary)">Kembali ke Beranda Perpustakaan</a>' +
            '</div>' +
          '</div>' +
        '</div>' +
        renderFooter() +
      '</div>';

      document.getElementById('lg-member').onclick = function () { mode = 'member'; paint(); };
      document.getElementById('lg-staff').onclick = function () { mode = 'staff'; paint(); };
      document.getElementById('lg-eye').onclick = function () {
        const inp = document.getElementById('lg-pass');
        inp.type = inp.type === 'password' ? 'text' : 'password';
      };

      document.getElementById('login-form').onsubmit = async function (e) {
        e.preventDefault();
        const errBox = document.getElementById('lg-err');
        if (document.getElementById('lg-cap').value.trim().toUpperCase() !== capCode) {
          errBox.textContent = 'Kode keamanan tidak cocok.';
          errBox.classList.remove('hidden');
          return;
        }
        const btn = document.getElementById('lg-submit');
        btn.disabled = true;
        btn.textContent = 'Memverifikasi akun...';
        errBox.classList.add('hidden');
        const res = await window.Api.call('auth.login', {
          mode: mode,
          username: document.getElementById('lg-user').value.trim(),
          password: document.getElementById('lg-pass').value
        });
        btn.disabled = false;
        btn.textContent = 'Masuk ke Portal';
        if (!res.success) {
          errBox.textContent = res.message || 'Gagal masuk. Periksa kembali kredensial Anda.';
          errBox.classList.remove('hidden');
          return;
        }
        window.App.onLoginSuccess(res.data);
      };

      mountGoogleButton();
    }
    paint();
  }

  // 7. INFO LAYANAN & VERIFIKASI QR PUBLIK (#/info)
  function renderInfo(root) {
    const s = (window.AppState.opac && window.AppState.opac.settings) || {};
    root.innerHTML = '<div class="opac-shell">' +
      renderNavbar('info') +
      '<main class="opac-container">' +
        '<div class="card" style="max-width:860px;margin:0 auto;padding:28px">' +
          '<span class="badge badge-blue" style="margin-bottom:10px">Profil & Layanan</span>' +
          '<h1 style="font-size:26px;margin-bottom:8px">' + UI.esc(s.NAMA_PERPUSTAKAAN || 'Gemini Library Management System (GLiMS)') + '</h1>' +
          '<p style="color:var(--text-secondary);margin-bottom:20px">' + UI.esc(s.SUBJUDUL_PERPUSTAKAAN || '') + '</p>' +
          '<div class="grid-2" style="margin-bottom:22px">' +
            '<div style="background:var(--bg-subtle);padding:16px;border-radius:10px"><h4 style="margin-bottom:8px">Alamat & Kontak</h4><p style="color:var(--text-secondary);margin:0;line-height:1.6">' +
              UI.esc(s.ALAMAT_PERPUSTAKAAN || '-') + '<br>Telp/WA: ' + UI.esc(s.TELEPON_PERPUSTAKAAN || '-') + '<br>Email: ' + UI.esc(s.EMAIL_PERPUSTAKAAN || '-') + '</p></div>' +
            '<div style="background:var(--brand-surface);border:1px solid var(--brand-border);padding:16px;border-radius:10px"><h4 style="margin-bottom:8px">Pengumuman Aktif</h4><p style="margin:0 0 4px;font-weight:700">' +
              UI.esc(s.OPAC_PENGUMUMAN_JUDUL || '-') + '</p><p style="color:var(--text-secondary);margin:0;font-size:13.5px">' + UI.esc(s.OPAC_PENGUMUMAN_ISI || '') + '</p></div>' +
          '</div>' +
          '<h3 style="margin-bottom:10px">Verifikasi Keaslian Dokumen & Bukti Transaksi</h3>' +
          '<form id="pub-verify-form" style="display:flex;gap:10px;flex-wrap:wrap">' +
            '<select id="pv-kind" class="select" aria-label="Jenis dokumen" style="width:210px"><option value="kwitansi">Kwitansi Denda</option><option value="doc">Surat Resmi Perpustakaan</option><option value="struk">Bukti Peminjaman / Pengembalian</option></select>' +
            '<input id="pv-token" class="input" style="flex:1;min-width:220px" placeholder="Masukkan kode verifikasi QR..." required>' +
            '<button type="submit" class="btn btn-primary">' + Icons.get('qr', 16) + ' Periksa Keaslian</button>' +
          '</form>' +
        '</div>' +
      '</main>' + renderFooter() + renderMobileBar('home') +
    '</div>';

    document.getElementById('pub-verify-form').onsubmit = function (e) {
      e.preventDefault();
      const k = document.getElementById('pv-kind').value;
      const t = document.getElementById('pv-token').value.trim();
      if (k === 'kwitansi') UI.go('#kwitansi=' + encodeURIComponent(t));
      else if (k === 'doc') UI.go('#verifikasi-doc=' + encodeURIComponent(t));
      else UI.go('#verifikasi-struk=' + encodeURIComponent(t));
    };
  }

  async function renderPublicVerify(root, kind, token) {
    root.innerHTML = '<div class="opac-shell">' + renderNavbar('') +
      '<div class="center-screen"><div class="card auth-card" style="text-align:center"><div class="boot-spinner" style="margin:0 auto 12px"></div><p>Memverifikasi keaslian dokumen...</p></div></div></div>';
    const act = kind === 'kwitansi' ? 'kwitansi.verify' : (kind === 'doc' ? 'doc.verify' : 'struk.verify');
    const res = await window.Api.call(act, { token: decodeURIComponent(token || '') });
    const ok = res && res.success;
    const d = (res && res.data) || {};

    root.innerHTML = '<div class="opac-shell">' + renderNavbar('') +
      '<div class="center-screen"><div class="card auth-card" style="max-width:520px">' +
        '<div style="text-align:center;margin-bottom:18px">' +
          '<div style="width:56px;height:56px;border-radius:12px;margin:0 auto 12px;display:grid;place-items:center;background:' + (ok ? 'var(--green-bg)' : 'var(--red-bg)') + ';color:' + (ok ? 'var(--green-text)' : 'var(--red-text)') + '">' +
            Icons.get(ok ? 'check' : 'x', 26) + '</div>' +
          '<span class="badge ' + (ok ? 'badge-green' : 'badge-red') + '">' + (ok ? 'DOKUMEN TERVERIFIKASI' : 'VERIFIKASI GAGAL') + '</span>' +
          '<h2 style="margin-top:8px">' + UI.esc((res && res.message) || 'Hasil Verifikasi') + '</h2>' +
        '</div>' +
        (ok ? '<div style="background:var(--bg-subtle);border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:8px;font-size:13.5px">' +
          Object.keys(d).map(function (k) {
            return '<div style="display:flex;justify-content:space-between;gap:12px"><span style="color:var(--text-secondary)">' + UI.esc(k) + '</span><strong class="mono" style="text-align:right;word-break:break-all">' + UI.esc(typeof d[k] === 'number' && /total|denda/i.test(k) ? UI.fmtRp(d[k]) : d[k]) + '</strong></div>';
          }).join('') +
        '</div>' : '') +
        '<button type="button" class="btn btn-primary btn-block" style="margin-top:18px" onclick="UI.go(\'#/opac\')">Kembali ke Beranda</button>' +
      '</div></div>' + renderFooter() + '</div>';
  }

  // 8. WIDGET CHAT PUSTAKAWAN MELAYANG (Tanpa Wajib Login + Penilaian + Rekap Email) (Item #17)
  function stopChatPolling() {
    if (chatPollTimer) { clearInterval(chatPollTimer); chatPollTimer = null; }
  }

  async function pollChatMessages() {
    if (!chatState.open || !chatState.id_sesi || chatState.status === 'Selesai') return;
    const r = await window.Api.call('chat.messages', { id_sesi: chatState.id_sesi, sessionKey: chatState.sessionKey }, { silent: true });
    if (r && r.success && r.data) {
      chatState.messages = r.data.messages || [];
      if (r.data.sesi && r.data.sesi.status === 'Selesai') {
        chatState.status = 'Selesai';
        chatState.ratingMode = true;
        saveChatState();
        stopChatPolling();
      }
      renderChatWidget();
    }
  }

  function startChatPolling() {
    stopChatPolling();
    if (chatState.open && chatState.id_sesi && chatState.status !== 'Selesai') {
      pollChatMessages();
      chatPollTimer = setInterval(pollChatMessages, 5000);
    }
  }

  function renderChatWidget() {
    const root = document.getElementById('chat-widget-root');
    if (!root) return;

    if (!chatState.open) {
      stopChatPolling();
      root.innerHTML = '<button type="button" class="chat-fab" id="chat-open-btn" aria-label="Buka layanan Chat Pustakawan">' +
        Icons.get('message', 18) + '<span>Chat Pustakawan</span></button>';
      document.getElementById('chat-open-btn').onclick = function () {
        chatState.open = true;
        renderChatWidget();
        startChatPolling();
      };
      return;
    }

    let bodyHtml = '';
    if (!chatState.id_sesi) {
      bodyHtml = '<form id="chat-start-form" style="padding:16px;overflow-y:auto">' +
        '<p style="margin:0 0 12px;font-size:13px;color:var(--text-secondary)">Isi nama Anda untuk langsung terhubung dengan pustakawan tanpa perlu login. Masukkan email agar rekap percakapan dikirim setelah sesi selesai.</p>' +
        '<div class="field"><label for="ch-nama">Nama Lengkap *</label><input id="ch-nama" class="input input-sm" placeholder="Nama Anda" value="' + UI.esc(chatState.nama || (window.AppState.user && window.AppState.user.nama) || '') + '" required></div>' +
        '<div class="field"><label for="ch-email">Email (untuk rekap hasil chat)</label><input id="ch-email" type="email" class="input input-sm" placeholder="nama@email.com" value="' + UI.esc(chatState.email || (window.AppState.user && window.AppState.user.email) || '') + '"></div>' +
        '<div class="field"><label for="ch-topik">Topik Pertanyaan</label><input id="ch-topik" class="input input-sm" placeholder="Contoh: Penelusuran skripsi / perpanjangan buku"></div>' +
        '<div class="field"><label for="ch-first">Pesan Awal</label><textarea id="ch-first" class="textarea" style="min-height:66px" placeholder="Tulis pertanyaan Anda..."></textarea></div>' +
        '<button type="submit" class="btn btn-primary btn-block btn-sm" id="ch-start-btn">Mulai Percakapan</button>' +
      '</form>';
    } else if (chatState.ratingMode) {
      bodyHtml = '<form id="chat-rate-form" style="padding:16px;overflow-y:auto">' +
        '<h4 style="margin-bottom:6px">Beri Penilaian Layanan Chat</h4>' +
        '<p style="font-size:13px;color:var(--text-secondary);margin:0 0 12px">Nilai Anda membantu peningkatan layanan perpustakaan. Rekap percakapan akan dikirimkan ke email Anda.</p>' +
        '<div class="field"><label>Penilaian Anda (1 hingga 5 Bintang)</label>' +
          '<div style="display:flex;gap:8px">' +
            [1, 2, 3, 4, 5].map(function (n) {
              return '<button type="button" class="star-btn ' + (chatState.ratingVal >= n ? 'active' : '') + '" data-star="' + n + '" aria-label="' + n + ' bintang">' + n + '</button>';
            }).join('') +
          '</div></div>' +
        '<div class="field"><label for="ch-rate-email">Email Penerima Rekap Chat</label><input id="ch-rate-email" type="email" class="input input-sm" value="' + UI.esc(chatState.email || '') + '" placeholder="nama@email.com"></div>' +
        '<div class="field"><label for="ch-rate-note">Komentar / Saran (Opsional)</label><textarea id="ch-rate-note" class="textarea" style="min-height:70px" placeholder="Tulis tanggapan Anda..."></textarea></div>' +
        '<div style="display:flex;gap:8px">' +
          '<button type="submit" class="btn btn-success btn-sm" style="flex:1" id="ch-rate-submit">Kirim Penilaian & Rekap</button>' +
          (chatState.status !== 'Selesai' ? '<button type="button" class="btn btn-secondary btn-sm" id="ch-rate-back">Batal</button>' : '') +
        '</div>' +
      '</form>';
    } else {
      bodyHtml = '<div class="chat-messages" id="chat-msg-list">' +
          (chatState.messages || []).map(function (m) {
            const cls = m.pengirim_peran === 'PEMUSTAKA' ? 'patron' : (m.pengirim_peran === 'SISTEM' ? 'system' : 'staff');
            const jam = String(m.waktu || '').slice(11, 16);
            return '<div class="chat-bubble ' + cls + '">' +
              '<div style="font-weight:700;font-size:11.5px;margin-bottom:2px">' + UI.esc(m.pengirim_nama) + '</div>' +
              '<div>' + UI.esc(m.isi) + '</div>' +
              (jam ? '<div class="chat-meta">' + UI.esc(jam) + '</div>' : '') +
            '</div>';
          }).join('') +
        '</div>' +
        '<div style="padding:8px 12px;border-top:1px solid var(--border-color);background:var(--bg-subtle);display:flex;justify-content:space-between;align-items:center;gap:8px">' +
          '<span style="font-size:11.5px;color:var(--text-secondary)">Sesi: ' + UI.esc(chatState.id_sesi) + '</span>' +
          '<button type="button" class="btn btn-accent-yellow btn-xs" id="chat-end-btn">Akhiri & Nilai</button>' +
        '</div>' +
        '<form class="chat-input-bar" id="chat-send-form">' +
          '<input id="chat-msg-input" class="input input-sm" placeholder="Ketik pesan..." autocomplete="off" required>' +
          '<button type="submit" class="btn btn-primary btn-sm" aria-label="Kirim pesan">' + Icons.get('send', 15) + '</button>' +
        '</form>';
    }

    root.innerHTML = '<div class="chat-panel" role="region" aria-label="Layanan Chat Pustakawan">' +
      '<div class="chat-head">' +
        '<div><div style="font-weight:800;font-size:14.5px">Chat Pustakawan</div><div style="font-size:11.5px;color:#DBEAFE">' + (chatState.id_sesi ? UI.esc(chatState.nama) : 'Tanya langsung tanpa login') + '</div></div>' +
        '<button type="button" class="btn-icon" style="width:32px;height:32px;background:rgba(255,255,255,0.16);border-color:transparent;color:#FFFFFF" id="chat-close-btn" aria-label="Tutup jendela chat">' + Icons.get('x', 16) + '</button>' +
      '</div>' +
      bodyHtml +
    '</div>';

    document.getElementById('chat-close-btn').onclick = function () {
      chatState.open = false;
      renderChatWidget();
    };

    const startForm = document.getElementById('chat-start-form');
    if (startForm) {
      startForm.onsubmit = async function (e) {
        e.preventDefault();
        const btn = document.getElementById('ch-start-btn');
        btn.disabled = true;
        btn.textContent = 'Menghubungkan...';
        const nama = document.getElementById('ch-nama').value.trim();
        const email = document.getElementById('ch-email').value.trim();
        const topik = document.getElementById('ch-topik').value.trim();
        const pesanAwal = document.getElementById('ch-first').value.trim();
        const r = await window.Api.call('chat.start', { nama_pengunjung: nama, email_pengunjung: email, topik: topik, pesan_awal: pesanAwal });
        btn.disabled = false;
        btn.textContent = 'Mulai Percakapan';
        if (r && r.success && r.data) {
          chatState.id_sesi = r.data.sesi.id_sesi;
          chatState.sessionKey = r.data.sessionKey;
          chatState.nama = r.data.sesi.nama_pengunjung;
          chatState.email = r.data.sesi.email_pengunjung;
          chatState.topik = r.data.sesi.topik;
          chatState.status = 'Aktif';
          chatState.messages = r.data.messages || [];
          chatState.ratingMode = false;
          saveChatState();
          renderChatWidget();
          startChatPolling();
        } else {
          UI.toast((r && r.message) || 'Gagal memulai sesi chat.', 'error');
        }
      };
    }

    const sendForm = document.getElementById('chat-send-form');
    if (sendForm) {
      const box = document.getElementById('chat-msg-list');
      if (box) box.scrollTop = box.scrollHeight;
      sendForm.onsubmit = async function (e) {
        e.preventDefault();
        const inp = document.getElementById('chat-msg-input');
        const txt = inp.value.trim();
        if (!txt) return;
        inp.value = '';
        const r = await window.Api.call('chat.send', { id_sesi: chatState.id_sesi, sessionKey: chatState.sessionKey, isi: txt }, { silent: true });
        if (r && r.success && r.data) {
          chatState.messages.push(r.data);
          renderChatWidget();
        } else {
          UI.toast((r && r.message) || 'Pesan gagal terkirim.', 'error');
        }
      };
    }

    const endBtn = document.getElementById('chat-end-btn');
    if (endBtn) {
      endBtn.onclick = function () {
        chatState.ratingMode = true;
        renderChatWidget();
      };
    }

    const rateForm = document.getElementById('chat-rate-form');
    if (rateForm) {
      rateForm.querySelectorAll('[data-star]').forEach(function (st) {
        st.onclick = function () {
          chatState.ratingVal = Number(st.dataset.star);
          renderChatWidget();
        };
      });
      const backBtn = document.getElementById('ch-rate-back');
      if (backBtn) backBtn.onclick = function () { chatState.ratingMode = false; renderChatWidget(); };

      rateForm.onsubmit = async function (e) {
        e.preventDefault();
        const btn = document.getElementById('ch-rate-submit');
        btn.disabled = true;
        btn.textContent = 'Mengirim...';
        const emailVal = document.getElementById('ch-rate-email').value.trim();
        const ulasan = document.getElementById('ch-rate-note').value.trim();
        const r = await window.Api.call('chat.endAndRate', {
          id_sesi: chatState.id_sesi,
          sessionKey: chatState.sessionKey,
          rating: chatState.ratingVal,
          ulasan: ulasan,
          email_pengunjung: emailVal
        });
        btn.disabled = false;
        if (r && r.success) {
          UI.toast(r.message, 'success');
          stopChatPolling();
          chatState = { open: false, id_sesi: '', sessionKey: '', nama: '', email: '', topik: '', status: '', ratingMode: false, ratingVal: 5, messages: [] };
          sessionStorage.removeItem('glims_chat_session');
          renderChatWidget();
        } else {
          btn.textContent = 'Kirim Penilaian & Rekap';
          UI.toast((r && r.message) || 'Gagal menyimpan penilaian.', 'error');
        }
      };
    }
  }

  function mountChatWidget() {
    renderChatWidget();
  }

  return {
    renderHome: renderHome,
    renderCatalog: renderCatalog,
    renderBookDetail: renderBookDetail,
    renderNewsList: renderNewsList,
    renderNewsDetail: renderNewsDetail,
    renderGuestbook: renderGuestbook,
    renderLogin: renderLogin,
    renderInfo: renderInfo,
    renderPublicVerify: renderPublicVerify,
    quickDdc: quickDdc,
    stopBannerTimer: stopBannerTimer,
    mountChatWidget: mountChatWidget
  };
})();
