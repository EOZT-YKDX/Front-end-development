# 前端开发 · 个人博客

> 改博客前先读 `铁律-README.md`。跨项目共享内容见 `公共骨架-README.md`。

## 1. 页面与数据映射

| HTML | `data-page` | 数据文件 | 渲染模块 |
|---|---|---|---|
| `index.html` | 无（不走 PageApp） | `data/index.json` + `data/site.json` | `static/js/index/main.js` |
| `about.html` | `about` | `data/about.json` | `static/js/pages/page-about.js` |
| `projects.html` | `projects` | `data/projects.json` | `static/js/pages/page-projects.js` |
| `album.html` | `album` | `data/album.json` | `static/js/pages/page-album.js`（+ `album-photos.js`） |
| `contact.html` | `contact` | `data/contact.json` | `static/js/pages/page-contact.js` |
| `sponsor.html` | `sponsor` | `data/sponsor.json` | `static/js/pages/page-sponsor.js` |

**首页是独立实现**（不走 `PageApp` 注册机制），逻辑全在 `static/js/index/main.js`：首屏标题/段落、`site / updates` 更新列表、技术栈跑马灯（`stackBaseDuration = 28` 秒为基准，按列表长度动态算时长）、最新作品网格、页脚时钟。

## 2. 内页 HTML 的固定脚本顺序

见 `公共骨架-README.md` §7。

**首页 `index.html` 是例外**：`main.js` 自己 `fetch` 两份 JSON、自己写 DOM、自己调 `__pageLoaderContentReady()`。因此首页的 id 命名（`heroTitle`、`updatesList`、`stackList`、`workGrid` 等）与内页的 `pageBody` 体系**完全不同**——改首页时不要照着内页去找 `pageBody`。

## 3. `page-common.js` 要点

- `SITE_URL = "./data/site.json"`；`pageUrl = "./data/" + document.body.dataset.page + ".json"`
- `setText()` 用 `textContent` 写入 —— **数据里的尖括号不会被解析成标签**（安全设计，新增渲染务必沿用）
- `renderError()`：`pageBody` 清空后插入 `<p class="page-error">内容加载失败，请刷新重试</p>`
- `startClock()`：`setInterval(tick, 1000)` 更新 `#footerTime`，`pad()` 补零

## 3.1 `nav.js` 要点（含移动端 SYSTEM / NOTICE 提示卡片）

`nav.js` 是四站中唯一带「终端风格提示卡片」的导航模块，逻辑最全。

| 函数 | 作用 |
|---|---|
| `measureOverflow()` / `collapseNav()` / `restoreNav()` | 按真实宽度测量决定是否折叠成汉堡按钮 |
| `buildDrawer()` / `openDrawer()` / `closeDrawer()` | 动态创建抽屉 + 遮罩，打开时 `<html>` 加 `.is-nav-locked` |
| `showToast()` | 点击当前页链接时弹 `.nav-toast`，`toastHold = 3000` |
| `hideToast()` | 清定时器 → 移除 `.active` → **解绑滑动监听** → `toastExitDelay = 320` 后移除节点 |
| `bindToastDismiss()` / `unbindToastDismiss()` | **仅 `innerWidth <= baseBreakpoint(768)`** 时给 `window` 绑 `scroll` + `touchmove`（均 `passive: true`） |
| `dismissToastOnScroll()` | 上述两事件的统一回调，直接 `hideToast()` |
| `bindCurrentPageGuard()` / `normalizePageName()` / `isCurrentPageLink()` | 当前页链接拦截（`aria-current="page"` + 路径归一化） |
| `bindScrollHide()` | 下滑隐藏顶栏（`threshold = 6`，贴顶强制显示） |
| `bindRevealOnScroll(selector)` | `IntersectionObserver` 滚动渐显 |
| `bindSpotlight(selector)` | 桌面端卡片跟随鼠标的径向光斑（`--spot-x` / `--spot-y`） |

**移动端提示卡片的三条硬约束**（对应 `nav.css` 的 768px 断点）：

