# 前端开发 · 公共骨架（四站共用）

> 覆盖设计 Token、公共五文件差异、loader、注册机制、导航、CDN、脚本顺序。
> **改这些文件前先读 `铁律-README.md`。**
>
> 涉及站点：个人博客 / 前端游戏 / 前端工具 / 性格测试（下称「四站」）。
> **登录界面与特效不接入本骨架**，它们各有独立样式。

## 1. 设计 Token（全部在 `init.css` 的 `:root`）

> **修改影响面：扩散** —— 改 Token 需同步 **4 份** `init.css`（博客多 1 行 `--color-scrim-deep`，性格测试的 `--page-max-width` 不同）。

Token 按 **11 组**组织：

```css
/* 颜色 */
--color-canvas: #0a0a0b;        /* 页面底色 */
--color-surface: #121214;       /* 卡片底色 */
--color-surface-lift: #17171a;  /* 悬浮态底色 */
--color-hairline: rgba(255,255,255,0.09);
--color-hairline-strong: rgba(255,255,255,0.18);
--color-text: #f1f1f2;
--color-text-soft: #cfcfd3;
--color-text-muted: #a3a3a8;
--color-text-dim: #6b6b71;
--color-signal: #edff66;        /* 强调色（荧光黄绿） */
--color-signal-deep: #dfef52;
--color-status: #ff8a3d;        /* 状态橙 */
--color-scrim: rgba(0,0,0,0.55);
--color-scrim-light: rgba(0,0,0,0.35);
--color-scrim-deep: rgba(0,0,0,0.92);  /* ⚠️ 仅博客 init.css 有 */

/* 字体 */
--font-sans / --font-mono

/* 字号与行高（10 个） */
--text-caption: 11px; --tracking-caption: 0.12em;
--text-window: 12px; --text-row: 13px;
--text-body: 15px; --text-lead: 17px; --leading-lead: 1.9;
--text-hero: clamp(56px, 7vw, 108px);
--tracking-title: -0.03em; --leading-title: 1.05;

/* 间距（仅 11 级） */
--space-4 / 6 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 56 / 72

/* 布局 */
--page-max-width: 1350px;       /* ⚠️ 性格测试为 1600px，其余三站 1350px */
--page-padding: clamp(20px, 5vw, 72px);
--nav-height: 68px;             /* ⚠️ JS 也会读这个值做滚动定位 */
--nav-padding / --nav-links-min-width / --nav-title-max-width
--drawer-width: 42%; --drawer-min-width: 232px
--radius-sm: 8px; --radius-md: 12px; --radius-pill: 999px;
--hairline: 1px;

/* 探索按钮（固定尺寸） */
--explore-height: 40px; --explore-min-width: 120px; --explore-icon: 18px;

/* 动效 */
--duration: 0.24s; --duration-slow: 0.5s; --duration-drawer: 0.3s;
--duration-hint: 2s; --duration-spin: 0.9s; --duration-pulse: 1.6s; --duration-instant: 0.01s;
--ease: cubic-bezier(0.4, 0, 0.2, 1); --ease-pulse: ease-in-out;

/* 透明度 */
--opacity-hidden: 0; --opacity-soft: 0.35; --opacity-visible: 0.9; --opacity-full: 1;

/* 字距 */
--tracking-loader: 0.16em;

/* 首屏三件（仅列表页首屏 + 博客首页） */
--hero-padding-y: clamp(64px, 10vh, 120px);
--hero-gap: clamp(56px, 6vw, 112px);
--hero-copy-width: clamp(300px, 24vw, 340px);
```

**硬约束**：

1. 间距没有 `--space-28` / `--space-48`，只有 11 级。缺就写死像素，**不要自造 Token 名**。
2. **只有两处 JS 读 Token**：
   - `scrollToView()` 读 `--nav-height`
   - `closeToolPanel()` / `closeGamePanel()` 读 `--space-24`（`cardGap`）
   - 改这两个值会连带改变滚动行为。
3. `--hero-*` 只在列表页首屏与博客首页生效；`--tracking-loader` 只被 `loader.css` 用。

