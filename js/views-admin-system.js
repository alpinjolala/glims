/**
 * Pengaturan Sistem & Administrasi GLiMS v1.0.0:
 * Kustomisasi penuh Identitas & Media (Logo, Favicon, Sampul), Banner Slider/Video,
 * Kop Surat Resmi, Peta Lokasi Footer, Kunci Integrasi (Google OAuth 2.0 & Fonnte),
 * Catatan Versi, Staf & Hak Akses, Hari Libur, Backup, dan Migrasi Database.
 */
window.ViewsAdminSystem = (function () {
  const UI = window.UI;
  const Icons = window.Icons;

  async function renderSettings(root) {
    let section = 'general';
    const settings = Object.assign({}, (window.AppState.admin && window.AppState.admin.settings) || {});
    const isSuper = window.AppState.user && window.AppState.user.role === 'SUPER_ADMIN';
    const secRes = isSuper ? await window.Api.call('system.secretsStatus', {}) : { data: [] };
    const secrets = (secRes && secRes.data) || [];

    let bannerSlides = [];
    try {
      const parsed = JSON.parse(settings.OPAC_BANNER_JSON || '[]');
      if (Array.isArray(parsed)) bannerSlides = parsed;
    } catch (e) {}

    const menu = [
      ['general', 'Identitas & Media'],
      ['banner',  'Banner Beranda'],
      ['kop',     'Kop Surat Resmi'],
      ['opac',    'Peta & Konten Beranda'],
      ['theme',   'Tema & Mata Uang'],
      ['comm',    'Email, Keamanan & UCS'],
      ['secrets', 'Kunci Integrasi & OAuth'],
      ['version', 'Versi & Pembaruan']
    ];

    function paint() {
      let formHtml = '';
      if (section === 'general') {
        formHtml = '<h3 style="margin-bottom:14px">Identitas Perpustakaan & Kustomisasi Media</h3>' +
          '<div class="grid-2">' +
            '<div class="field"><label for="st-nama">Nama Perpustakaan</label><input id="st-nama" class="input st-in" data-k="NAMA_PERPUSTAKAAN" value="' + UI.esc(settings.NAMA_PERPUSTAKAAN || '') + '"></div>' +
            '<div class="field"><label for="st-sub">Sub-judul / Keterangan</label><input id="st-sub" class="input st-in" data-k="SUBJUDUL_PERPUSTAKAAN" value="' + UI.esc(settings.SUBJUDUL_PERPUSTAKAAN || '') + '"></div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div class="field"><label for="st-alm">Alamat Lengkap</label><input id="st-alm" class="input st-in" data-k="ALAMAT_PERPUSTAKAAN" value="' + UI.esc(settings.ALAMAT_PERPUSTAKAAN || '') + '"></div>' +
            '<div class="field"><label for="st-tel">Telepon / WhatsApp Layanan</label><input id="st-tel" class="input st-in" data-k="TELEPON_PERPUSTAKAAN" value="' + UI.esc(settings.TELEPON_PERPUSTAKAAN || '') + '"></div>' +
          '</div>' +
          '<div class="grid-3">' +
            '<div class="field"><label for="st-lang">Bahasa</label><select id="st-lang" class="select st-in" data-k="BAHASA"><option value="id">Indonesia</option><option value="en"' + (settings.BAHASA === 'en' ? ' selected' : '') + '>English</option></select></div>' +
            '<div class="field"><label for="st-tz">Zona Waktu</label><select id="st-tz" class="select st-in" data-k="ZONA_WAKTU"><option' + (settings.ZONA_WAKTU === 'Asia/Jakarta' ? ' selected' : '') + '>Asia/Jakarta</option><option' + (settings.ZONA_WAKTU === 'Asia/Makassar' ? ' selected' : '') + '>Asia/Makassar</option><option' + (settings.ZONA_WAKTU === 'Asia/Jayapura' ? ' selected' : '') + '>Asia/Jayapura</option></select></div>' +
            '<div class="field"><label for="st-ipp">Koleksi per Halaman</label><input id="st-ipp" type="number" class="input st-in" data-k="ITEM_PER_HALAMAN" value="' + UI.esc(settings.ITEM_PER_HALAMAN || '12') + '"></div>' +
          '</div>' +
          '<div class="field"><label for="st-url">URL Publik Aplikasi (untuk tautan QR Verifikasi)</label><input id="st-url" class="input st-in" data-k="APP_URL" value="' + UI.esc(settings.APP_URL || (location.origin + location.pathname)) + '"></div>' +

          '<hr style="border:0;border-top:1px solid var(--border-color);margin:18px 0">' +
          '<h4 style="margin-bottom:12px">Unggah Logo, Favicon & Sampul Bawaan</h4>' +
          '<div class="grid-3">' +
            assetUploadCard('Logo Perpustakaan', 'LOGO_URL', 'up-logo', settings.LOGO_URL) +
            assetUploadCard('Ikon Tab (Favicon)', 'FAVICON_URL', 'up-favicon', settings.FAVICON_URL) +
            assetUploadCard('Sampul Buku Bawaan', 'DEFAULT_COVER_URL', 'up-cover', settings.DEFAULT_COVER_URL) +
          '</div>';
      } else if (section === 'banner') {
        const bMode = settings.OPAC_BANNER_MODE || 'slider';
        formHtml = '<h3 style="margin-bottom:6px">Pengaturan Banner Halaman Depan</h3>' +
          '<p class="card-sub" style="margin-bottom:14px">Banner tampil penuh tepat di bawah menu navigasi beranda. Pilih mode Slider Gambar (bergeser otomatis dengan tombol jeda) atau mode Video (tidak bergeser).</p>' +
          '<div class="grid-2">' +
            '<div class="field"><label for="bn-mode">Mode Tampilan Banner</label><select id="bn-mode" class="select st-in" data-k="OPAC_BANNER_MODE"><option value="slider"' + (bMode === 'slider' ? ' selected' : '') + '>Slider Gambar Otomatis</option><option value="video"' + (bMode === 'video' ? ' selected' : '') + '>Video (Tidak Bergeser)</option></select></div>' +
            '<div class="field"><label for="bn-int">Jeda Pergeseran Slider (detik)</label><input id="bn-int" type="number" min="3" max="15" class="input st-in" data-k="OPAC_BANNER_INTERVAL" value="' + UI.esc(settings.OPAC_BANNER_INTERVAL || '6') + '"></div>' +
          '</div>' +

          '<div class="field"><label for="bn-vid">URL Video Banner (YouTube, Google Drive, atau link MP4 langsung)</label>' +
            '<input id="bn-vid" class="input st-in" data-k="OPAC_BANNER_VIDEO_URL" value="' + UI.esc(settings.OPAC_BANNER_VIDEO_URL || '') + '" placeholder="https://www.youtube.com/watch?v=... atau https://.../video.mp4">' +
            '<span class="field-hint">Digunakan apabila mode banner dipilih "Video". Saat video aktif, banner tidak bergeser otomatis.</span></div>' +

          '<hr style="border:0;border-top:1px solid var(--border-color);margin:16px 0">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap">' +
            '<strong>Daftar Slide Gambar Banner (' + bannerSlides.length + ')</strong>' +
            '<button type="button" class="btn btn-soft btn-sm" id="btn-add-slide">' + Icons.get('plus', 15) + ' Tambah Slide Baru</button>' +
          '</div>' +
          '<div style="display:flex;flex-direction:column;gap:12px">' +
            (bannerSlides.length ? bannerSlides.map(function (sl, idx) {
              return '<div style="border:1px solid var(--border-color);border-radius:10px;padding:12px;background:var(--bg-canvas)">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><strong>Slide #' + (idx + 1) + '</strong>' +
                '<button type="button" class="btn btn-danger-soft btn-xs" data-del-slide="' + idx + '">Hapus Slide</button></div>' +
                '<div class="grid-2">' +
                  '<div class="field"><label>Judul Overlay (Opsional)</label><input class="input input-sm sl-judul" data-i="' + idx + '" value="' + UI.esc(sl.judul || '') + '"></div>' +
                  '<div class="field"><label>Tautan Tombol (Opsional, mis. #/katalog)</label><input class="input input-sm sl-link" data-i="' + idx + '" value="' + UI.esc(sl.tautan || '') + '"></div>' +
                '</div>' +
                '<div class="field"><label>Deskripsi Singkat</label><input class="input input-sm sl-sub" data-i="' + idx + '" value="' + UI.esc(sl.subjudul || '') + '"></div>' +
                '<div class="grid-2" style="align-items:end">' +
                  '<div class="field" style="margin:0"><label>URL Gambar Slide</label><input class="input input-sm sl-url" data-i="' + idx + '" value="' + UI.esc(sl.url || '') + '" placeholder="Unggah gambar di samping atau tempel URL"></div>' +
                  '<div class="field" style="margin:0"><label>Unggah Gambar Slide (JPG/PNG)</label><input type="file" accept="image/*" class="input input-sm sl-file" data-i="' + idx + '" style="padding:5px"></div>' +
                '</div>' +
                (sl.url ? '<img src="' + UI.esc(sl.url) + '" alt="Pratinjau slide ' + (idx + 1) + '" style="margin-top:10px;width:100%;max-height:130px;object-fit:cover;border-radius:8px;border:1px solid var(--border-color)">' : '') +
              '</div>';
            }).join('') : '<p style="color:var(--text-secondary);margin:0">Belum ada gambar slide kustom. Klik "Tambah Slide Baru" untuk mengunggah banner pilihan Anda.</p>') +
          '</div>';
      } else if (section === 'kop') {
        formHtml = '<h3 style="margin-bottom:6px">Kustomisasi Kop Surat Resmi</h3>' +
          '<p class="card-sub" style="margin-bottom:14px">Digunakan otomatis pada pencetakan surat resmi perpustakaan, kwitansi denda PDF, dan laporan PDF.</p>' +
          '<div class="grid-2">' +
            '<div class="field"><label for="kp-inst">Nama Instansi / Lembaga</label><input id="kp-inst" class="input st-in" data-k="KOP_INSTANSI" value="' + UI.esc(settings.KOP_INSTANSI || settings.NAMA_PERPUSTAKAAN || '') + '"></div>' +
            '<div class="field"><label for="kp-sub">Unit / Sub-Instansi</label><input id="kp-sub" class="input st-in" data-k="KOP_SUBINSTANSI" value="' + UI.esc(settings.KOP_SUBINSTANSI || '') + '"></div>' +
          '</div>' +
          '<div class="field"><label for="kp-alm">Alamat Kop Surat</label><input id="kp-alm" class="input st-in" data-k="KOP_ALAMAT" value="' + UI.esc(settings.KOP_ALAMAT || settings.ALAMAT_PERPUSTAKAAN || '') + '"></div>' +
          '<div class="grid-2">' +
            '<div class="field"><label for="kp-em">Email Resmi Instansi</label><input id="kp-em" type="email" class="input st-in" data-k="KOP_EMAIL" value="' + UI.esc(settings.KOP_EMAIL || settings.EMAIL_PERPUSTAKAAN || '') + '"></div>' +
            '<div class="field"><label for="kp-tlp">Nomor Telepon / WA Instansi</label><input id="kp-tlp" class="input st-in" data-k="KOP_TELEPON" value="' + UI.esc(settings.KOP_TELEPON || settings.TELEPON_PERPUSTAKAAN || '') + '"></div>' +
          '</div>' +
          '<div style="max-width:340px;margin-bottom:18px">' + assetUploadCard('Logo Kop Surat', 'KOP_LOGO_URL', 'up-koplogo', settings.KOP_LOGO_URL) + '</div>' +

          '<div style="border:1px solid var(--border-color);border-radius:10px;padding:18px;background:#FFFFFF;color:#0F172A">' +
            '<div style="font-size:11px;font-weight:700;color:#64748B;margin-bottom:10px;text-transform:uppercase">Pratinjau Kop Surat</div>' +
            '<div style="display:flex;align-items:center;gap:16px;padding-bottom:12px;border-bottom:3px double #0F172A">' +
              (settings.KOP_LOGO_URL ? '<img src="' + UI.esc(settings.KOP_LOGO_URL) + '" alt="Logo Kop" style="width:62px;height:62px;object-fit:contain;flex-shrink:0">' : '<div style="width:56px;height:56px;border-radius:8px;background:#DBEAFE;color:#1E40AF;display:grid;place-items:center;flex-shrink:0">' + Icons.get('books', 24) + '</div>') +
              '<div style="flex:1;text-align:center">' +
                '<div style="font-weight:800;font-size:16px;letter-spacing:0.02em">' + UI.esc((settings.KOP_INSTANSI || settings.NAMA_PERPUSTAKAAN || 'PERPUSTAKAAN PUSAT GLiMS').toUpperCase()) + '</div>' +
                (settings.KOP_SUBINSTANSI ? '<div style="font-weight:700;font-size:13px;color:#1E40AF">' + UI.esc(settings.KOP_SUBINSTANSI) + '</div>' : '') +
                '<div style="font-size:12px;color:#475569">' + UI.esc(settings.KOP_ALAMAT || settings.ALAMAT_PERPUSTAKAAN || '') + '</div>' +
                '<div style="font-size:11.5px;color:#475569">' + [settings.KOP_TELEPON ? ('Telp. ' + settings.KOP_TELEPON) : '', settings.KOP_EMAIL ? ('Email: ' + settings.KOP_EMAIL) : ''].filter(Boolean).join(' | ') + '</div>' +
              '</div>' +
            '</div>' +
          '</div>';
      } else if (section === 'opac') {
        formHtml = '<h3 style="margin-bottom:14px">Peta Lokasi Footer & Konten Halaman Depan</h3>' +
          '<div class="grid-2">' +
            '<div class="field"><label for="mp-lbl">Judul Seksi Peta (Footer Kiri Bawah)</label><input id="mp-lbl" class="input st-in" data-k="MAPS_LABEL" value="' + UI.esc(settings.MAPS_LABEL || 'Lokasi Perpustakaan') + '"></div>' +
            '<div class="field"><label for="mp-url">URL Embed Google Maps (atau tempel kode iframe)</label><input id="mp-url" class="input st-in" data-k="MAPS_EMBED_URL" value="' + UI.esc(settings.MAPS_EMBED_URL || '') + '" placeholder="https://www.google.com/maps/embed?pb=..."></div>' +
          '</div>' +
          '<p class="field-hint" style="margin-top:-8px;margin-bottom:16px">Cara mendapatkan: Buka Google Maps -> pilih lokasi perpustakaan -> Bagikan (Share) -> Sematkan peta (Embed a map) -> salin URL <code>src</code> atau tempel seluruh kode iframe di sini.</p>' +

          '<div class="field"><label for="op-jdl">Judul Pencarian Beranda</label><input id="op-jdl" class="input st-in" data-k="OPAC_HERO_JUDUL" value="' + UI.esc(settings.OPAC_HERO_JUDUL || '') + '"></div>' +
          '<div class="field"><label for="op-sub">Sub-judul Pencarian</label><textarea id="op-sub" class="textarea st-in" data-k="OPAC_HERO_SUBJUDUL">' + UI.esc(settings.OPAC_HERO_SUBJUDUL || '') + '</textarea></div>' +
          '<div class="field"><label for="op-pgj">Judul Pengumuman Utama</label><input id="op-pgj" class="input st-in" data-k="OPAC_PENGUMUMAN_JUDUL" value="' + UI.esc(settings.OPAC_PENGUMUMAN_JUDUL || '') + '"></div>' +
          '<div class="field"><label for="op-pgi">Isi Pengumuman</label><textarea id="op-pgi" class="textarea st-in" data-k="OPAC_PENGUMUMAN_ISI">' + UI.esc(settings.OPAC_PENGUMUMAN_ISI || '') + '</textarea></div>' +
          '<div class="grid-3">' +
            '<div class="field"><label for="op-j1">Jam Senin s.d. Jumat</label><input id="op-j1" class="input st-in" data-k="OPAC_JAM_SENIN_JUMAT" value="' + UI.esc(settings.OPAC_JAM_SENIN_JUMAT || '') + '"></div>' +
            '<div class="field"><label for="op-j2">Jam Sabtu</label><input id="op-j2" class="input st-in" data-k="OPAC_JAM_SABTU" value="' + UI.esc(settings.OPAC_JAM_SABTU || '') + '"></div>' +
            '<div class="field"><label for="op-j3">Jam Minggu & Libur</label><input id="op-j3" class="input st-in" data-k="OPAC_JAM_MINGGU" value="' + UI.esc(settings.OPAC_JAM_MINGGU || '') + '"></div>' +
          '</div>';
      } else if (section === 'theme') {
        const swatches = ['#1E40AF', '#0369A1', '#15803D', '#0F172A'];
        formHtml = '<h3 style="margin-bottom:14px">Tema Tampilan & Mata Uang Denda</h3>' +
          '<div class="field"><label>Pilihan Warna Aksen Utama (Terkalibrasi Kontras AA)</label><div style="display:flex;gap:10px;margin-top:6px">' +
            swatches.map(function (c) {
              return '<button type="button" aria-label="Pilih warna ' + c + '" style="width:38px;height:38px;border-radius:8px;border:2px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.2);background:' + c + '" onclick="document.documentElement.style.setProperty(\'--brand-blue\',\'' + c + '\');document.getElementById(\'st-warna\').value=\'' + c + '\'"></button>';
            }).join('') +
          '</div><input id="st-warna" class="input st-in" data-k="TEMA_WARNA" value="' + UI.esc(settings.TEMA_WARNA || '#1E40AF') + '" style="margin-top:10px;max-width:180px"></div>' +
          '<div style="margin-bottom:18px"><button type="button" class="btn btn-secondary btn-sm" onclick="UI.toggleTheme();App.renderRoute()">Pratinjau Mode Gelap / Terang</button></div>' +
          '<div class="grid-2"><div class="field"><label for="st-sym">Simbol Mata Uang</label><input id="st-sym" class="input st-in" data-k="MATA_UANG_SIMBOL" value="' + UI.esc(settings.MATA_UANG_SIMBOL || 'Rp') + '"></div>' +
          '<div class="field"><label for="st-iso">Kode Mata Uang (ISO)</label><input id="st-iso" class="input st-in" data-k="MATA_UANG_KODE" value="' + UI.esc(settings.MATA_UANG_KODE || 'IDR') + '"></div></div>';
      } else if (section === 'comm') {
        formHtml = '<h3 style="margin-bottom:14px">Email, Keamanan & Katalog Induk (UCS)</h3>' +
          '<div class="grid-2"><div class="field"><label for="em-snd">Nama Pengirim Email</label><input id="em-snd" class="input st-in" data-k="EMAIL_PENGIRIM" value="' + UI.esc(settings.EMAIL_PENGIRIM || 'Layanan Otomatis GLiMS') + '"></div>' +
          '<div class="field"><label for="em-pub">Email Kontak Perpustakaan</label><input id="em-pub" class="input st-in" data-k="EMAIL_PERPUSTAKAAN" value="' + UI.esc(settings.EMAIL_PERPUSTAKAAN || '') + '"></div></div>' +
          '<div class="grid-2"><div class="field"><label for="sec-cap">Verifikasi Keamanan Formulir (Captcha)</label><select id="sec-cap" class="select st-in" data-k="CAPTCHA_AKTIF"><option value="true">Aktif</option><option value="false"' + (settings.CAPTCHA_AKTIF === 'false' ? ' selected' : '') + '>Nonaktif</option></select></div>' +
          '<div class="field"><label for="ucs-ep">Endpoint Server Katalog Induk (UCS)</label><input id="ucs-ep" class="input st-in" data-k="UCS_ENDPOINT" value="' + UI.esc(settings.UCS_ENDPOINT || '') + '" placeholder="https://ucs.perpustakaan.go.id/api/sync"></div></div>';
      } else if (section === 'secrets') {
        formHtml = '<h3 style="margin-bottom:6px">Kunci Integrasi & Google OAuth 2.0</h3>' +
          '<p class="card-sub" style="margin-bottom:14px">Disimpan khusus pada Script Properties Google Apps Script dan tidak pernah tercatat di Google Sheets. Kosongkan kolom bila tidak ingin mengubah; ketik <code>__HAPUS__</code> untuk menghapus nilai tersimpan.</p>' +
          '<div style="background:var(--brand-surface);border:1px solid var(--brand-border);border-radius:10px;padding:12px 14px;margin-bottom:16px;font-size:13px">' +
            '<strong>Aktivasi Login Google OAuth 2.0:</strong> Buat OAuth 2.0 Client ID (Web Application) di Google Cloud Console, masukkan asal domain frontend Anda pada <em>Authorized JavaScript origins</em>, lalu tempel Client ID (<code>...apps.googleusercontent.com</code>) pada kolom <code>GOOGLE_CLIENT_ID</code> di bawah ini.' +
          '</div>' +
          (isSuper
            ? '<form id="secrets-form">' +
                secrets.map(function (sc) {
                  return '<div class="field"><label style="display:flex;justify-content:space-between;gap:8px"><span>' + UI.esc(sc.key) + '</span>' +
                    (sc.ada ? '<span class="badge badge-green mono">Tersimpan: ' + UI.esc(sc.masked) + '</span>' : '<span class="badge badge-gray">Belum Diatur</span>') +
                  '</label><input type="password" autocomplete="new-password" class="input sec-in" data-k="' + UI.esc(sc.key) + '" placeholder="Masukkan nilai baru (biarkan kosong agar tetap)..."></div>';
                }).join('') +
                '<button type="submit" class="btn btn-primary">Simpan Kunci Integrasi</button>' +
              '</form>'
            : '<div class="empty-state"><p>Pengelolaan kunci integrasi hanya dapat diakses oleh Super Admin.</p></div>');
      } else {
        const logs = UI.getChangelogList();
        formHtml = '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">' +
            '<div><h3>Versi & Catatan Pembaruan</h3><div class="card-sub">Gemini Library Management System (GLiMS) v' + UI.esc(window.AppState.version) + '</div></div>' +
            (isSuper ? '<button type="button" class="btn btn-secondary btn-sm" id="btn-clear-cache">' + Icons.get('refresh', 14) + ' Bersihkan Cache Server</button>' : '') +
          '</div>' +
          logs.map(function (c) {
            return '<div style="border:1px solid var(--border-color);border-left:4px solid var(--brand-blue);border-radius:10px;padding:14px 16px;margin-bottom:12px;background:var(--bg-canvas)">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px"><strong>GLiMS v' + UI.esc(c.version) + ' : ' + UI.esc(c.title) + '</strong><span class="badge badge-blue">' + UI.fmtDate(c.date) + '</span></div>' +
              '<ul style="margin:6px 0 0;padding-left:18px;font-size:13.5px;color:var(--text-secondary);display:flex;flex-direction:column;gap:4px">' +
                (c.items || []).map(function (it) { return '<li>' + UI.esc(it) + '</li>'; }).join('') +
              '</ul></div>';
          }).join('');
      }

      const showSaveBar = section !== 'secrets' && section !== 'version';
      const body = '<div class="card-head"><div><h1 style="font-size:23px">Pengaturan Sistem</h1><p class="card-sub">Kelola identitas, media, banner beranda, kop surat, peta lokasi, dan integrasi GLiMS.</p></div></div>' +
        '<div class="grid-reports">' +
          '<aside class="card card-compact">' +
            menu.map(function (m) {
              return '<button type="button" class="sidebar-item ' + (section === m[0] ? 'active' : '') + '" data-ss="' + m[0] + '">' + m[1] + '</button>';
            }).join('') +
          '</aside>' +
          '<div class="card">' + formHtml +
            (showSaveBar ? '<div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--border-color)"><button type="button" class="btn btn-primary" id="btn-save-st">Simpan Pengaturan</button></div>' : '') +
          '</div>' +
        '</div>';

      window.ViewsAdminCore.renderShell(root, '/admin/sistem', 'Pengaturan Sistem', body);
      function flushInputs() {
        document.querySelectorAll('.st-in').forEach(function (el) {
          if (el.dataset.k) settings[el.dataset.k] = el.value;
        });
      }
      document.querySelectorAll('[data-ss]').forEach(function (b) { b.onclick = function () { flushInputs(); section = b.dataset.ss; paint(); }; });

      // Handler upload media langsung (Logo, Favicon, Sampul Bawaan, Logo Kop)
      document.querySelectorAll('[data-upload-key]').forEach(function (inp) {
        inp.onchange = async function () {
          const f = inp.files && inp.files[0];
          if (!f) return;
          flushInputs();
          const b64 = await UI.readFileAsBase64(f);
          const up = await window.Api.call('system.uploadAsset', { fileBase64: b64, fileName: f.name });
          if (up && up.success && up.data && up.data.url) {
            const key = inp.dataset.uploadKey;
            settings[key] = up.data.url;
            const urlInp = document.querySelector('.st-in[data-k="' + key + '"]');
            if (urlInp) urlInp.value = up.data.url;
            UI.toast('Media diunggah. Klik "Simpan Pengaturan" untuk menerapkan.', 'success');
            paint();
          } else {
            UI.toast((up && up.message) || 'Gagal mengunggah media.', 'error');
          }
        };
      });

      // Handler slide banner
      const addSlideBtn = document.getElementById('btn-add-slide');
      if (addSlideBtn) addSlideBtn.onclick = function () {
        flushInputs();
        bannerSlides.push({ url: '', judul: '', subjudul: '', tautan: '#/katalog', labelTautan: 'Buka Katalog' });
        paint();
      };
      document.querySelectorAll('[data-del-slide]').forEach(function (btn) {
        btn.onclick = function () {
          flushInputs();
          bannerSlides.splice(Number(btn.dataset.delSlide), 1);
          paint();
        };
      });
      document.querySelectorAll('.sl-judul').forEach(function (el) { el.oninput = function () { bannerSlides[Number(el.dataset.i)].judul = el.value; }; });
      document.querySelectorAll('.sl-sub').forEach(function (el) { el.oninput = function () { bannerSlides[Number(el.dataset.i)].subjudul = el.value; }; });
      document.querySelectorAll('.sl-link').forEach(function (el) { el.oninput = function () { bannerSlides[Number(el.dataset.i)].tautan = el.value; }; });
      document.querySelectorAll('.sl-url').forEach(function (el) { el.oninput = function () { bannerSlides[Number(el.dataset.i)].url = el.value; }; });
      document.querySelectorAll('.sl-file').forEach(function (inp) {
        inp.onchange = async function () {
          const f = inp.files && inp.files[0];
          if (!f) return;
          flushInputs();
          const idx = Number(inp.dataset.i);
          const b64 = await UI.readFileAsBase64(f);
          const up = await window.Api.call('system.uploadAsset', { fileBase64: b64, fileName: 'banner_' + f.name });
          if (up && up.success && up.data && up.data.url) {
            bannerSlides[idx].url = up.data.url;
            UI.toast('Gambar slide #' + (idx + 1) + ' berhasil diunggah.', 'success');
            paint();
          } else UI.toast((up && up.message) || 'Gagal mengunggah gambar slide.', 'error');
        };
      });

      const saveSt = document.getElementById('btn-save-st');
      if (saveSt) saveSt.onclick = async function () {
        const patch = {};
        document.querySelectorAll('.st-in').forEach(function (el) { patch[el.dataset.k] = el.value; });
        if (section === 'banner') {
          patch.OPAC_BANNER_JSON = JSON.stringify(bannerSlides);
        }
        const r = await window.Api.call('system.saveSettings', { settings: patch });
        UI.toast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          Object.assign(settings, patch);
          if (window.AppState.admin && window.AppState.admin.settings) Object.assign(window.AppState.admin.settings, patch);
          window.Api.Store.invalidate('opac_boot');
          await App.refreshOpac(true);
          App.syncDocumentBranding();
          paint();
        }
      };

      const secF = document.getElementById('secrets-form');
      if (secF) secF.onsubmit = async function (e) {
        e.preventDefault();
        const payload = {};
        document.querySelectorAll('.sec-in').forEach(function (el) {
          if (el.value.trim()) payload[el.dataset.k] = el.value.trim();
        });
        const r = await window.Api.call('system.saveSecrets', payload);
        UI.toast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          window.Api.Store.invalidate('opac_boot');
          await App.refreshOpac(true);
          renderSettings(root);
        }
      };

      const clrBtn = document.getElementById('btn-clear-cache');
      if (clrBtn) clrBtn.onclick = async function () {
        const r = await window.Api.call('system.clearCache', {});
        window.Api.Store.clearAll();
        UI.toast(r.message, r.success ? 'success' : 'error');
      };
    }
    paint();
  }

  function assetUploadCard(label, key, inputId, currentUrl) {
    return '<div style="border:1px solid var(--border-color);border-radius:10px;padding:12px;background:var(--bg-canvas)">' +
      '<div style="font-size:12.5px;font-weight:700;margin-bottom:8px">' + UI.esc(label) + '</div>' +
      '<div style="height:68px;border-radius:8px;background:var(--bg-card);border:1px dashed var(--border-color);display:grid;place-items:center;overflow:hidden;margin-bottom:8px">' +
        (currentUrl ? '<img src="' + UI.esc(currentUrl) + '" alt="' + UI.esc(label) + '" style="max-height:60px;object-fit:contain">' : '<span style="font-size:11.5px;color:var(--text-muted)">Belum ada gambar</span>') +
      '</div>' +
      '<input id="' + inputId + '" type="file" accept="image/*" class="input input-sm" data-upload-key="' + key + '" style="padding:5px;margin-bottom:6px">' +
      '<input class="input input-sm st-in" data-k="' + key + '" value="' + UI.esc(currentUrl || '') + '" placeholder="atau tempel URL gambar">' +
    '</div>';
  }

  // 2. STAF, LIBUR, LOG, BACKUP & MIGRASI (#/admin/rbac)
  async function renderAdminGovernance(root) {
    let tab = 'rbac';
    let migReport = null;
    window.ViewsAdminCore.renderShell(root, '/admin/rbac', 'Staf, Libur & Migrasi', '<div class="skeleton" style="height:340px"></div>');
    const r = await window.Api.call('system.adminData', {});
    const data = (r && r.data) || { staff: [], holidays: [], weeklyOff: [0], logs: [], lastBackup: '' };

    const ALL_MODS = [
      ['dashboard', 'Dasbor'], ['biblio', 'Biblio'], ['sirkulasi', 'Sirk'], ['anggota', 'Angg'],
      ['berita', 'Berita'], ['chat', 'Chat'], ['laporan', 'Lap'], ['surat', 'Surat'],
      ['notifikasi', 'WA'], ['tagihan', 'Denda'], ['struk', 'Bukti'], ['sistem', 'Sistem']
    ];

    function paint() {
      let content = '';
      if (tab === 'rbac') {
        content = '<div class="card card-flush">' +
          '<div style="padding:16px 20px;border-bottom:1px solid var(--border-color);display:flex;justify-content:space-between;align-items:center">' +
            '<div><strong>Staf Perpustakaan & Matriks Hak Akses</strong><div class="card-sub">Atur izin modul untuk setiap akun staf secara terpisah.</div></div>' +
            '<button type="button" class="btn btn-primary btn-sm" id="btn-add-staff">Tambah Staf</button></div>' +
          '<div class="table-wrap"><table class="table"><thead><tr><th>Staf</th><th>Peran</th>' +
            ALL_MODS.map(function (m) { return '<th style="text-align:center">' + m[1] + '</th>'; }).join('') +
            '<th>Status</th></tr></thead><tbody>' +
            data.staff.map(function (s, idx) {
              const isSA = s.peran === 'SUPER_ADMIN';
              return '<tr><td><strong>' + UI.esc(s.nama_staf) + '</strong><div style="font-size:11.5px;color:var(--text-secondary)">' + UI.esc(s.username) + ' | ' + UI.esc(s.email) + '</div></td>' +
                '<td><span class="badge ' + (isSA ? 'badge-yellow' : 'badge-blue') + '">' + UI.esc(s.peran) + '</span></td>' +
                ALL_MODS.map(function (m) {
                  const checked = isSA || (s.izin_modul || []).indexOf(m[0]) > -1;
                  return '<td style="text-align:center"><input type="checkbox" ' + (checked ? 'checked' : '') + (isSA ? ' disabled' : '') + ' aria-label="Izin ' + m[1] + ' untuk ' + UI.esc(s.nama_staf) + '" onchange="ViewsAdminSystem.toggleMod(' + idx + ', \'' + m[0] + '\', this.checked)"></td>';
                }).join('') +
                '<td>' + UI.badgeStatus(s.status_aktif) + '</td></tr>';
            }).join('') +
          '</tbody></table></div></div>';
      } else if (tab === 'holidays') {
        const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
        content = '<div class="grid-split">' +
          '<div class="card"><h3 style="margin-bottom:10px">Hari Libur Rutin Mingguan</h3><p class="card-sub" style="margin-bottom:14px">Sirkulasi otomatis melompati hari terpilih saat menghitung tanggal jatuh tempo dan denda.</p>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:20px">' +
              days.map(function (d, i) {
                const on = (data.weeklyOff || []).indexOf(i) > -1;
                return '<button type="button" class="btn btn-sm ' + (on ? 'btn-primary' : 'btn-secondary') + '" onclick="ViewsAdminSystem.toggleWeekly(' + i + ')">' + d + '</button>';
              }).join('') +
            '</div>' +
            '<h4 style="margin-bottom:10px">Tambah Tanggal Merah Khusus</h4>' +
            '<form id="hol-f"><div class="grid-2"><div class="field"><label for="hf-dt">Tanggal</label><input id="hf-dt" type="date" class="input" required></div><div class="field"><label for="hf-tp">Tipe</label><select id="hf-tp" class="select"><option>Libur Nasional</option><option>Cuti Bersama</option></select></div></div>' +
            '<div class="field"><label for="hf-kt">Keterangan</label><input id="hf-kt" class="input" placeholder="Hari Raya / Stock Opname" required></div>' +
            '<button type="submit" class="btn btn-primary btn-sm">Tambah Hari Libur</button></form></div>' +
          '<div class="card"><h3 style="margin-bottom:12px">Daftar Hari Libur Terdaftar (' + data.holidays.length + ')</h3>' +
            (data.holidays.map(function (h) {
              return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:var(--bg-subtle);border-radius:8px;margin-bottom:8px">' +
                '<div><strong>' + UI.esc(h.keterangan) + '</strong><div style="font-size:12px;color:var(--text-secondary)">' + UI.fmtDate(h.tanggal_libur) + ' | ' + UI.esc(h.tipe_libur) + '</div></div>' +
                '<button type="button" class="btn btn-ghost btn-xs" style="color:var(--red-text)" aria-label="Hapus hari libur" onclick="ViewsAdminSystem.delHoliday(\'' + UI.esc(h.id_libur) + '\')">' + Icons.get('trash', 14) + '</button></div>';
            }).join('') || '<p style="color:var(--text-secondary)">Belum ada tanggal merah khusus terdaftar.</p>') +
          '</div></div>';
      } else if (tab === 'logs') {
        content = '<div class="card card-flush"><div style="padding:16px 20px;border-bottom:1px solid var(--border-color)"><strong>Log Aktivitas & Audit Sistem</strong></div>' +
          '<div class="table-wrap"><table class="table"><thead><tr><th>Waktu</th><th>Aktor</th><th>Modul</th><th>Aksi</th><th>Detail Aktivitas</th></tr></thead><tbody>' +
            data.logs.map(function (l) {
              return '<tr><td class="mono" style="font-size:11.5px">' + UI.esc(String(l.timestamp).slice(0, 19).replace('T', ' ')) + '</td><td><strong>' + UI.esc(l.aktor_id) + '</strong></td><td><span class="badge badge-blue">' + UI.esc(l.modul) + '</span></td><td>' + UI.badgeStatus(l.aksi) + '</td><td style="font-size:12.5px">' + UI.esc(l.detail_aktivitas) + '</td></tr>';
            }).join('') +
          '</tbody></table></div></div>';
      } else if (tab === 'backup') {
        content = '<div class="card" style="max-width:620px">' +
          '<div style="display:flex;align-items:center;gap:12px;margin-bottom:14px"><div class="kpi-icon" style="background:var(--green-bg);color:var(--green-text)">' + Icons.get('database', 22) + '</div>' +
          '<div><h3>Salinan Database Google Sheets</h3><div class="card-sub">Buat cadangan penuh berstempel waktu ke folder Google Drive.</div></div></div>' +
          '<div style="background:var(--bg-subtle);padding:14px;border-radius:10px;margin-bottom:16px;font-size:13.5px">' +
            'Backup Terakhir: <strong>' + (data.lastBackup ? new Date(data.lastBackup).toLocaleString('id-ID') : 'Belum pernah') + '</strong><br>' +
            'Lokasi Drive: <code>GLiMS_Storage / Database_Backups</code>' +
          '</div>' +
          '<button type="button" class="btn btn-primary" onclick="ViewsAdminCore.quickBackup()">' + Icons.get('cloud', 16) + ' Buat Salinan Database Sekarang</button>' +
        '</div>';
      } else {
        const sheetsList = ['Tipe_Anggota', 'Biblio', 'Eksemplar', 'Anggota', 'Sirkulasi', 'Pengunjung', 'Log_Sistem'];
        content = '<div class="card">' +
          '<h3 style="margin-bottom:6px">Migrasi & Sinkronisasi Antar-Spreadsheet</h3>' +
          '<p class="card-sub" style="margin-bottom:16px">Spreadsheet lama hanya dibaca tanpa diubah, dicocokkan berdasarkan nama kolom, dan dapat dipindai terlebih dahulu (Dry-Run) sebelum menyalin data.</p>' +
          '<div class="field"><label for="mig-src">ID atau URL Spreadsheet Sumber (Versi Lama)</label><input id="mig-src" class="input" placeholder="https://docs.google.com/spreadsheets/d/1ABC... atau ID Spreadsheet lama"></div>' +
          '<div class="field"><label>Pilih Sheet yang Disinkronkan</label><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:4px">' +
            sheetsList.map(function (s) { return '<label style="display:inline-flex;align-items:center;gap:5px;padding:6px 10px;background:var(--bg-subtle);border-radius:8px;font-size:13px"><input type="checkbox" class="mig-sh" value="' + s + '" checked> ' + s + '</label>'; }).join('') +
          '</div></div>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:18px">' +
            '<button type="button" class="btn btn-secondary" id="btn-mig-dry">' + Icons.get('search', 15) + ' 1. Pindai Tanpa Menulis</button>' +
            '<button type="button" class="btn btn-primary" id="btn-mig-run">' + Icons.get('database', 15) + ' 2. Eksekusi Sinkronisasi Data</button>' +
          '</div>' +
          (migReport ? '<div style="border-top:1px solid var(--border-color);padding-top:16px">' +
            '<h4 style="margin-bottom:10px">Hasil ' + (migReport.dryRun ? 'Pemindaian' : 'Eksekusi Sinkronisasi') + ' (Sumber: ' + UI.esc(migReport.sourceName) + ')</h4>' +
            '<div class="table-wrap"><table class="table"><thead><tr><th>Sheet Target</th><th>Baris Sumber</th><th>Ditambah</th><th>Diperbarui</th><th>Dilewati</th></tr></thead><tbody>' +
              migReport.summary.map(function (s) {
                return '<tr><td><strong>' + UI.esc(s.sheet) + '</strong></td><td class="tabular">' + s.sourceCount + '</td><td><span class="badge badge-green">+' + s.inserted + '</span></td><td><span class="badge badge-blue">~' + s.updated + '</span></td><td><span class="badge badge-gray">' + s.skipped + '</span></td></tr>';
              }).join('') +
            '</tbody></table></div></div>' : '') +
        '</div>';
      }

      const html = '<div class="card-head"><div><h1 style="font-size:23px">Staf, Hari Libur, Log, Backup & Migrasi</h1></div></div>' +
        '<div class="tabs" style="margin-bottom:18px">' +
          [['rbac', 'Staf & Hak Akses'], ['holidays', 'Hari Libur'], ['logs', 'Log Aktivitas'], ['backup', 'Backup Drive'], ['migration', 'Migrasi Database']].map(function (t) {
            return '<button type="button" class="tab-btn ' + (tab === t[0] ? 'active' : '') + '" data-gv="' + t[0] + '">' + t[1] + '</button>';
          }).join('') +
        '</div>' + content;

      window.ViewsAdminCore.renderShell(root, '/admin/rbac', 'Staf, Libur & Migrasi', html);
      window._govData = data;
      document.querySelectorAll('[data-gv]').forEach(function (b) { b.onclick = function () { tab = b.dataset.gv; paint(); }; });

      const addStf = document.getElementById('btn-add-staff');
      if (addStf) addStf.onclick = function () {
        UI.openModal('Tambah Akun Staf Perpustakaan', '<form id="stf-f">' +
          '<div class="grid-2"><div class="field"><label for="sf-u">Username</label><input id="sf-u" class="input" required></div><div class="field"><label for="sf-n">Nama Lengkap</label><input id="sf-n" class="input" required></div></div>' +
          '<div class="grid-2"><div class="field"><label for="sf-e">Email (untuk Login Google)</label><input id="sf-e" type="email" class="input" required></div><div class="field"><label for="sf-r">Peran</label><select id="sf-r" class="select"><option value="PUSTAKAWAN">Pustakawan</option><option value="SUPER_ADMIN">Super Admin</option></select></div></div>' +
          '<div class="field"><label for="sf-p">Kata Sandi Awal</label><input id="sf-p" type="password" class="input" required></div>' +
          '<button type="submit" class="btn btn-primary btn-block">Simpan Staf</button></form>');
        document.getElementById('stf-f').onsubmit = async function (e) {
          e.preventDefault();
          const res = await window.Api.call('system.saveStaff', {
            username: document.getElementById('sf-u').value,
            nama_staf: document.getElementById('sf-n').value,
            email: document.getElementById('sf-e').value,
            peran: document.getElementById('sf-r').value,
            password: document.getElementById('sf-p').value,
            izin_modul: ['dashboard', 'biblio', 'sirkulasi', 'anggota', 'berita', 'chat', 'laporan']
          });
          UI.closeModal(); UI.toast(res.message, res.success ? 'success' : 'error'); renderAdminGovernance(root);
        };
      };

      const holF = document.getElementById('hol-f');
      if (holF) holF.onsubmit = async function (e) {
        e.preventDefault();
        const res = await window.Api.call('system.saveHoliday', { tanggal_libur: document.getElementById('hf-dt').value, tipe_libur: document.getElementById('hf-tp').value, keterangan: document.getElementById('hf-kt').value });
        UI.toast(res.message, res.success ? 'success' : 'error'); renderAdminGovernance(root);
      };

      async function runMig(dryRun) {
        const src = document.getElementById('mig-src').value.trim();
        if (!src) { UI.toast('Masukkan ID atau URL Spreadsheet sumber terlebih dahulu.', 'warning'); return; }
        const sheets = Array.from(document.querySelectorAll('.mig-sh:checked')).map(function (c) { return c.value; });
        const res = await window.Api.call('system.migrationRun', { sourceSpreadsheetId: src, sheets: sheets, dryRun: dryRun });
        if (res.success) { migReport = res.data; UI.toast(res.message, 'success'); paint(); }
        else UI.toast(res.message, 'error');
      }
      const bDry = document.getElementById('btn-mig-dry');
      const bRun = document.getElementById('btn-mig-run');
      if (bDry) bDry.onclick = function () { runMig(true); };
      if (bRun) bRun.onclick = function () { if (confirm('Jalankan sinkronisasi data dari spreadsheet sumber? Spreadsheet lama tidak akan diubah.')) runMig(false); };
    }
    paint();
  }

  async function toggleMod(staffIdx, mod, checked) {
    const s = window._govData && window._govData.staff[staffIdx];
    if (!s) return;
    const mods = new Set(s.izin_modul || []);
    if (checked) mods.add(mod); else mods.delete(mod);
    s.izin_modul = Array.from(mods);
    const r = await window.Api.call('system.saveStaff', s);
    UI.toast(r.success ? ('Izin modul ' + mod + ' untuk ' + s.nama_staf + ' diperbarui.') : r.message, r.success ? 'success' : 'error');
  }

  async function toggleWeekly(dayIdx) {
    const cur = new Set((window._govData && window._govData.weeklyOff) || [0]);
    if (cur.has(dayIdx)) cur.delete(dayIdx); else cur.add(dayIdx);
    const arr = Array.from(cur);
    const r = await window.Api.call('system.saveHoliday', { weeklyOff: arr });
    UI.toast(r.message, r.success ? 'success' : 'error');
    renderAdminGovernance(document.getElementById('app'));
  }

  async function delHoliday(id) {
    const r = await window.Api.call('system.saveHoliday', { deleteId: id });
    UI.toast(r.message, r.success ? 'success' : 'error');
    renderAdminGovernance(document.getElementById('app'));
  }

  return {
    renderSettings: renderSettings,
    renderAdminGovernance: renderAdminGovernance,
    toggleMod: toggleMod,
    toggleWeekly: toggleWeekly,
    delHoliday: delHoliday
  };
})();
