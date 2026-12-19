/**
 * Klien REST API GLiMS (produksi murni tanpa data demo).
 * Mengimplementasikan bilah progres pemuatan atas, cache SWR sessionStorage per pengguna,
 * deduplikasi permintaan berjalan, auto-batching hingga 10 aksi baca, dukungan _sesudah,
 * dan warm-up ringan untuk memangkas latensi cold start GAS.
 */
window.Api = (function () {
  const CACHE_NS = 'glims:v1:';
  const _inflight = {};
  let _writeEpoch = 0;
  let _batchQueue = [];
  let _batchTimer = null;
  let _lastWarmAt = 0;

  // Pengendali bilah progres loading di bagian paling atas halaman
  const Muat = (function () {
    let aktif = 0;
    let timer = null;
    let pct = 0;

    function setBar(val, show) {
      const wrap = document.getElementById('top-progress');
      const bar = document.getElementById('top-progress-bar');
      if (!wrap || !bar) return;
      if (show) {
        wrap.classList.add('active');
        wrap.setAttribute('aria-hidden', 'false');
        bar.style.width = val + '%';
      } else {
        bar.style.width = '100%';
        setTimeout(function () {
          if (aktif === 0) {
            wrap.classList.remove('active');
            wrap.setAttribute('aria-hidden', 'true');
            bar.style.width = '0%';
          }
        }, 200);
      }
    }

    return {
      mulai: function () {
        aktif++;
        if (aktif === 1) {
          pct = 18;
          setBar(pct, true);
          clearInterval(timer);
          timer = setInterval(function () {
            pct = Math.min(88, pct + (92 - pct) * 0.16);
            setBar(Math.round(pct), true);
          }, 260);
        }
      },
      selesai: function () {
        aktif = Math.max(0, aktif - 1);
        if (aktif === 0) {
          clearInterval(timer);
          timer = null;
          setBar(100, false);
        }
      }
    };
  })();

  const Perf = {
    history: [],
    record: function (action, total, server, cached) {
      const entry = {
        action: action,
        total: Math.round(total),
        server: Math.round(server || 0),
        net: Math.max(0, Math.round(total - (server || 0))),
        cached: !!cached,
        at: Date.now()
      };
      this.history.unshift(entry);
      if (this.history.length > 40) this.history.pop();
    }
  };

  function isLiveMode() {
    return typeof GAS_URL === 'string' && GAS_URL.indexOf('https://script.google.com/') === 0;
  }

  function getToken() {
    return sessionStorage.getItem('glims_token') || localStorage.getItem('glims_token') ||
           sessionStorage.getItem('sp_token') || localStorage.getItem('sp_token') || '';
  }

  function makeReqId() {
    return 'req_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function simpleHash(obj) {
    const s = JSON.stringify(obj || '');
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h) ^ s.charCodeAt(i);
    return (h >>> 0).toString(36);
  }

  // SWR Store memakai sessionStorage per pengguna agar sesi data privat tidak tertinggal lintas sesi browser
  const Store = {
    _key: function (k) {
      const uid = (window.AppState && window.AppState.user && window.AppState.user.id) || 'pub';
      return CACHE_NS + uid + ':' + k;
    },
    get: function (k) {
      try {
        const raw = sessionStorage.getItem(this._key(k));
        return raw ? JSON.parse(raw) : null;
      } catch (e) { return null; }
    },
    set: function (k, data, ttlSec) {
      try {
        const entry = { data: data, exp: Date.now() + (ttlSec || 30) * 1000, hash: simpleHash(data) };
        sessionStorage.setItem(this._key(k), JSON.stringify(entry));
        return entry;
      } catch (e) { return { data: data, hash: '' }; }
    },
    invalidate: function (k) {
      try { sessionStorage.removeItem(this._key(k)); } catch (e) {}
    },
    clearAll: function () {
      try {
        Object.keys(sessionStorage).forEach(function (k) {
          if (k.indexOf(CACHE_NS) === 0) sessionStorage.removeItem(k);
        });
      } catch (e) {}
    }
  };

  function isReadAction(action) {
    return /^(ping|auth\.config|auth\.me|opac\.boot|opac\.detail|opac\.guestLookup|opac\.guestStats|berita\.list|berita\.detail|chat\.messages|chat\.listAdmin|member\.boot|admin\.boot|biblio\.list|biblio\.copyCatalog|circulation\.lookup|circulation\.searchMembers|circulation\.overview|members\.list|reports\.run|system\.adminData|system\.secretsStatus|billing\.list|billing\.mine|billing\.eligible|billing\.pending|billing\.history|billing\.receipt|kwitansi\.verify|discount\.list|reminder\.preview|notif\.overview|crm\.list|doc\.overview|doc\.verify|struk\.list|struk\.semua|struk\.detail|struk\.verify|printer\.get)$/i.test(action);
  }

  function hangatkan() {
    if (!isLiveMode()) return;
    if (Date.now() - _lastWarmAt < 240000) return;
    _lastWarmAt = Date.now();
    try {
      fetch(GAS_URL + '?w=' + Date.now(), { method: 'GET', redirect: 'follow' }).catch(function () {});
    } catch (e) {}
  }

  async function fetchLiveOnce(action, data, reqId, isRead, sesudah) {
    const ctrl = new AbortController();
    const timeoutMs = isRead ? 25000 : 90000;
    const timer = setTimeout(function () { ctrl.abort(); }, timeoutMs);
    const t0 = performance.now();
    const payload = {
      action: action,
      data: data || {},
      token: getToken(),
      reqId: reqId || ''
    };
    if (Array.isArray(sesudah) && sesudah.length) payload._sesudah = sesudah;

    try {
      const res = await fetch(GAS_URL, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        signal: ctrl.signal
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      Perf.record(action, performance.now() - t0, json.ms, json.cached);

      if (json && json.nq && json.nq > 0 && action !== 'notif.drainNow') {
        setTimeout(function () { fetchLiveOnce('notif.drainNow', {}, '', true, null).catch(function () {}); }, 1200);
      }
      return json;
    } finally {
      clearTimeout(timer);
    }
  }

  async function callRaw(action, data, opts) {
    opts = opts || {};
    if (!isLiveMode()) {
      return {
        success: false,
        unconfigured: true,
        message: 'Alamat server backend belum diatur. Isi konstanta GAS_URL pada frontend/js/config.js.'
      };
    }

    const isRead = isReadAction(action);
    const reqId = isRead ? '' : (opts.reqId || makeReqId());
    const maxRetry = isRead ? 3 : 2;
    const showBar = !opts.silent;
    if (showBar) Muat.mulai();

    let lastErr;
    try {
      for (let attempt = 1; attempt <= maxRetry; attempt++) {
        try {
          return await fetchLiveOnce(action, data, reqId, isRead, opts.sesudah);
        } catch (err) {
          lastErr = err;
          if (attempt < maxRetry) {
            await new Promise(function (r) { setTimeout(r, 450 * attempt); });
          }
        }
      }
      return {
        success: false,
        message: (lastErr && lastErr.name === 'AbortError')
          ? 'Permintaan melewati batas waktu. Periksa koneksi jaringan Anda.'
          : ('Gagal menghubungi server: ' + (lastErr ? lastErr.message : 'Gangguan jaringan'))
      };
    } finally {
      if (showBar) Muat.selesai();
    }
  }

  async function call(action, data, opts) {
    opts = opts || {};
    const isRead = isReadAction(action);
    if (!isRead) {
      _writeEpoch++;
      return callRaw(action, data, opts);
    }
    const key = _writeEpoch + '|' + action + '|' + JSON.stringify(data || {});
    if (_inflight[key]) return _inflight[key];

    const p = callRaw(action, data, opts);
    _inflight[key] = p;
    p.then(function () { delete _inflight[key]; }, function () { delete _inflight[key]; });
    return p;
  }

  function batchCall(action, data) {
    if (!isLiveMode()) return call(action, data);
    return new Promise(function (resolve) {
      _batchQueue.push({ action: action, data: data || {}, resolve: resolve });
      if (!_batchTimer) {
        _batchTimer = setTimeout(async function () {
          const items = _batchQueue.splice(0, 10);
          _batchTimer = null;
          if (items.length === 1) {
            items[0].resolve(await call(items[0].action, items[0].data));
            return;
          }
          const resp = await callRaw('batch', {
            calls: items.map(function (i) { return { action: i.action, data: i.data }; })
          });
          if (resp && resp.success && Array.isArray(resp.data)) {
            items.forEach(function (it, idx) { it.resolve(resp.data[idx] || { success: false, message: 'Tidak ada respons' }); });
          } else {
            items.forEach(function (it) { it.resolve(resp || { success: false, message: 'Gagal memproses batch' }); });
          }
        }, 0);
      }
    });
  }

  async function swr(cacheKey, action, data, ttlSec, onUpdate, opts) {
    const hit = Store.get(cacheKey);
    const fresh = hit && hit.exp > Date.now();
    if (hit && onUpdate) onUpdate(hit.data, true);
    if (fresh) return hit.data;

    const res = await call(action, data, Object.assign({ silent: !!hit }, opts || {}));
    if (res && res.success) {
      const nextHash = simpleHash(res.data);
      Store.set(cacheKey, res.data, ttlSec || 30);
      if (!hit || hit.hash !== nextHash) {
        if (onUpdate) onUpdate(res.data, false);
      }
      return res.data;
    }
    return hit ? hit.data : null;
  }

  function prefetch(cacheKey, action, data, ttlSec) {
    if (!isLiveMode()) return;
    const hit = Store.get(cacheKey);
    if (hit && hit.exp > Date.now()) return;
    call(action, data || {}, { silent: true }).then(function (r) {
      if (r && r.success) Store.set(cacheKey, r.data, ttlSec || 30);
    }).catch(function () {});
  }

  return {
    isLiveMode: isLiveMode,
    call: call,
    batchCall: batchCall,
    swr: swr,
    prefetch: prefetch,
    hangatkan: hangatkan,
    Store: Store,
    Perf: Perf,
    Muat: Muat
  };
})();