## 2. 公共五文件差异矩阵

> 用文件哈希逐一比对后的结论。**改之前先看这张表。**

### 2.1 逐文件对照

| 文件 | 博客 | 游戏 | 工具 | 性格测试 | 版本数 | 实际行数（博客 / 游戏 / 工具 / 性格测试） |
|---|---|---|---|---|---|---|
| `js/common/loader.js` | A | A | A | A | **1 种**（四站字节完全相同） | 165 / 165 / 165 / 165 |
| `css/common/loader.css` | B | B | B | B | **1 种**（四站字节完全相同） | 753 / 753 / 753 / 753 |
| `css/common/init.css` | C | D | D | E | **3 种** | 179 / 178 / 178 / 178 |
| `css/common/nav.css` | F | G | G | G | **2 种** | 571 / 523 / 523 / 523 |
| `css/common/base.css` | H | I | I | J | **3 种** | 466 / 419 / 419 / 372 |

> 行数为 `Get-Content` 逐行计数口径；MD5 前 8 位：`loader.js` 四站同为 `35F27D3E`，`loader.css` 四站同为 `D9C2EF1C`，可直接整文件复制；`init.css` 博客 `D3BFF6E6` / 游戏·工具 `5B342214` / 性格测试 `D74373C6`；`nav.css` 博客 `727F2CAF` / 其余三站 `EAA59D8E`；`base.css` 博客 `7554F931` / 游戏·工具 `A5F7DC54` / 性格测试 `383438A2`。

### 2.2 各版本的实际差异

| 文件 | 版本 | 差异内容 |
|---|---|---|
| `init.css` | C（博客） | 比 D 多 1 行 `--color-scrim-deep: rgba(0,0,0,0.92)`；`--page-max-width: 1350px` |
| `init.css` | D（游戏 / 工具） | 无 `--color-scrim-deep`；`--page-max-width: 1350px` |
| `init.css` | E（性格测试） | 无 `--color-scrim-deep`；**`--page-max-width: 1600px`**（正文更宽，容纳多维雷达图：Cati 8 / MBTI 4 / 情感人设 12） |
| `nav.css` | F（博客） | 抽屉条目用 `.mobile-nav-list` + 发丝线视觉语言；`.nav-toast` 有完整终端提示卡片样式（移动端上滑移出） |
| `nav.css` | G（游戏 / 工具 / 性格测试） | 抽屉条目样式更紧凑。`.nav-toast` **样式定义仍在**（11 处，子类 `-bar` / `-dots` / `-label` / `-body` / `-prompt` / `-text` 齐全），但**定位是右上角、`transform: translateX(100%)` 从右侧滑入**，且**没有任何 JS 会创建这个节点**——属继承来的未启用样式。 |
| `base.css` | H（博客） | 作品网格 + 页脚（**含 `.footer-links` / `.footer-links-grid` / `.footer-link` 站内导航链接组**，L204–L252）+ 响应式 + 聚光灯卡片。**466 行** |
| `base.css` | I（游戏 / 工具） | 作品网格 + 页脚（**无 `.footer-links` 链接组**）+ 响应式 + 聚光灯卡片。**419 行** |
| `base.css` | J（性格测试） | 作品网格 + 页脚 + 响应式，**没有聚光灯卡片段**（`spotlight` 出现 0 次）。**372 行** |