1. **只在移动端绑定滑动收起**，桌面端仍靠 3 秒定时器。
2. **`SYSTEM / NOTICE` 与三个圆点保持同一行**：`.nav-toast-bar` / `.nav-toast-label` 均 `white-space: nowrap`，断点内 `.nav-toast` 放开 `max-width: calc(100vw - var(--space-32))`。
3. **隐藏态整体上移到屏幕外**（不是原地淡出）：`transform: translateX(-50%) translateY(calc(-100% - 20px - env(safe-area-inset-top)))` + `opacity: var(--opacity-full)`；`.active` 回到 `translateX(-50%) translateY(0)`。

## 4. 各内页渲染模块产出什么 DOM

| 模块 | 注册名 | 构建的 DOM 骨架 |
|---|---|---|
| `page-about.js` | `about` | 每个 section → `.page-block` = `.block-aside`（`.block-label` + `.block-title`）+ `.block-body`；body 内按字段依次追加 `paragraphs`→`.block-text`、`list`→`.block-list`、`outro`、`groups`→`.stack-groups`、`timeline`→`.timeline` |
| `page-projects.js` | `projects` | `article.project-card` = `.project-type` + `.project-name` + `.project-desc` + `.project-meta`（year + `.project-status`）+ `.project-stack` + `.project-more`（有 `link` 渲染 `a`，否则 `.project-more-idle`「敬请期待」） |
| `page-album.js` | `album` | 列表态：`article.album-card`（`role="link"`、`tabIndex=0`、Enter/Space 可进入）+ `.album-cover` + `.album-info`；详情态：先 `renderBack()` 插返回链接，再渲染照片网格 + lightbox |
| `page-contact.js` | `contact` | `li.contact-row`（`id` = 条目 `id`，可作锚点）= `.label.contact-label` + 值 + 复制按钮；`copy:true` 的条目带按钮，复制成功文案改「已复制」并在 1500ms 后复原 |
| `page-sponsor.js` | `sponsor` | `.sponsor-grid`（`.sponsor-card` = 懒加载 `img.sponsor-image` + 标签）+ `.sponsor-notes`（`ul`）+ `.sponsor-wall`（`sponsors.items` **按 date 倒序**渲染成三列对齐表格；空列表渲染 `.sponsor-wall-empty`） |

## 5. 相册模块（唯一有「自动探测」逻辑的地方）

`static/js/pages/album-photos.js`：浏览器无法列目录，改用 **HEAD 请求探测**。

**约定**：

- 目录 `static/img/album/<相册id>/`，封面优先 `cover.*`，照片按 `1.<ext>`、`2.<ext>`… 递增
- `PHOTO_EXTENSIONS = ["svg","png","jpg","jpeg","webp","gif","avif"]`（**注意 svg 排第一、webp 排第五**）
- `PROBE_BATCH = 12`（每批并行探测数）、`MAX_PHOTOS = 999`

**关键函数**：

| 函数 | 作用 |
|---|---|
| `detectPattern(id)` | 先试两位补零（`01.webp`）再试不补零（`1.webp`）；补零位与扩展名**一次探测确定**，之后整册沿用 |
| `probeFile(url)` | 校验 `content-type` 以 `image/` 开头，防止 404 返回 HTML 兜底页被误判为存在 |
| 对外 API | `window.albumPhotos.detectPattern / findCover / scanPhotos` |

**`page-album.js` 要点**：

- 列表态与详情态共用同一 HTML，靠 `?id=` 区分：`album.html?id=ancient-town`
- 返回列表时带 `?focus=<id>`，`scrollToFocusedAlbum()` 通过 `__pageLoaderOnFinish` 排队，用 `behavior:"auto"` 瞬时定位（加载层遮住时完成，用户看不到跳动）
- 全屏查看层（lightbox）**只创建一次并复用**，`buildLightbox()` 延迟构建；关闭时把焦点还给触发照片

**约束**：照片**必须从 1 开始连续编号**（详见 `铁律-README.md` 第 4 条）。

## 6. 数据文件字段速查

