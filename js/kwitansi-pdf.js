/**
 * Generator PDF langsung di browser (Kwitansi Denda, Surat Resmi ber-Kop Kustom, dan Laporan)
 * dengan verifikasi QR HMAC dan tanpa menghabiskan kuota penyimpanan Google Drive.
 */
window.PdfGen = (function () {
  function qrToDataUrl(text) {
    if (typeof window.qrcode !== 'function' || !text) return '';
    try {
      const qr = window.qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      const count = qr.getModuleCount();
      const scale = 4;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = (count + 4) * scale;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#0F172A';
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (qr.isDark(r, c)) ctx.fillRect((c + 2) * scale, (r + 2) * scale, scale, scale);
        }
      }
      return canvas.toDataURL('image/png');
    } catch (e) { return ''; }
  }

  function loadImageDataUrl(url) {
    return new Promise(function (resolve) {
      if (!url) { resolve(''); return; }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const done = function (val) { resolve(val); };
      img.onload = function () {
        try {
          const cv = document.createElement('canvas');
          cv.width = img.naturalWidth || 120;
          cv.height = img.naturalHeight || 120;
          cv.getContext('2d').drawImage(img, 0, 0);
          done(cv.toDataURL('image/png'));
        } catch (e) { done(''); }
      };
      img.onerror = function () { done(''); };
      img.src = url;
      setTimeout(function () { done(''); }, 1800);
    });
  }

  function getKopSettings() {
    const s = (window.AppState.admin && window.AppState.admin.settings) ||
              (window.AppState.opac && window.AppState.opac.settings) || {};
    return {
      nama: s.KOP_INSTANSI || s.NAMA_PERPUSTAKAAN || 'PERPUSTAKAAN PUSAT GLiMS',
      sub: s.KOP_SUBINSTANSI || s.SUBJUDUL_PERPUSTAKAAN || '',
      alamat: s.KOP_ALAMAT || s.ALAMAT_PERPUSTAKAAN || '',
      email: s.KOP_EMAIL || s.EMAIL_PERPUSTAKAAN || '',
      telepon: s.KOP_TELEPON || s.TELEPON_PERPUSTAKAAN || '',
      logo: s.KOP_LOGO_URL || s.LOGO_URL || ''
    };
  }

  async function generateKwitansiPdf(rec) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      window.UI.toast('Pustaka PDF sedang dimuat, coba sesaat lagi.', 'warning');
      return;
    }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a5' });
    const kop = getKopSettings();
    const instNama = (rec.institusi && rec.institusi.nama) || kop.nama;
    const instAlamat = (rec.institusi && rec.institusi.alamat) || kop.alamat;
    const instTelp = (rec.institusi && rec.institusi.telepon) || kop.telepon;
    const instEmail = (rec.institusi && rec.institusi.email) || kop.email;
    const logoUri = await loadImageDataUrl((rec.institusi && rec.institusi.logo) || kop.logo);

    // Header biru utama + garis kuning aksen merek
    doc.setFillColor(30, 64, 175);
    doc.rect(0, 0, 210, 27, 'F');
    doc.setFillColor(250, 204, 21);
    doc.rect(0, 27, 210, 2, 'F');

    let leftX = 14;
    if (logoUri) {
      try { doc.addImage(logoUri, 'PNG', 12, 5, 16, 16); leftX = 32; } catch (e) {}
    }

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(instNama, leftX, 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const contactLine = [instAlamat, instTelp, instEmail].filter(Boolean).join(' | ');
    doc.text(contactLine.slice(0, 82), leftX, 19);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('KWITANSI PEMBAYARAN', 196, 12, { align: 'right' });
    doc.setFontSize(9.5);
    doc.text('No: ' + rec.noKwitansi, 196, 19, { align: 'right' });

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10);
    doc.text('Telah terima dari : ' + ((rec.subjek && rec.subjek.nama) || '-') + ' (' + ((rec.subjek && rec.subjek.id) || '-') + ')', 14, 38);
    doc.text('Tanggal Bayar     : ' + window.UI.fmtDate(rec.tanggalBayar) + '   |   Metode: ' + (rec.metode || 'Tunai'), 14, 44);

    doc.setFillColor(219, 234, 254);
    doc.rect(14, 50, 182, 8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 64, 175);
    doc.text('Uraian Tagihan / Denda', 17, 55.5);
    doc.text('Jumlah', 192, 55.5, { align: 'right' });

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'normal');
    let y = 64;
    (rec.items || []).forEach(function (it) {
      doc.text(String(it.nama || '').slice(0, 68), 17, y);
      doc.text(window.UI.fmtRp(it.jumlah), 192, y, { align: 'right' });
      y += 7;
    });

    doc.setDrawColor(203, 213, 225);
    doc.line(14, y, 196, y);
    y += 7;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('TOTAL DIBAYAR', 17, y);
    doc.setTextColor(21, 128, 61);
    doc.text(window.UI.fmtRp(rec.total), 192, y, { align: 'right' });

    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.text('Terbilang: ' + window.UI.terbilang(rec.total).toUpperCase() + ' RUPIAH', 17, y + 7);

    doc.setDrawColor(21, 128, 61);
    doc.setLineWidth(0.8);
    doc.roundedRect(14, 106, 48, 14, 2, 2);
    doc.setTextColor(21, 128, 61);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('LUNAS SAH', 38, 115, { align: 'center' });

    const qrUri = qrToDataUrl(rec.verifyUrl || rec.verifyToken);
    if (qrUri) {
      doc.addImage(qrUri, 'PNG', 166, 98, 28, 28);
      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text('Pindai QR untuk validasi', 180, 130, { align: 'center' });
    }

    doc.setTextColor(71, 85, 105);
    doc.setFontSize(8);
    doc.text('Dokumen sah diterbitkan elektronik oleh GLiMS. Kode: ' + (rec.verifyToken || rec.noKwitansi), 14, 137);
    doc.save('Kwitansi_' + rec.noKwitansi + '.pdf');
    window.UI.toast('Kwitansi PDF (' + rec.noKwitansi + ') berhasil diunduh.', 'success');
  }

  async function generateOfficialDocPdf(docObj, tplObj, pejabatObj) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      window.UI.toast('Pustaka PDF belum siap.', 'warning');
      return;
    }
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const kop = getKopSettings();
    const logoUri = await loadImageDataUrl(kop.logo);

    if (logoUri) {
      try { pdf.addImage(logoUri, 'PNG', 20, 13, 22, 22); } catch (e) {}
    }

    const centerX = logoUri ? 114 : 105;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(15);
    pdf.setTextColor(15, 23, 42);
    pdf.text(String(kop.nama).toUpperCase(), centerX, 19, { align: 'center' });

    let lineY = 24.5;
    if (kop.sub) {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10.5);
      pdf.setTextColor(30, 64, 175);
      pdf.text(kop.sub, centerX, lineY, { align: 'center' });
      lineY += 5;
    }
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.2);
    pdf.setTextColor(71, 85, 105);
    if (kop.alamat) {
      pdf.text(kop.alamat, centerX, lineY, { align: 'center' });
      lineY += 4.5;
    }
    const kontakKop = [kop.telepon ? ('Telp. ' + kop.telepon) : '', kop.email ? ('Email: ' + kop.email) : ''].filter(Boolean).join('  |  ');
    if (kontakKop) {
      pdf.text(kontakKop, centerX, lineY, { align: 'center' });
      lineY += 4.5;
    }

    const ruleY = Math.max(37, lineY + 1.5);
    pdf.setDrawColor(15, 23, 42);
    pdf.setLineWidth(0.9);
    pdf.line(20, ruleY, 190, ruleY);
    pdf.setLineWidth(0.3);
    pdf.line(20, ruleY + 1.6, 190, ruleY + 1.6);

    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13);
    pdf.text(((tplObj && tplObj.nama) || 'SURAT RESMI PERPUSTAKAAN').toUpperCase(), 105, ruleY + 14, { align: 'center' });
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10.5);
    pdf.text('Nomor: ' + (docObj.nomor || '(DRAF BELUM TERBIT)'), 105, ruleY + 21, { align: 'center' });

    let y = ruleY + 35;
    pdf.setFontSize(11);
    pdf.text('Yang bertanda tangan di bawah ini menerangkan bahwa:', 22, y);
    y += 10;

    const isian = docObj.dataIsianObj || {};
    Object.keys(isian).forEach(function (k) {
      const lbl = k.replace(/_/g, ' ');
      pdf.setFont('helvetica', 'bold');
      pdf.text(lbl, 26, y);
      pdf.setFont('helvetica', 'normal');
      const lines = pdf.splitTextToSize(': ' + String(isian[k] || '-'), 112);
      pdf.text(lines, 76, y);
      y += Math.max(8, lines.length * 6);
    });

    y += 10;
    pdf.text('Demikian surat resmi ini diterbitkan secara elektronik dan dapat dipergunakan sebagaimana mestinya.', 22, y, { maxWidth: 166 });

    const signY = Math.max(y + 24, 195);
    pdf.text('Diterbitkan pada: ' + window.UI.fmtDate(docObj.terbit || docObj.dibuat), 122, signY);
    pdf.setFont('helvetica', 'bold');
    pdf.text((pejabatObj && pejabatObj.jabatan) || 'Kepala Perpustakaan', 122, signY + 6);

    const verUrl = location.origin + location.pathname + '#verifikasi-doc=' + (docObj.kodeVerifikasi || docObj.id);
    const qrUri = qrToDataUrl(verUrl);
    if (qrUri) pdf.addImage(qrUri, 'PNG', 122, signY + 10, 26, 26);

    pdf.text(((pejabatObj && pejabatObj.nama) || 'Kepala Perpustakaan') + (pejabatObj && pejabatObj.gelar ? ', ' + pejabatObj.gelar : ''), 122, signY + 42);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    if (pejabatObj && pejabatObj.nip) pdf.text('NIP. ' + pejabatObj.nip, 122, signY + 47);

    pdf.setFontSize(8);
    pdf.setTextColor(71, 85, 105);
    pdf.text('Verifikasi QR: ' + (docObj.kodeVerifikasi || '-'), 20, 280);
    pdf.text('Integritas SHA-256: ' + String(docObj.hashPdf || '-').slice(0, 48), 20, 285);

    pdf.save(((docObj.nomor || docObj.id).replace(/\//g, '-')) + '.pdf');
    window.UI.toast('PDF surat resmi ber-QR berhasil diunduh.', 'success');
  }

  function generateReportPdf(rep) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      window.UI.toast('Pustaka PDF belum siap.', 'warning');
      return;
    }
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const kop = getKopSettings();
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(14);
    pdf.setTextColor(15, 23, 42);
    pdf.text(kop.nama + ' - ' + rep.title, 14, 16);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(71, 85, 105);
    pdf.text('Dicetak pada: ' + new Date().toLocaleString('id-ID') + ' | Total baris: ' + (rep.rows || []).length, 14, 22);

    const cols = rep.columns || [];
    const colW = Math.floor(268 / Math.max(1, cols.length));
    let y = 32;
    pdf.setFillColor(30, 64, 175);
    pdf.rect(14, y - 5, 269, 8, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    cols.forEach(function (c, idx) { pdf.text(String(c).slice(0, 22), 16 + idx * colW, y); });

    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'normal');
    y += 8;
    (rep.rows || []).slice(0, 65).forEach(function (row) {
      if (y > 190) { pdf.addPage(); y = 20; }
      row.forEach(function (cell, idx) { pdf.text(String(cell === undefined ? '' : cell).slice(0, 26), 16 + idx * colW, y); });
      y += 6.5;
    });
    pdf.save('Laporan_GLiMS_' + rep.reportId + '_' + new Date().toISOString().slice(0, 10) + '.pdf');
    window.UI.toast('Laporan PDF berhasil diunduh.', 'success');
  }

  return {
    generateKwitansiPdf: generateKwitansiPdf,
    generateOfficialDocPdf: generateOfficialDocPdf,
    generateReportPdf: generateReportPdf,
    qrToDataUrl: qrToDataUrl
  };
})();
