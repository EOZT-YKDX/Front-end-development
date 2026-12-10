# 前端开发 · 总览与索引

> **读者优先级：AI > 人类 > 未来的自己。**
> 本文件是所有 README 的**总入口**。按下方「阅读路线」决定接下来读哪个文件。

## 阅读路线（AI 请先看这里）

| 你要做的事 | 请先读 | 然后读 |
|---|---|---|
| 第一次接触这个项目 | 本文件 | `公共骨架-README.md` |
| **动代码之前** | `铁律-README.md` | 对应功能的 README |
| 改公共 Token / loader / 脚本顺序 | `公共骨架-README.md` | — |
| 改博客 / 小游戏 / 工具 / 性格测试 / 登录界面 | 对应功能 README | `铁律-README.md` |
| 查文件行数 / 资源路径 / 已知问题 / 怎么跑 | `参考-README.md` | — |
| 改 sitemap / robots / `_headers` | 对应功能 README 的「部署文件」节 | `参考-README.md` |

**铁律**：任何改动之前先读 `铁律-README.md`。那 21 条违反后往往**没有控制台报错**，只会静默出错。

## README 文件清单

| 文件 | 覆盖范围 | 什么时候读 |
|---|---|---|
| `总览-README.md`（本文件） | 项目地图、命名空间、按任务反查、影响面 | 入口 |
| `铁律-README.md` | 21 条硬约束 + 反模式 | **每次动代码前** |
| `公共骨架-README.md` | 设计 Token、公共五文件、loader、注册、导航、CDN、脚本顺序 | 改跨项目代码时 |
| `博客-README.md` | 个人博客全部细节（含 `_headers` / `robots.txt` / `sitemap.xml`） | 改博客时 |
| `小游戏-README.md` | 前端游戏全部细节（含子站 `sitemap.xml` / `robots.txt`） | 改小游戏时 |
| `工具-README.md` | 前端工具全部细节（含子站 `sitemap.xml` / `robots.txt`） | 改工具时 |
| `性格测试-README.md` | 性格测试全部细节（Cati / MBTI / 情感人设三类型、动态雷达图、两套计分、本地历史与断点续做、部署文件） | 改性格测试时 |
| `登录界面-README.md` | 登录界面全部细节 | 改登录界面时 |
| `参考-README.md` | 文件清单与行数快照、静态资源与图标规范、**特效目录**、已知问题、运行方式、部署映射、变更记录 | 查数据/跑项目/看已知问题 |

## 覆盖范围

`前端开发/` 下 **5 个独立前端子项目 + 1 个单页特效集**，彼此无构建工具、无 npm、无打包，全部为**原生 HTML/CSS/ES Module**。

| 子项目 | 入口 | 页面数 | 数据文件 | 后端 | 核心库 |
|---|---|---|---|---|---|
| 个人博客 | `个人博客/index.html` | 7 | `data/*.json`（8 个） | Pages Functions + D1（留言板） | 原生 JS + `PageApp` + Sveltia CMS |
| 前端游戏 | `前端游戏/index.html` | 1（含 5 面板）+ 5 个独立游戏页 | `games.json`, `site.json` | 无 | Canvas + Three.js + Matter.js |
| 前端工具 | `前端工具/index.html` | 1（含 11 面板） | `tools.json`, `site.json` | 无 | 6 个 CDN 库 |
| 性格测试 | `性格测试/index.html` | 1（4 视图 + 3 类型切换） | `cat.json`, `persona.json`, `mbti.json`, `site.json` | 无 | 原生 JS + `TestApp` + SVG 雷达图 |
| 登录界面/原版 | `登录界面/原版/index.html` | 3 | 无 | 无 | 原生 JS（3D 卡片） |
| 登录界面/Flask版 | `登录界面/Flask版/src/app.py` | 3（模板） | 无 | Flask | Flask + smtplib |
| 特效 | `特效/*.html` | 4 个单文件页 | 无 | 无 | 原生 Canvas 2D |

> **特效**是 4 个完全自包含的单文件 HTML（`圣诞树.html`、`心型曲线.html`、`星空圣诞树.html`、`星轨.html`），不接入任何站点的公共骨架、不读 JSON、不引用 `static/`，双击即可运行。

## 三类锚点：改代码前先认清「什么稳定」

| 类别 | 例子 | 稳定性 | AI 检索建议 |
|---|---|---|---|
| **稳定锚点** | 函数名、常量名、`data-page`/`data-<tool>-action` 属性、`#panel-<id>` id、`/* ===== 区块 ===== */` 注释 | ⭐⭐⭐ | **优先用这些定位** |
| **半稳定** | 文件名、文件内顶层结构 | ⭐⭐ | 结合稳定锚点使用 |
| **易变** | 行号、文件总行数 | ⭐ | 只作快照参考，**不作主要检索手段** |

