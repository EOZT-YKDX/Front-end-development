# 前端开发 · 参考（文件清单 / 静态资源 / 已知问题 / 运行方式）

> 本文件覆盖跨项目的参考数据。功能细节见各功能 README。

## 1. 文件清单与行数

### 1.1 总量速览

统计范围：`*.js / *.css / *.html / *.json / *.py / *.xml`（不含 README、`.txt`、`.yml`、`.sql`、`.md` 与图片）。

| 子项目 | 文件数 | 总行数 | 改动影响面提示 |
|---|---|---|---|
| 个人博客 | 56 | 11526 | 页面最多（7 个 HTML），新增归档页 + `admin/`（Sveltia CMS）+ `functions/`（后端） |
| 前端游戏 | 50 | 13102 | 行数最大：5 个游戏各自独立一套 `js/` + `css/` |
| 前端工具 | 26 | 8114 | 集中度最高：`tools.css` + `tools.js` 是主要改动区 |
| 性格测试 | 16 | 10196 | 三题库同页切换：`persona.json` 2506 / `test.js` 1666 / `test.css` 1969 |
| 登录界面 | 19 | 1368 | 原版与 Flask 版是**同一套前端文件的两份拷贝** |
| 特效 | 3 | 777 | 3 个自包含单文件，互不引用 |
| **合计** | **170** | **45083** | — |

> ⚠️ 上表行数是**快照**，随代码变动会漂移。判断改动影响面请看「改动影响面提示」列，而不是具体行数。
> 统计口径：PowerShell `[System.IO.File]::ReadAllLines($f).Count`（含空行与注释，正确处理 CRLF / CR / LF 三种换行）。

### 1.2 个人博客（56 文件 / 11526 行）

> 站点内容位于**仓库根**（Cloudflare Pages 的站点根即仓库根，页面、`data/`、`static/`、`admin/` 均平铺在根目录）；`functions/`、`migrations/` 与页面文件同级；`content/posts/` 存放 Markdown 源文（`.md` 不在行数口径内）。

| 文件 | 行数（快照） |
|---|---|
| `static/css/common/loader.css` | 954 |
| `static/css/index/home.css` | 679 |
| `static/css/common/nav.css` | 571 |
| `static/css/pages/page-archive.css` | 488 |
| `static/css/common/base.css` | 466 |
| `static/css/pages/page-album.css` | 465 |
| `static/css/pages/page-contact.css` | 422 |
| `static/css/pages/page-sponsor.css` | 243 |
| `static/css/pages/page-common.css` | 191 |
| `static/css/pages/page-about.css` | 184 |
| `static/css/common/init.css` | 179 |
| `static/css/common/skeleton.css` | 127 |
| `static/css/pages/page-projects.css` | 74 |
| `static/css/common/reveal.css` | 28 |
| `static/js/pages/page-archive.js` | 521 |
| `static/js/common/nav.js` | 437 |
| `static/js/pages/page-contact.js` | 436 |
| `static/js/pages/page-album.js` | 372 |
| `static/js/index/main.js` | 351 |
| `static/js/common/loader.js` | 165 |
| `static/js/pages/page-common.js` | 130 |
| `static/js/pages/page-about.js` | 129 |
| `static/js/pages/album-photos.js` | 118 |
| `static/js/common/reveal.js` | 95 |
| `static/js/pages/page-sponsor.js` | 94 |
| `static/js/pages/page-projects.js` | 70 |
| `static/js/common/skeleton.js` | 49 |
| `static/js/pages/page.js` | 37 |
| `admin/index.html` | 306 |
| `index.html` | 258 |
| `album.html` | 229 |
| `archive.html` | 228 |
| `about.html` | 225 |
| `projects.html` | 223 |
| `contact.html` | 213 |
| `sponsor.html` | 194 |
| `generate-archive.js` | 183 |
| `admin/comments.css` | 176 |
| `admin/comments.js` | 162 |
| `admin/comments.html` | 35 |
| `data/about.json` | 127 |
| `data/sponsor.json` | 82 |
| `data/index.json` | 74 |
| `data/contact.json` | 57 |
| `data/album.json` | 51 |
| `data/projects.json` | 49 |
| `data/archive.json` | 33 |
| `data/site.json` | 11 |
| `functions/api/comments/index.js` | 174 |
| `functions/api/imgbed/list.js` | 117 |
| `functions/api/admin/comments/index.js` | 38 |
| `functions/api/imgbed/_middleware.js` | 36 |
| `functions/api/admin/comments/[id]/approve.js` | 29 |
| `functions/api/admin/comments/[id]/index.js` | 29 |
| `functions/api/admin/comments/[id]/spam.js` | 29 |
| `sitemap.xml` | 83 |

