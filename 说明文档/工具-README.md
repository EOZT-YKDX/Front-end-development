# 前端开发 · 前端工具

> 改工具前先读 `铁律-README.md`。跨项目共享内容见 `公共骨架-README.md`。

## 1. 结构与两套注册机制

```
index.html                 # 列表区 + 11 个工具面板（内联 HTML，非 iframe）
data/tools.json            # 分类与卡片数据（panel 字段必须对应 #panel-<name>）
data/site.json
static/js/common/loader.js
static/js/common/page-common.js    # window.ToolApp
static/js/tools/page.js            # 入口
static/js/tools/page-tools.js      # 卡片渲染（App.register("tools", ...)）
static/js/tools/tools.js           # 列表交互 + 面板切换 + 搜索 + 抽屉
static/js/tools/tools-common.js    # window.ToolKit：register / bindAll / setMessage / copyText / 字节格式化
static/js/tools/tools-<各工具>.js  # 每个工具一个 IIFE，末尾 window.ToolKit.register(bindXxxTool)
static/css/tools/tools.css         # 按 33 个 /* ===== 区块 ===== */ 组织
```

**双层注册**：

1. `ToolApp.register("tools", fn)` —— 卡片列表渲染（与博客/游戏同构）
2. `ToolKit.register(bindXxxTool)` —— 各工具自己的 DOM 绑定函数，由 `window.ToolKit.bindAll()` 在 `tools.js` 末尾统一执行

`tools.js` 暴露 `window.__toolPageReady`（由 `page.js` 在数据渲染后调用）：绑定卡片入口 → 重绘抽屉 → 重跑搜索 → 放行加载层。

## 2. 面板切换（与游戏页同构，但**无 iframe**）

`openToolPanel(name)`：

1. 全部 `.tool-panel` 设 `hidden = true`
2. `#panel-<name>` 显示
3. `syncSidebarActive(name)` 同步抽屉高亮
4. 隐藏 `#pageHero`、给 `#toolListView` 加 `.is-hidden`、给 `#toolPanelView` 加 `.is-open`
5. `scrollToView(toolPanelView)`
6. **自动聚焦**面板内第一个可键入控件：

```js
'textarea, input:not([type="file"]):not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([hidden])'
```

`closeToolPanel()`：反向操作 + 滚动回原卡片（`cardGap` 取 `--space-24`）。

**搜索面板**（`tools.js` 顶部 + `page-common.js` 的 `bindScrollHide()`，与游戏页同构）：

| 行为 | 说明 |
|---|---|
| 展开/收起 | `openSearch()` 给 `#searchPanel` 加 `.active`、`#searchButton` 设 `aria-expanded="true"` 并聚焦 `#searchInput`；`closeSearch()` 反向；`toggleSearch()` 二选一 |
| 触发 | 点 `#searchButton` 切换、点面板外收起、Esc 收起（并关闭抽屉） |
| 提示符图标 | `.tool-search-prompt` 为**放大镜 SVG**（`viewBox="0 0 24 24"`，16px，`stroke="currentColor"` 继承 `--color-signal`），尺寸定义在 `tools.css` 的 `.tool-search-prompt svg` |
| 输入筛选 | `#searchInput` 的 `input` → `filterTools()`（按名称/描述/`data-tool` 匹配） |
| 滚动同步 | `page-common.js` 的 `bindScrollHide()` 给 `.site-nav` 与 `#searchPanel` 同时切 `is-scroll-hidden`，见 `公共骨架-README.md` §5 |

## 3. 11 个工具清单