> ⚠️ 所有 README 里出现的行号都只是「当前快照」。重构时用**符号名**描述位置，不要用行号。

## 四站同构的命名对照（不要混用）

| 项目 | 全局对象 | 公共 JS | 入口 JS | 数据目录 |
|---|---|---|---|---|
| 个人博客 | `window.PageApp` | `static/js/pages/page-common.js` | `static/js/pages/page.js` | `data/` |
| 前端游戏 | `window.GameApp` | `static/js/common/game-common.js` | `static/js/games/page.js` | `data/` |
| 前端工具 | `window.ToolApp` | `static/js/common/page-common.js` | `static/js/tools/page.js` | `data/` |
| 性格测试 | `window.TestApp` | `static/js/common/test-common.js` | `static/js/test/page.js` | `data/` |

> 约定：`xxx.js` / `xxx.css` 未标子项目名时，指该子项目 `static/` 下的相对路径。
> 工具与博客的公共 JS 文件名同为 `page-common.js`，但**内容不同**（前者导出 `ToolApp`，后者导出 `PageApp`），不要跨站复制。

## 四站部署与域名（Cloudflare Pages 各自独立）

| 站点 | 域名 | 构建根目录 | `sitemap.xml` | `robots.txt` | `_headers` |
|---|---|---|---|---|---|
| 个人博客 | `https://ykdx.us.ci` | GitHub 仓库 `EOZT-YKDX/blog`（仓库根） | 7 条 URL | ✅ | ✅ 仅此站 |
| 前端工具 | `https://tools.ykdx.us.ci` | `前端工具/` | 1 条（单页应用） | ✅ | ❌ |
| 前端游戏 | `https://games.ykdx.us.ci` | `前端游戏/` | 6 条（首页 + 5 游戏页） | ✅ | ❌ |
| 性格测试 | `https://character.ykdx.us.ci` | `性格测试/` | 1 条（单页应用） | ✅ | ❌ |

> 个人博客已切换为 **GitHub 集成自动部署**：仓库根即站点根（`public/` 内容 + `functions/` + `migrations/` 直接平铺在仓库根），推送 main 分支即自动构建上线，`functions/` 自动探测为 Pages Functions。其余三站仍为纯静态直传。

**为什么只有小游戏收录 6 条 URL**：工具（11 个面板）与性格测试（4 个视图 + 3 个测试类型）都是**同页内切换**，没有独立可访问地址；小游戏每个 `games/<id>/index.html` 都能被单独打开（iframe 直接加载的就是它）。

> 完整映射与 `Disallow` 策略见 `参考-README.md` §5；各站的 `_headers` / `robots.txt` / `sitemap.xml` 内容见对应功能 README 的「部署相关文件」节。

## 跨项目影响面速查

| 改动对象 | 影响文件数 | 隔离性 | 详见 |
|---|---|---|---|
| `loader.js` / `loader.css` | **4 份**（字节完全相同） | 全站 | `公共骨架-README.md` §2 |
| `init.css` 的 `:root` | **4 份**（博客 1350px / 游戏+工具 1350px / 性格测试 1600px） | 全站视觉 | `公共骨架-README.md` §2 |
| `nav.css` | **2 种版本**（博客 / 游戏+工具+性格测试） | 全站导航 | `公共骨架-README.md` §2 |
| `base.css` | **3 种版本**（博客 / 游戏+工具 / 性格测试） | 全站布局 | `公共骨架-README.md` §2 |
| 页脚/联系图标（`.svg`） | **图床 `/icons` 单份**（7 个图标四站共用直链） | 全站页脚 | `参考-README.md` §2 |
| 单个游戏 | 1 个 `games/<id>/` 目录 | 完全隔离 | `小游戏-README.md` |
| 单个工具 | 1 个 `tools-<name>.js` + `tools.css` 对应区块 | 完全隔离 | `工具-README.md` |
| 单个博客内页 | 1 个 JSON + 1 个渲染模块 + 1 个 HTML | 完全隔离 | `博客-README.md` |
| 性格测试的题库 / 维度 | `data/{cat,persona,mbti}.json` 三文件（**维度/轴名读自 JSON，雷达图自动适配**） | 完全隔离 | `性格测试-README.md` |
| 单个特效页 | 1 个自包含 `.html` 文件 | 完全隔离 | `参考-README.md` §1.5 |

## 按任务反查（跨文件索引）