> 另有 `robots.txt`、`_headers`、`admin/config.yml`（`.yml`）、`migrations/0001_create_comments.sql`（`.sql`）与 `content/posts/*.md`（`.md`）不计入上表（口径只含 `*.js / *.css / *.html / *.json / *.py / *.xml`）。
> ⚠️ 项目里**没有** `BingSiteAuth.xml`（旧的 `_headers` 曾有指向该文件的规则，已删除）。

### 1.3 性格测试（16 文件 / 10196 行）

> 三题库同页切换：`cat.json`（8 维 / 60 题）、`mbti.json`（4 轴 / 40 题）、`persona.json`（12 维 / 71 题）。

| 文件 | 行数（快照） |
|---|---|
| `data/persona.json` | **2506**（12 个维度 + 71 道双选项题） |
| `static/css/test/test.css` | 1969 |
| `static/js/test/test.js` | 1666 |
| `static/css/common/loader.css` | 753 |
| `data/mbti.json` | 661（4 轴 + 40 题 5 点量表） |
| `data/cat.json` | 571（8 维 + 60 道双选项题） |
| `static/css/common/nav.css` | 523 |
| `static/css/common/base.css` | 372 |
| `static/js/test/page-test.js` | 271 |
| `index.html` | 270 |
| `static/js/common/test-common.js` | 224 |
| `static/css/common/init.css` | 178 |
| `static/js/common/loader.js` | 165 |
| `static/js/test/page.js` | 45 |
| `data/site.json` | 12 |
| `sitemap.xml` | 10 |

> 另有 `robots.txt`（11 行）不计入上表（口径只含 `*.js / *.css / *.html / *.json / *.py / *.xml`）。**性格测试没有 `_headers`**。

### 1.4 前端游戏 / 工具 的 `index.html` id 索引

两站骨架 id **完全同名**（仅 class 前缀 `game-` / `tool-` 不同），可直接对照：

| id | 作用 |
|---|---|
| `pageLoader` | 全屏加载层 |
| `nav-title` | 导航标题（`site.nav_title`） |
| `searchButton` / `menuButton` | 搜索按钮 / 抽屉菜单按钮 |
| `searchPanel` / `searchInput` | 搜索面板 / 搜索框 |
| `pageHero` | 内页首屏（进面板时 `hidden = true`） |
| `pageLabel` / `pageTitle` / `pageLead` | 首屏三行文案（`renderHead` 写入） |
| `gameListView` / `toolListView` | 列表视图（进面板时加 `.is-hidden`） |
| `gameGrid` / `toolGrid` | 卡片容器（`page-*.js` 渲染目标） |
| `gameEmpty` / `toolEmpty` | 空结果提示（`.active` 控制显隐） |
| `gamePanelView` / `toolPanelView` | 面板视图（进面板时加 `.is-open`） |
| `panel-<id>` | 每个游戏/工具的面板，`hidden` 属性控制显隐 |
| `footerMark` / `footerNote` / `footerCopy` / `footerVersion` | 页脚四项（`renderFooter` 写入） |
| `footerTime` | 页脚时钟 |

**性格测试的 id 体系与上面两站不同**（无搜索、无抽屉）：

| id | 作用 |
|---|---|
| `pageLoader` | 全屏加载层（与其余三站同名同款） |
| `nav-title` | 导航标题 |
| `testIntro` | 开场视图（默认可见） |
| `testQuiz` | 答题视图 |
| `testResult` | 结果视图 |
| `testHistory` | 历史记录视图 |
| `testEmpty` | 加载失败提示（`.active` 控制） |
| `footerMark` / `footerNote` / `footerCopy` / `footerVersion` / `footerTime` | 页脚五项 |

**页脚 DOM 的站间不对称**：

