// 长截屏 content script：负责滚动、量尺寸、隐藏固定元素、页面内浮层。
// 由 background 在用户点击「开始长截屏」后注入，不常驻。
(function () {
  if (window.__longShotContent) return;
  window.__longShotContent = true;

  var state = {
    active: false,
    mode: 'window', // 'window' | 'element'
    scroller: null,
    originalScrollY: 0,
    originalScrollX: 0,
    hiddenFixed: [], // [{el, visibility}]
    styleEl: null,
    overlay: null,
    overlayLabel: null,
    firstTileDone: false
  };

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function docHeight() {
    var d = document.documentElement, b = document.body;
    return Math.max(
      d ? d.scrollHeight : 0, b ? b.scrollHeight : 0,
      d ? d.offsetHeight : 0, b ? b.offsetHeight : 0,
      d ? d.clientHeight : 0
    );
  }

  // 找页面内部真正滚动的容器（很多后台/文档站 window 不滚、内层 div 滚）
  function findInnerScroller() {
    var best = null, bestScore = 0;
    var els = document.querySelectorAll('div, main, section, article');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.scrollHeight <= el.clientHeight + 50) continue;
      var st = getComputedStyle(el);
      if (!/(auto|scroll)/.test(st.overflowY)) continue;
      var r = el.getBoundingClientRect();
      if (r.width < window.innerWidth * 0.4 || r.height < window.innerHeight * 0.4) continue;
      var score = r.width * r.height;
      if (score > bestScore) { bestScore = score; best = el; }
    }
    return best;
  }

  function metrics() {
    if (state.mode === 'element' && state.scroller) {
      var r = state.scroller.getBoundingClientRect();
      return {
        mode: 'element',
        viewportW: window.innerWidth,
        viewportH: window.innerHeight,
        crop: {
          x: Math.max(0, r.left), y: Math.max(0, r.top),
          w: Math.min(r.width, window.innerWidth - Math.max(0, r.left)),
          h: Math.min(r.height, window.innerHeight - Math.max(0, r.top))
        },
        stepH: Math.min(r.height, window.innerHeight - Math.max(0, r.top)),
        totalH: state.scroller.scrollHeight,
        scrollY: state.scroller.scrollTop,
        dpr: window.devicePixelRatio || 1
      };
    }
    return {
      mode: 'window',
      viewportW: window.innerWidth,
      viewportH: window.innerHeight,
      crop: { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight },
      stepH: window.innerHeight,
      totalH: docHeight(),
      scrollY: window.scrollY || document.documentElement.scrollTop || 0,
      dpr: window.devicePixelRatio || 1
    };
  }

  function hideFixedElements() {
    var els = document.querySelectorAll('body *');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (state.overlay && (el === state.overlay || state.overlay.contains(el))) continue;
      var pos;
      try { pos = getComputedStyle(el).position; } catch (e) { continue; }
      if (pos === 'fixed') {
        var already = state.hiddenFixed.some(function (h) { return h.el === el; });
        if (!already) {
          state.hiddenFixed.push({ el: el, visibility: el.style.visibility });
          el.style.setProperty('visibility', 'hidden', 'important');
        }
      }
    }
  }

  function restoreFixed() {
    state.hiddenFixed.forEach(function (h) {
      try {
        if (h.visibility) h.el.style.visibility = h.visibility;
        else h.el.style.removeProperty('visibility');
      } catch (e) {}
    });
    state.hiddenFixed = [];
  }

  function buildOverlay() {
    removeOverlay();
    var box = document.createElement('div');
    box.id = '__longshot_overlay';
    box.setAttribute('style', [
      'position:fixed', 'right:16px', 'bottom:16px', 'z-index:2147483647',
      'background:rgba(20,24,32,.94)', 'color:#fff', 'border-radius:12px',
      'padding:12px 14px', 'font:14px/1.5 -apple-system,"Microsoft YaHei",sans-serif',
      'box-shadow:0 8px 28px rgba(0,0,0,.35)', 'min-width:210px'
    ].join(';'));
    var label = document.createElement('div');
    label.textContent = '正在长截屏…请勿切换标签页';
    label.setAttribute('style', 'margin-bottom:10px;font-weight:600');
    var row = document.createElement('div');
    row.setAttribute('style', 'display:flex;gap:8px');
    var finishBtn = document.createElement('button');
    finishBtn.textContent = '完成并保存';
    finishBtn.setAttribute('style', 'flex:1;padding:8px 10px;border:0;border-radius:8px;background:#2f7cff;color:#fff;cursor:pointer;font-size:14px');
    var cancelBtn = document.createElement('button');
    cancelBtn.textContent = '取消';
    cancelBtn.setAttribute('style', 'flex:1;padding:8px 10px;border:0;border-radius:8px;background:#3a4252;color:#fff;cursor:pointer;font-size:14px');
    finishBtn.addEventListener('click', function () {
      label.textContent = '正在拼接保存…';
      chrome.runtime.sendMessage({ type: 'longshot-user-finish' });
    });
    cancelBtn.addEventListener('click', function () {
      chrome.runtime.sendMessage({ type: 'longshot-user-cancel' });
    });
    row.appendChild(finishBtn);
    row.appendChild(cancelBtn);
    box.appendChild(label);
    box.appendChild(row);
    document.documentElement.appendChild(box);
    state.overlay = box;
    state.overlayLabel = label;
  }

  function removeOverlay() {
    if (state.overlay && state.overlay.parentNode) state.overlay.parentNode.removeChild(state.overlay);
    state.overlay = null;
    state.overlayLabel = null;
  }

  // 等待懒加载：当前视口内未加载完的图片，最多等 900ms
  function waitViewportImages() {
    var imgs = Array.prototype.slice.call(document.images || []).filter(function (img) {
      if (img.complete) return false;
      var r = img.getBoundingClientRect();
      return r.bottom > 0 && r.top < window.innerHeight && r.width > 0;
    });
    if (!imgs.length) return Promise.resolve();
    return Promise.race([
      Promise.all(imgs.map(function (img) {
        return new Promise(function (res) {
          img.addEventListener('load', res, { once: true });
          img.addEventListener('error', res, { once: true });
        });
      })),
      sleep(900)
    ]);
  }

  function nextFrames() {
    return new Promise(function (res) {
      requestAnimationFrame(function () { requestAnimationFrame(res); });
    });
  }

  function prepare() {
    state.active = true;
    state.firstTileDone = false;
    state.originalScrollX = window.scrollX || 0;
    state.originalScrollY = window.scrollY || 0;

    var winScrollable = docHeight() > window.innerHeight + 10;
    if (!winScrollable) {
      var inner = findInnerScroller();
      if (inner) {
        state.mode = 'element';
        state.scroller = inner;
        state.originalScrollY = inner.scrollTop;
      } else {
        state.mode = 'window';
        state.scroller = null;
      }
    } else {
      state.mode = 'window';
      state.scroller = null;
    }

    // 关平滑滚动、藏滚动条，避免截图里出现滚动条和滚动动画未到位
    var style = document.createElement('style');
    style.id = '__longshot_style';
    style.textContent =
      'html{scrollbar-width:none!important}' +
      '::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}' +
      '*{scroll-behavior:auto!important}';
    document.documentElement.appendChild(style);
    state.styleEl = style;

    buildOverlay();
    return metrics();
  }

  function cleanup(restoreScroll) {
    restoreFixed();
    removeOverlay();
    if (state.styleEl && state.styleEl.parentNode) state.styleEl.parentNode.removeChild(state.styleEl);
    state.styleEl = null;
    if (restoreScroll) {
      try {
        if (state.mode === 'element' && state.scroller) state.scroller.scrollTop = state.originalScrollY;
        else window.scrollTo(state.originalScrollX, state.originalScrollY);
      } catch (e) {}
    }
    state.active = false;
    state.scroller = null;
  }

  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (!msg || typeof msg.type !== 'string') return;
    var handled = true;
    (async function () {
      try {
        if (msg.type === 'longshot-prepare') {
          sendResponse({ ok: true, metrics: prepare() });
        } else if (msg.type === 'longshot-scroll') {
          // 第一屏之后隐藏 fixed 元素（顶栏/底栏/悬浮按钮），避免每屏重复
          if (state.firstTileDone) hideFixedElements();
          if (state.mode === 'element' && state.scroller) state.scroller.scrollTop = msg.y;
          else window.scrollTo(0, msg.y);
          await nextFrames();
          await sleep(msg.settleMs || 350);
          await waitViewportImages();
          await nextFrames();
          sendResponse({ ok: true, metrics: metrics() });
        } else if (msg.type === 'longshot-tile-done') {
          state.firstTileDone = true;
          if (state.overlayLabel) {
            state.overlayLabel.textContent =
              '正在长截屏…第 ' + msg.count + ' 屏（约 ' + Math.round(msg.progress * 100) + '%）';
          }
          sendResponse({ ok: true });
        } else if (msg.type === 'longshot-overlay') {
          if (state.overlay) state.overlay.style.visibility = msg.visible ? 'visible' : 'hidden';
          if (!msg.visible) await nextFrames();
          sendResponse({ ok: true });
        } else if (msg.type === 'longshot-cleanup') {
          cleanup(msg.restoreScroll !== false);
          sendResponse({ ok: true });
        } else if (msg.type === 'longshot-ping') {
          sendResponse({ ok: true, active: state.active });
        } else {
          handled = false;
        }
      } catch (e) {
        sendResponse({ ok: false, error: String(e && e.message || e) });
      }
    })();
    return handled; // true = 异步 sendResponse
  });
})();