| # | 文件 | 面板 id | 依赖库 | 控件 id | 动作 / 提示 |
|---|---|---|---|---|---|
| 01 | `tools-json.js` | `panel-json` | 无 | `jsonInput` / `jsonOutput` | `data-json-action` = `format` / `minify` / `copy` / `clear`；`data-json-message` |
| 02 | `tools-base64.js` | `panel-base64` | 无 | `base64Input` / `base64Output` | `data-base64-action` = `encode` / `decode` / `copy` / `clear`；`data-base64-message` |
| 03 | `tools-jwt.js` | `panel-jwt` | 无（自行 Base64URL 解码） | `jwtInput` / `jwtHeader` / `jwtPayload` | 无按钮，**输入即解析**；`data-jwt-message` |
| 04 | `tools-markdown.js` | `panel-markdown` | **marked 12.0.2 + DOMPurify 3.1.6** | `markdownInput` / `markdownPreview` | 无按钮，输入即预览；无 message |
| 05 | `tools-qr.js` | `panel-qr` | **qrcodejs (davidshimjs)** | `qrInput` / `qrCanvasHolder` | `data-qr-action` = `download` / `clear`；`data-qr-message` |
| 06 | `tools-image.js` | `panel-image` | 无（Canvas API） | `imageDrop` / `imageFile` / `imageFormat` / `imageQuality` / `imageQualityValue` / `imageSourceStage` / `imageSourceMeta` / `imageResultStage` / `imageResultMeta` | `data-image-action` = `download` / `reset`（下载初始 `disabled`）；`data-image-message` |
| 07 | `tools-hash.js` | `panel-hash` | 无（Web Crypto） | `hashAlgorithm` / `hashInput` / `hashOutput` | `data-hash-action` = `copy` / `clear`；`data-hash-message` |
| 08 | `tools-time.js` | `panel-time` | 无 | `timeNow` / `timeNowMeta` / `timeStampInput` / `timeStampResult` / `timeDateInput` / `timeDateResult` | `data-time-action` = `now` / `clear`；`data-time-message` |
| 09 | `tools-diff.js` | `panel-diff` | **diff 5.2.0** | `diffOldInput` / `diffNewInput` / `diffView` | `data-diff-action` = `compare` / `swap` / `clear`；`data-diff-message` |
| 10 | `tools-zip.js` | `panel-zip` | **fflate 0.8.2** | `zipDrop` / `zipFile` / `zipDropHint` / `zipCount` / `zipList` | `data-zip-action` = `run` / `clear`（`run` 初始 `disabled`）；`data-zip-message` |
| 11 | `tools-cron.js` | `panel-cron` | **cronstrue 2.50.0 (i18n)** | `cronInput` / `cronOutput` | `data-cron-action` = `parse` / `clear`；`data-cron-message` |

**脚本引入顺序**（`index.html` 底部，详见 `公共骨架-README.md` §7）：

1. 6 个 CDN 库（在一切项目脚本之前）
2. `tools-common.js`
3. 11 个 `tools-<名>.js`
4. `tools.js`
5. `page-common.js` → `page-tools.js` → `page.js`

另有 body 顶部的 `loader.js`。

> ⚠️ 工具页的引入顺序与博客内页不同：`page-common.js` 在 `tools.js` **之后**（因为 `tools.js` 只在运行时访问 `ToolApp`，不在加载期解引用），而博客内页是 `page-common.js` 在 `page-<x>.js` **之前**。新增文件时按现有文件的位置插入，不要想当然套用另一站的顺序。

**工具统一交互约定**：

- 操作按钮用 `data-<tool>-action="<动作>"`，结果提示用 `data-<tool>-message`
- 提示文案统一走 `ToolKit.setMessage(el, text, "error"|"success")`，颜色语义集中在 `tools-common.js`
- 复制走 `ToolKit.copyText(text, onDone)`：优先 `navigator.clipboard` + `isSecureContext`，否则回退隐藏 textarea + `execCommand("copy")`
- 第三方库缺失必须**降级不报错**（详见 `公共骨架-README.md` §6）

## 4. `tools.css` 区块导航

按 `/* ===== 区块名 ===== */` 注释组织，共 33 个区块。**新增工具时，在「响应式」区块之前插入新的 `/* ===== 新工具 ===== */` 段落。**

区块顺序（大类）：

```
右侧按钮组 → 导航图标按钮 → 搜索面板 → 工具页返回入口
→ 内页首屏 → 内页主体容器 → 通用区块 → 工具分类区块
→ 工具网格 → 工具卡片 → 空结果提示 → 移动端抽屉
→ 侧边栏分组菜单 → 工具面板切换 → 单个工具容器 → 面板标题区
→ 操作按钮组 → 输入/输出字段 → 左右分栏 → 状态提示行
→ Markdown 预览 → 二维码舞台 → 图片拖拽上传 → 图片参数区
→ 质量滑块 → 原图/结果对比 → 哈希计算 → 时间戳转换
→ 文本差异对比 → ZIP → Cron 解析 → 页脚 → 响应式
```

## 5. 工具相关静态资源

```
前端工具/static/img/
├── avatar/                # avatar.png, avatar.webp
└── icons/                 # gallery.svg, github.svg, mail.svg, qq.svg, wechat.svg, douyin.svg, bilibili.svg
```

## 6. 部署相关文件

| 文件 | 行数（快照） | 内容 |
|---|---|---|
| `sitemap.xml` | 10 | 1 个 `<url>`（`https://tools.ykdx.us.ci/`），`lastmod: 2026-12-01`、`changefreq: weekly`、`priority: 1.0` |
| `robots.txt` | 11 | `User-agent: *` / `Allow: /` / `Disallow: /data/` / `Sitemap: https://tools.ykdx.us.ci/sitemap.xml` |

> 工具站是**纯单页应用**（11 个工具在同一页面内用面板切换，无独立 URL），因此 sitemap 只收录首页。**没有 `_headers`**（无敏感头需求）。