| 文件 | 结构 | 字段 |
|---|---|---|
| `data/site.json` | 顶层两键 | `site{nav_title}`、`footer{mark, note, copy, version}` |
| `data/index.json` | **顶层直接展开**（唯一无包裹键的 JSON） | `hero{title, paragraphs[]}`、`updates{title, items[{date,text}]}`、`stack[]`（纯字符串数组）、`work{label, projects[{type,title,desc,link}]}` |
| `data/about.json` | `{about: {label, title, lead, sections[]}}` | section 含 `label`、`title`，按类型带 `paragraphs`、`list{title,items}`、`groups[{name,items}]`、`timeline[{date,title,...}]` |
| `data/projects.json` | `{projects: {items[]}}` | `id / type / title / desc / year / status / stack[] / link` |
| `data/album.json` | `{album: {items[]}}` | `id / title / date / desc`（**`id` 必须与图片文件夹同名**） |
| `data/contact.json` | `{contact: {items[]}}` | `id / label / icon / value / note / copy(boolean)`；`id` 同时作锚点（`contact.html#qq`）。**当前 6 条**：`qq` / `wechat` / `mail` / `github` / `douyin` / `bilibili` |
| `data/sponsor.json` | `{sponsor: {qrcodes[], notes[], sponsors{title,empty,items[]}}}` | `sponsors.items[]` 含 `name / date / message` |

> **关键区别**：`index.json` **直接加在顶层**；其余 6 个 JSON 必须加在**包裹键内部**。

## 7. 部署相关文件（`_headers` 仅博客有）

| 文件 | 行数（快照） | 实际内容 | 改什么 |
|---|---|---|---|
| `sitemap.xml` | 75 | 6 个 `<url>`，**loc 不带 `.html` 后缀**；`album` 条目带 **6 个 `<image:image>`**（每册 `1.webp` 作封面） | 加/删页面时同步增删 `<url>` 并更新 `lastmod`；加相册时补 `<image:image>`（`xmlns:image` 已在根节点声明） |
| `robots.txt` | 14 | `User-agent: *` / `Allow: /` / `Disallow: /data/` / `Disallow: /_headers` / `Sitemap: https://ykdx.us.ci/sitemap.xml` | 数据源不索引（内容由前端渲染）；`_headers` 是配置文件 |
| `_headers` | 59 | Cloudflare Pages 语法，**两空格缩进**；共 **12 个匹配段** | 新增特殊静态文件时补一段 |

**`sitemap.xml` 六条 URL 的完整参数**（改页面时照此维护）：

| loc | lastmod | changefreq | priority | image |
|---|---|---|---|---|
| `/` | 2026-12-01 | `weekly` | 1.0 | 0 |
| `/about` | 2026-12-01 | `monthly` | 0.8 | 0 |
| `/album` | 2026-11-25 | `weekly` | 0.8 | **6** |
| `/projects` | 2026-12-01 | `monthly` | 0.8 | 0 |
| `/contact` | 2026-12-01 | `yearly` | 0.6 | 0 |
| `/sponsor` | 2026-11-13 | `yearly` | 0.5 | 0 |

> `lastmod` 的口径：页面内容（含 `data/*.json`）改了就更新；`album` / `sponsor` 只在相册或赞助名单变动时才改。

> ⚠️ 项目里**没有 `BingSiteAuth.xml`**（原 `_headers` 中指向该文件的规则已删除，见本节末尾说明）。

**`_headers` 十二个匹配段**：

| 匹配 | 主要响应头 |
|---|---|
| `/*`（全局） | `X-Content-Type-Options: nosniff`、`X-Frame-Options: SAMEORIGIN`、`Referrer-Policy: strict-origin-when-cross-origin`、`Permissions-Policy`（禁 geolocation/microphone/camera/payment/usb/accelerometer/gyroscope/magnetometer）、`Strict-Transport-Security: max-age=31536000`、`Content-Security-Policy`（`default-src 'self'`，`img-src 'self' data:`，`object-src 'none'`） |
| `/` | `Content-Type: text/html; charset=utf-8` + `Cache-Control: public, max-age=0, must-revalidate`（HTML 永远回源，改版即时生效） |
| `/*.html` | 同上（首页之外的六个内页） |
| `/sitemap.xml` | `application/xml; charset=utf-8` + `Cache-Control: public, max-age=3600` |
| `/robots.txt` | `text/plain; charset=utf-8` + `Cache-Control: public, max-age=3600` |
| `/data/*` | `application/json; charset=utf-8` + `Cache-Control: no-cache`（数据永远取最新） |
| `/static/css/*` | `text/css; charset=utf-8` + `Cache-Control: public, max-age=3600, must-revalidate` |
| `/static/js/*` | `text/javascript; charset=utf-8` + `Cache-Control: public, max-age=3600, must-revalidate` |
| `/static/img/*` | `Cache-Control: public, max-age=604800`（7 天，仅缓存策略无 Content-Type） |
| `/static/img/*.webp` | `image/webp` + 7 天 |
| `/static/img/*.png` | `image/png` + 7 天 |
| `/static/img/*.svg` | `image/svg+xml` + 7 天 |

