# 网页长截屏插件（360 安全浏览器）

> **360-long-screenshot** is an MIT-licensed full-page screenshot browser extension for the 360 Secure Browser and other China-market browsers that still rely on Manifest V2, where mainstream screenshot extensions no longer work. It ships both an MV2 build (for 360 Secure Browser) and an MV3 build (for modern Chromium, Chrome, and Edge) with auto-scrolling capture, smart stitching, fixed-header deduplication, automatic segmentation for very long pages, and inner scroll-container detection. Everything runs locally — no network requests, no data upload.
>
> **Download:** grab the ready-to-install zip from [Releases](https://github.com/chainTwostar/360-long-screenshot/releases), unzip it, and load the unpacked folder in your browser's extension manager (steps below, in Chinese). In the zip the folders are named `mv2-360推荐先装这个` (MV2, try this first on 360) and `mv3-新版内核备用` (MV3 fallback); in this repository the same source lives in `mv2/` and `mv3/`.

打开任意网页，点工具栏图标 →「开始长截屏」，插件会自动从页面顶部向下滚动、逐屏截图并拼接成一张长图。截到页面底部自动保存；中途点页面右下角浮层的「完成并保存」可提前结束并保存已截部分，点「取消」不保存。

保存方式二选一（在弹窗里设置，会记住）：

- **自动保存**（默认）：直接存到浏览器下载目录，不弹框。
- **每次选择保存位置**：勾选后，每次保存都会弹出「另存为」对话框让你选位置。

文件名格式：`页面标题_域名_年月日-时分秒.png`（非法字符自动清理；超长页面分段时带 `_partNofM`）。个别浏览器会拒绝中文文件名，遇到时插件自动改用 `longshot_域名_时间戳.png` 保存，不会失败。

## 装哪个版本？

Release 的 zip 包里有两个版本，**只装一个**：

| 文件夹 | 适用 |
| --- | --- |
| `mv2-360推荐先装这个`（仓库源码在 `mv2/`） | 360 安全浏览器优先装这个（Manifest V2，360 长期兼容，拼接在常驻后台页完成，最稳） |
| `mv3-新版内核备用`（仓库源码在 `mv3/`） | MV2 装不上/被禁用时换这个（Manifest V3，新版 Chromium 内核；也可装到 Chrome/Edge） |

背景：360 安全浏览器新版已是 Chromium 132+ 内核、支持 MV3 扩展，同时仍保留 MV2 扩展兼容（uBlock Origin 完整版等 MV2 扩展在 360 上仍可安装）。双版本功能完全一致，只是后台实现不同，所以都打包给你，哪个能装用哪个。

## 安装步骤（360 安全浏览器）

1. 到 Releases 页下载成品 zip：https://github.com/chainTwostar/360-long-screenshot/releases ，解压得到 `360-long-screenshot-v1.0.0` 文件夹，放到一个**不会被删**的位置（比如「文档」里）。注意：用「加载已解压扩展」安装后，这个文件夹不能删、不能改名、不能移动，否则插件会失效。
2. 打开 360 安全浏览器，在地址栏输入 `se://extensions` 回车（打不开就输 `chrome://extensions`，或从菜单 → 扩展中心 → 管理扩展进入）。
3. 打开页面右上角的「开发者模式」开关。
4. 点「加载已解压的扩展程序」（有的版本叫「加载未打包的扩展程序」），选择 `mv2-360推荐先装这个` 文件夹——要选到**打开就能直接看到 manifest.json 的那一层**。
5. 装好后工具栏会出现蓝色「长截屏」图标；没看到就点工具栏的扩展拼图图标，把它固定到工具栏。
6. 如果第 4 步报错或装上被禁用，删掉它，改选 `mv3-新版内核备用` 文件夹重复一遍。

> 不提供 .crx 文件：.crx 需要签名打包，未上架商店的 .crx 在很多浏览器上会被拦截或提示程序包无效；解压目录加载是最稳的装法，功能没有任何区别。

## 使用

1. 打开要截的网页，确认地址栏是**极速模式**（闪电图标）。IE 兼容模式下扩展无法工作，请先切到极速模式。
2. 点工具栏「长截屏」图标，按需勾选「每次选择保存位置」、选 PNG/JPG，点「开始长截屏」。
3. 页面会自动滚到顶部逐屏往下截，右下角浮层显示进度。截屏期间**不要切换标签页、不要最小化窗口、不要手动滚动**。
4. 截到底自动拼接保存；想提前结束点浮层「完成并保存」。
5. 保存完页面会自动滚回你开始截之前的位置，顶栏等固定元素也会恢复。

## 权限说明

安装时浏览器会提示需要这些权限，原因如下，插件不联网、不上传任何数据：

- **读取和更改所有网站上的数据（`<all_urls>`）**：在任意网页上注入滚动脚本、隐藏顶栏等固定元素、并调用截图接口。只在你点「开始长截屏」后才注入，平时不运行。
- **下载（downloads）**：把拼好的长图保存到下载目录，或弹出另存为对话框。
- **存储（storage）**：记住你的保存方式和格式设置。
- MV3 版另有 **scripting / offscreen**：注入脚本、以及在后台拼接图片（MV3 后台没有页面，需要 offscreen 文档拼图）。

## 已知限制与常见问题

- **浏览器内部页截不了**：`se://`、`chrome://`、扩展管理页、新标签页、本地 `file://` 文件页受浏览器限制，插件会直接报错提示。普通 http/https 网页都可以。
- **IE 兼容模式截不了**：切极速模式再截。
- **固定顶栏/底栏/悬浮按钮**：只在第一屏出现，后续屏自动隐藏，避免长图里每屏重复。固定底栏因此不会出现在长图末尾。
- **超长页面自动分段**：单张图上限约 16000 像素高（同时受像素总量上限约束），超过自动分成多段保存，文件名带段号，弹窗会提示。页面超过约 300 屏/30 万像素高时只保存已截部分并提示。
- **懒加载图片**：每屏会等当前视口图片加载（最多约 0.9 秒）再截；加载特别慢的图仍可能截到占位图，可等页面加载完再截，或用 JPG 重截。
- **内层滚动的页面**（如某些后台系统 window 不滚、内层区域滚）：插件会自动识别最大的内层滚动容器并只截该区域。
- **视频/动画/Canvas 实时内容**：截到的是截图瞬间的画面；跨屏的动画可能在接缝处不连贯，属正常现象。
- **缩放与高分屏**：按实际设备像素截图拼接，浏览器缩放 100% 时最准；改过缩放也能截，尺寸按缩放后像素计算。
- **保存位置对话框没弹出**：确认弹窗里勾选了「每次选择保存位置」；另外 360 自己的下载设置里如果开了「下载前询问保存位置」，关掉插件开关也会弹框，两者叠加，以浏览器设置为准。
- **装上后图标不见了**：在 `se://extensions` 里确认插件已启用，并把图标固定到工具栏。
- **更新插件**：到 https://github.com/chainTwostar/360-long-screenshot/releases 下载新版 zip 解压覆盖旧文件夹，然后在扩展管理页点该插件的「重新加载」。

## 验证边界（如实说明）

开发环境里没有 360 安全浏览器本体，所以**没有在 360 里实测过**。实际做过的验证：

- MV3 版在无头 Chromium（Chrome for Testing 159）中真实加载，打开本地长页面自动滚动截图、拼接、下载，核对了输出图片尺寸与接缝处像素，拼接无错位、无重复、无缺失。
- MV2 版与 MV3 版共用同一套滚动/拼接/保存代码，仅 manifest 与后台注入方式不同；MV2 版做了语法检查与 manifest 校验，但现代 Chromium 已移除 MV2 支持，无法在测试环境加载实测。
- 360 兼容性结论来自公开资料核查：新版 360 安全浏览器为 Chromium 132+ 内核支持 MV3 扩展，且仍保留 MV2 扩展兼容；扩展管理页入口为 `se://extensions`。

如果在你的 360 上装不上或截不了，把扩展管理页的报错截图发回来，按报错调整。