> `base.css` / `nav.css` / `init.css` 的行数差是**可精确对账**的（以游戏/工具版为基准）：
> - 博客 466 = 419 **+ 47 行**，全部是插入，共 3 段：L75 单行 `margin-bottom: var(--space-24)`；L204–L213 的 10 行（`.footer-links` / `.footer-links-label,`）；L217–L252 的 36 行（`.footer-links-grid` / `.footer-link` / `:hover` / `[aria-current="page"]`）。三段合起来即 `.footer-links` 链接组，区间写作 L204–L252。
> - 另有 **2 处同行替换**（不影响行数）：L73 注释由「`/* 边距 */`」改为「`/* 边距：下方预留与详情入口的最小间距 */`」；L94/L95 的 `.project-more` 的 `margin-top` 由 `var(--space-24)` 改为 `auto`。这两处是**改内容不改行数**，不能计入加减法。
> - 性格测试 372 = 419 **− 47 行**，是**整段删除**「聚光灯卡片」（L366–L412，含段内自带的 `prefers-reduced-motion` 块）；前 365 行与后 7 行（L413–L419 → L366–L372）与游戏版逐行相同。
> - `nav.css`：博客 571 = 游戏/工具/性格测试 523 **+ 48 行**。差异集中在 `.nav-toast` 段（博客改为**顶部居中悬浮**：`top: calc(20px + env(safe-area-inset-top))` + `left: 50%` + `z-index: 9999`，而 G 版是**右上角贴边**：`top: var(--nav-height)` + `right: 0` + `z-index: 120`），以及移动端断点内为 toast 追加的 `max-width` / 隐藏态上移 / `nowrap` 等 29 行（L542–L570）。
> - `init.css`：博客 179 = 其余三站 178 **+ 1 行**（`--color-scrim-deep: rgba(0,0,0,0.92)`）；性格测试与游戏/工具**行数相同但内容不同**（`--page-max-width` 由 `1350px` 改为 `1600px`），所以仍是 3 个版本。
> - 校验方法：`Get-FileHash <路径> -Algorithm MD5`。四份 `loader.js` / `loader.css` 哈希一致即可整文件复制；其余三个文件**必须按版本判断**。

**操作含义**：

- 改 Token 数值 → 改 **4 份** `init.css`（博客那份别覆盖丢 `--color-scrim-deep`；性格测试那份别覆盖丢 1600px）。
- 改导航/抽屉样式 → 博客一份、游戏+工具+性格测试共用另一份，共 **2 种版本**。
- 改 `base.css` → **3 种版本**：博客多 `.footer-links` 组、性格测试少「聚光灯卡片」段。**不要把博客的 `base.css` 直接覆盖到其余三站**，会带入 `footer-links` 样式；也不要把性格测试的覆盖回游戏/工具，会丢掉聚光灯效果。
- 改 `loader.js` / `loader.css` 行为 → 四份字节完全一致，可整文件覆盖，风险最低。

**各项目差异化样式**：

| 项目 | 位置 | 行数量级（快照） |
|---|---|---|
| 博客 | `static/css/index/home.css` + `static/css/pages/page-*.css`（6 个） | 74–679 |
| 小游戏 | `static/css/games/games.css`（单文件） | ~1339 |
| 工具 | `static/css/tools/tools.css`（33 个 `/* ===== 区块 ===== */`） | ~2318 |
| 性格测试 | `static/css/test/test.css`（14 个 `/* ===== 区块 ===== */`） | ~1588 |

**性格测试 `test.css` 区块顺序**：

```
顶部右侧返回入口 → 测试页返回入口 → 内页首屏 → 内页主体容器 → 空状态/加载失败
→ 测试卡片 → 开场（文案 + 雷达图骨架）→ 答题阶段 → 结果阶段
→ 结果阶段：内容分析（次要维度折叠面板）→ 结果阶段：占比雷达图（维度随类型动态）
→ 历史阶段 → 响应式
```

## 3. 页面加载层 `loader.js`

> **修改影响面：扩散** —— 四份字节完全相同，改一处必须改四处。
> 必须在 `<body>` 开头、加载层 div 之后**同步**引入。

**工作流**：

```
load 事件完成 (loadDone)
  + 页面脚本调用 window.__pageLoaderContentReady() (contentDone)
  → check()
  → waitFonts()  (上限 4000ms)
  → waitImages() (跳过 loading="lazy" 的图，上限 4000ms)
  → 补足最短展示 400ms
  → doFinish()  解除滚动锁 → 执行排队回调 → 加 .hide 淡出 → 移除节点
```

**对外 API**：

| API | 用途 |
|---|---|
| `window.__pageLoaderContentReady()` | 页面数据渲染完成后调用，声明「内容已就绪」 |
| `window.__pageLoaderFinish()` | 强制放行，跳过所有等待 |
| `window.__pageLoaderOnFinish(cb)` | 登记「加载层淡出后再执行」的回调（**用于滚动定位**，此时滚动锁已解除） |

