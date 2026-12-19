/**
 * Jendela pratinjau dan cetak bukti peminjaman, pengembalian, serta denda GLiMS.
 * Menyediakan dua tampilan: Bukti Digital Modern siap cetak/PDF untuk pemustaka
 * dan Struk Thermal 58/80mm (Browser, Web Bluetooth ESC/POS, RawBT Android).
 */
window.StrukUI = (function () {
  function getPerpusInfo() {
    const s = (window.AppState.admin && window.AppState.admin.settings) ||
              (window.AppState.opac && window.AppState.opac.settings) || {};
    return {
      PERPUS_NAMA: s.NAMA_PERPUSTAKAAN || 'Gemini Library Management System (GLiMS)',
      PERPUS_ALAMAT: s.ALAMAT_PERPUSTAKAAN || '',
      PERPUS_WA: s.TELEPON_PERPUSTAKAAN || '',
      PERPUS_EMAIL: s.EMAIL_PERPUSTAKAAN || '',
      PERPUS_LOGO: s.LOGO_URL || s.KOP_LOGO_URL || ''
    };
  }

  function dataResiPinjam(trx) {
    const base = getPerpusInfo();
    const now = new Date();
    const appBase = location.origin + location.pathname;
    const items = Array.isArray(trx.items) ? trx.items : [{
      JUDUL: trx.judul || trx.kode_eksemplar,
      KODE: trx.kode_eksemplar,
      JATUH_TEMPO: trx.tanggal_jatuh_tempo
    }];
    return Object.assign({}, base, {
      NOTA: trx.id_transaksi,
      TANGGAL: trx.tanggal_pinjam || now.toISOString().slice(0, 10),
      JAM: now.toTimeString().slice(0, 5),
      PETUGAS: trx.petugas_nama || (window.AppState.user && window.AppState.user.nama) || 'Pustakawan',
      ANGGOTA: trx.nama_anggota || trx.id_anggota,
      ID_ANGGOTA: trx.id_anggota,
      ITEM: items,
      JUMLAH_ITEM: items.length,
      URL_VERIFIKASI: appBase + '#verifikasi-struk=' + (trx.verify_token || trx.id_transaksi)
    });
  }

  function dataResiKembali(trx) {
    const base = getPerpusInfo();
    const now = new Date();
    const appBase = location.origin + location.pathname;
    return Object.assign({}, base, {
      NOTA: trx.id_transaksi,
      TANGGAL: trx.tanggal_kembali || now.toISOString().slice(0, 10),
      JAM: now.toTimeString().slice(0, 5),
      PETUGAS: trx.petugas_nama || (window.AppState.user && window.AppState.user.nama) || 'Pustakawan',
      ANGGOTA: trx.nama_anggota || trx.id_anggota,
      ID_ANGGOTA: trx.id_anggota || '-',
      ITEM: [{ JUDUL: trx.judul || trx.kode_eksemplar, KODE: trx.kode_eksemplar, TERLAMBAT: trx.hari_terlambat || 0 }],
      TOTAL_DENDA: Number(trx.total_denda || 0),
      STATUS_DENDA: trx.status_denda || 'Bebas Denda',
      URL_VERIFIKASI: appBase + '#verifikasi-struk=' + (trx.verify_token || trx.id_transaksi)
    });
  }

  function dataStrukDenda(rec) {
    const base = getPerpusInfo();
    return Object.assign({}, base, {
      NOTA: rec.noKwitansi,
      TANGGAL: rec.tanggalBayar,
      JAM: '',
      ANGGOTA: (rec.subjek && rec.subjek.nama) || '-',
      ID_ANGGOTA: (rec.subjek && rec.subjek.id) || '-',
      METODE: rec.metode || 'Tunai',
      ITEM: (rec.items || []).map(function (i) { return { NAMA: i.nama, JUMLAH: i.jumlah }; }),
      TOTAL: rec.total || 0,
      URL_VERIFIKASI: rec.verifyUrl || ''
    });
  }

  function buildModernReceiptHtml(jenis, d) {
    const UI = window.UI;
    const isReturn = jenis === 'RESI_KEMBALI';
    const isFine = jenis === 'STRUK_DENDA';
    const judulBukti = isFine ? 'BUKTI PEMBAYARAN DENDA' : (isReturn ? 'BUKTI PENGEMBALIAN BUKU' : 'BUKTI PEMINJAMAN BUKU');
    const qrUri = window.PdfGen && d.URL_VERIFIKASI ? window.PdfGen.qrToDataUrl(d.URL_VERIFIKASI) : '';
    const items = Array.isArray(d.ITEM) ? d.ITEM : [];
    const statusOk = isFine || (isReturn && Number(d.TOTAL_DENDA || 0) === 0) || !isReturn;
    const statusLabel = isFine
      ? 'PEMBAYARAN LUNAS TERVERIFIKASI'
      : (isReturn
        ? (Number(d.TOTAL_DENDA || 0) > 0 ? (String(d.STATUS_DENDA || 'DENDA').toUpperCase() + ' : ' + UI.fmtRp(d.TOTAL_DENDA)) : 'DIKEMBALIKAN TEPAT WAKTU (BEBAS DENDA)')
        : 'HARAP KEMBALIKAN SEBELUM TANGGAL JATUH TEMPO');

    return '<div class="glims-receipt-card" id="glims-modern-receipt">' +
      '<div class="glims-receipt-head">' +
        '<div style="display:flex;align-items:center;gap:10px;min-width:0">' +
          (d.PERPUS_LOGO
            ? '<img src="' + UI.esc(d.PERPUS_LOGO) + '" alt="Logo" style="width:40px;height:40px;border-radius:8px;object-fit:cover;background:#FFFFFF;flex-shrink:0">'
            : '<div style="width:40px;height:40px;border-radius:8px;background:rgba(255,255,255,0.16);display:grid;place-items:center;flex-shrink:0">' + window.Icons.get('books', 20) + '</div>') +
          '<div style="min-width:0"><div style="font-weight:800;font-size:14.5px;line-height:1.2">' + UI.esc(d.PERPUS_NAMA) + '</div>' +
          '<div style="font-size:11px;color:#DBEAFE;margin-top:2px">' + UI.esc(d.PERPUS_ALAMAT || 'Layanan Sirkulasi Perpustakaan') + '</div></div>' +
        '</div>' +
        '<span class="badge badge-yellow" style="font-size:10px">' + (isFine ? 'KWITANSI' : (isReturn ? 'KEMBALI' : 'PINJAM')) + '</span>' +
      '</div>' +
      '<div class="glims-receipt-body">' +
        '<div style="text-align:center;margin-bottom:12px">' +
          '<div style="font-size:12px;font-weight:800;color:#1E40AF;letter-spacing:0.06em">' + judulBukti + '</div>' +
          '<div class="mono" style="font-size:13px;font-weight:700;margin-top:2px">No. ' + UI.esc(d.NOTA || '-') + '</div>' +
        '</div>' +
        '<div class="glims-receipt-row"><span style="color:#475569">Tanggal</span><strong class="tabular">' + UI.fmtDate(d.TANGGAL) + (d.JAM ? (' ' + UI.esc(d.JAM)) : '') + '</strong></div>' +
        '<div class="glims-receipt-row"><span style="color:#475569">Pemustaka</span><strong>' + UI.esc(d.ANGGOTA || '-') + '</strong></div>' +
        (d.ID_ANGGOTA ? '<div class="glims-receipt-row"><span style="color:#475569">ID Anggota</span><strong class="mono">' + UI.esc(d.ID_ANGGOTA) + '</strong></div>' : '') +
        (d.PETUGAS ? '<div class="glims-receipt-row"><span style="color:#475569">Petugas</span><strong>' + UI.esc(d.PETUGAS) + '</strong></div>' : '') +
        (d.METODE ? '<div class="glims-receipt-row"><span style="color:#475569">Metode Bayar</span><strong>' + UI.esc(d.METODE) + '</strong></div>' : '') +

        '<div style="margin-top:12px;font-size:11.5px;font-weight:700;color:#475569;text-transform:uppercase">Rincian Koleksi / Item</div>' +
        items.map(function (it) {
          if (isFine) {
            return '<div class="glims-receipt-item" style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
              '<strong>' + UI.esc(it.NAMA || '-') + '</strong>' +
              '<strong class="tabular" style="color:#15803D">' + UI.fmtRp(it.JUMLAH || 0) + '</strong></div>';
          }
          return '<div class="glims-receipt-item">' +
            '<div style="font-weight:700;color:#0F172A">' + UI.esc(it.JUDUL || '-') + '</div>' +
            '<div style="display:flex;justify-content:space-between;font-size:12px;color:#475569;margin-top:4px">' +
              '<span class="mono">Kode: ' + UI.esc(it.KODE || '-') + '</span>' +
              (isReturn
                ? '<span>Terlambat: <strong>' + Number(it.TERLAMBAT || 0) + ' hari</strong></span>'
                : '<span>Jatuh Tempo: <strong style="color:#1E40AF">' + UI.fmtDate(it.JATUH_TEMPO) + '</strong></span>') +
            '</div></div>';
        }).join('') +

        (isFine ? '<div class="glims-receipt-row" style="border-bottom:0;padding-top:8px"><strong style="font-size:14px">Total Dibayar</strong><strong class="tabular" style="font-size:16px;color:#15803D">' + UI.fmtRp(d.TOTAL || 0) + '</strong></div>' : '') +
        '<div class="glims-receipt-status ' + (statusOk ? 'ok' : 'warn') + '">' + UI.esc(statusLabel) + '</div>' +
      '</div>' +
      '<div class="glims-receipt-foot">' +
        '<div style="font-size:11.5px;color:#475569;line-height:1.45">' +
          '<strong style="color:#0F172A">Verifikasi Keaslian Digital</strong><br>' +
          'Pindai kode QR di samping untuk memastikan bukti transaksi tercatat resmi di GLiMS.' +
          (d.PERPUS_WA ? '<br>Kontak: ' + UI.esc(d.PERPUS_WA) : '') +
        '</div>' +
        (qrUri ? '<img src="' + qrUri + '" alt="QR Verifikasi Bukti" style="width:74px;height:74px;border:1px solid #CBD5E1;border-radius:6px;flex-shrink:0">' : '') +
      '</div>' +
    '</div>';
  }

  function pratinjau(opts) {
    opts = opts || {};
    const cfg = window.StrukPrinter.getConfig();
    const jenis = opts.jenis || 'RESI_PINJAM';
    const tpl = window.StrukPrinter.getTemplate(jenis);
    const state = {
      tampilan: opts.tampilan || 'modern',
      lebar: opts.lebar || cfg.lebar || tpl.lebar || 58,
      metode: cfg.metode || 'BROWSER',
      rangkap: cfg.rangkap || 1,
      autoCut: cfg.autoCut !== false
    };

    function renderBody() {
      const ast = window.StrukEngine.parseLines(tpl.isi, opts.data || {}, state.lebar);
      const rendered = window.StrukEngine.renderHtml(ast, { lebar: state.lebar, logoUrl: window.StrukPrinter.getMeta().logoUrl });
      const previewContent = state.tampilan === 'modern'
        ? buildModernReceiptHtml(jenis, opts.data || {})
        : rendered.html;

      const html = '<div class="grid-split" style="align-items:start">' +
        '<div style="background:var(--bg-subtle);padding:18px;border-radius:12px;display:flex;justify-content:center;overflow-x:auto">' +
          previewContent +
        '</div>' +
        '<div>' +
          '<h4 style="margin-bottom:10px">' + window.UI.esc(tpl.nama) + '</h4>' +
          '<div class="field"><label>Format Tampilan Bukti</label>' +
            '<div class="tabs">' +
              '<button type="button" class="tab-btn ' + (state.tampilan === 'modern' ? 'active' : '') + '" id="st-mode-modern">Resi Modern</button>' +
              '<button type="button" class="tab-btn ' + (state.tampilan === 'thermal' ? 'active' : '') + '" id="st-mode-thermal">Thermal 58/80mm</button>' +
            '</div>' +
          '</div>' +
          (state.tampilan === 'thermal'
            ? '<div class="field"><label>Lebar Kertas Thermal</label>' +
                '<div class="tabs"><button type="button" class="tab-btn ' + (state.lebar === 58 ? 'active' : '') + '" id="st-w58">58 mm</button>' +
                '<button type="button" class="tab-btn ' + (state.lebar === 80 ? 'active' : '') + '" id="st-w80">80 mm</button></div>' +
              '</div>' +
              '<div class="field"><label>Metode Cetak Thermal</label>' +
                '<select id="st-metode" class="select">' +
                  '<option value="BROWSER"' + (state.metode === 'BROWSER' ? ' selected' : '') + '>Dialog Cetak Browser (USB / LAN / PDF)</option>' +
                  '<option value="BLUETOOTH"' + (state.metode === 'BLUETOOTH' ? ' selected' : '') + '>Web Bluetooth ESC/POS</option>' +
                  '<option value="RAWBT"' + (state.metode === 'RAWBT' ? ' selected' : '') + '>RawBT Android</option>' +
                '</select>' +
              '</div>' +
              '<div class="grid-2">' +
                '<div class="field"><label>Rangkap</label><select id="st-rangkap" class="select">' +
                  '<option value="1"' + (state.rangkap === 1 ? ' selected' : '') + '>1 Rangkap</option>' +
                  '<option value="2"' + (state.rangkap === 2 ? ' selected' : '') + '>2 Rangkap</option>' +
                  '<option value="3"' + (state.rangkap === 3 ? ' selected' : '') + '>3 Rangkap</option>' +
                '</select></div>' +
                '<div class="field"><label>Auto Cut</label><label class="switch" style="margin-top:8px"><input type="checkbox" id="st-cut"' + (state.autoCut ? ' checked' : '') + '><span class="switch-track"></span><span>Potong Otomatis</span></label></div>' +
              '</div>'
            : '<p style="font-size:13px;color:var(--text-secondary);margin:0 0 14px">Format resi modern dirancang rapi untuk dicetak ke kertas/PDF atau dikirim langsung kepada pemustaka sebagai bukti sah transaksi.</p>') +
          '<div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">' +
            '<button type="button" class="btn btn-primary btn-block" id="st-btn-print">' + window.Icons.get('printer', 17) + (state.tampilan === 'modern' ? ' Cetak / Simpan PDF Bukti' : ' Cetak Struk Thermal') + '</button>' +
            '<div class="grid-2">' +
              '<button type="button" class="btn btn-secondary btn-sm" id="st-btn-png">' + window.Icons.get('download', 15) + ' Unduh PNG</button>' +
              '<button type="button" class="btn btn-success btn-sm" id="st-btn-wa">' + window.Icons.get('message', 15) + ' Kirim WA</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

      window.UI.openModal('Bukti Transaksi: ' + (opts.nomor || tpl.kode), html, '', 'modal-lg');
      if (state.tampilan === 'thermal') rendered.hydrate();

      document.getElementById('st-mode-modern').onclick = function () { state.tampilan = 'modern'; renderBody(); };
      document.getElementById('st-mode-thermal').onclick = function () { state.tampilan = 'thermal'; renderBody(); };

      const w58 = document.getElementById('st-w58');
      const w80 = document.getElementById('st-w80');
      if (w58) w58.onclick = function () { state.lebar = 58; renderBody(); };
      if (w80) w80.onclick = function () { state.lebar = 80; renderBody(); };
      const met = document.getElementById('st-metode');
      if (met) met.onchange = function (e) { state.metode = e.target.value; window.StrukPrinter.saveLocalConfig({ metode: state.metode }); };
      const rng = document.getElementById('st-rangkap');
      if (rng) rng.onchange = function (e) { state.rangkap = Number(e.target.value); };
      const cut = document.getElementById('st-cut');
      if (cut) cut.onchange = function (e) { state.autoCut = e.target.checked; };

      document.getElementById('st-btn-print').onclick = function () {
        if (state.tampilan === 'modern') {
          const card = document.getElementById('glims-modern-receipt');
          if (!card) return;
          document.getElementById('print-stage').innerHTML = card.outerHTML;
          window.print();
        } else {
          window.StrukPrinter.saveLocalConfig(state);
          window.StrukPrinter.cetak(ast, state);
        }
      };
      document.getElementById('st-btn-png').onclick = function () {
        window.StrukPrinter.downloadPng(ast, 'bukti-' + (opts.nomor || tpl.kode), state.lebar);
      };
      document.getElementById('st-btn-wa').onclick = function () {
        const txt = window.StrukEngine.renderTextWA(ast);
        const hp = String(opts.waNomor || '').replace(/[^\d]/g, '').replace(/^0/, '62');
        window.open('https://wa.me/' + hp + '?text=' + encodeURIComponent(txt), '_blank');
      };
    }

    renderBody();
  }

  return {
    pratinjau: pratinjau,
    dataResiPinjam: dataResiPinjam,
    dataResiKembali: dataResiKembali,
    dataStrukDenda: dataStrukDenda
  };
})();