| 项目 | 页脚默认文案位置 | `renderFooter` 行为 |
|---|---|---|
| 游戏页 / 工具页 / 性格测试页 | `index.html` **写死**默认文案（`YKDX Blog` / `技术·学习·生活 \| 点滴札记` / `© 2026 夜の星` / `v3.0.0 CC BY-NC-SA 4.0`） | `setText()` 逐字段覆盖（`site.json` 缺某字段时保留 HTML 默认值） |
| 博客内页 | 这些 `<p>` 是**空的** | 完全靠 `renderFooter()` 填充 |

四站 `site.json` 的 `footer` 字段内容目前完全一致，只有 `site.nav_title` 不同：

| 项目 | `nav_title` |
|---|---|
| 博客 | 「期待下一站与你相遇」 |
| 游戏 | 「放空大脑，来一局小游戏」 |
| 工具 | 「万物皆可解析，万物皆有逻辑」 |
| 性格测试 | 「你是谁，由你的选择定义」 |

### 1.5 其它文件的行数快照

**前端工具（26 文件 / 8114 行）**

| 文件 | 行数（快照） |
|---|---|
| `index.html` | 767 |
| `static/css/tools/tools.css` | 2318 |
| `static/css/common/loader.css` / `nav.css` / `base.css` / `init.css` | 753 / 523 / 419 / 178 |
| `static/js/tools/tools.js` | 454 |
| `static/js/tools/tools-zip.js` | 471（最大工具） |
| `static/js/tools/tools-image.js` | 385 |
| `static/js/tools/tools-diff.js` | 202 |
| `static/js/tools/tools-time.js` | 176 |
| `static/js/tools/tools-hash.js` | 130 |
| `static/js/tools/tools-qr.js` | 115 |
| `static/js/tools/tools-common.js` | 103 |
| `static/js/tools/tools-cron.js` | 102 |
| `static/js/tools/page-tools.js` | 100 |
| `static/js/tools/tools-base64.js` | 98 |
| `static/js/tools/tools-jwt.js` | 80 |
| `static/js/tools/tools-json.js` | 70 |
| `static/js/tools/tools-markdown.js` | 48 |
| `static/js/tools/page.js` | 40 |
| `static/js/common/page-common.js` | 241 |
| `static/js/common/loader.js` | 165 |
| `data/tools.json` | 154 |
| `data/site.json` | 12 |
| `sitemap.xml` | 10 |

> 另有 `robots.txt`（11 行）不计入上表（口径只含 `*.js / *.css / *.html / *.json / *.py / *.xml`）。**工具没有 `_headers`**。

**前端游戏（50 文件 / 13102 行）**

| 文件 | 行数（快照） |
|---|---|
| `index.html` | 493 |
| `static/css/games/games.css` | 1450 |
| `static/js/games/games.js` | 869 |
| `static/js/games/page-games.js` | 99 |
| `static/js/games/page.js` | 40 |
| `static/js/common/game-common.js` | 241 |
| `static/js/common/loader.js` | 165 |
| `static/css/common/loader.css` / `nav.css` / `base.css` / `init.css` | 753 / 523 / 419 / 178 |
| `data/games.json` | 76 |
| `data/site.json` | 12 |
| `sitemap.xml` | 50 |
| **`games/endless-run/` 合计** | **2819（最重）**：`game.js` 870 / `renderer.js` 518 / `style.css` 420 / `main.js` 375 / `config.js` 361 / `input.js` 191 / `index.html` 84 |
| **`games/2048/` 合计** | **1314**：`style.css` 491 / `grid.js` 318 / `input.js` 176 / `main.js` 150 / `renderer.js` 77 / `index.html` 73 / `config.js` 29 |
| **`games/snake/` 合计** | **1404**：`style.css` 423 / `main.js` 427 / `renderer.js` 154 / `game.js` 145 / `input.js` 139 / `index.html` 71 / `config.js` 45 |
| **`games/breakout/` 合计** | **1092**：`main.js` 355 / `style.css` 340 / `renderer.js` 187 / `physics.js` 70 / `input.js` 54 / `config.js` 44 / `index.html` 42 |
| **`games/mambo/` 合计** | **1105**：`style.css` 240 / `game.js` 227 / `main.js` 185 / `renderer.js` 166 / `physics.js` 117 / `config.js` 77 / `index.html` 59 / `input.js` 34 |