**常量**：`MIN_SHOW = 400`、`ITEM_WAIT = 4000`、`FALLBACK_WAIT = 8000`（总兜底，超时强制放行）。

## 4. 页面注册机制（四站同构）

> **修改影响面：扩散** —— 四站共用一个骨架，但命名空间不同（见 `总览-README.md`）。

```
page-common.js / game-common.js / test-common.js
        →  定义 window.PageApp / GameApp / ToolApp / TestApp
        ↓ App.register(name, renderer)     （各 page-*.js 自行登记）
page.js                            →  fetch 两份 JSON → App.render(site, data)
        ↓ 按 document.body.dataset.page 选出对应 renderer
renderer(data[page])               →  真正构建 DOM
        ↓ 渲染完成
window.__pageLoaderContentReady()  →  放行加载层
```

**`App` 对外成员（四者不完全一致）**：

| 成员 | 博客 `PageApp` | 游戏 `GameApp` | 工具 `ToolApp` | 性格测试 `TestApp` |
|---|---|---|---|---|
| `siteUrl` / `pageUrl` / `page` | ✅ | ✅ | ✅ | ✅ |
| `setText(el, str)` | ✅ | ✅ | ✅ | ✅ |
| `create(tag, cls, text)` | ✅ | ✅ | ✅ | ✅ |
| `renderHead(section)` | ✅ | ✅ | ✅ | ✅ |
| `renderFooter(footer)` | ✅ | ✅ | ✅ | ✅ |
| `renderError()` | 往 `pageBody` 插 `.page-error` | 清空 `#gameGrid` + 点亮 `#gameEmpty` | 同游戏（`#toolGrid` / `#toolEmpty`） | 隐藏 `#testIntro` + 点亮 `#testEmpty` |
| `register` / `render` | ✅ | ✅ | ✅ | ✅ |
| `pageBody` | ✅（导出） | ❌ | ❌ | ❌ |
| `pageLabel` / `pageTitle` / `pageLead` | ✅（导出） | ❌（模块内私有） | ❌ | ❌ |
| `startClock()` | 私有；**两处**：`pages/page-common.js`（内页）+ `index/main.js`（首页） | 私有，`games.js` 自调用 | 私有，`tools.js` 自调用 | 私有，`test.js` 自调用（`startClock` 在 `test.js` 内） |
| 额外自定义属性 | — | `gameCategories`（抽屉复用） | `toolCategories`（抽屉复用） | `testData`（`page-test.js` 挂数据供 `test.js` 读取） |

> ⚠️ **`startClock()` 四站都有但都没导出**，是各模块内部自调用；博客因为是「首页 + 内页」两套入口，所以 `startClock()` 有 **2 份**（逻辑相同但互相独立）。**改时钟格式要分别改 5 处**。

**`render(site, data)` 的三段式校验**（四站一致，缺一即走 `renderError()`）：

1. `renderers[page]` 不存在（渲染模块没引入）→ 失败
2. `data[page]` 不存在（JSON 顶层键名写错）→ 失败
3. 否则 `renderer(data[page])`

**新增页面/工具/游戏的固定套路**：

1. 建数据：`data/<name>.json`，顶层键名 = 页面名
2. 建渲染模块：`page-<name>.js`，内部 `App.register("<name>", function(data){...})`
3. 在 HTML 里按各自站的顺序引入（见 §7）
4. 内页 HTML 的 `<body data-page="<name>">` 必须与键名一致

**完整加载时序**（排查「白屏/空列表」先看这里）：

```
HTML 解析 → loader.js 立即加 is-loading（锁滚动）
        → page-common.js 读取 body.dataset.page，拼出 pageUrl
        → page-<x>.js 执行 App.register("x", ...)
        → page.js: Promise.all(fetch(site.json), fetch(page.json), {cache:"no-store"})
              ├─ 成功 → App.render(site, data) → renderer(data[page]) 构建 DOM
              └─ 失败 → App.renderError()（控制台 console.error）
        → finally: window.__gamePageReady / __toolPageReady / __testPageReady（先绑交互）
                   window.__pageLoaderContentReady()（后放行加载层）
```