> Cloudflare Pages 的匹配是**叠加**的：`/static/img/*.webp` 会同时命中 `/static/img/*` 与扩展名段，后者补充精确 `Content-Type`，因此图片段被拆成 4 条。

> ⚠️ **CSP 目前是 `script-src 'self'`，没有放行任何 CDN**。博客本身不引第三方库，所以能跑；**若将来给博客加 CDN 依赖，必须先改 `_headers` 的 CSP**，否则会被浏览器拦截且**只在控制台报错**。
> ⚠️ 已删除原 `/BingSiteAuth.xml` 专用规则（Cloudflare Pages 上该路径不生效，且已被 `/*` 全局规则覆盖）。

- 域名 `https://ykdx.us.ci/` **出现在 `sitemap.xml` 与 `robots.txt` 两处**，换域名要同时改
- `sitemap.xml` 中 `album` 条目缩进比其他条目多一格，属已知格式瑕疵，不影响解析（见 `参考-README.md` 已知问题）

## 8. 博客相关静态资源

```
个人博客/static/img/
├── album/                 # 相册图片，一个子目录 = 一个相册（目录名 = data/album.json 的 id）
│   ├── ancient-town/      # 1.webp … 9.webp（9 张）
│   ├── campus-scenery/    # 1.webp … 6.webp（6 张）
│   ├── east-lake/         # 1.webp, 2.webp（2 张）
│   ├── eggy/              # 1.webp … 20.webp（20 张）
│   ├── food/              # 1.webp … 6.webp（6 张）
│   └── night-market/      # 1.webp … 6.webp（6 张）
│                          # 合计 49 张，全部 .webp，无 cover.*，与 data/album.json 的 6 个 id 一一对应
├── avatar/                # avatar.png, avatar.webp
├── icons/                 # gallery.svg, github.svg, mail.svg, qq.svg, wechat.svg, douyin.svg, bilibili.svg
└── sponsor/               # Alipay.webp, WeChat.webp（对应 data/sponsor.json 的 qrcodes）
```

**关键点**：

- **相册实际没有 `cover.*`**：6 个相册都只有编号图。`findCover()` 是**三级降级**：先探测 `cover.*` → 没有则取第一张照片 `1.webp` 作为封面 → 连第一张都没有才返回空串，交给 `gallery.svg` 占位。想给相册单独设置封面，往该目录放 `cover.webp` 即可，**无需改代码**。
- **相册照片必须从 `1` 开始连续编号**（见 `铁律-README.md` 第 4 条）。

**页脚社交图标（6 页 × 6 个，顺序固定）**：

| 顺序 | 图标 | 链接（博客页内写法） | 类型 |
|---|---|---|---|
| 1 | `github.svg` | `https://github.com/EOZT-YKDX` | 外链 `target="_blank" rel="noopener"` |
| 2 | `wechat.svg` | `./contact.html#wechat` | 站内锚点 |
| 3 | `qq.svg` | `./contact.html#qq` | 站内锚点 |
| 4 | `mail.svg` | `./contact.html#mail` | 站内锚点 |
| 5 | `douyin.svg` | `https://v.douyin.com/YUWWQsardbY/` | 外链 `target="_blank" rel="noopener"` |
| 6 | `bilibili.svg` | `https://space.bilibili.com/2020797745` | 外链 `target="_blank" rel="noopener"` |

> **博客用相对路径 `./contact.html#<id>`，三个子站用绝对地址 `https://ykdx.us.ci/contact#<id>`**（子站独立部署、没有 `contact.html`）。完整对照见 `参考-README.md` §2。