> 另有 `robots.txt`（15 行）不计入上表。**前端游戏没有 `_headers`**。五个游戏页各有独立 `index.html`，因此 `sitemap.xml` 收录 **6 条**（首页 + 5 游戏页）。

**登录界面（19 文件 / 1368 行）**：原版与 Flask 版的 `static/` 是同一套前端文件的**两份拷贝**，改一处必须同步另一处。

**特效（3 文件 / 777 行）**

| 文件 | 行数（快照） |
|---|---|
| `星轨.html` | 316 |
| `圣诞树.html` | 297 |
| `心型曲线.html` | 164 |

## 2. 静态资源总览

> 各功能专属资源详见对应功能 README。这里只列跨项目共用的部分。

四站的运行时图片（头像、图标、赞助二维码、相册照片）**已全部外置到图床 `https://fileassets.us.ci/file/...`**，四站共用同一份直链，不再各自维护 `static/img/` 拷贝：

```
图床 https://fileassets.us.ci/file/          # 四站运行时唯一数据源
├── avatar/                 # avatar.png, avatar.webp（网站图标 / OG 配图 / 头像，四站共用）
├── icons/                  # 7 个 SVG，四站共用（gallery.svg + 6 个社交图标）
├── sponsor/                # Alipay.webp, WeChat.webp（仅博客赞助页）
└── album/                  # 相册照片（仅博客相册，一个子目录 = 一个相册）

个人博客/static/img/        # 仅作图床「源文件仓库」，页面已不直接引用
├── avatar/                 # avatar.png, avatar.webp
├── icons/                  # 7 个 SVG（与图床同名同款）
└── sponsor/                # Alipay.webp, WeChat.webp
```

> 三个子站（游戏 / 工具 / 性格测试）**已无 `static/img/` 目录**，图片一律走图床直链；仅博客保留本地 `static/img/` 作为上传图床前的源文件，改图后需重新上传到图床。

**7 个页脚/联系图标的统一规范**（四站一致，新增图标必须遵守）：

| 规范 | 要求 |
|---|---|
| 画布 | `viewBox="0 0 24 24"`，`width` / `height` 均为 `24` |
| 填充 | `fill="#ffffff"`（单色，靠 CSS 反色适配主题） |
| 可访问性 | 必须带 `<title>` 文本节点 |
| 命名 | 全小写、无连字符歧义，与 `aria-label` 语义一致 |

**页脚社交图标的链接类型**（10 个 footer 所在 HTML：博客 7 页 + 工具 / 游戏 / 性格测试各 1 页）：

| 图标 | 博客（7 页） | 三个子站（各 1 页） | 类型 |
|---|---|---|---|
| GitHub | `https://github.com/EOZT-YKDX` | 同左 | 外链 `target="_blank" rel="noopener"` |
| 抖音 | `https://v.douyin.com/YUWWQsardbY/` | 同左 | 外链 `target="_blank" rel="noopener"` |
| B站 | `https://space.bilibili.com/2020797745` | 同左 | 外链 `target="_blank" rel="noopener"` |
| 微信 | `./contact.html#wechat` | `https://ykdx.us.ci/contact#wechat` | 站内锚点（无 `target`） |
| QQ | `./contact.html#qq` | `https://ykdx.us.ci/contact#qq` | 站内锚点（无 `target`） |
| 邮箱 | `./contact.html#mail` | `https://ykdx.us.ci/contact#mail` | 站内锚点（无 `target`） |

> **两类写法的原因**：博客页与 `contact.html` 同目录，用相对路径；子站是独立部署域名，没有 `contact.html`，必须用绝对地址跨站指向博客联系页。**子站不要改成 `../个人博客/contact.html#...`** —— 部署后不存在该相对路径。

**顺序约定**：GitHub → 微信 → QQ → 邮箱 → 抖音 → B站（外链穿插在前三与后三之间，四站顺序一致便于比对）。

## 3. 已知问题汇总

> 完整内容按严重程度排序。功能相关的条目在各功能 README 也有提示。

### 3.1 安全