**顺序的意义**：交互绑定必须在加载层放行**之前**完成，否则用户可能在交互未绑定的瞬间点到卡片。游戏页、工具页、性格测试页都把 `__xxxPageReady` 放在 `__pageLoaderContentReady` 之前，**新增页面时要保持这个顺序**。

**性格测试的额外一步**：`page-test.js` 在 `App.register("test", ...)` 里只做两件事——`App.renderHead(test)` 与 `App.testData = test`，**不构建任何 DOM**。真正的答题 UI 由 `test.js` 在 `__testPageReady` 之后接管。因此性格测试的「渲染」与「交互」边界比其他三站更彻底。

## 5. 导航栏与移动端抽屉

| 项目 | 抽屉/搜索逻辑所在 |
|---|---|
| 博客 | `static/js/common/nav.js`（独立文件，逻辑最全；含 toast 提示卡片） |
| 小游戏 | `static/js/games/games.js` |
| 工具 | `static/js/tools/tools.js` |
| 性格测试 | 无抽屉与搜索（单页四视图切换，无导航链接需要折叠） |

**博客 `nav.js` 关键函数**：

| 函数 | 说明 |
|---|---|
| `measureOverflow()` | 累加所有 `<a>` 的 `offsetWidth` + `columnGap`，超容器宽度即判定溢出 |
| `collapseNav()` | 溢出时把 `.nav-right-content` 替换为汉堡按钮（三根 `.nav-menu-btn-bar`） |
| `restoreNav()` | 恢复原始链接 HTML（`originalContent` 缓存） |
| `buildDrawer()` / `openDrawer()` / `closeDrawer()` | 动态创建 `.mobile-nav-drawer` + `.mobile-nav-overlay`，打开时给 `<html>` 加 `.is-nav-locked` 锁滚动 |
| `showToast()` / `hideToast()` | 点击当前页链接时弹 `.nav-toast`，`toastHold = 3000ms` |
| `bindToastDismiss()` / `unbindToastDismiss()` | **仅移动端**（`innerWidth <= baseBreakpoint`）监听 `scroll` + `touchmove`，用户一滑动页面就立刻 `hideToast()` |
| `dismissToastOnScroll()` | 上述两个事件的统一回调，直接调 `hideToast()` |
| `bindCurrentPageGuard()` | 给导航/抽屉/页脚链接绑定「当前页拦截」，用 `aria-current="page"` + 路径归一化 `normalizePageName()` 判断 |
| `getCurrentPageLabel()` | 取当前页中文名（优先 `aria-current`，退化到 `document.title` 分割） |
| `bindSpotlight(selector)` | 桌面端给卡片绑「跟随鼠标的径向光斑」（`--spot-x` / `--spot-y`） |
| `bindRevealOnScroll(selector)` | `IntersectionObserver` 滚动渐显，播完清内联样式避免压住 `:hover` 位移 |

**移动端 toast 的三条约束**（2026-12 改动，按截图批注落地）：

1. **只在移动端（`<= 768px`）绑定滑动收起**，桌面端仍靠 3 秒定时器自然消失。
2. **SYSTEM / NOTICE 标题条与三个圆点保持同一行**：`.nav-toast-bar` 与 `.nav-toast-label` 均 `white-space: nowrap`，并在 768px 断点内放开 `max-width: calc(100vw - var(--space-32))`。
3. **隐藏态是整体上移到屏幕外，而非原地淡出**：768px 断点内 `.nav-toast` 的隐藏态为
   `transform: translateX(-50%) translateY(calc(-100% - 20px - env(safe-area-inset-top)))`，`opacity: var(--opacity-full)`；
   `.nav-toast.active` 为 `translateX(-50%) translateY(0)`。`toastExitDelay = 320` 后移除节点（与 `--duration-drawer` 对齐）。