| 我想做的事 | 目标位置 | 详见 |
|---|---|---|
| 改主题色 / 间距 / 圆角 | 对应项目 `init.css` 的 `:root`（**四份都要改**，且性格测试的 `--page-max-width` 是 1600px） | `公共骨架-README.md` §1 |
| 改导航栏高度 | 只改 `--nav-height`（JS 会自动跟随） | `公共骨架-README.md` §1 |
| 改加载层最短时长/超时 | `loader.js` 的 `MIN_SHOW / ITEM_WAIT / FALLBACK_WAIT`（**四份同步**） | `公共骨架-README.md` §3 |
| 给博客加页面 | `data/<名>.json` + `page-<名>.js` + HTML（`data-page="<名>"`） | `博客-README.md` |
| 改首页更新列表/技术栈 | `个人博客/data/index.json`（顶层字段，非包裹结构） | `博客-README.md` |
| 加相册 | 建 `static/img/album/<id>/` 放 `1.webp`… + `data/album.json` 加条目 | `博客-README.md` |
| 加小游戏 | `games/<id>/` + `games.json` 加条目 + `#panel-<id>`（含 `iframe[data-src]`） | `小游戏-README.md` |
| 加工具 | `tools-<id>.js` + `#panel-<id>` + `tools.json` 加条目 + 引入脚本 + `tools.css` | `工具-README.md` |
| 改游戏难度/速度 | 对应游戏 `js/config.js` | `小游戏-README.md` |
| 改 2048 棋盘尺寸 | `games/2048/js/config.js` 的 `GRID_SIZE`（同时检查 `css/style.css`） | `小游戏-README.md` |
| 改打砖块砖块数量 | `games/breakout/js/config.js` 的 `BRICK_ROWS / BRICK_COLS` | `小游戏-README.md` |
| 改跑酷难度曲线 | `games/endless-run/js/config.js` 的 `DIFFICULTY_STEP / MAX_DIFFICULTY / TRAP_DENSITY_STEP` | `小游戏-README.md` |
| 改合成曼波可掉落等级 | `games/mambo/js/config.js` 的 `DROP_NAMES` | `小游戏-README.md` |
| 清空某游戏本地成绩 | 删除对应 `localStorage` 键 | `小游戏-README.md` |
| 改搜索匹配范围 | `filterGames()` / `filterTools()` | 对应功能 README |
| 改搜索栏提示符图标 | `.game-search-prompt svg` / `.tool-search-prompt svg` | `公共骨架-README.md` §5、对应功能 README |
| 改顶栏下滑隐藏/搜索面板滚动同步 | `bindScrollHide()`（博客 `nav.js`；游戏/工具/性格测试的 `*-common.js`） | `公共骨架-README.md` §5 |
| 改移动端 SYSTEM/NOTICE 提示卡片 | `nav.js` 的 `showToast/hideToast/bindToastDismiss` + `nav.css` 的 `.nav-toast` | `博客-README.md` §3 |
| 改页脚社交图标入口 | 各站 HTML 的 `.footer-social-icons`（4 个站各一份） | `参考-README.md` §2 |
| 加/改联系方式 | `个人博客/data/contact.json` 的 `items[]` | `博客-README.md` §6 |
| 改全站文案（CMS 后台） | `个人博客/public/admin/config.yml` 的 `singletons`（8 个，与 `data/*.json` 对应） | `博客-README.md` §9 |
| 改留言审核页显示 | `个人博客/public/admin/comments.js` | `博客-README.md` §9 |
| 改留言/评论接口 | `个人博客/functions/api/comments/index.js`、`functions/api/admin/comments/` | `博客-README.md` §10 |
| 改图床文件列表代理 | `个人博客/functions/api/imgbed/list.js` | `博客-README.md` §10 |
| 改 D1 表结构 | `个人博客/migrations/0001_create_comments.sql` | `博客-README.md` §10 |
| 改性格测试题库（cat / persona） | `性格测试/data/cat.json` 或 `persona.json` 的 `questions[]`（`scores` 键必须是维度 `id`） | `性格测试-README.md` §3 |
| 改性格测试题库（mbti） | `性格测试/data/mbti.json` 的 `questions[]`（`axis` / `pole` 必须已存在） | `性格测试-README.md` §3 |
| 改性格测试维度 / 轴 | 对应 `data/<type>.json` 的 `dimensions[]` / `axes[]`（**雷达图标签读 JSON，无需再同步 JS**） | `性格测试-README.md` §3 |
| 改性格测试计分/归一化 | `test.js` 的 `computeTotals / normalizeToPercent / buildSortedScores`（**最大余数法不能删**）；MBTI 走 `computeMbtiTotals` | `性格测试-README.md` §7 |
| 改性格测试题数模式 | `性格测试/index.html` 的 `[data-count]` + 对应题库 `intro.descs[count]` | `性格测试-README.md` §5 |
| 改性格测试历史记录条数 | `test.js` 的 `MAX_HISTORY`（默认 10） | `性格测试-README.md` §10 |
| 改雷达图外观 | `性格测试/static/js/test/page-test.js` 与 `test.js` 的 `CX/CY/R_INNER/R_MID/R_OUTER/R_LABEL`（**两处共 8 个常量**） | `性格测试-README.md` §9 |
| 改 sitemap / robots.txt | 各站根目录（4 个站各一份，`lastmod` 用 `2026-12-01`） | 对应功能 README「部署文件」节 |
| 新增页面后同步 SEO | 该站 `sitemap.xml` 加 `<url>` + 确认 `robots.txt` 未拦截该路径 | 对应功能 README「部署文件」节 |
| 改 Cloudflare 响应头 | `个人博客/_headers` | `博客-README.md` §7 |
| 改登录卡片 3D 强度 | `card_form.js` 的 `15` / `3` / `-2` | `登录界面-README.md` |
| 给 Flask 版接真实登录 | `app.py` 的 `login()` | `登录界面-README.md` |
| 改特效动画 | `特效/<文件名>.html` 内的 `config` 常量区 | `参考-README.md` §1.5 |

