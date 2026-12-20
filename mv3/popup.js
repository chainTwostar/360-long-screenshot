(function () {
  'use strict';
  var startBtn = document.getElementById('start');
  var runningRow = document.getElementById('runningRow');
  var finishBtn = document.getElementById('finish');
  var cancelBtn = document.getElementById('cancel');
  var saveAsBox = document.getElementById('saveAs');
  var formatSel = document.getElementById('format');
  var statusEl = document.getElementById('status');

  function setStatus(text, isErr) {
    statusEl.textContent = text || '';
    statusEl.className = isErr ? 'err' : '';
  }

  function setRunning(running) {
    startBtn.disabled = running;
    startBtn.textContent = running ? '正在截屏…' : '开始长截屏';
    runningRow.className = running ? 'row' : 'row hidden';
  }

  function saveSettings() {
    chrome.storage.local.set({ saveAs: saveAsBox.checked, format: formatSel.value });
  }

  chrome.storage.local.get({ saveAs: false, format: 'png' }, function (s) {
    saveAsBox.checked = !!s.saveAs;
    formatSel.value = s.format === 'jpeg' ? 'jpeg' : 'png';
  });
  saveAsBox.addEventListener('change', saveSettings);
  formatSel.addEventListener('change', saveSettings);

  chrome.runtime.sendMessage({ type: 'longshot-state' }, function (state) {
    void chrome.runtime.lastError;
    if (state && state.capturing) {
      setRunning(true);
      setStatus('正在截屏…第 ' + state.count + ' 屏');
    }
  });

  startBtn.addEventListener('click', function () {
    saveSettings();
    setRunning(true);
    setStatus('正在准备…页面会自动滚到顶部开始截。');
    chrome.runtime.sendMessage({
      type: 'longshot-start',
      options: { saveAs: saveAsBox.checked, format: formatSel.value }
    }, function (resp) {
      var err = chrome.runtime.lastError;
      if (err || !resp || !resp.ok) {
        setRunning(false);
        setStatus('启动失败：' + (err ? err.message : (resp && resp.error) || '未知错误'), true);
      } else {
        // 关掉弹窗，让页面完整露出来截屏；进度看页面右下角浮层
        setTimeout(function () { window.close(); }, 350);
      }
    });
  });

  finishBtn.addEventListener('click', function () {
    chrome.runtime.sendMessage({ type: 'longshot-finish' }, function () { void chrome.runtime.lastError; });
    setStatus('正在拼接保存…');
  });
  cancelBtn.addEventListener('click', function () {
    chrome.runtime.sendMessage({ type: 'longshot-cancel' }, function () { void chrome.runtime.lastError; });
  });

  chrome.runtime.onMessage.addListener(function (msg) {
    if (!msg) return;
    if (msg.type === 'longshot-progress') {
      setRunning(true);
      setStatus(msg.stitching ? '正在拼接保存…' :
        '正在截屏…第 ' + msg.count + ' 屏（约 ' + Math.round(msg.progress * 100) + '%）');
    } else if (msg.type === 'longshot-done') {
      setRunning(false);
      setStatus('已保存：' + msg.filenames.join('、') +
        (msg.totalHeightPx ? '\n尺寸 ' + msg.widthPx + ' × ' + msg.totalHeightPx + ' px' : '') +
        (msg.note ? '\n' + msg.note : ''));
    } else if (msg.type === 'longshot-cancelled') {
      setRunning(false);
      setStatus('已取消，没有保存。');
    } else if (msg.type === 'longshot-error') {
      setRunning(false);
      setStatus('截屏失败：' + msg.error, true);
    }
  });
})();