**断点常量**：`baseBreakpoint = 768`；溢出判定是**真实测量**而非纯媒体查询，因此窄屏但链接少时不会折叠。

**下滑隐藏顶栏（四站共有）**：滚动时顶栏隐退/出现，逻辑在各站的 `bindScrollHide()`：

| 项目 | 实现位置 | 同步对象 |
|---|---|---|
| 博客 | `static/js/common/nav.js` | 仅 `.site-nav` |
| 小游戏 | `static/js/common/game-common.js` | `.site-nav` + `#searchPanel` |
| 工具 | `static/js/common/page-common.js` | `.site-nav` + `#searchPanel` |
| 性格测试 | `static/js/common/test-common.js` | 仅 `.site-nav` |

**判定逻辑（四份一致，写法略有差异）**：`threshold = 6`；`scrollY <= nav.offsetHeight * 2` 时**强制显示**（贴近页顶）；`delta > 6` 隐藏、`delta < -6` 显示；用 `requestAnimationFrame` + `ticking` 标志节流，`addEventListener("scroll", …, { passive: true })`。

> 差异点：博客 `nav.js` 直接 `nav.classList.add/remove("is-scroll-hidden")`；游戏/工具/性格测试用统一的 `setScrollHidden(hidden)` 辅助函数（游戏与工具版在该函数里同时 toggle `#searchPanel`，性格测试版只 toggle `.site-nav`）。**判定条件、阈值、节流方式完全相同，但源码不字节相同**，跨站覆盖时仍要人工比对。

**CSS 两处配合**：

- `.site-nav.is-scroll-hidden`（`nav.css`，四站一致）→ `transform: translateY(-100%)`
- `.game-search-panel.is-scroll-hidden` / `.tool-search-panel.is-scroll-hidden`（`games.css` / `tools.css`）→ `transform: translateY(-100%) + opacity: 0 + pointer-events: none`；**规则写在 `.active` 之后**，因此展开状态下滑也会被收起，上滑回来仍保持展开态

## 6. 第三方依赖清单（全部走 CDN）

项目**没有任何本地第三方文件**，全部依赖 jsDelivr。断网或 CDN 被墙时，相关功能必须能降级（不能白屏）。

| 依赖 | 版本 | 引入位置 | 用在哪 | 缺失时的表现 |
|---|---|---|---|---|
| Matter.js | 0.20.0 | `games/mambo/index.html`（`<head>`） | 合成曼波物理引擎（`globalThis.Matter`） | 该游戏不可玩 |
| Three.js | 0.160.0 | `games/endless-run/index.html` **importmap** | 无尽跑酷 3D 渲染 | 该游戏不可玩 |
| marked | 12.0.2 | `前端工具/index.html`（底部） | Markdown 解析 | 工具 04 显示「解析库未加载」 |
| DOMPurify | 3.1.6 | 同上 | Markdown 预览净化 | 同上 |
| qrcodejs | gh/davidshimjs | 同上 | 二维码生成 | 工具 05 不可用 |
| diff | 5.2.0 | 同上 | 文本差异对比 | 工具 09 不可用 |
| fflate | 0.8.2 | 同上 | ZIP 压缩/解压 | 工具 10 不可用 |
| cronstrue | 2.50.0 (i18n) | 同上 | Cron 表达式转中文 | 工具 11 显示「解析库未加载」 |

**三类引入方式不要混用**：

| 场景 | 引入方式 | 例子 |
|---|---|---|
| 工具页 | 普通 `<script src>` 全局变量 | `marked` / `DOMPurify` / `diff` / `fflate` / `cronstrue` / `QRCode` |
| 无尽跑酷 | `<script type="importmap">` 映射 `"three"` → CDN，入口用 `<script type="module" src>` | `renderer.js` 里 `import * as THREE from 'three'` |
| 合成曼波 | 普通 `<script src>`，脚本内解构 `globalThis.Matter`（**不是 import**） | `physics.js` |

**降级写法（新增依赖时必须照抄）**：

```js
if (typeof marked === "undefined" || typeof DOMPurify === "undefined") {
    preview.textContent = "解析库未加载，请检查网络后刷新页面。";
    return;
}
```