1. ~~`登录界面/Flask版/src/email_service.py` 明文 163 授权码~~：**已修复（2026-12-10）**——删除该文件并在 163 后台重置授权码；今后凭据一律走环境变量，禁止硬编码。
2. `.us.ci` 父域曾被整体 `clientHold`，同父域有钓鱼记录。域名 `https://ykdx.us.ci/` 同时出现在 `sitemap.xml` 与 `robots.txt`，换域名要同步改。**建议准备备用域名对冲**。

### 3.2 功能/健壮性

3. `Flask版/src/app.py` 的 `/register` 只有 GET，注册表单 `method="post"` 提交会 405；`/` 的 POST 只 `print` 不校验。
4. `restart` 用 `frame.src = frame.getAttribute("data-src")` 刷新 iframe，某些浏览器可能不触发 `load` 事件，导致加载提示卡死。**建议加 3 秒兜底定时器**。
5. `fetch` 无超时控制：如果 JSON 请求**挂起**（不是失败），加载层会等到 `FALLBACK_WAIT = 8000` 才放行。建议给 `fetch` 加 `AbortController` 超时（5s），让错误比兜底更早出现。
6. 相册照片已外置图床（`https://fileassets.us.ci/file/album/`），前端经 `/api/imgbed/list` 一次性拉取目录树，**不再有本地 HEAD 探测的请求放大问题**。
7. **`robots.txt` 与 `sitemap.xml` 的子站口径已统一**，但子站的 `Disallow` 会拦截 `games/*/js/` 与 `games/*/css/`，因此**游戏页面的 JS 渲染内容对非 Google 爬虫不可见**。若某游戏页需要被收录，应补 `<noscript>` 摘要。

### 3.3 格式/维护

8. `data/album.json` 现有 7 个相册，但 `个人博客/sitemap.xml` 的 `album` 条目只提交了 6 张 `<image:image>`（新增的 `game` 相册未补封面图），需补一条。
9. 四站 `init.css` / `loader.js` / `nav.css` / `base.css` 存在多份副本（差异见 `公共骨架-README.md` §2）。长期维护建议抽成共享目录（当前为刻意的「零构建、可单独部署」取舍）。
10. **所有 README 的行号引用都是快照**，会随代码变动漂移。维护时请用**符号名**（函数/常量/属性）描述位置，行号仅作辅助。
11. **SEO 与前端渲染的结构性矛盾**：博客是数据驱动 + 前端渲染，`robots.txt` 明确 `Disallow: /data/`。Google 能执行 JS，但 Bing、百度、社交平台链接预览爬虫**不保证执行 JS**。若 SEO 重要，最低成本改进是在每个 HTML 的 `<noscript>` 放纯文本摘要；若不重要，应明确记录「本项目的 SEO 依赖 Google 的 JS 渲染」。
12. **性格测试题库规模与题数模式需匹配**：题数按钮固定 20 / 40 / 60，抽题函数用 `Math.min(count, questions.length)` 封顶——`mbti.json` 仅 40 题，选「60 题」实际只抽 40 题；`cat.json`（60 题）与 `persona.json`（71 题）可覆盖全部三档。若给题库减题低于对应档位，会静默封顶而非报错，需留意。

## 4. 运行方式

四个前端站点都是纯静态，**必须经 HTTP 服务访问**（`fetch` 读取 JSON 在 `file://` 下会被 CORS 拦截）：

```powershell
# 在项目根目录，任选其一
python -m http.server 8000
# 或
npx serve .
```

访问：

- 博客：`http://localhost:8000/个人博客/`
- 小游戏：`http://localhost:8000/前端游戏/`
- 工具：`http://localhost:8000/前端工具/`
- 性格测试：`http://localhost:8000/性格测试/`

特效是**单文件自包含**，可直接双击打开（无需 HTTP 服务）：

```
特效\圣诞树.html
特效\心型曲线.html
特效\星轨.html
```

Flask 版登录界面：

```powershell
cd 登录界面\Flask版\src
python app.py        # http://127.0.0.1:5000/
```

## 5. 部署映射（Cloudflare Pages）

个人博客走 **GitHub 集成自动部署**（仓库 `EOZT-YKDX/blog`，推送 main 即上线），其余三站为纯静态直传；域名与构建根目录如下：

