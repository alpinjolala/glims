/**
 * Pengendali utama SPA GLiMS v1.0.0: router hash aman untuk iframe,
 * sinkronisasi favicon/judul dinamis, scroll-to-top, widget chat pemustaka,
 * warm-up otomatis, dan polling adaptif.
 */
window.App = (function () {
  let pollTimer = null;
  let pollInterval = 25000;

  async function init() {
    document.documentElement.setAttribute('data-theme', window.AppState.theme);
    document.body.classList.toggle('sidebar-collapsed', !!window.AppState.sidebarCollapsed);
    restoreSession();
    setupConnectivityListeners();
    setupKeyboardShortcuts();
    setupScrollToTop();
    window.addEventListener('hashchange', renderRoute);

    window.Api.hangatkan();
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') window.Api.hangatkan();
    });

    await refreshOpac();
    syncDocumentBranding();

    if (window.AppState.user) {
      if (window.AppState.user.role === 'ANGGOTA') await refreshMember();
      else await refreshAdmin();
    }

    renderRoute();
    startAdaptiveAdminPolling();
  }

  function syncDocumentBranding() {
    const s = (window.AppState.opac && window.AppState.opac.settings) ||
              (window.AppState.admin && window.AppState.admin.settings) || {};
    if (s.NAMA_PERPUSTAKAAN) {
      document.title = s.NAMA_PERPUSTAKAAN + ' (GLiMS v' + window.AppState.version + ')';
    }
    if (s.FAVICON_URL) {
      const fav = document.getElementById('dynamic-favicon');
      if (fav) fav.href = s.FAVICON_URL;
    }
  }

  function restoreSession() {
    try {
      const tok = sessionStorage.getItem('glims_token') || localStorage.getItem('glims_token') ||
                  sessionStorage.getItem('sp_token') || localStorage.getItem('sp_token');
      const usr = sessionStorage.getItem('glims_user') || localStorage.getItem('glims_user') ||
                  sessionStorage.getItem('sp_user') || localStorage.getItem('sp_user');
      if (tok && usr) {
        window.AppState.token = tok;
        window.AppState.user = JSON.parse(usr);
      }
    } catch (e) {}
  }

  async function refreshOpac(forceFresh) {
    if (forceFresh) window.Api.Store.invalidate('opac_boot');
    await window.Api.swr('opac_boot', 'opac.boot', {}, 30, function (data) {
      window.AppState.opac = data;
      syncDocumentBranding();
      if (location.hash === '' || location.hash === '#/opac') renderRoute();
    });
  }

  async function refreshMember() {
    const r = await window.Api.call('member.boot', {});
    if (r && r.success) {
      window.AppState.member = r.data;
      if (location.hash.indexOf('#/member') === 0) renderRoute();
    }
  }

  async function refreshAdmin() {
    const r = await window.Api.call('admin.boot', {});
    if (r && r.success) {
      window.AppState.admin = r.data;
      syncDocumentBranding();
      if (r.data && r.data.struk) {
        window.StrukPrinter.pasang({
          templates: r.data.struk.templates,
          server: r.data.struk.printer,
          logoUrl: (r.data.settings && r.data.settings.LOGO_URL) || '',
          appUrl: location.origin + location.pathname
        });
      }
    }
  }

  function onLoginSuccess(loginData) {
    window.AppState.token = loginData.token;
    window.AppState.user = loginData.user;
    sessionStorage.setItem('glims_token', loginData.token);
    sessionStorage.setItem('glims_user', JSON.stringify(loginData.user));
    localStorage.setItem('glims_token', loginData.token);
    localStorage.setItem('glims_user', JSON.stringify(loginData.user));

    window.UI.toast('Selamat datang, ' + loginData.user.nama + '.', 'success');

    if (loginData.user.role === 'ANGGOTA') {
      window.AppState.member = loginData.boot;
      window.UI.go('#/member');
    } else {
      window.AppState.admin = loginData.boot;
      if (loginData.boot && loginData.boot.struk) {
        window.StrukPrinter.pasang({
          templates: loginData.boot.struk.templates,
          server: loginData.boot.struk.printer,
          logoUrl: (loginData.boot.settings && loginData.boot.settings.LOGO_URL) || '',
          appUrl: location.origin + location.pathname
        });
      }
      window.UI.go('#/admin');
    }
  }

  async function logout() {
    await window.Api.call('auth.logout', {});
    window.AppState.token = '';
    window.AppState.user = null;
    window.AppState.member = null;
    window.AppState.admin = null;
    ['glims_token', 'glims_user', 'sp_token', 'sp_user'].forEach(function (k) {
      sessionStorage.removeItem(k);
      localStorage.removeItem(k);
    });
    window.Api.Store.clearAll();
    window.UI.toast('Anda telah keluar dari sistem.', 'info');
    window.UI.go('#/opac');
  }

  function renderRoute() {
    const root = document.getElementById('app');
    if (!root) return;
    const rawHash = location.hash || '#/opac';

    if (window.ViewsOpac && window.ViewsOpac.stopBannerTimer) {
      window.ViewsOpac.stopBannerTimer();
    }

    if (rawHash.indexOf('#kwitansi=') === 0) {
      document.documentElement.setAttribute('data-portal', 'opac');
      toggleChatWidget(true);
      window.ViewsOpac.renderPublicVerify(root, 'kwitansi', rawHash.slice('#kwitansi='.length));
      return;
    }
    if (rawHash.indexOf('#verifikasi-doc=') === 0) {
      document.documentElement.setAttribute('data-portal', 'opac');
      toggleChatWidget(true);
      window.ViewsOpac.renderPublicVerify(root, 'doc', rawHash.slice('#verifikasi-doc='.length));
      return;
    }
    if (rawHash.indexOf('#verifikasi-struk=') === 0) {
      document.documentElement.setAttribute('data-portal', 'opac');
      toggleChatWidget(true);
      window.ViewsOpac.renderPublicVerify(root, 'struk', rawHash.slice('#verifikasi-struk='.length));
      return;
    }

    const clean = rawHash.replace(/^#/, '') || '/opac';
    const parts = clean.split('/').filter(Boolean);
    const head = parts[0] || 'opac';
    const sub = parts[1] || '';

    const isAdminRoute = head === 'admin';
    document.documentElement.setAttribute('data-portal', isAdminRoute ? 'admin' : 'opac');
    toggleChatWidget(!isAdminRoute);

    if (head === 'opac') { window.ViewsOpac.renderHome(root); return; }
    if (head === 'katalog') { window.ViewsOpac.renderCatalog(root); return; }
    if (head === 'buku' && sub) { window.ViewsOpac.renderBookDetail(root, sub); return; }
    if (head === 'berita' && sub) { window.ViewsOpac.renderNewsDetail(root, sub); return; }
    if (head === 'berita') { window.ViewsOpac.renderNewsList(root); return; }
    if (head === 'buku-tamu') { window.ViewsOpac.renderGuestbook(root); return; }
    if (head === 'login') { window.ViewsOpac.renderLogin(root); return; }
    if (head === 'info') { window.ViewsOpac.renderInfo(root); return; }

    if (head === 'member') {
      if (!window.AppState.user) { window.UI.go('#/login'); return; }
      window.ViewsMember.render(root, sub || 'dashboard');
      return;
    }

    if (isAdminRoute) {
      if (!window.AppState.user || window.AppState.user.role === 'ANGGOTA') {
        window.UI.toast('Silakan masuk sebagai staf atau pustakawan untuk membuka panel pengelola.', 'warning');
        window.UI.go('#/login');
        return;
      }
      if (!sub) { window.ViewsAdminCore.renderDashboard(root); return; }
      if (sub === 'biblio') { window.ViewsAdminCore.renderBiblio(root); return; }
      if (sub === 'biblio-tools') { window.ViewsAdminCore.renderBiblioTools(root); return; }
      if (sub === 'sirkulasi') { window.ViewsAdminCore.renderCirculationCounter(root); return; }
      if (sub === 'sirkulasi-kelola') { window.ViewsAdminCore.renderCirculationManage(root); return; }
      if (sub === 'anggota') { window.ViewsAdminCore.renderMembers(root); return; }
      if (sub === 'anggota-tools') { window.ViewsAdminCore.renderMemberTools(root); return; }
      if (sub === 'laporan') { window.ViewsAdminReports.render(root); return; }
      if (sub === 'berita') { window.ViewsAdminAddons.renderNewsAdmin(root); return; }
      if (sub === 'chat') { window.ViewsAdminAddons.renderChatAdmin(root); return; }
      if (sub === 'tagihan') { window.ViewsAdminAddons.renderBilling(root); return; }
      if (sub === 'notifikasi') { window.ViewsAdminAddons.renderNotifCrm(root); return; }
      if (sub === 'surat') { window.ViewsAdminAddons.renderDocEngine(root); return; }
      if (sub === 'struk') { window.ViewsAdminAddons.renderStrukEditor(root); return; }
      if (sub === 'sistem') { window.ViewsAdminSystem.renderSettings(root); return; }
      if (sub === 'rbac') { window.ViewsAdminSystem.renderAdminGovernance(root); return; }
      window.ViewsAdminCore.renderDashboard(root);
      return;
    }

    window.ViewsOpac.renderHome(root);
  }

  function toggleChatWidget(show) {
    const el = document.getElementById('chat-widget-root');
    if (!el) return;
    if (!show) {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    if (window.ViewsOpac && window.ViewsOpac.mountChatWidget) {
      window.ViewsOpac.mountChatWidget();
    }
  }

  function setupScrollToTop() {
    const btn = document.getElementById('btn-scroll-top');
    if (!btn) return;
    const onScroll = function () {
      if (window.scrollY > 240) btn.classList.remove('hidden');
      else btn.classList.add('hidden');
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    btn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    onScroll();
  }

  function setupConnectivityListeners() {
    const banner = document.getElementById('offline-banner');
    const sync = function () {
      if (!banner) return;
      if (navigator.onLine) banner.classList.add('hidden');
      else banner.classList.remove('hidden');
    };
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    sync();
  }

  function setupKeyboardShortcuts() {
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        window.UI.closeModal();
        window.UI.closeBuktiLightbox();
      }
      if (e.key === 'F2' && window.AppState.user && window.AppState.user.role !== 'ANGGOTA') {
        e.preventDefault();
        window.UI.go('#/admin/sirkulasi');
        setTimeout(function () { const inp = document.getElementById('circ-mid'); if (inp) inp.focus(); }, 100);
      }
    });
  }

  function startAdaptiveAdminPolling() {
    const resetInterval = function () { pollInterval = 25000; };
    ['click', 'keydown'].forEach(function (ev) { document.addEventListener(ev, resetInterval, { passive: true }); });

    const tick = async function () {
      if (document.visibilityState === 'visible' && window.Api.isLiveMode() &&
          window.AppState.user && window.AppState.user.role !== 'ANGGOTA' &&
          location.hash === '#/admin') {
        await refreshAdmin();
        pollInterval = Math.min(60000, pollInterval + 10000);
      }
      pollTimer = setTimeout(tick, pollInterval);
    };
    pollTimer = setTimeout(tick, pollInterval);
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    renderRoute: renderRoute,
    onLoginSuccess: onLoginSuccess,
    logout: logout,
    refreshOpac: refreshOpac,
    refreshMember: refreshMember,
    refreshAdmin: refreshAdmin,
    syncDocumentBranding: syncDocumentBranding
  };
})();
