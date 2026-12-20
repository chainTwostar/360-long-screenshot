// 拼接逻辑：MV2 在 background page 里跑，MV3 在 offscreen document 里跑。
// 两处都有 document，所以统一用普通 canvas。
(function (global) {
  'use strict';

  // 单张画布上限：超过就分段保存，避免超长页面把浏览器内存打爆/画布静默失败
  var MAX_SEGMENT_HEIGHT_PX = 16000;
  var MAX_SEGMENT_AREA_PX = 80000000; // 8000 万像素 ≈ 320MB RGBA 上限内

  function loadBitmap(dataUrl) {
    return fetch(dataUrl)
      .then(function (r) { return r.blob(); })
      .then(function (blob) {
        if (typeof createImageBitmap === 'function') return createImageBitmap(blob);
        return new Promise(function (resolve, reject) {
          var img = new Image();
          var url = URL.createObjectURL(blob);
          img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
          img.onerror = function (e) { URL.revokeObjectURL(url); reject(e); };
          img.src = url;
        });
      });
  }

  function canvasToBlob(canvas, format, quality) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error('画布导出失败（可能页面太长/内存不足）'));
      }, format === 'jpeg' ? 'image/jpeg' : 'image/png', quality);
    });
  }

  /**
   * tiles: [{dataUrl, yCss, crop:{x,y,w,h}, viewportW, viewportH}]
   * totalHCss: 最终长图高度（CSS px），widthCss: 宽度（CSS px）
   * 返回 {parts:[{blob, heightPx, widthPx}], widthPx, totalHeightPx, segmented}
   */
  async function stitchTiles(tiles, totalHCss, widthCss, format, quality) {
    if (!tiles.length) throw new Error('没有截到任何一屏');
    var bitmaps = [];
    for (var i = 0; i < tiles.length; i++) bitmaps.push(await loadBitmap(tiles[i].dataUrl));

    // 用第一屏的实际像素反推缩放比（兼容 devicePixelRatio 与浏览器缩放）
    var first = tiles[0];
    var scaleX = bitmaps[0].width / first.viewportW;
    var scaleY = bitmaps[0].height / first.viewportH;

    var widthPx = Math.max(1, Math.round(widthCss * scaleX));
    var totalHeightPx = Math.max(1, Math.round(totalHCss * scaleY));

    var segmentH = Math.min(
      MAX_SEGMENT_HEIGHT_PX,
      Math.max(1000, Math.floor(MAX_SEGMENT_AREA_PX / widthPx))
    );
    var segmentCount = Math.ceil(totalHeightPx / segmentH);
    var parts = [];

    for (var s = 0; s < segmentCount; s++) {
      var segTop = s * segmentH;
      var segBottom = Math.min(totalHeightPx, segTop + segmentH);
      var canvas = document.createElement('canvas');
      canvas.width = widthPx;
      canvas.height = segBottom - segTop;
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      for (var t = 0; t < tiles.length; t++) {
        var tile = tiles[t];
        var bmp = bitmaps[t];
        // 该屏在长图中的位置（设备像素）
        var destY = Math.round(tile.yCss * scaleY);
        var srcX = Math.round(tile.crop.x * scaleX);
        var srcY = Math.round(tile.crop.y * scaleY);
        var srcW = Math.min(bmp.width - srcX, Math.round(tile.crop.w * scaleX));
        var srcH = Math.min(bmp.height - srcY, Math.round(tile.crop.h * scaleY));
        var tileBottom = destY + srcH;
        // 与当前分段求交集，跨段的屏会被切开分别画
        var overlapTop = Math.max(destY, segTop);
        var overlapBottom = Math.min(tileBottom, segBottom);
        if (overlapBottom <= overlapTop) continue;
        var cutTop = overlapTop - destY; // 源图里要跳过的高度
        var drawH = overlapBottom - overlapTop;
        ctx.drawImage(
          bmp,
          srcX, srcY + cutTop, srcW, drawH,
          0, overlapTop - segTop, Math.min(widthPx, srcW), drawH
        );
      }

      var blob = await canvasToBlob(canvas, format, quality);
      parts.push({ blob: blob, widthPx: widthPx, heightPx: segBottom - segTop });
      canvas.width = 0; canvas.height = 0; // 尽快释放
    }

    bitmaps.forEach(function (b) { if (b.close) b.close(); });
    return {
      parts: parts,
      widthPx: widthPx,
      totalHeightPx: totalHeightPx,
      segmented: segmentCount > 1
    };
  }

  global.LongShotStitch = { stitchTiles: stitchTiles };
})(typeof self !== 'undefined' ? self : this);