| 站点 | 域名 | 构建根目录 | `sitemap.xml` | `robots.txt` | `_headers` |
|---|---|---|---|---|---|
| 个人博客 | `https://ykdx.us.ci` | 仓库根（GitHub `EOZT-YKDX/blog`） | ✅ 7 条 URL | ✅ | ✅ |
| 前端工具 | `https://tools.ykdx.us.ci` | `前端工具/` | ✅ 1 条（单页应用） | ✅ | ❌ |
| 前端游戏 | `https://games.ykdx.us.ci` | `前端游戏/` | ✅ 6 条（首页 + 5 游戏页） | ✅ | ❌ |
| 性格测试 | `https://character.ykdx.us.ci` | `性格测试/` | ✅ 1 条（单页应用） | ✅ | ❌ |

**各子站 `robots.txt` 的 `Disallow` 策略**：

| 站点 | 规则 |
|---|---|
| 博客 | `Disallow: /data/`、`Disallow: /_headers` |
| 工具 | `Disallow: /data/` |
| 前端游戏 | `Disallow: /data/`、`Disallow: /games/*/js/`、`Disallow: /games/*/css/` |
| 性格测试 | `Disallow: /data/` |

> 只有博客配了 `_headers`（需要 CSP 与安全头）；三个子站没有敏感头需求，保持最简。

## 6. 变更记录

> **给 AI 的元指令**：修改任一 README 时，在**本表**追加一条记录，格式 `YYYY-MM-DD | 变更摘要 | 影响文件`。这有助于未来定位「哪次改动引入了文档漂移」。

