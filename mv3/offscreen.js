// MV3 专用：service worker 没有 DOM，在 offscreen document 里拼接并生成 blob 下载链接。
(function () {
  'use strict';
  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (!msg) return;
    if (msg.type === 'longshot-revoke') {
      try { URL.revokeObjectURL(msg.url); } catch (e) {}
      sendResponse({ ok: true });
      return;
    }
    if (msg.type !== 'longshot-stitch') return;
    (async function () {
      try {
        var result = await self.LongShotStitch.stitchTiles(
          msg.tiles, msg.totalHCss, msg.widthCss, msg.format, msg.quality
        );
        var urls = result.parts.map(function (part) { return URL.createObjectURL(part.blob); });
        sendResponse({
          ok: true, urls: urls, segmented: result.segmented,
          widthPx: result.widthPx, totalHeightPx: result.totalHeightPx
        });
      } catch (e) {
        sendResponse({ ok: false, error: String(e && e.message || e) });
      }
    })();
    return true;
  });
})();
