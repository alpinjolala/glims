/**
 * Modul lanjutan Panel Pengelola GLiMS v1.0.0:
 * Berita Perpustakaan (CRUD), Layanan Chat Pustakawan, Tagihan & Denda,
 * Notifikasi WA & Email, Persuratan Resmi, dan Editor Template Bukti Thermal.
 */
window.ViewsAdminAddons = (function () {
  const UI = window.UI;
  const Icons = window.Icons;
  let adminChatTimer = null;

  function stopAdminChatTimer() {
    if (adminChatTimer) { clearInterval(adminChatTimer); adminChatTimer = null; }
  }

  // 1. BERITA PERPUSTAKAAN CRUD (#/admin/berita) (Item #16)
  async function renderNewsAdmin(root) {
    stopAdminChatTimer();
    window.ViewsAdminCore.renderShell(root, '/admin/berita', 'Berita Perpustakaan', '<div class="skeleton" style="height:320px"></div>');
    const r = await window.Api.call('berita.list', { includeDraft: true });
    const list = (r && r.data) || [];
    window.AppState.beritaCache = list;

    const body =
      '<div class="card-head">' +
        '<div><span class="badge badge-blue">PUBLIKASI PERPUSTAKAAN</span><h1 style="font-size:23px;margin-top:4px">Artikel & Berita Perpustakaan</h1></div>' +
        '<button type="button" class="btn btn-primary btn-sm" id="btn-add-news">' + Icons.get('plus', 15) + ' Tulis Berita Baru</button>' +
      '</div>' +
      '<div class="card card-flush"><div class="table-wrap"><table class="table">' +
        '<thead><tr><th>Judul & Ringkasan</th><th>Kategori</th><th>Penulis</th><th>Tanggal Terbit</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
        (list.length ? list.map(function (a) {
          return '<tr><td><div style="display:flex;align-items:center;gap:12px">' +
            (a.url_gambar ? '<img src="' + UI.esc(a.url_gambar) + '" alt="Gambar berita" style="width:64px;height:42px;object-fit:cover;border-radius:6px;flex-shrink:0">' : '') +
            '<div><strong>' + UI.esc(a.judul) + '</strong><div style="font-size:12px;color:var(--text-secondary)">' + UI.esc(String(a.ringkasan || '').slice(0, 90)) + '</div></div></div></td>' +
            '<td><span class="badge badge-blue">' + UI.esc(a.kategori || 'Berita') + '</span></td>' +
            '<td>' + UI.esc(a.penulis_nama || '-') + '</td>' +
            '<td class="tabular">' + UI.fmtDate(a.published_at) + '</td>' +
            '<td>' + UI.badgeStatus(a.status || 'Terbit') + '</td>' +
            '<td style="white-space:nowrap">' +
              '<button type="button" class="btn btn-ghost btn-xs" aria-label="Sunting berita" onclick="ViewsAdminAddons.openNewsModal(\'' + UI.esc(a.id_berita) + '\')">' + Icons.get('edit', 14) + '</button>' +
              '<button type="button" class="btn btn-ghost btn-xs" style="color:var(--red-text)" aria-label="Hapus berita" onclick="ViewsAdminAddons.deleteNews(\'' + UI.esc(a.id_berita) + '\')">' + Icons.get('trash', 14) + '</button>' +
            '</td></tr>';
        }).join('') : '<tr><td colspan="6" style="text-align:center;padding:30px;color:var(--text-secondary)">Belum ada artikel berita. Klik "Tulis Berita Baru" untuk memublikasikan kabar perpustakaan.</td></tr>') +
      '</tbody></table></div></div>';

    window.ViewsAdminCore.renderShell(root, '/admin/berita', 'Berita Perpustakaan', body);
    document.getElementById('btn-add-news').onclick = function () { openNewsModal(null); };
  }

  function openNewsModal(idBerita) {
    const list = window.AppState.beritaCache || [];
    const a = idBerita ? (list.find(function (x) { return x.id_berita === idBerita; }) || {}) : {};
    const html = '<form id="news-form">' +
      '<div class="field"><label for="nw-jdl">Judul Berita *</label><input id="nw-jdl" class="input" value="' + UI.esc(a.judul || '') + '" required></div>' +
      '<div class="grid-3">' +
        '<div class="field"><label for="nw-kat">Kategori</label><select id="nw-kat" class="select"><option>Pengumuman</option><option>Kegiatan</option><option>Koleksi Baru</option><option>Literasi</option><option>Layanan</option></select></div>' +
        '<div class="field"><label for="nw-st">Status Publikasi</label><select id="nw-st" class="select"><option value="Terbit">Terbit (Tampil di Beranda)</option><option value="Draf">Draf (Disimpan Internal)</option></select></div>' +
        '<div class="field"><label for="nw-tgl">Tanggal Terbit</label><input id="nw-tgl" type="date" class="input" value="' + UI.esc(String(a.published_at || new Date().toISOString().slice(0, 10)).slice(0, 10)) + '"></div>' +
      '</div>' +
      '<div class="field"><label for="nw-ringkas">Ringkasan Singkat</label><input id="nw-ringkas" class="input" placeholder="1 sampai 2 kalimat pengantar artikel" value="' + UI.esc(a.ringkasan || '') + '"></div>' +
      '<div class="field"><label for="nw-isi">Isi Artikel Lengkap *</label><textarea id="nw-isi" class="textarea" style="min-height:170px" required>' + UI.esc(a.isi || '') + '</textarea></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="nw-file">Unggah Gambar Utama (JPG/PNG ke Drive)</label><input id="nw-file" type="file" accept="image/*" class="input" style="padding:7px"></div>' +
        '<div class="field"><label for="nw-url">atau URL Gambar Eksisting</label><input id="nw-url" class="input" value="' + UI.esc(a.url_gambar || '') + '" placeholder="https://..."></div>' +
      '</div>' +
      '<button type="submit" class="btn btn-primary btn-block">Simpan Artikel Berita</button>' +
    '</form>';

    UI.openModal(idBerita ? 'Sunting Berita Perpustakaan' : 'Tulis Berita Perpustakaan Baru', html, '', 'modal-lg');
    if (a.kategori) document.getElementById('nw-kat').value = a.kategori;
    if (a.status) document.getElementById('nw-st').value = a.status;

    document.getElementById('news-form').onsubmit = async function (e) {
      e.preventDefault();
      const fileInp = document.getElementById('nw-file');
      const payload = {
        id_berita: idBerita || '',
        judul: document.getElementById('nw-jdl').value.trim(),
        kategori: document.getElementById('nw-kat').value,
        status: document.getElementById('nw-st').value,
        published_at: document.getElementById('nw-tgl').value,
        ringkasan: document.getElementById('nw-ringkas').value.trim(),
        isi: document.getElementById('nw-isi').value.trim(),
        url_gambar: document.getElementById('nw-url').value.trim()
      };
      if (fileInp.files && fileInp.files[0]) {
        payload.gambarBase64 = await UI.readFileAsBase64(fileInp.files[0]);
        payload.gambarName = fileInp.files[0].name;
      }
      const r = await window.Api.call('berita.save', payload);
      if (r.success) {
        UI.closeModal();
        UI.toast(r.message, 'success');
        window.Api.Store.invalidate('opac_boot');
        await App.refreshOpac(true);
        renderNewsAdmin(document.getElementById('app'));
      } else UI.toast(r.message || 'Gagal menyimpan artikel.', 'error');
    };
  }

  async function deleteNews(idBerita) {
    if (!confirm('Hapus artikel berita ini secara permanen?')) return;
    const r = await window.Api.call('berita.delete', { id_berita: idBerita });
    UI.toast(r.message, r.success ? 'success' : 'error');
    if (r.success) {
      window.Api.Store.invalidate('opac_boot');
      await App.refreshOpac(true);
      renderNewsAdmin(document.getElementById('app'));
    }
  }

  // 2. LAYANAN CHAT PUSTAKAWAN (#/admin/chat) (Item #17)
  async function renderChatAdmin(root) {
    stopAdminChatTimer();
    let statusFilter = 'Semua';
    let selectedSesiId = '';
    let activeMsgs = [];
    let chatData = { sessions: [], summary: { total: 0, aktif: 0, selesai: 0, rata_rata_rating: '0.00', jumlah_dinilai: 0 } };

    window.ViewsAdminCore.renderShell(root, '/admin/chat', 'Chat Pustakawan', '<div class="skeleton" style="height:360px"></div>');

    async function fetchList(silent) {
      const r = await window.Api.call('chat.listAdmin', {}, { silent: !!silent });
      if (r && r.success && r.data) {
        chatData = r.data;
        if (!selectedSesiId && chatData.sessions.length) {
          selectedSesiId = chatData.sessions[0].id_sesi;
        }
      }
    }

    async function fetchMessages(silent) {
      if (!selectedSesiId) { activeMsgs = []; return; }
      const r = await window.Api.call('chat.messages', { id_sesi: selectedSesiId }, { silent: !!silent });
      if (r && r.success && r.data) {
        activeMsgs = r.data.messages || [];
      }
    }

    function paint() {
      const sum = chatData.summary || {};
      const sessions = (chatData.sessions || []).filter(function (s) {
        return statusFilter === 'Semua' || s.status === statusFilter;
      });
      const sel = (chatData.sessions || []).find(function (s) { return s.id_sesi === selectedSesiId; }) || null;

      const html =
        '<div class="card-head">' +
          '<div><span class="badge badge-blue">LAYANAN REFERENSI LANGSUNG</span><h1 style="font-size:23px;margin-top:4px">Kotak Masuk Chat Pustakawan</h1></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<button type="button" class="btn btn-secondary btn-sm" id="btn-chat-refresh">' + Icons.get('refresh', 14) + ' Segarkan</button>' +
            '<button type="button" class="btn btn-soft btn-sm" onclick="ViewsAdminReports.openReport(\'R22\')">' + Icons.get('chart', 14) + ' Laporan Penilaian Chat</button>' +
          '</div>' +
        '</div>' +

        '<div class="grid-4" style="margin-bottom:18px">' +
          '<div class="kpi-card"><div class="kpi-label">Sesi Aktif</div><div class="kpi-val tabular">' + (sum.aktif || 0) + '</div></div>' +
          '<div class="kpi-card"><div class="kpi-label">Total Sesi Chat</div><div class="kpi-val tabular">' + (sum.total || 0) + '</div></div>' +
          '<div class="kpi-card"><div class="kpi-label">Rata-rata Penilaian</div><div class="kpi-val tabular">' + UI.esc(sum.rata_rata_rating || '0.00') + ' <span style="font-size:13px;color:var(--text-muted)">/ 5</span></div></div>' +
          '<div class="kpi-card"><div class="kpi-label">Sesi Sudah Dinilai</div><div class="kpi-val tabular">' + (sum.jumlah_dinilai || 0) + '</div></div>' +
        '</div>' +

        '<div class="grid-reports">' +
          '<aside class="card card-compact">' +
            '<div class="tabs" style="width:100%;margin-bottom:12px">' +
              ['Semua', 'Aktif', 'Selesai'].map(function (st) {
                return '<button type="button" class="tab-btn ' + (statusFilter === st ? 'active' : '') + '" style="flex:1;justify-content:center" data-cf="' + st + '">' + st + '</button>';
              }).join('') +
            '</div>' +
            '<div style="display:flex;flex-direction:column;gap:8px;max-height:480px;overflow-y:auto">' +
              (sessions.length ? sessions.map(function (s) {
                const isSel = s.id_sesi === selectedSesiId;
                return '<button type="button" class="sidebar-item ' + (isSel ? 'active' : '') + '" style="flex-direction:column;align-items:flex-start;gap:4px;border:1px solid var(--border-color)" data-sid="' + UI.esc(s.id_sesi) + '">' +
                  '<div style="display:flex;justify-content:space-between;width:100%;align-items:center;gap:6px">' +
                    '<strong style="font-size:13px">' + UI.esc(s.nama_pengunjung) + '</strong>' +
                    UI.badgeStatus(s.status || 'Aktif') +
                  '</div>' +
                  '<div style="font-size:11.5px;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:100%">' + UI.esc(s.pesan_terakhir || s.topik || '-') + '</div>' +
                  '<div style="font-size:11px;color:var(--text-muted);display:flex;justify-content:space-between;width:100%">' +
                    '<span>' + (s.rating ? ('Nilai: ' + s.rating + '/5') : 'Belum dinilai') + '</span>' +
                    '<span>' + UI.esc(String(s.waktu_terakhir || '').slice(11, 16)) + '</span>' +
                  '</div>' +
                '</button>';
              }).join('') : '<div class="empty-state" style="padding:20px"><p style="margin:0">Belum ada sesi chat pemustaka.</p></div>') +
            '</div>' +
          '</aside>' +

          '<div class="card card-flush" style="display:flex;flex-direction:column;min-height:460px">' +
            (sel ? (
              '<div style="padding:14px 18px;border-bottom:1px solid var(--border-color);display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">' +
                '<div><strong>' + UI.esc(sel.nama_pengunjung) + '</strong> ' + UI.badgeStatus(sel.status) +
                '<div style="font-size:12px;color:var(--text-secondary)">Email: ' + UI.esc(sel.email_pengunjung || 'Tidak diisi') + ' | Topik: ' + UI.esc(sel.topik || '-') + '</div></div>' +
                (sel.status === 'Aktif'
                  ? '<button type="button" class="btn btn-secondary btn-xs" id="btn-adm-end-chat">Tutup Sesi & Kirim Rekap</button>'
                  : '<span class="badge badge-yellow">Nilai: ' + (sel.rating ? (sel.rating + '/5') : '-') + ' | Rekap: ' + UI.esc(sel.rekap_terkirim || '-') + '</span>') +
              '</div>' +
              '<div class="chat-messages" id="adm-chat-msgs" style="max-height:360px">' +
                activeMsgs.map(function (m) {
                  const cls = m.pengirim_peran === 'PUSTAKAWAN' ? 'patron' : (m.pengirim_peran === 'SISTEM' ? 'system' : 'staff');
                  return '<div class="chat-bubble ' + cls + '">' +
                    '<div style="font-weight:700;font-size:11.5px;margin-bottom:2px">' + UI.esc(m.pengirim_nama) + ' (' + UI.esc(m.pengirim_peran) + ')</div>' +
                    '<div>' + UI.esc(m.isi) + '</div>' +
                    '<div class="chat-meta">' + UI.esc(String(m.waktu || '').replace('T', ' ').slice(0, 16)) + '</div>' +
                  '</div>';
                }).join('') +
              '</div>' +
              (sel.ulasan ? '<div style="padding:10px 16px;background:var(--amber-bg);color:var(--amber-text);font-size:12.5px"><strong>Ulasan Pemustaka:</strong> ' + UI.esc(sel.ulasan) + '</div>' : '') +
              (sel.status === 'Aktif'
                ? '<form class="chat-input-bar" id="adm-chat-reply">' +
                    '<input id="adm-chat-input" class="input input-sm" placeholder="Ketik balasan pustakawan untuk ' + UI.esc(sel.nama_pengunjung) + '..." required>' +
                    '<button type="submit" class="btn btn-primary btn-sm">' + Icons.get('send', 15) + ' Kirim</button>' +
                  '</form>'
                : '<div style="padding:12px 16px;font-size:12.5px;color:var(--text-secondary);background:var(--bg-subtle)">Sesi percakapan telah berakhir.</div>')
            ) : '<div class="empty-state" style="margin:auto"><p>Pilih salah satu sesi chat pemustaka di sebelah kiri untuk membaca dan membalas pesan.</p></div>') +
          '</div>' +
        '</div>';

      window.ViewsAdminCore.renderShell(root, '/admin/chat', 'Chat Pustakawan', html);

      const box = document.getElementById('adm-chat-msgs');
      if (box) box.scrollTop = box.scrollHeight;

      document.querySelectorAll('[data-cf]').forEach(function (b) {
        b.onclick = function () { statusFilter = b.dataset.cf; paint(); };
      });
      document.querySelectorAll('[data-sid]').forEach(function (b) {
        b.onclick = async function () {
          selectedSesiId = b.dataset.sid;
          await fetchMessages(false);
          paint();
        };
      });

      const refBtn = document.getElementById('btn-chat-refresh');
      if (refBtn) refBtn.onclick = async function () {
        await fetchList(false);
        await fetchMessages(false);
        paint();
      };

      const replyForm = document.getElementById('adm-chat-reply');
      if (replyForm) {
        replyForm.onsubmit = async function (e) {
          e.preventDefault();
          const inp = document.getElementById('adm-chat-input');
          const txt = inp.value.trim();
          if (!txt || !selectedSesiId) return;
          inp.value = '';
          const r = await window.Api.call('chat.send', { id_sesi: selectedSesiId, isi: txt });
          if (r && r.success && r.data) {
            activeMsgs.push(r.data);
            paint();
          } else UI.toast((r && r.message) || 'Gagal mengirim balasan.', 'error');
        };
      }

      const endBtn = document.getElementById('btn-adm-end-chat');
      if (endBtn) {
        endBtn.onclick = async function () {
          if (!confirm('Akhiri sesi chat ini dan kirim rekap percakapan ke email pemustaka?')) return;
          const r = await window.Api.call('chat.endAndRate', { id_sesi: selectedSesiId });
          UI.toast(r.message, r.success ? 'success' : 'error');
          await fetchList(true);
          await fetchMessages(true);
          paint();
        };
      }
    }

    await fetchList(false);
    await fetchMessages(false);
    paint();

    adminChatTimer = setInterval(async function () {
      if (location.hash !== '#/admin/chat' || document.visibilityState !== 'visible') {
        if (location.hash !== '#/admin/chat') stopAdminChatTimer();
        return;
      }
      await fetchList(true);
      await fetchMessages(true);
      if (location.hash === '#/admin/chat') paint();
    }, 6000);
  }

  // 3. TAGIHAN & PEMBAYARAN DENDA (#/admin/tagihan)
  async function renderBilling(root) {
    stopAdminChatTimer();
    let tab = 'pending';
    window.ViewsAdminCore.renderShell(root, '/admin/tagihan', 'Tagihan & Denda', '<div class="skeleton" style="height:340px"></div>');
    const [rList, rPend, rDisc] = await Promise.all([
      window.Api.batchCall('billing.list', {}),
      window.Api.batchCall('billing.pending', {}),
      window.Api.batchCall('discount.list', {})
    ]);
    const bills = (rList && rList.data) || [];
    const pending = (rPend && rPend.data) || [];
    const discounts = (rDisc && rDisc.data) || [];

    function paint() {
      let content = '';
      if (tab === 'pending') {
        content = '<div class="card"><div class="card-head"><div><div class="card-title">Antrean Verifikasi Bukti Pembayaran (' + pending.length + ')</div>' +
          '<div class="card-sub">Satu klik verifikasi melunasi seluruh tagihan dalam grup bukti transfer dan menerbitkan nomor kwitansi resmi.</div></div></div>' +
          (pending.length ? pending.map(function (g) {
            return '<div style="border:1px solid var(--border-color);border-radius:12px;padding:16px;margin-bottom:14px;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:center">' +
              '<div style="display:flex;gap:14px;align-items:center">' +
                (g.BuktiID ? '<img src="' + UI.esc(g.BuktiID) + '" alt="Bukti pembayaran" style="width:72px;height:72px;object-fit:cover;border-radius:8px;cursor:zoom-in;border:1px solid var(--border-color)" onclick="UI.openBuktiLightbox(\'' + UI.esc(g.BuktiID) + '\', \'Bukti ' + UI.esc(g.NamaSubjek) + ' (' + UI.fmtRp(g.TotalJumlah) + ')\')">' : '<div style="width:72px;height:72px;border-radius:8px;background:var(--bg-subtle);display:grid;place-items:center;font-size:11px;color:var(--text-muted)">Tanpa Foto</div>') +
                '<div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><strong>' + UI.esc(g.NamaSubjek) + '</strong><span class="badge badge-blue">' + UI.esc(g.Metode) + '</span><span class="badge badge-gray">' + g.Items.length + ' Tagihan</span></div>' +
                '<div style="font-size:18px;font-weight:800;color:var(--blue-text);margin:4px 0">' + UI.fmtRp(g.TotalJumlah) + '</div>' +
                '<div style="font-size:12.5px;color:var(--text-secondary)">Ref: ' + UI.esc(g.NoReferensi || '-') + ' | Tgl: ' + UI.fmtDate(g.TanggalBayar) + '<br>' +
                  g.Items.map(function (it) { return '- ' + UI.esc(it.NamaTagihan) + ' (' + UI.fmtRp(it.Jumlah) + ')'; }).join('<br>') +
                '</div></div>' +
              '</div>' +
              '<div style="display:flex;gap:8px">' +
                '<button type="button" class="btn btn-success btn-sm" onclick="ViewsAdminAddons.verifyPay(\'' + UI.esc(g.GrupBayar) + '\', \'TERIMA\')">' + Icons.get('check', 15) + ' Verifikasi & Kwitansi</button>' +
                '<button type="button" class="btn btn-danger-soft btn-sm" onclick="ViewsAdminAddons.verifyPay(\'' + UI.esc(g.GrupBayar) + '\', \'TOLAK\')">' + Icons.get('x', 15) + ' Tolak</button>' +
              '</div>' +
            '</div>';
          }).join('') : '<div class="empty-state">' + Icons.get('check', 38) + '<h3>Antrean Verifikasi Bersih</h3><p>Tidak ada bukti transfer yang menunggu verifikasi saat ini.</p></div>') +
        '</div>';
      } else if (tab === 'bills') {
        content = '<div class="card card-flush"><div class="table-wrap"><table class="table"><thead><tr><th>Anggota</th><th>Tagihan / Denda</th><th>Jatuh Tempo</th><th>Nominal</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
          (bills.length ? bills.map(function (b) {
            const canCancel = b.Status === 'Belum Bayar' || b.Status === 'Terlambat' || b.Status === 'Gratis';
            return '<tr><td><strong>' + UI.esc(b.NamaSubjek) + '</strong><div class="mono" style="font-size:11.5px;color:var(--text-secondary)">' + UI.esc(b.SubjekID) + '</div></td>' +
              '<td><strong>' + UI.esc(b.NamaTagihan) + '</strong><div class="mono" style="font-size:11px;color:var(--text-secondary)">' + UI.esc(b.KodeTagihan) + (b.Potongan > 0 ? ' (Diskon ' + UI.fmtRp(b.Potongan) + ')' : '') + '</div></td>' +
              '<td class="tabular">' + UI.fmtDate(b.JatuhTempo) + '</td>' +
              '<td class="tabular" style="font-weight:700">' + UI.fmtRp(b.Jumlah) + '</td>' +
              '<td>' + UI.badgeStatus(b.Status) + '</td>' +
              '<td style="white-space:nowrap;display:flex;gap:6px">' +
                (b.NoKwitansi ? '<button type="button" class="btn btn-soft btn-xs" onclick="ViewsAdminAddons.cetakKwitansi(\'' + UI.esc(b.NoKwitansi) + '\')">PDF Kwitansi</button>' : '') +
                (b.NoKwitansi ? '<button type="button" class="btn btn-secondary btn-xs" aria-label="Lihat bukti pembayaran" onclick="ViewsAdminAddons.cetakStrukDenda(\'' + UI.esc(b.NoKwitansi) + '\')">' + Icons.get('printer', 13) + '</button>' : '') +
                (canCancel ? '<button type="button" class="btn btn-danger-soft btn-xs" onclick="ViewsAdminAddons.cancelBill(\'' + UI.esc(b.TagihanID) + '\')">Batal</button>' : '') +
              '</td></tr>';
          }).join('') : '<tr><td colspan="6" style="text-align:center;padding:28px;color:var(--text-secondary)">Belum ada data tagihan atau denda.</td></tr>') +
        '</tbody></table></div></div>';
      } else {
        content = '<div class="card card-flush">' +
          '<div style="padding:16px 20px;border-bottom:1px solid var(--border-color);display:flex;justify-content:space-between;align-items:center"><strong>Aturan Potongan & Bebas Denda</strong>' +
          '<button type="button" class="btn btn-primary btn-sm" id="btn-add-disc">Tambah Potongan</button></div>' +
          '<div class="table-wrap"><table class="table"><thead><tr><th>Subjek</th><th>Tipe</th><th>Nilai</th><th>Berlaku</th><th>Alasan</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
            (discounts.map(function (d) {
              return '<tr><td class="mono">' + UI.esc(d.SubjekID === '*' ? 'Semua Anggota (*)' : d.SubjekID) + '</td><td>' + UI.esc(d.Tipe) + '</td><td class="tabular">' + (d.Tipe === 'Persen' ? d.Nilai + '%' : (d.Tipe === 'Gratis' ? '100%' : UI.fmtRp(d.Nilai))) + '</td><td>' + UI.esc(d.Berlaku) + '</td><td>' + UI.esc(d.Alasan) + '</td><td>' + UI.badgeStatus(d.Aktif === 'YA' ? 'Aktif' : 'Nonaktif') + '</td>' +
                '<td><button type="button" class="btn btn-ghost btn-xs" style="color:var(--red-text)" aria-label="Hapus potongan" onclick="ViewsAdminAddons.delDisc(\'' + UI.esc(d.PotonganID) + '\')">' + Icons.get('trash', 14) + '</button></td></tr>';
            }).join('') || '<tr><td colspan="7" style="text-align:center;padding:24px">Belum ada aturan potongan.</td></tr>') +
          '</tbody></table></div></div>';
      }

      const html = '<div class="card-head"><div><h1 style="font-size:23px">Tagihan & Pembayaran Denda</h1><p class="card-sub">Verifikasi pembayaran denda, penerbitan kwitansi PDF ber-QR, dan aturan keringanan.</p></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
          '<button type="button" class="btn btn-primary btn-sm" id="btn-gen-bill">' + Icons.get('plus', 15) + ' Terbitkan Tagihan</button>' +
          '<button type="button" class="btn btn-secondary btn-sm" id="btn-rem-bill">' + Icons.get('bell', 15) + ' Kirim Pengingat H-3 / H-0</button>' +
        '</div></div>' +
        '<div class="tabs" style="margin-bottom:18px">' +
          '<button type="button" class="tab-btn ' + (tab === 'pending' ? 'active' : '') + '" id="bt-pend">Antrean Verifikasi (' + pending.length + ')</button>' +
          '<button type="button" class="tab-btn ' + (tab === 'bills' ? 'active' : '') + '" id="bt-all">Semua Tagihan (' + bills.length + ')</button>' +
          '<button type="button" class="tab-btn ' + (tab === 'disc' ? 'active' : '') + '" id="bt-disc">Potongan & Bebas Denda (' + discounts.length + ')</button>' +
        '</div>' + content;

      window.ViewsAdminCore.renderShell(root, '/admin/tagihan', 'Tagihan & Denda', html);
      document.getElementById('bt-pend').onclick = function () { tab = 'pending'; paint(); };
      document.getElementById('bt-all').onclick = function () { tab = 'bills'; paint(); };
      document.getElementById('bt-disc').onclick = function () { tab = 'disc'; paint(); };
      document.getElementById('btn-gen-bill').onclick = openGenBillModal;
      document.getElementById('btn-rem-bill').onclick = async function () {
        const res = await window.Api.call('reminder.run', { mode: 'MANUAL' });
        UI.toast(res.message, res.success ? 'success' : 'error');
      };
      const ad = document.getElementById('btn-add-disc');
      if (ad) ad.onclick = openDiscModal;
    }
    paint();
  }

  function openGenBillModal() {
    const html = '<form id="gbill-f">' +
      '<div class="grid-2"><div class="field"><label for="gb-jenis">Jenis Tagihan</label><select id="gb-jenis" class="select"><option value="Sekali">Sekali Bayar (Denda / Buku Hilang / Kartu)</option><option value="Bulanan">Iuran Bulanan (Multi-Bulan)</option></select></div>' +
      '<div class="field"><label for="gb-amt">Nominal (Rp)</label><input id="gb-amt" type="number" class="input" value="15000" required></div></div>' +
      '<div class="field"><label for="gb-nama">Nama Tagihan / Denda</label><input id="gb-nama" class="input" value="Denda Keterlambatan / Biaya Perpustakaan" required></div>' +
      '<div class="grid-2"><div class="field"><label for="gb-kode">Kode Tagihan / Periode</label><input id="gb-kode" class="input" value="' + new Date().toISOString().slice(0, 7) + '"></div>' +
      '<div class="field"><label for="gb-due">Jatuh Tempo</label><input id="gb-due" type="date" class="input" value="' + new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10) + '"></div></div>' +
      '<div class="field"><label for="gb-sub">ID Anggota Sasaran (kosongkan untuk semua anggota aktif)</label><input id="gb-sub" class="input" placeholder="Kosongkan atau ketik ID anggota dipisahkan koma"></div>' +
      '<button type="submit" class="btn btn-primary btn-block">Terbitkan Tagihan</button></form>';
    UI.openModal('Terbitkan Tagihan / Denda', html);
    document.getElementById('gbill-f').onsubmit = async function (e) {
      e.preventDefault();
      const sub = document.getElementById('gb-sub').value.trim();
      const jenis = document.getElementById('gb-jenis').value;
      const kodeRaw = document.getElementById('gb-kode').value.trim();
      const payload = {
        jenis: jenis,
        jumlah: Number(document.getElementById('gb-amt').value),
        namaTagihan: document.getElementById('gb-nama').value.trim(),
        kodeTagihan: kodeRaw,
        periodes: kodeRaw.split(',').map(function (s) { return s.trim(); }).filter(Boolean),
        jatuhTempo: document.getElementById('gb-due').value,
        subjekIds: sub ? sub.split(',').map(function (s) { return s.trim(); }) : []
      };
      const act = sub ? 'billing.genForSelected' : 'billing.genBatch';
      const r = await window.Api.call(act, payload);
      UI.closeModal(); UI.toast(r.message, r.success ? 'success' : 'error');
      renderBilling(document.getElementById('app'));
    };
  }

  function openDiscModal() {
    UI.openModal('Tambah Aturan Potongan / Bebas Denda', '<form id="dc-f">' +
      '<div class="grid-2"><div class="field"><label for="dc-sub">ID Anggota (* = Semua)</label><input id="dc-sub" class="input" value="*"></div>' +
      '<div class="field"><label for="dc-tp">Tipe Potongan</label><select id="dc-tp" class="select"><option>Persen</option><option>Nominal</option><option>Gratis</option></select></div></div>' +
      '<div class="grid-2"><div class="field"><label for="dc-val">Nilai (% atau Rp)</label><input id="dc-val" type="number" class="input" value="50"></div>' +
      '<div class="field"><label for="dc-br">Berlaku Untuk</label><select id="dc-br" class="select"><option>Semua</option><option>Sekali</option><option>Bulanan</option></select></div></div>' +
      '<div class="field"><label for="dc-al">Alasan / Program</label><input id="dc-al" class="input" value="Keringanan / Bebas Denda" required></div>' +
      '<button type="submit" class="btn btn-primary btn-block">Simpan Potongan</button></form>');
    document.getElementById('dc-f').onsubmit = async function (e) {
      e.preventDefault();
      const r = await window.Api.call('discount.save', { SubjekID: document.getElementById('dc-sub').value.trim() || '*', Tipe: document.getElementById('dc-tp').value, Nilai: document.getElementById('dc-val').value, Berlaku: document.getElementById('dc-br').value, Alasan: document.getElementById('dc-al').value.trim() });
      UI.closeModal(); UI.toast(r.message, r.success ? 'success' : 'error'); renderBilling(document.getElementById('app'));
    };
  }

  async function verifyPay(grupBayar, keputusan) {
    const r = await window.Api.call('billing.verifyPayment', { grupBayar: grupBayar, keputusan: keputusan });
    UI.toast(r.message, r.success ? 'success' : 'error');
    await App.refreshAdmin();
    renderBilling(document.getElementById('app'));
  }

  async function cancelBill(tagihanId) {
    if (!confirm('Batalkan tagihan ini?')) return;
    const r = await window.Api.call('billing.cancel', { tagihanId: tagihanId });
    UI.toast(r.message, r.success ? 'success' : 'error');
    renderBilling(document.getElementById('app'));
  }

  async function delDisc(id) {
    const r = await window.Api.call('discount.delete', { potonganId: id });
    UI.toast(r.message, r.success ? 'success' : 'error');
    renderBilling(document.getElementById('app'));
  }

  async function cetakKwitansi(noKw) {
    const r = await window.Api.call('billing.receipt', { noKwitansi: noKw });
    if (r.success && r.data) window.PdfGen.generateKwitansiPdf(r.data);
    else UI.toast(r.message || 'Gagal memuat kwitansi.', 'error');
  }

  async function cetakStrukDenda(noKw) {
    const r = await window.Api.call('billing.receipt', { noKwitansi: noKw });
    if (r.success && r.data) {
      window.StrukUI.pratinjau({ jenis: 'STRUK_DENDA', tampilan: 'modern', data: window.StrukUI.dataStrukDenda(r.data), nomor: noKw });
    }
  }

  // 4. NOTIFIKASI WA & EMAIL + KONTAK PEMUSTAKA (#/admin/notifikasi)
  async function renderNotifCrm(root) {
    stopAdminChatTimer();
    let tab = 'matriks';
    window.ViewsAdminCore.renderShell(root, '/admin/notifikasi', 'Notifikasi WA & Email', '<div class="skeleton" style="height:340px"></div>');
    const [rNotif, rCrm] = await Promise.all([
      window.Api.batchCall('notif.overview', {}),
      window.Api.batchCall('crm.list', {})
    ]);
    const notif = (rNotif && rNotif.data) || { matriks: {}, antrian: [], blasts: [] };
    const crm = (rCrm && rCrm.data) || { kontak: [], interaksi: [] };

    function paint() {
      let content = '';
      if (tab === 'matriks') {
        const m = notif.matriks || {};
        content = '<div class="card" style="margin-bottom:18px">' +
          '<div class="card-head"><div><div class="card-title">Pengaturan Kanal & Matriks Pengiriman</div>' +
            '<div class="card-sub">Status Token Fonnte: <code class="mono">' + UI.esc(notif.fonnteMasked || 'Belum diatur') + '</code> | Sisa Kuota Email: <strong>' + (notif.emailQuotaLeft !== undefined ? notif.emailQuotaLeft : '-') + '</strong></div></div>' +
            '<button type="button" class="btn btn-primary btn-sm" id="btn-save-notif">Simpan Konfigurasi</button></div>' +
          '<div style="display:flex;gap:24px;flex-wrap:wrap;margin-bottom:18px;padding:12px 16px;background:var(--bg-subtle);border-radius:10px">' +
            '<label class="switch"><input type="checkbox" id="sw-wa"' + (notif.waAktif ? ' checked' : '') + '><span class="switch-track"></span><strong>Aktifkan Kanal WhatsApp</strong></label>' +
            '<label class="switch"><input type="checkbox" id="sw-em"' + (notif.emailAktif ? ' checked' : '') + '><span class="switch-track"></span><strong>Aktifkan Kanal Email</strong></label>' +
          '</div>' +
          '<div class="table-wrap"><table class="table"><thead><tr><th>Kejadian</th><th>WA</th><th>Email</th><th>Ringkasan Pesan</th></tr></thead><tbody>' +
            Object.keys(m).map(function (k) {
              const ev = m[k];
              return '<tr><td><strong>' + UI.esc(ev.label || k) + '</strong><div class="mono" style="font-size:11px;color:var(--text-muted)">' + UI.esc(k) + '</div></td>' +
                '<td><input type="checkbox" class="ev-wa" data-k="' + UI.esc(k) + '"' + (ev.wa ? ' checked' : '') + ' aria-label="WA untuk ' + UI.esc(k) + '"></td>' +
                '<td><input type="checkbox" class="ev-em" data-k="' + UI.esc(k) + '"' + (ev.email ? ' checked' : '') + ' aria-label="Email untuk ' + UI.esc(k) + '"></td>' +
                '<td style="font-size:12px;color:var(--text-secondary);max-width:360px">' + UI.esc(ev.pesan || '') + '</td></tr>';
            }).join('') +
          '</tbody></table></div></div>';
      } else if (tab === 'queue') {
        content = '<div class="card card-flush">' +
          '<div style="padding:16px 20px;border-bottom:1px solid var(--border-color);display:flex;justify-content:space-between;align-items:center">' +
            '<strong>Antrean Pengiriman Notifikasi (' + notif.antrian.length + ')</strong>' +
            '<button type="button" class="btn btn-primary btn-sm" id="btn-drain-q">' + Icons.get('send', 14) + ' Proses Antrean Sekarang</button></div>' +
          '<div class="table-wrap"><table class="table"><thead><tr><th>Kanal</th><th>Penerima</th><th>Kejadian</th><th>Status</th><th>Respon</th></tr></thead><tbody>' +
            notif.antrian.map(function (a) {
              return '<tr><td><span class="badge ' + (a.Kanal === 'WA' ? 'badge-green' : 'badge-blue') + '">' + UI.esc(a.Kanal) + '</span></td>' +
                '<td><strong>' + UI.esc(a.NamaPenerima) + '</strong><div class="mono" style="font-size:11.5px;color:var(--text-secondary)">' + UI.esc(a.Tujuan) + '</div></td>' +
                '<td class="mono" style="font-size:12px">' + UI.esc(a.Event) + '</td>' +
                '<td>' + UI.badgeStatus(a.Status) + '</td>' +
                '<td style="font-size:12px;color:var(--text-secondary)">' + UI.esc(a.Respon || '-') + '</td></tr>';
            }).join('') +
          '</tbody></table></div></div>';
      } else if (tab === 'blast') {
        content = '<div class="grid-split">' +
          '<div class="card"><h3 style="margin-bottom:12px">Siaran Pesan WhatsApp Ber-Batch</h3>' +
            '<form id="blast-form">' +
              '<div class="field"><label for="bl-jdl">Judul Pengumuman</label><input id="bl-jdl" class="input" value="Pengingat Pengembalian & Info Perpustakaan" required></div>' +
              '<div class="grid-3">' +
                '<div class="field"><label for="bl-seg">Sasaran Segmen</label><select id="bl-seg" class="select"><option>Semua</option><option>Anggota</option><option>Pustakawan</option></select></div>' +
                '<div class="field"><label for="bl-b">Ukuran Batch</label><select id="bl-b" class="select"><option value="10">10 / batch</option><option value="20" selected>20 / batch</option><option value="50">50 / batch</option></select></div>' +
                '<div class="field"><label for="bl-j">Jeda Acak (dtk)</label><input id="bl-j" type="number" class="input" value="5" min="3" max="15"></div>' +
              '</div>' +
              '<div class="field"><label for="bl-msg">Pesan (gunakan {nama} dan {institusi})</label><textarea id="bl-msg" class="textarea" required>Halo {nama},\nKami informasikan layanan terbaru dan pengingat pengembalian buku tepat waktu.\n({institusi})</textarea>' +
                '<span class="field-hint">Kontak yang memilih tidak menerima siaran (Opt-Out) otomatis dikecualikan.</span></div>' +
              '<button type="submit" class="btn btn-success btn-block">' + Icons.get('send', 15) + ' Jalankan Pengiriman Ber-Batch</button>' +
            '</form></div>' +
          '<div class="card"><h3 style="margin-bottom:12px">Riwayat Siaran WA (' + notif.blasts.length + ')</h3>' +
            (notif.blasts.map(function (b) {
              return '<div style="padding:12px;border:1px solid var(--border-color);border-radius:10px;margin-bottom:10px">' +
                '<div style="display:flex;justify-content:space-between"><strong>' + UI.esc(b.Judul) + '</strong>' + UI.badgeStatus(b.Status) + '</div>' +
                '<div style="font-size:12.5px;color:var(--text-secondary);margin-top:4px">Terkirim: ' + b.Terkirim + '/' + b.Total + ' | Batch ' + b.UkuranBatch + ' | Jeda ' + b.JedaDetik + ' dtk</div></div>';
            }).join('') || '<p style="color:var(--text-secondary)">Belum ada riwayat siaran WA.</p>') +
          '</div></div>';
      } else {
        content = '<div class="card card-flush">' +
          '<div style="padding:16px 20px;border-bottom:1px solid var(--border-color);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
            '<strong>Direktori Kontak Pemustaka (' + crm.kontak.length + ')</strong>' +
            '<div style="display:flex;gap:8px">' +
              '<button type="button" class="btn btn-secondary btn-sm" id="crm-sync">' + Icons.get('refresh', 14) + ' Sinkron dari Anggota</button>' +
              '<button type="button" class="btn btn-success btn-sm" id="crm-val">' + Icons.get('check', 14) + ' Validasi Nomor WA</button>' +
            '</div></div>' +
          '<div class="table-wrap"><table class="table"><thead><tr><th>Nama & Info</th><th>No. WA</th><th>Status WA</th><th>Label</th><th>Opt-Out</th></tr></thead><tbody>' +
            crm.kontak.map(function (k) {
              return '<tr><td><strong>' + UI.esc(k.Nama) + '</strong><div style="font-size:12px;color:var(--text-secondary)">' + UI.esc(k.Email) + ' | ' + UI.esc(k.Info || k.Segmen) + '</div></td>' +
                '<td class="mono">' + UI.esc(k.NoWA || '-') + '</td>' +
                '<td>' + UI.badgeStatus(k.StatusWA) + '</td>' +
                '<td><span class="badge badge-blue">' + UI.esc(k.Tag || 'Umum') + '</span></td>' +
                '<td><label class="switch"><input type="checkbox" ' + (k.OptOut === 'YA' ? 'checked' : '') + ' onchange="ViewsAdminAddons.toggleOptOut(\'' + UI.esc(k.KontakID) + '\', this.checked)"><span class="switch-track"></span></label></td></tr>';
            }).join('') +
          '</tbody></table></div></div>';
      }

      const html = '<div class="card-head"><div><h1 style="font-size:23px">Notifikasi Pengembalian Buku & Kontak Pemustaka</h1></div></div>' +
        '<div class="tabs" style="margin-bottom:18px">' +
          [['matriks', 'Saklar & Matriks'], ['queue', 'Antrean (' + notif.antrian.length + ')'], ['blast', 'Siaran WA Massal'], ['crm', 'Kontak Pemustaka (' + crm.kontak.length + ')']].map(function (t) {
            return '<button type="button" class="tab-btn ' + (tab === t[0] ? 'active' : '') + '" data-nt="' + t[0] + '">' + t[1] + '</button>';
          }).join('') +
        '</div>' + content;

      window.ViewsAdminCore.renderShell(root, '/admin/notifikasi', 'Notifikasi WA & Email', html);
      document.querySelectorAll('[data-nt]').forEach(function (b) { b.onclick = function () { tab = b.dataset.nt; paint(); }; });

      const saveBtn = document.getElementById('btn-save-notif');
      if (saveBtn) saveBtn.onclick = async function () {
        const nextM = Object.assign({}, notif.matriks);
        document.querySelectorAll('.ev-wa').forEach(function (c) { if (nextM[c.dataset.k]) nextM[c.dataset.k].wa = c.checked; });
        document.querySelectorAll('.ev-em').forEach(function (c) { if (nextM[c.dataset.k]) nextM[c.dataset.k].email = c.checked; });
        const r = await window.Api.call('notif.saveConfig', { waAktif: document.getElementById('sw-wa').checked, emailAktif: document.getElementById('sw-em').checked, matriks: nextM });
        UI.toast(r.message, r.success ? 'success' : 'error');
      };
      const drainBtn = document.getElementById('btn-drain-q');
      if (drainBtn) drainBtn.onclick = async function () {
        const r = await window.Api.call('notif.drainNow', {});
        UI.toast(r.message, r.success ? 'success' : 'error');
        renderNotifCrm(root);
      };
      const blForm = document.getElementById('blast-form');
      if (blForm) blForm.onsubmit = async function (e) {
        e.preventDefault();
        const r = await window.Api.call('notif.blastStart', { judul: document.getElementById('bl-jdl').value, sasaran: document.getElementById('bl-seg').value, ukuranBatch: document.getElementById('bl-b').value, jedaDetik: document.getElementById('bl-j').value, pesan: document.getElementById('bl-msg').value });
        UI.toast(r.message, r.success ? 'success' : 'error');
        renderNotifCrm(root);
      };
      const syncBtn = document.getElementById('crm-sync');
      if (syncBtn) syncBtn.onclick = async function () {
        const r = await window.Api.call('crm.sync', {});
        UI.toast(r.message, r.success ? 'success' : 'error'); renderNotifCrm(root);
      };
      const valBtn = document.getElementById('crm-val');
      if (valBtn) valBtn.onclick = async function () {
        const r = await window.Api.call('crm.validateWA', { onlyUnchecked: true });
        UI.toast(r.message, r.success ? 'success' : 'error'); renderNotifCrm(root);
      };
    }
    paint();
  }

  async function toggleOptOut(kontakId, checked) {
    const r = await window.Api.call('crm.save', { KontakID: kontakId, OptOut: checked ? 'YA' : 'TIDAK' });
    UI.toast(checked ? 'Kontak ditandai tidak menerima siaran.' : 'Kontak diaktifkan kembali.', r.success ? 'info' : 'error');
  }

  // 5. PERSURATAN RESMI PERPUSTAKAAN (#/admin/surat)
  async function renderDocEngine(root) {
    stopAdminChatTimer();
    let tab = 'docs';
    window.ViewsAdminCore.renderShell(root, '/admin/surat', 'Persuratan Resmi', '<div class="skeleton" style="height:340px"></div>');
    const r = await window.Api.call('doc.overview', {});
    const data = (r && r.data) || { templates: [], pejabat: [], dokumen: [] };

    function paint() {
      const tplMap = {};
      data.templates.forEach(function (t) { tplMap[t.id] = t; });

      let content = '';
      if (tab === 'docs') {
        content = '<div class="card card-flush">' +
          '<div style="padding:16px 20px;border-bottom:1px solid var(--border-color);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
            '<strong>Daftar Surat Resmi (' + data.dokumen.length + ')</strong>' +
            '<div style="display:flex;gap:8px">' +
              '<button type="button" class="btn btn-secondary btn-sm" onclick="UI.go(\'#/admin/sistem\')">Atur Kop Surat</button>' +
              '<button type="button" class="btn btn-primary btn-sm" id="btn-new-doc">' + Icons.get('plus', 15) + ' Buat Surat Baru</button>' +
            '</div></div>' +
          '<div class="table-wrap"><table class="table"><thead><tr><th>Nomor Surat</th><th>Jenis Surat</th><th>Ringkasan Isian</th><th>Status</th><th>Verifikasi QR</th><th>Aksi</th></tr></thead><tbody>' +
            (data.dokumen.length ? data.dokumen.map(function (d) {
              const tpl = tplMap[d.templateId] || { nama: d.templateId };
              const isian = d.dataIsianObj || {};
              const summary = Object.keys(isian).slice(0, 2).map(function (k) { return k + ': ' + isian[k]; }).join(' | ');
              return '<tr><td class="mono" style="font-weight:700">' + UI.esc(d.nomor || '(Menunggu TTD)') + '</td>' +
                '<td><strong>' + UI.esc(tpl.nama) + '</strong></td>' +
                '<td style="font-size:12.5px;color:var(--text-secondary)">' + UI.esc(summary || '-') + '</td>' +
                '<td>' + UI.badgeStatus(d.status) + '</td>' +
                '<td class="mono" style="font-size:11.5px">' + (d.kodeVerifikasi ? '<a href="#verifikasi-doc=' + encodeURIComponent(d.kodeVerifikasi) + '">' + UI.esc(d.kodeVerifikasi.slice(0, 16)) + '...</a>' : '-') + '</td>' +
                '<td style="white-space:nowrap;display:flex;gap:6px">' +
                  (d.status !== 'TERBIT' && d.status !== 'DITARIK' ? '<button type="button" class="btn btn-success btn-xs" onclick="ViewsAdminAddons.openApproveDoc(\'' + UI.esc(d.id) + '\')">Setujui & Terbitkan</button>' : '') +
                  '<button type="button" class="btn btn-soft btn-xs" onclick="ViewsAdminAddons.downloadDocPdf(\'' + UI.esc(d.id) + '\')">Unduh PDF</button>' +
                  (d.status === 'TERBIT' ? '<button type="button" class="btn btn-danger-soft btn-xs" onclick="ViewsAdminAddons.retractDoc(\'' + UI.esc(d.id) + '\')">Tarik</button>' : '') +
                '</td></tr>';
            }).join('') : '<tr><td colspan="6" style="text-align:center;padding:28px;color:var(--text-secondary)">Belum ada surat yang diterbitkan.</td></tr>') +
          '</tbody></table></div></div>';
      } else if (tab === 'templates') {
        content = '<div class="grid-split">' +
          '<div class="card"><h3 style="margin-bottom:10px">Tambah Template Surat</h3>' +
            '<p class="card-sub" style="margin-bottom:12px">Pindai kode isian <code>{{NAMA_BIDANG}}</code> dari Google Docs, Sheets, Slides, atau teks manual untuk membentuk formulir otomatis.</p>' +
            '<form id="tpl-scan-f">' +
              '<div class="grid-2"><div class="field"><label for="ts-nm">Nama Template</label><input id="ts-nm" class="input" placeholder="Surat Keterangan Bebas Pustaka" required></div>' +
              '<div class="field"><label for="ts-kd">Kode Penomoran</label><input id="ts-kd" class="input" placeholder="SKBP / SPKB" required></div></div>' +
              '<div class="grid-2"><div class="field"><label for="ts-en">Sumber Format</label><select id="ts-en" class="select"><option value="docs">Google Docs</option><option value="sheets">Google Sheets</option><option value="slides">Google Slides</option></select></div>' +
              '<div class="field"><label for="ts-fid">ID / URL Berkas Google Drive</label><input id="ts-fid" class="input" placeholder="Kosongkan jika menggunakan PDF Kop Surat bawaan"></div></div>' +
              '<div class="field"><label for="ts-txt">Daftar Bidang Isian (jika tanpa berkas Drive)</label><textarea id="ts-txt" class="textarea">{{NAMA_ANGGOTA}} {{ID_ANGGOTA}} {{INSTANSI}} {{KEPERLUAN}} {{NAMA_PEJABAT_1}}</textarea></div>' +
              '<button type="submit" class="btn btn-primary btn-block">Pindai & Simpan Template</button>' +
            '</form></div>' +
          '<div class="card"><h3 style="margin-bottom:12px">Template Terdaftar (' + data.templates.length + ')</h3>' +
            (data.templates.map(function (t) {
              return '<div style="border:1px solid var(--border-color);border-radius:10px;padding:12px;margin-bottom:10px">' +
                '<div style="display:flex;justify-content:space-between"><strong>' + UI.esc(t.nama) + '</strong><span class="badge badge-blue">' + UI.esc(t.kode) + ' v' + t.versi + '</span></div>' +
                '<div style="font-size:12px;color:var(--text-secondary);margin-top:6px">Format: <strong>' + UI.esc(t.engine) + '</strong> | Bidang (' + (t.bidangArr || []).length + '): ' +
                (t.bidangArr || []).map(function (b) { return '<code>' + UI.esc(b.kunci) + '</code>'; }).join(', ') + '</div></div>';
            }).join('') || '<p style="color:var(--text-secondary)">Belum ada template surat terdaftar.</p>') +
          '</div></div>';
      } else {
        content = '<div class="card card-flush">' +
          '<div style="padding:16px 20px;border-bottom:1px solid var(--border-color);display:flex;justify-content:space-between;align-items:center"><strong>Pejabat Penanda Tangan Surat</strong>' +
          '<button type="button" class="btn btn-primary btn-sm" id="btn-add-pjb">Tambah Pejabat</button></div>' +
          '<div class="table-wrap"><table class="table"><thead><tr><th>Nama & Gelar</th><th>NIP</th><th>Jabatan</th><th>Email</th><th>PIN 6 Digit</th><th>Status</th></tr></thead><tbody>' +
            (data.pejabat.map(function (p) {
              return '<tr><td><strong>' + UI.esc(p.nama) + (p.gelar ? ', ' + UI.esc(p.gelar) : '') + '</strong></td><td class="mono">' + UI.esc(p.nip || '-') + '</td><td>' + UI.esc(p.jabatan) + '</td><td>' + UI.esc(p.email) + '</td><td>' + (p.hasPin ? '<span class="badge badge-green">Terpasang</span>' : '<span class="badge badge-amber">Belum</span>') + '</td><td>' + UI.badgeStatus(p.aktif === 'YA' ? 'Aktif' : 'Nonaktif') + '</td></tr>';
            }).join('') || '<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--text-secondary)">Belum ada pejabat penanda tangan terdaftar.</td></tr>') +
          '</tbody></table></div></div>';
      }

      const html = '<div class="card-head"><div><h1 style="font-size:23px">Persuratan Resmi Perpustakaan</h1><p class="card-sub">Buat surat bebas pustaka, peringatan keterlambatan, dan keterangan resmi ber-Kop Surat dan QR verifikasi.</p></div></div>' +
        '<div class="tabs" style="margin-bottom:18px">' +
          [['docs', 'Daftar Surat (' + data.dokumen.length + ')'], ['templates', 'Template Surat (' + data.templates.length + ')'], ['pejabat', 'Pejabat Penanda Tangan (' + data.pejabat.length + ')']].map(function (t) {
            return '<button type="button" class="tab-btn ' + (tab === t[0] ? 'active' : '') + '" data-de="' + t[0] + '">' + t[1] + '</button>';
          }).join('') +
        '</div>' + content;

      window.ViewsAdminCore.renderShell(root, '/admin/surat', 'Persuratan Resmi', html);
      window._deCache = data;
      document.querySelectorAll('[data-de]').forEach(function (b) { b.onclick = function () { tab = b.dataset.de; paint(); }; });

      const nd = document.getElementById('btn-new-doc');
      if (nd) nd.onclick = function () { openCreateDocModal(data); };
      const sf = document.getElementById('tpl-scan-f');
      if (sf) sf.onsubmit = async function (e) {
        e.preventDefault();
        const res = await window.Api.call('doc.scanTemplate', { nama: document.getElementById('ts-nm').value, kode: document.getElementById('ts-kd').value, engine: document.getElementById('ts-en').value, fileId: document.getElementById('ts-fid').value, manualText: document.getElementById('ts-txt').value });
        UI.toast(res.message, res.success ? 'success' : 'error');
        renderDocEngine(root);
      };
      const ap = document.getElementById('btn-add-pjb');
      if (ap) ap.onclick = function () {
        UI.openModal('Tambah Pejabat Penanda Tangan', '<form id="pj-f">' +
          '<div class="grid-2"><div class="field"><label for="pj-nm">Nama Pejabat</label><input id="pj-nm" class="input" required></div><div class="field"><label for="pj-gl">Gelar</label><input id="pj-gl" class="input"></div></div>' +
          '<div class="grid-2"><div class="field"><label for="pj-nip">NIP</label><input id="pj-nip" class="input"></div><div class="field"><label for="pj-jb">Jabatan</label><input id="pj-jb" class="input" required></div></div>' +
          '<div class="grid-2"><div class="field"><label for="pj-em">Email Google</label><input id="pj-em" type="email" class="input" required></div><div class="field"><label for="pj-pin">PIN Tanda Tangan (6 Digit)</label><input id="pj-pin" type="password" pattern="\\d{6}" maxlength="6" class="input" placeholder="6 digit angka" required></div></div>' +
          '<button type="submit" class="btn btn-primary btn-block">Simpan Pejabat</button></form>');
        document.getElementById('pj-f').onsubmit = async function (e) {
          e.preventDefault();
          const res = await window.Api.call('doc.savePejabat', { nama: document.getElementById('pj-nm').value, gelar: document.getElementById('pj-gl').value, nip: document.getElementById('pj-nip').value, jabatan: document.getElementById('pj-jb').value, email: document.getElementById('pj-em').value, pin: document.getElementById('pj-pin').value });
          UI.closeModal(); UI.toast(res.message, res.success ? 'success' : 'error'); renderDocEngine(root);
        };
      };
    }
    paint();
  }

  function openCreateDocModal(data) {
    const tpls = data.templates || [];
    if (!tpls.length) { UI.toast('Tambahkan minimal satu template surat terlebih dahulu.', 'warning'); return; }
    let selTpl = tpls[0];

    function paintForm() {
      const fields = selTpl.bidangArr || [];
      const html = '<form id="cdoc-f">' +
        '<div class="field"><label for="cd-tpl">Pilih Template Surat</label><select id="cd-tpl" class="select">' +
          tpls.map(function (t) { return '<option value="' + t.id + '"' + (t.id === selTpl.id ? ' selected' : '') + '>' + UI.esc(t.nama) + ' (' + UI.esc(t.kode) + ')</option>'; }).join('') +
        '</select></div>' +
        '<div class="field"><label for="cd-pjb">Pejabat Penanda Tangan</label><select id="cd-pjb" class="select">' +
          (data.pejabat || []).map(function (p) { return '<option value="' + p.id + '">' + UI.esc(p.nama) + ' (' + UI.esc(p.jabatan) + ')</option>'; }).join('') +
        '</select></div>' +
        '<hr style="border:0;border-top:1px solid var(--border-color);margin:14px 0">' +
        fields.map(function (f) {
          return '<div class="field"><label>' + UI.esc(f.label) + '</label>' +
            (f.tipe === 'textarea'
              ? '<textarea class="textarea cd-val" data-k="' + UI.esc(f.kunci) + '" required></textarea>'
              : '<input type="' + (f.tipe || 'text') + '" class="input cd-val" data-k="' + UI.esc(f.kunci) + '" required>') +
          '</div>';
        }).join('') +
        '<button type="submit" class="btn btn-primary btn-block">Simpan Draf & Ajukan Persetujuan</button>' +
      '</form>';
      UI.openModal('Buat Surat Resmi Baru', html);
      document.getElementById('cd-tpl').onchange = function (e) {
        selTpl = tpls.find(function (t) { return t.id === e.target.value; }) || tpls[0];
        paintForm();
      };
      document.getElementById('cdoc-f').onsubmit = async function (e) {
        e.preventDefault();
        const isian = {};
        document.querySelectorAll('.cd-val').forEach(function (inp) { isian[inp.dataset.k] = inp.value; });
        const r = await window.Api.call('doc.createDraft', { templateId: selTpl.id, penandatangan: [document.getElementById('cd-pjb').value], dataIsian: isian });
        if (r.success && r.data && r.data.id) {
          await window.Api.call('doc.submitApproval', { dokumenId: r.data.id });
        }
        UI.closeModal(); UI.toast(r.message, r.success ? 'success' : 'error');
        renderDocEngine(document.getElementById('app'));
      };
    }
    paintForm();
  }

  function openApproveDoc(docId) {
    const pjb = (window._deCache && window._deCache.pejabat) || [];
    UI.openModal('Persetujuan & Penerbitan Surat Resmi', '<form id="apv-f">' +
      '<div class="field"><label for="ap-pjb">Pejabat Penanda Tangan</label><select id="ap-pjb" class="select">' +
        pjb.map(function (p) { return '<option value="' + p.id + '">' + UI.esc(p.nama) + ' (' + UI.esc(p.jabatan) + ')</option>'; }).join('') +
      '</select></div>' +
      '<div class="field"><label for="ap-pin">PIN Pejabat (6 Digit)</label><input id="ap-pin" type="password" maxlength="6" class="input" placeholder="Masukkan 6 digit PIN pejabat"></div>' +
      '<label class="switch" style="margin-bottom:12px"><input type="checkbox" id="ap-byp"><span class="switch-track"></span><span>Persetujuan Super Admin (wajib isi catatan audit)</span></label>' +
      '<div class="field"><label for="ap-cat">Catatan Persetujuan</label><input id="ap-cat" class="input" placeholder="Disetujui untuk diterbitkan"></div>' +
      '<button type="submit" class="btn btn-success btn-block">' + Icons.get('check', 16) + ' Setujui & Terbitkan Surat Ber-QR</button>' +
    '</form>');
    document.getElementById('apv-f').onsubmit = async function (e) {
      e.preventDefault();
      const bypass = document.getElementById('ap-byp').checked;
      const r = await window.Api.call('doc.approve', { dokumenId: docId, slot: 1, pejabatId: document.getElementById('ap-pjb').value, pin: document.getElementById('ap-pin').value, bypass: bypass, catatan: document.getElementById('ap-cat').value });
      if (r.success) {
        const pub = await window.Api.call('doc.publish', { dokumenId: docId });
        UI.toast(pub.message, pub.success ? 'success' : 'error');
        UI.closeModal();
        renderDocEngine(document.getElementById('app'));
      } else {
        UI.toast(r.message, 'error');
      }
    };
  }

  function downloadDocPdf(docId) {
    const cache = window._deCache || { dokumen: [], templates: [], pejabat: [] };
    const doc = cache.dokumen.find(function (d) { return d.id === docId; });
    if (!doc) return;
    if (doc.berkasObj && doc.berkasObj.pdfUrl) { window.open(doc.berkasObj.pdfUrl, '_blank'); return; }
    const tpl = cache.templates.find(function (t) { return t.id === doc.templateId; });
    const pjb = cache.pejabat.find(function (p) { return p.id === (doc.penandatanganArr && doc.penandatanganArr[0]); }) || cache.pejabat[0];
    window.PdfGen.generateOfficialDocPdf(doc, tpl, pjb);
  }

  async function retractDoc(docId) {
    if (!confirm('Tarik surat resmi ini dari peredaran?')) return;
    const r = await window.Api.call('doc.retract', { dokumenId: docId });
    UI.toast(r.message, r.success ? 'success' : 'error');
    renderDocEngine(document.getElementById('app'));
  }

  // 6. EDITOR TEMPLATE BUKTI & PRINTER THERMAL (#/admin/struk)
  async function renderStrukEditor(root) {
    stopAdminChatTimer();
    const [rTpl, rPrn] = await Promise.all([
      window.Api.batchCall('struk.semua', {}),
      window.Api.batchCall('printer.get', {})
    ]);
    const templates = (rTpl && rTpl.data) || window.StrukPrinter.getTemplates();
    const printer = (rPrn && rPrn.data) || window.StrukPrinter.getConfig();
    let activeId = templates[0] ? templates[0].id : 'ST-PINJAM';

    function sampleDataFor(jenis) {
      const today = new Date().toISOString().slice(0, 10);
      if (jenis === 'RESI_KEMBALI') {
        return window.StrukUI.dataResiKembali({ id_transaksi: 'TRX-CONTOH-01', kode_eksemplar: 'BK-0001', judul: 'Pengantar Ilmu Perpustakaan', id_anggota: 'ANG-001', nama_anggota: 'Nama Pemustaka', hari_terlambat: 0, total_denda: 0, status_denda: 'Bebas Denda' });
      }
      if (jenis === 'STRUK_DENDA') {
        return window.StrukUI.dataStrukDenda({ noKwitansi: 'KW-CONTOH-01', tanggalBayar: today, subjek: { id: 'ANG-001', nama: 'Nama Pemustaka' }, metode: 'Tunai', items: [{ nama: 'Denda Keterlambatan', jumlah: 2000 }], total: 2000, verifyUrl: location.origin + location.pathname + '#kwitansi=CONTOH' });
      }
      return window.StrukUI.dataResiPinjam({ id_transaksi: 'TRX-CONTOH-01', kode_eksemplar: 'BK-0001', judul: 'Pengantar Ilmu Perpustakaan', id_anggota: 'ANG-001', nama_anggota: 'Nama Pemustaka', tanggal_jatuh_tempo: today });
    }

    function paint() {
      const tpl = templates.find(function (t) { return t.id === activeId; }) || templates[0];
      if (!tpl) {
        window.ViewsAdminCore.renderShell(root, '/admin/struk', 'Template Bukti & Thermal', '<div class="card empty-state"><p>Template bukti belum tersedia.</p></div>');
        return;
      }
      const html = '<div class="card-head"><div><h1 style="font-size:23px">Editor Template Bukti & Pengaturan Printer Thermal</h1><p class="card-sub">Sesuaikan isi struk cetak thermal 58/80mm dan metode cetak bawaan meja sirkulasi.</p></div></div>' +
        '<div class="grid-split">' +
          '<div class="card">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:14px">' +
              '<select id="se-sel" class="select select-sm" style="flex:1">' +
                templates.map(function (t) { return '<option value="' + t.id + '"' + (t.id === tpl.id ? ' selected' : '') + '>' + UI.esc(t.nama) + ' (v' + (t.versi || 1) + ')</option>'; }).join('') +
              '</select>' +
              '<select id="se-w" class="select select-sm" style="width:110px"><option value="58"' + (Number(tpl.lebar) !== 80 ? ' selected' : '') + '>58 mm</option><option value="80"' + (Number(tpl.lebar) === 80 ? ' selected' : '') + '>80 mm</option></select>' +
            '</div>' +
            '<div style="font-size:11.5px;color:var(--text-secondary);margin-bottom:8px">Kode tata letak: <code>[C]</code> <code>[L]</code> <code>[R]</code> <code>[B]</code> <code>[2]</code> <code>[LR]kiri||kanan</code> <code>[-]</code> <code>[=]</code> <code>[BOX]</code> <code>[QR]</code> <code>[BAR]</code> <code>[CUT]</code></div>' +
            '<textarea id="se-code" class="textarea mono" style="min-height:260px;font-size:12px">' + UI.esc(tpl.isi) + '</textarea>' +
            '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">' +
              '<button type="button" class="btn btn-primary btn-sm" id="se-save">Simpan Template</button>' +
              '<button type="button" class="btn btn-secondary btn-sm" id="se-test">' + Icons.get('printer', 15) + ' Pratinjau Bukti Modern & Thermal</button>' +
            '</div>' +
            '<hr style="border:0;border-top:1px solid var(--border-color);margin:18px 0">' +
            '<h4 style="margin-bottom:10px">Pengaturan Printer Bawaan</h4>' +
            '<div class="grid-2">' +
              '<div class="field"><label for="pr-met">Metode Cetak</label><select id="pr-met" class="select select-sm"><option value="BROWSER"' + (printer.metode === 'BROWSER' ? ' selected' : '') + '>Dialog Browser</option><option value="BLUETOOTH"' + (printer.metode === 'BLUETOOTH' ? ' selected' : '') + '>Web Bluetooth</option><option value="RAWBT"' + (printer.metode === 'RAWBT' ? ' selected' : '') + '>RawBT Android</option></select></div>' +
              '<div class="field"><label for="pr-leb">Lebar Kertas</label><select id="pr-leb" class="select select-sm"><option value="58"' + (Number(printer.lebar) !== 80 ? ' selected' : '') + '>58 mm</option><option value="80"' + (Number(printer.lebar) === 80 ? ' selected' : '') + '>80 mm</option></select></div>' +
            '</div>' +
            '<button type="button" class="btn btn-soft btn-sm" id="pr-save">Simpan Pengaturan Printer</button>' +
          '</div>' +
          '<div class="card" style="background:var(--bg-subtle);display:flex;flex-direction:column;align-items:center">' +
            '<h4 style="margin-bottom:14px">Pratinjau Langsung 1:1</h4>' +
            '<div id="se-preview"></div>' +
          '</div>' +
        '</div>';

      window.ViewsAdminCore.renderShell(root, '/admin/struk', 'Template Bukti & Thermal', html);

      function updatePreview() {
        const text = document.getElementById('se-code').value;
        const w = Number(document.getElementById('se-w').value);
        const ast = window.StrukEngine.parseLines(text, sampleDataFor(tpl.jenis), w);
        const ren = window.StrukEngine.renderHtml(ast, { lebar: w });
        document.getElementById('se-preview').innerHTML = ren.html;
        ren.hydrate();
      }
      updatePreview();
      document.getElementById('se-code').oninput = UI.debounce(updatePreview, 120);
      document.getElementById('se-w').onchange = updatePreview;
      document.getElementById('se-sel').onchange = function (e) { activeId = e.target.value; paint(); };
      document.getElementById('se-save').onclick = async function () {
        const isi = document.getElementById('se-code').value;
        const lebar = Number(document.getElementById('se-w').value);
        const res = await window.Api.call('struk.simpan', { id: tpl.id, kode: tpl.kode, nama: tpl.nama, jenis: tpl.jenis, lebar: lebar, isi: isi });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { tpl.isi = isi; tpl.lebar = lebar; await App.refreshAdmin(); }
      };
      document.getElementById('se-test').onclick = function () {
        window.StrukUI.pratinjau({ jenis: tpl.jenis, tampilan: 'modern', data: sampleDataFor(tpl.jenis), nomor: 'PRATINJAU' });
      };
      document.getElementById('pr-save').onclick = async function () {
        const res = await window.Api.call('printer.simpan', { metode: document.getElementById('pr-met').value, lebar: Number(document.getElementById('pr-leb').value) });
        UI.toast(res.message, res.success ? 'success' : 'error');
      };
    }
    paint();
  }

  return {
    renderNewsAdmin: renderNewsAdmin, openNewsModal: openNewsModal, deleteNews: deleteNews,
    renderChatAdmin: renderChatAdmin,
    renderBilling: renderBilling, verifyPay: verifyPay, cancelBill: cancelBill, delDisc: delDisc,
    cetakKwitansi: cetakKwitansi, cetakStrukDenda: cetakStrukDenda,
    renderNotifCrm: renderNotifCrm, toggleOptOut: toggleOptOut,
    renderDocEngine: renderDocEngine, openApproveDoc: openApproveDoc, downloadDocPdf: downloadDocPdf, retractDoc: retractDoc,
    renderStrukEditor: renderStrukEditor
  };
})();