| 日期 | 变更摘要 | 影响文件 |
|---|---|---|
| 2026-11-21 | 将单文件 README 拆分为 8 个功能 README，建立交叉引用体系 | 全部 |
| 2026-11-26 | 搜索栏提示符由「/」改为放大镜 SVG；搜索面板随导航栏 `is-scroll-hidden` 滚动同步（下滑隐、上滑现、贴顶强制显） | 小游戏/工具 `index.html`、`game-common.js`/`page-common.js`、`games.css`/`tools.css`；文档 `公共骨架/小游戏/工具/参考` |
| 2026-12-01 | 移动端 SYSTEM / NOTICE 提示卡片改为「整体上移出屏」隐藏，标题条与圆点保持同行，新增移动端滑动立即收起 | `博客/static/js/common/nav.js`、`博客/static/css/common/nav.css`；文档 `博客/公共骨架/铁律` |
| 2026-12-01 | 新增抖音、B站两个社交入口（外链）与对应 SVG 图标，四站 footer 同步 | 4 站 `static/img/icons/` + 9 个 footer HTML + `博客/data/contact.json`；文档 `参考/公共骨架/博客/铁律` |
| 2026-12-01 | 博客 `_headers` 重写（补全安全头 + 分资源类型缓存策略）、`robots.txt` 增 `Disallow: /_headers`、`sitemap.xml` 加相册封面图与统一 `lastmod` | `博客/_headers`、`博客/robots.txt`、`博客/sitemap.xml`；文档 `博客` |
| 2026-12-01 | 三个子站各建 `sitemap.xml` 与 `robots.txt` 并在 robots 中声明 | `工具/`、`小游戏/`、`性格测试/`；文档 `工具/小游戏/性格测试/参考` |
| 2026-12-01 | 说明文档全面对齐：新增「性格测试」README，补「特效」目录说明，四站差异矩阵由三站扩为四站，行数快照全量刷新 | `说明文档/` 全部 9 个 README |
| 2026-12-01 | 二次校验：`base.css` 三版本行数差精确对账（博客 466 = 419 + 49 − 2、性格测试 372 = 419 − 47）、四站 `sitemap.xml`/`robots.txt` 逐字段核对（性格测试 `changefreq` 为 `monthly`）、特效 4 文件行数按 `Get-Content` 口径重测、总览补「文件量速查 / 维护约定 / 自检清单」三节 | `说明文档/公共骨架`、`参考`、`总览`、`博客`、`性格测试`、`铁律` |
| 2026-12-01 | 三次校验：相册实际 49 张（9/6/2/20/6/6，编号全连续）修正文档「43 张」；补齐 5 个游戏面板漏写的 `data-game-loading` 提示行（CSS/JS 已就绪但 HTML 缺失，导致载入提示静默失效），`index.html` 463→468 行，小游戏总量 12800→12805 | `小游戏/index.html`；文档 `博客`、`参考`、`总览` |
| 2026-12-01 | 四次校验：载入提示改为「就绪协议」——`load` 事件不再直接收起提示（`mambo` 需先 `await detectFruits()` 逐张探测图片，`load` 时画布仍空白），改由各游戏在「资源就绪 + 输入绑定 + 首帧绘制」后 `postMessage({type:"game-ready"})`，父页面按 `frame.contentWindow === event.source` 校验来源并加 15s 兜底；`games.js` 715→764，5 个 `main.js` 各 +12 行，总量 12805→12914 | 小游戏 `static/js/games/games.js`、5 个 `games/<id>/js/main.js`；文档 `小游戏`、`参考`、`总览` |
| 2026-12-01 | 载入提示加平滑进度条：新增 `.game-frame-progress` 轨道 + 填充（`translate` 位移 + 600ms `cubic-bezier(0.33,1,0.68,1)` 过渡，`prefers-reduced-motion` 下关闭过渡），5 个面板提示行由 `<p>` 改为含轨道与填充的 `<div>`；`mambo` 在 `detectFruits(onProgress)` 里按「已检查完的编号 / 探测上限」上报 `{type:"game-progress"}`，父页面 `setProgress()` 写 `--pg-value` 与 `aria-valuenow`，收到 `game-ready` 才补到 100 并收起；`index.html` 468→493，`games.css` 1339→1379，`games.js` 764→805，`mambo/config.js` 150→164、`main.js` 165→179，总量 12914→13048 | 小游戏 `index.html`、`static/css/games/games.css`、`static/js/games/games.js`、`games/mambo/js/config.js`、`games/mambo/js/main.js`；文档 `小游戏`、`参考` |
| 2026-12-01 | 修复「进度条未到 100% 就提前出现可交互游戏」：`game-ready` 后不再立即隐藏提示层，改为 `revealGame()` 先读进度条填充的过渡时长（`transitionMs()` 读 `getComputedStyle` 的 `transitionDuration`+`transitionDelay`），等进度条完整走到 100% 后再给 `.game-frame-loading` 加 `is-revealing`（`opacity:0` + `pointer-events:none`，360ms 淡出，视觉等价于游戏淡入），淡出完成才 `hidden=true`；`showFrameLoading` 用 `WeakMap` 清理每块提示层排队中的定时器并移除 `is-revealing`/`is-done`，避免重开打断淡入时残留上一轮状态；全程无进度造假，`setProgress(loading,100)` 仍由真实 `game-ready` 触发；`games.css` 1379→1396，`games.js` 805→869，总量 13048→13129 | 小游戏 `static/css/games/games.css`、`static/js/games/games.js`；文档 `小游戏`、`参考`、`总览` |
| 2026-12-07 | 博客切换 **GitHub 集成自动部署**（仓库 `EOZT-YKDX/blog`，main 分支推送即上线），本地 `wrangler pages deploy` 直传废弃；站点内容整体迁至 `public/` 子目录，`functions/`、`migrations/` 与其同级 | `个人博客/` 目录结构（`public/` 全部内容 + `functions/` + `migrations/`）；文档 `博客`、`总览`、`参考` |
| 2026-12-07 | 新增 **Pages Functions + D1 后端**：联系页留言提交（Turnstile 服务端校验 + 固定窗口限流）、留言审核（列表/详情/通过/标垃圾）、图床文件列表代理；D1 表结构 `comments` + `rate_limits` | `个人博客/functions/api/comments/`、`functions/api/admin/comments/`、`functions/api/imgbed/`、`migrations/0001_create_comments.sql`；文档 `博客` §10 |
| 2026-12-07 | 接入 **Sveltia CMS 后台**统一编辑全站文案：`config.yml` 新增 7 个 `singletons` 与 `posts.create: false`，`media_libraries.stock_assets.providers: []` 屏蔽资源库，`media_folder: static/uploads`；`admin/index.html` 用 CSS 隐藏左侧「资源」、工具栏、编辑器上传按钮及右上角「+」新建入口，杜绝误上传到仓库 | `个人博客/public/admin/config.yml`、`public/admin/index.html`；文档 `博客` §9 |
| 2026-12-07 | 「留言审核」页前端展示优化：`slug:` 改为「来源:」、`contact` 显示「联系页」（仅改 UI，底层字段 `page_slug` 不变）；删除 `data/gallery.json`、`data/imgbed.json` 无用缓存；行数快照刷新（博客 36→46 文件 / 7741→7601 行，合计 149→159 / 39603→39463） | `个人博客/public/admin/comments.js`、删除 `data/gallery.json`、`data/imgbed.json`；文档 `博客`、`总览`、`参考` |
| 2026-12-10 | 性格测试重构为**三题库同页切换**：`cat.json`（8 维 / 60 题双选项）、`mbti.json`（4 轴 / 40 题 5 点量表）、`persona.json`（12 维 / 71 题双选项）；开场/结果雷达图顶点数随维度动态变化，抽题分两套（双选项按维度轮转、MBTI 按轴正反桶轮转），计分三段式（原始分 → 归一化 → 最大余数法保证总和 100%） | `性格测试/data/{cat,mbti,persona}.json`、`static/js/test/test.js`、`static/js/test/page-test.js`、`static/css/test/test.css`、`index.html`；文档 `性格测试`、`铁律`、`公共骨架`、`参考`、`总览` |
| 2026-12-10 | 新增**归档页**（第 7 个页面）：`archive.html` + `page-archive.js`（时间线手风琴）+ `page-archive.css` + `data/archive.json` + `generate-archive.js`（扫描 `content/posts/*.md` 生成索引）；正文用 `marked.js`（CDN）渲染 Markdown，故 `_headers` 的 CSP `script-src` 放行 `cdn.jsdelivr.net`；`sitemap.xml` 增 `archive` 条目（6→7 条） | `个人博客/archive.html`、`static/js/pages/page-archive.js`、`static/css/pages/page-archive.css`、`data/archive.json`、`generate-archive.js`、`_headers`、`sitemap.xml`；文档 `博客`、`参考`、`总览` |
| 2026-12-10 | 博客站点内容由 `public/` 子目录**平铺到仓库根**（GitHub 集成部署的站点根即仓库根，`index.html`/`data/`/`static/`/`admin/`/`functions/`/`migrations/` 同级）；`_headers` 重写为 8 个匹配段、CSP 放行 CMS 与 CDN 依赖 | `个人博客/` 目录结构（`public/` → 根）、`_headers`；文档 `博客`、`总览`、`参考` |
| 2026-12-10 | 修复 **Sveltia CMS 移动端编辑器横向溢出**：`admin/index.html` 新增 `@media (max-width: 768px)` 23 条规则（`--sui-textbox-*-min-width` 归零根治、`.cm-content` `white-space: pre-wrap` + `word-break: break-all` 强制折行、`[class*="xxx"]` 属性选择器兜底动态类名、包裹层 margin/padding 清零、工具栏 `.sui.spacer`/`[role="separator"]` 隐藏 + `margin-left:auto` 把 Markdown 切换按钮推到最右） | `个人博客/admin/index.html`；文档 `博客` §9 |
| 2026-12-10 | 文档全面对齐当前代码：行数快照全量刷新（博客 56/11526、游戏 50/13102、工具 26/8114、性格测试 16/10196、登录 19/1368、特效 3/777，合计 170/45083），统一命名（「人设测试」→「性格测试」、「前端小游戏」→「前端游戏」），修正 `test.json`、`星空圣诞树.html`、`public/` 等过时引用 | `说明文档/` 全部 |
| 2026-12-10 | 静态资源说明收尾对齐：头像/图标/赞助码/相册照片四站共用图床 `https://fileassets.us.ci/file/...` 直链，仅博客保留 `static/img/` 作源文件仓库（三子站已无 `static/img/`）；重写 `参考` §2 资源树、`铁律` 第 10 条、`总览` 图标影响面与「四处同步」条目；`singletons` 7→8、博客 `sitemap.xml` 6→7 条 URL；删除相册「HEAD 探测请求放大」与「sitemap album 缩进多一格」两条过时已知问题，改为「7 相册但仅 6 张封面图（game 未补）」 | `参考`、`铁律`、`总览`、`博客` |