即：先判 `typeof xxx === "undefined"` → 写提示文案 → `return`，**绝不抛异常**，否则整个 `bindAll()` 链路后面的工具都会绑定失败。

## 7. 脚本加载顺序（四站对照，最容易错的地方）

> **违反 = 白屏**。四站顺序都不同，**不要套用另一站**。

| 项目 | 顺序（从上到下） | 关键约束 |
|---|---|---|
| **博客内页** | `loader.js` → `nav.js` → `page-common.js` → `page-<名>.js` → `page.js` | `page-common` 必须在 `page-<名>` 之前 |
| **博客相册页** | `loader.js` → `nav.js` → `page-common.js` → **`album-photos.js`** → `page-album.js` → `page.js` | `album-photos.js` 是相册页唯一额外依赖 |
| **博客首页** | `loader.js` → `nav.js` → `index/main.js` | 首页**不注册** `PageApp`，只有 3 个脚本 |
| **小游戏** | `loader.js`（body 顶部）→ 底部：`game-common.js` → `page-games.js` → `games.js` → `page.js` | **`games.js` 在 `page.js` 之前**（与博客相反） |
| **工具** | 6 个 CDN 库 → `tools-common.js` → 11 个 `tools-<名>.js` → `tools.js` → `page-common.js` → `page-tools.js` → `page.js` | **`page-common.js` 在 `tools.js` 之后**（与博客相反） |
| **性格测试** | `loader.js`（body 顶部）→ 底部：`test-common.js` → `test.js` → `page-test.js` → `page.js` | `test-common.js` 最先（`test.js` 与 `page-test.js` 都在加载期取 `window.TestApp`）；**`page-test.js` 必须在 `page.js` 之前** |

**共同规律**：数据渲染模块（`page-<名>.js`）必须在 `page.js` 之前（它要先 `register`），**`page.js` 永远最后一个**。

**为什么顺序不同**（理解后可避免误改）：

- `games.js` / `tools.js` 只在**运行时**访问 `GameApp` / `ToolApp`，不在加载期解引用，因此 `page-common.js` 可以放在它们之后。
- 博客内页与性格测试的 `page-<名>.js` 在加载期就调用 `App.register`，所以必须等公共 JS 先定义。
- 性格测试的 `test.js` 在加载期就写 `const App = window.TestApp; if (!App) return;`，因此 **`test-common.js` 必须排在 `test.js` 之前**，否则整个答题逻辑静默失效（无报错）。

## 8. 特效目录（不接入骨架）

`特效/` 是 4 个完全独立的单文件 HTML，**不引用任何公共 CSS/JS、不读 JSON、无 CDN**：

| 文件 | `<title>` | 行数（快照） | 技术要点 |
|---|---|---|---|
| `圣诞树.html` | Merry Christmas · 圣诞树 | 297 | Canvas 粒子树（左蓝白 / 右粉白调色板）、雪花、地面碎光、树顶月牙与光球 |
| `心型曲线.html` | 满屏爱心弹窗 - 完美修复版 | 164 | 爱心曲线批量弹窗，逐条文案递进（末条为「我喜欢你」） |
| `星空圣诞树.html` | 星空圣诞树 | 691 | 星空 + 圣诞树双层 Canvas，锥形层叠绘制 |
| `星轨.html` | 星轨 → 圣诞树 🎄 | 316 | 粒子类 + `phase` 状态机（`starTrail` → 圣诞树），拖尾渐变 |

> 改动约定：三个 Canvas 特效（`圣诞树` / `星空圣诞树` / `星轨`）内部用 `// ===== 配置 =====` 或 `// ===== 段落 =====` 分段，调参只需改「配置」段；`心型曲线.html` 是**异步流程式**脚本（`await` + `setTimeout` 分阶段：爱心绽放 → 停留 1.5s → 逐条弹窗），调参改文件顶部的 `POPUP_W / POPUP_H` 与缩放计算段。四个文件互不引用，改动天然隔离。**不要给它们接入 loader 或公共样式**，会破坏「双击即看」的自包含特性。