## 文件量与行数速查（快照）

统计口径：`*.js / *.css / *.html / *.json / *.py / *.xml`，不含 README、`.txt`、`.yml`、`.sql`、`.md` 与图片（个人博客另有 `admin/config.yml`、`migrations/*.sql`、`content/posts/*.md`、`_headers`、`robots.txt` 等未计入）。

| 子项目 | 文件数 | 总行数 | 部署文件 | 改动影响面 |
|---|---|---|---|---|
| 个人博客 | 56 | 11526 | `sitemap.xml`（7 URL）+ `robots.txt` + **`_headers`（仅此站）** | 页面最多（7 HTML）；新增归档页 + `admin/`（Sveltia CMS）+ `functions/`（后端）+ `content/posts/`（MD 源文） |
| 前端游戏 | 50 | 13102 | `sitemap.xml`（6 URL）+ `robots.txt` | 行数最大：5 个游戏各一套 `js/` + `css/` |
| 前端工具 | 26 | 8114 | `sitemap.xml`（1 URL）+ `robots.txt` | 集中度最高：`tools.css` + `tools.js` 是主要改动区 |
| 性格测试 | 16 | 10196 | `sitemap.xml`（1 URL）+ `robots.txt` | 三题库同页切换：`persona.json` 2506 / `test.js` 1666 / `test.css` 1969 |
| 登录界面 | 19 | 1368 | 无 | 原版与 Flask 版是**同一套前端文件的两份拷贝** |
| 特效 | 3 | 777 | 无 | 3 个自包含单文件，互不引用 |
| **合计** | **170** | **45083** | — | — |

> ⚠️ 行数是**快照**，会随代码漂移。判断改动影响面看「改动影响面」列，不要看具体行数。逐文件行数见 `参考-README.md` §1。

## 维护约定（改 README 时）

1. **改代码后同步文档**：动了哪一站，就更新该站 README 的对应章节 + `参考-README.md` §1 的行数快照 + §6 变更记录。
2. **变更记录格式**：`YYYY-MM-DD | 变更摘要 | 影响文件`，追加在 `参考-README.md` §6 表格**末尾**。
3. **跨站改动要四处同步**：公共五文件、页脚社交图标链接 —— 改一处必须改四处（详见 `公共骨架-README.md` §2）。图标本身已统一到图床 `/icons`，改图标只改图床一份（见 `参考-README.md` §2）。
4. **新增站点或目录**：同时更新本文件的「覆盖范围」表、四站部署表、`参考-README.md` 的总量表与部署映射。
5. **新增 README**：在本文件「README 文件清单」与「阅读路线」两处补条目，否则 AI 检索时会漏读。

## 自检清单（提交前逐条确认）

- [ ] 改公共文件时确认了**版本数**（`init.css` 3 种 / `base.css` 3 种 / `nav.css` 2 种 / `loader.*` 1 种）
- [ ] 改 `data/*.json` 后确认**包裹键**正确（`index.json` 是唯一无包裹键的）
- [ ] 新增页面/游戏/工具后，`sitemap.xml` 加了 `<url>`、`robots.txt` 未拦截该路径
- [ ] 改 `dimensions` / `axes` 后确认雷达图标签读自 JSON（`page-test.js` 的 `DIMENSIONS` 是运行时覆盖的 fallback，无需手动同步）
- [ ] 新增外链带了 `rel="noopener"`，站内锚点保持 `contact#<id>`
- [ ] 行数快照与 `参考-README.md` §1 一致（不一致就先改文档再提交）