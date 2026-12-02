# 前端开发 · 人设测试

> 改人设测试前先读 `铁律-README.md`。跨项目共享内容见 `公共骨架-README.md`。

## 1. 结构

```
index.html                      # 唯一页面：开场 / 答题 / 结果 / 历史 四个视图同页切换
data/test.json                  # 开场文案 + 12 个维度 + 71 道题（每题 4 选项）
data/site.json                  # 导航标题 + 页脚四项
static/js/common/loader.js      # 与其余三站字节完全相同
static/js/common/test-common.js # window.TestApp：setText / create / register / render / renderError / bindScrollHide / bindRevealOnScroll
static/js/test/page.js          # 入口：并行 fetch 两份 JSON → App.render
static/js/test/page-test.js     # 渲染模块（App.register("test", ...)）+ 开场装饰雷达图
static/js/test/test.js          # 答题流程 / 计分 / 结果渲染 / 本地历史（897 行，四站最大的业务 JS）
static/css/common/{loader,init,nav,base}.css
static/css/test/test.css        # 全部测试页样式，按 13 个 /* ===== 区块 ===== */ 组织
```

**关键：渲染与交互是彻底分离的**

| 阶段 | 谁做 | 做什么 |
|---|---|---|
| 加载期 | `test-common.js` | 定义 `window.TestApp`、`bindScrollHide()`、`bindRevealOnScroll()` |
| 加载期 | `test.js` | 立刻取 `const App = window.TestApp`（**因此必须排在 `test-common.js` 之后**）、缓存全部 DOM 引用、启动页脚时钟 |
| 数据就绪 | `page-test.js` | `App.register("test", …)` 里**只做两件事**：`App.renderHead(test)` + `App.testData = test`，**不构建任何答题 DOM** |
| 渲染后 | `page.js` | `App.render()` 完成后调用 `window.__testPageReady()` |
| 交互绑定 | `test.js` 的 `__testPageReady` | 从 `App.testData` 取数据，绑定全部按钮、折叠面板、题数模式 |

> 因此**加一个按钮要在两处动**：`index.html` 加结构、`test.js` 的 `__testPageReady` 里绑事件。`page-test.js` 不需要改。

## 2. 四个视图与切换

四个 `<article class="test-card">` 全部在 `index.html` 里**静态写死**，靠 `hidden` 属性互斥：

| id | 视图 | 默认 | 内容 |
|---|---|---|---|
| `testIntro` | 开场 | 可见 | 左侧文案 + 题数模式 + 右侧装饰雷达图 |
| `testQuiz` | 答题 | `hidden` | 进度条 + 题干 + 选项 + 上一题/下一题 |
| `testResult` | 结果 | `hidden` | 主导人设卡片 + 次要维度折叠面板 + 结果雷达图 |
| `testHistory` | 历史 | `hidden` | 记录列表 + 清空/返回 |

**`showScreen(screen)` 是唯一的视图切换入口**：

```js
intro.hidden  = screen !== "intro";
quiz.hidden   = screen !== "quiz";
result.hidden = screen !== "result";
history.hidden= screen !== "history";
```

切屏后立刻把 `#testView` 滚回正文顶部：`getBoundingClientRect().top + scrollY - --nav-height - 24`，`behavior: "smooth"`。

> 不要用 `classList` 或 `display` 另建一套切换逻辑 —— `test.css` 的区块样式全部基于 `hidden` 属性，混用会双轨。

**历史视图的「返回」需要知道来路**：`historyFrom` 记录 `"intro"` 或 `"result"`，`backFromHistory()` 据此回到对应视图。

## 3. 数据文件 `data/test.json`

顶层键名必须是 `test`（与 `App.register("test", …)`、`<body data-page="test">` 三方一致）。

```json
{
  "test": {
    "label": "persona / 测试",
    "title": "测一测你的情感人设",
    "lead": "……",
    "dimensions": [ /* 12 项 */ ],
    "questions":  [ /* 71 项 */ ]
  }
}
```

**`dimensions[]`（当前 12 项，顺序即雷达图顶点顺序）**

| # | `id` | `name` | 说明 |
|---|---|---|---|
| 1 | `gravity` | 重力 | 沉稳兜底型 |
| 2 | `buoyancy` | 浮力 | 乐观向上型 |
| 3 | `radio` | 电波 | 跳脱脑洞型 |
| 4 | `deepsea` | 深海 | 深邃内敛型 |
| 5 | `moonlight` | 月光 | 清冷治愈型 |
| 6 | `landmine` | 地雷 | 浓烈爆发型 |
| 7 | `melancoly` | 郁娇 | 敏感内耗型（**注意 `id` 少一个 `h`，是历史拼写，不要「修正」**） |
| 8 | `tsunsink` | 傲沉 | 嘴硬心软型（**`id` 是自定义拼写，不是 `tsundere`**） |
| 9 | `sober` | 清醒 | 理性旁观型 |
| 10 | `guardian` | 守护 | 照顾者型 |
| 11 | `dependent` | 依赖 | 黏人型 |
| 12 | `frivolous` | 轻浮 | 回避沉重型 |

每项含 `id` / `name` / `tagline`（一句话短句）/ `desc`（长段落，结果页与折叠面板共用）。

**`questions[]`（当前 71 题，每题固定 4 个选项）**

```json
{
  "id": "q1",
  "text": "你更像是朋友眼中的哪种存在？",
  "options": [
    { "text": "靠得住的人，有事第一个想到你", "scores": { "gravity": 3, "guardian": 1 } },
    { "text": "开心果，有你在就热闹",         "scores": { "buoyancy": 3, "sober": 1 } },
    { "text": "脑洞担当，想法总是很跳",       "scores": { "radio": 3, "deepsea": 1 } },
    { "text": "神秘的人，话不多但很有故事",   "scores": { "deepsea": 3, "moonlight": 1 } }
  ]
}
```

- `scores` 的键**必须是 `dimensions` 里的 `id`**，否则计分时被 `if (dimId in totals)` 静默丢弃。
- 选项数量决定答题页的 A/B/C/D 序号（`KEYS = ["A","B","C","D","E","F"]`，超出 6 个会退化为数字）。
- 一个选项通常给「主维度 +3、副维度 +1」，**同一题内四个选项的主维度应尽量分散**，否则随机抽题时维度覆盖会失衡。

## 4. 题数模式与开场文案

开场有三个题数按钮，写在 HTML 里：

```html
<button class="test-button" type="button" data-count="20">20 道题</button>
<button class="test-button" type="button" data-count="40">40 道题</button>
<button class="test-button" type="button" data-count="60">60 道题</button>
```

**加/改题数模式要同步三处**：

1. `index.html` 加 `data-count` 按钮
2. `test.js` 的 `INTRO_DESCS` 加对应键（`{20: "随机抽取 20 道情景题，安全私密。", …}`）
3. 确认 `questions` 总数 ≥ 该题数（**当前 71 题，60 道题模式仍安全**）

**流程**：点「开始测试」→ 隐藏 `#testStartActions`、显示 `#testModes` → 点题数按钮 → `startTest(count)` → `currentCount` 被记住，下次「开始测试」沿用。

**文案切换的两个时间尺度**：

| 函数 | 用于 | 延迟 |
|---|---|---|
| `scheduleIntroDesc(count, delay)` | 悬停 / 聚焦 / 移出 / 失焦（鼠标快速划过多个按钮时只在最后一处生效） | `INTRO_DESC_DELAY = 200ms` |
| `applyIntroDesc(count)` | 点击开始、点「返回」等确定性操作（同时清掉待执行的延迟任务） | 立即 |

**`reserveIntroDescHeight()`**：实测 `DEFAULT_INTRO_DESC` 与三种模式文案的 `offsetHeight` 最大值，写入 `min-height`，防止「1 行 ↔ 2 行」切换时下方按钮上下跳动。开场卡片隐藏时直接 `return`（测不到高度）；`resize` 时 `150ms` 防抖重测。

## 5. 抽题算法（`pickRandomQuestions`）

**分层轮转，不是纯随机**：

1. 按 `dimensions` 建 12 个候选池，每题只要某个选项能给某维度计分，就进该维度的池（同题同维度只进一次，用 `covered` 去重）
2. 每池先 `shuffle`
3. 轮转抽取：每轮按 `shuffle(dims)` 顺序，各维度各取一题（`used[q.id]` 防重复），直到取满 `count`
4. 若轮转取不满（某维度题池已空），用剩余题随机补齐
5. 最后整体再 `shuffle` 一次，打散维度顺序

> 这样保证**每个维度至少有一道能为之计分的题**，避免「抽到 20 题但某维度 0 分」导致的雷达图塌陷。

`shuffle()` 是 Fisher-Yates，**不修改原数组**（先 `slice()`）。

## 6. 计分：三段式（原始分 → 得分率 → 最大余数法）

这是全项目最容易改错的地方，**三步都不能省**。

### 6.1 `computeTotals()` —— 原始分 + 最大可得分

对**本次抽中的题**逐题累加：

- `totals[dimId]` += 用户所选选项的 `scores[dimId]`
- `maxPossible[dimId]` += 该题所有选项中 `scores[dimId]` 的**最大值**（该维度在这题上最多能拿几分）

> `maxPossible` 是「可比归一化」的前提：不同维度被抽到的题数不同，直接比原始分会系统性偏袒高频维度。

### 6.2 `normalizeToPercent(totals, maxPossible)` —— 得分率归一化

```
rates[id] = totals[id] / maxPossible[id]      // 每个维度的得分率
rateSum   = Σ rates[id]
exact[id] = rates[id] / rateSum * 100         // 归一化到 100%
```

**边界**：`rateSum <= 0`（全部 0 分，如全选无计分选项）时退化为平均分配 —— 每维 `floor(100/12)`，余数从前往后各 +1。

### 6.3 最大余数法归整为整数 100%

`exact` 取 `Math.floor` 后求和，`100 - allocated` 即待分配余数；按「小数部分降序 → 精确值降序」排序，前 `remain` 个各 +1。

> 效果：12 个维度加起来**恒等于 100%**，不会出现 99% 或 101%。改计分逻辑时务必保留这一步。

### 6.4 `buildSortedScores(map, totals)` —— 排序

按百分比降序；**百分比相同则按原始分决出先后**，保证同一组答案每次结果稳定。

## 7. 结果页渲染

`renderResult(top, sorted, map, durationMs)` —— **结果页与历史详情共用这一个函数**：

| 区域 | 写入内容 | DOM |
|---|---|---|
| 主导人设 | `dimensions` 里 `top.id` 对应的 `name` | `#testResultPersona` |
| 一句话 | 对应 `tagline` | `#testResultTagline` |
| 百分比 | `top.value + "%"` | `#testResultValue` |
| 用时 | `formatDuration(ms)`（<60 秒按秒，否则「分 + 秒」） | `#testResultDuration` |
| 长解释 | 对应 `desc` | `#testResultDesc` |
| 次要维度 | `renderAnalysis(sorted)`：取第 2/3/4 名 | `#testAnalysis` |
| 雷达图 | `renderResultRadar(map)` | `#testResultRadar` |

**`durationMs` 三态**（这是历史详情能复用的关键）：

- `number` → 正常显示用时
- `null` → 结果页留空（旧版历史记录没存用时，**不显示「用时 0 秒」**）
- `undefined` → 用 `Date.now() - startedAt` 现算

**`renderAnalysis(sorted)`**：最多 3 个折叠卡片（第 2/3/4 名），每个 = 开关按钮（名称 + 百分比 + chevron + tagline）+ 折叠区（`desc` 长段落）。`aria-expanded` / `aria-hidden` 与 `is-open` 类同步。**事件用委托**绑在 `#testAnalysis` 容器上（`e.target.closest(".test-analysis-toggle")`），所以重绘不需要重新绑。

## 8. 雷达图（两套实现，样式共用）

两处 `<svg class="radar" viewBox="0 0 240 240">`，**几何参数与 class 完全一致**，但数据来源不同：

| 位置 | 生成者 | 数据 | 动画 |
|---|---|---|---|
| 开场 `.radar-wrapper .radar` | `page-test.js` 的 `buildRadar()` | `randomRatios()` 随机（0.2 ~ 1.0） | **每 3 秒** `easeInOutCubic` 逐帧变形 |
| 结果 `#testResultRadar .radar` | `test.js` 的 `renderResultRadar(map)` | 真实占比，按 `maxValue` 归一化，最低 `MIN_RATIO = 0.2` | 无（静态绘制） |

**共用几何常量**（两处各写一份，**改必须改两处**）：

| 常量 | 值 | 含义 |
|---|---|---|
| `CX` / `CY` | `120` / `120` | 圆心（viewBox 240 的一半） |
| `R_INNER` | `26` | 最内层网格 |
| `R_MID` | `52` | 中层网格 |
| `R_OUTER` | `78` | 外层网格 / 数据顶点最大半径 |
| `R_LABEL` | `100` | 维度文字半径 |
| 角度步长 | `30°`（`360 / 12`） | 起始角 `-90°`（正上方） |

**SVG 结构（两层 `<g>`）**：

```
g.radar-rings   → 3 个 polygon.radar-grid + 12 条 line.radar-axis
                + polygon.radar-data + 12 个 circle.radar-dot
g.radar-labels  → 12 个 text.radar-label（维度名）+ 12 个 text.radar-label-value（百分比，y + 9）
```

- `radar-rings` 负责旋转/动画，`radar-labels` **不随网格旋转**。
- 顶点圆点 `r = 2.2`，`animationDelay = i * 0.25s` 错开闪烁。
- 文字 `text-anchor` 按 `|x - CX| < 6 → middle`，否则左半 `end` / 右半 `start`。

**⚠️ 维度名的两个来源**：

- 开场装饰图的标签名**硬编码**在 `page-test.js` 的 `DIMENSIONS` 数组（`["重力","浮力","电波","深海","月光","地雷","郁娇","傲沉","清醒","守护","依赖","轻浮"]`）
- 结果图用 `testData.dimensions[i].name`（来自 JSON）

> 改 `test.json` 的 `name` 后**必须同步 `page-test.js` 的 `DIMENSIONS`**，否则开场图标签与结果图标签不一致（见 `铁律-README.md` 第 12 条）。

**无障碍**：开场图 `aria-hidden="true"` + `role="presentation"`（纯装饰）；结果图 `role="img"` + `aria-label="十二维占比雷达图"`。

**减少动态**：开场图检测 `prefers-reduced-motion: reduce`，命中时只画一组静态数据、不循环变形。

## 9. 本地历史记录

**存储约定**：

| 项 | 值 |
|---|---|
| `STORAGE_KEY` | `"persona-test-history"` |
| `MAX_HISTORY` | `10` |
| 结构 | `Array<entry>`，**新的 `unshift` 到头部**，超 10 条 `slice(0, 10)` |
| 写失败 | 隐私模式等场景 `try/catch` **静默忽略**，不影响本次结果展示 |

**`entry` 字段（`version: 3`）**：

```json
{
  "id": 1735689600000,
  "time": 1735689600000,
  "persona": "重力",
  "scores": { "gravity": 28, "buoyancy": 12, ... },
  "totals": { "gravity": 21, "buoyancy": 6, ... },
  "duration": 73400,
  "questionIds": ["q3", "q17", ...],
  "questionCount": 20,
  "version": 3
}
```

- `scores` 是**归一化后的百分比**（结果页直接用）
- `totals` 是原始分（`buildSortedScores` 平分时用它决胜）
- `questionIds` / `questionCount` 用于列表显示「本次抽到 20 题」；**旧记录缺这两个字段时列表显示「旧版结果」**，不报错

**函数分工**：

| 函数 | 作用 |
|---|---|
| `loadHistory()` | 读 + `JSON.parse` + `Array.isArray` 校验，异常返回 `[]` |
| `saveHistory(top, map, totals, questionIds, questionCount, duration)` | 构造 entry → `unshift` → 截断 10 条 → 写盘 |
| `renderHistory()` | 空列表渲染 `li.test-history-empty`「还没有测试记录」；否则每条 = `.test-history-left`（`persona` + `meta`）+ `.test-history-time` |
| `clearHistory()` | `removeItem` + 重绘 |
| `openHistory(from)` | 记录 `historyFrom` → 重绘 → `showScreen("history")` |
| `openHistoryDetail(entry)` | **从 entry 重建 `sorted` / `map`，再调 `renderResult()`** —— 这就是「详情 100% 复用结果页」的实现 |

**列表项可点击**：`li` 带 `role="button"` + `tabindex="0"`，同时绑 `click` 与 `keydown`（`Enter` / `Space`），空格需 `preventDefault()` 防滚动。

**`openHistoryDetail` 的两个细节**：

1. 先 `buildSortedScores(map, totals)`，**为空则直接 return**（防止损坏记录把结果页渲染成空白）
2. `duration` 取 `typeof entry.duration === "number" ? entry.duration : null` —— 旧记录没用时字段时传 `null`，让结果页留空

## 10. 脚本加载顺序

```
body 顶部：loader.js
body 底部：test-common.js → test.js → page-test.js → page.js
```

| 顺序约束 | 原因 |
|---|---|
| `test-common.js` 最先 | `test.js` 与 `page-test.js` **都在加载期**写 `const App = window.TestApp` |
| `page-test.js` 在 `page.js` 之前 | 它要先 `App.register("test", …)`，否则 `renderers[page]` 不存在 |
| `page.js` 永远最后 | 它触发 `App.render()` 并回调 `__testPageReady()` |

> 详见 `公共骨架-README.md` §7。**不要照抄博客或工具的顺序**。

## 11. 样式文件与区块

| 文件 | 与其余三站的关系 |
|---|---|
| `css/common/loader.css` | **字节完全相同**（四站一份） |
| `css/common/init.css` | 独立版本：`--page-max-width: 1600px`（其余三站 1350px），无 `--color-scrim-deep` |
| `css/common/nav.css` | 与游戏 / 工具**字节完全相同** |
| `css/common/base.css` | 独立版本：**没有「聚光灯卡片」段**（`.spotlight-card` 只存在于博客/游戏/工具三份） |
| `css/test/test.css` | 本项目独有，13 个区块 |

**`test.css` 区块顺序**（新增样式请在「响应式」区块之前插入）：

```
顶部右侧返回入口 → 测试页返回入口 → 内页首屏（标签/标题/引言）
→ 内页主体容器 → 空状态/加载失败提示 → 测试卡片
→ 开场：左侧文案 + 右侧雷达图骨架 → 答题阶段 → 结果阶段
→ 结果阶段：内容分析（次要维度折叠面板）→ 结果阶段：十二维占比雷达图
→ 历史阶段 → 响应式
```

## 12. 部署相关文件

| 文件 | 行数（快照） | 内容 |
|---|---|---|
| `sitemap.xml` | 10 | 1 个 `<url>`（`https://character.ykdx.us.ci/`），`lastmod: 2026-12-01`、`changefreq: monthly`、`priority: 1.0` |
| `robots.txt` | 11 | `User-agent: *` / `Allow: /` / `Disallow: /data/` / `Sitemap: https://character.ykdx.us.ci/sitemap.xml` |

> 人设测试是**纯单页应用**（四个视图同页切换，无独立 URL），因此 sitemap 只收录首页。**没有 `_headers`**（无敏感头需求）。
> ⚠️ 本站 `changefreq` 是 `monthly`（题库变动频率低），与工具站的 `weekly` 不同——**不要照抄工具站**。

## 13. 静态资源

```
人设测试/static/img/
├── avatar/                # avatar.png, avatar.webp
└── icons/                 # gallery.svg, github.svg, mail.svg, qq.svg, wechat.svg, douyin.svg, bilibili.svg
```

页脚六个社交图标的链接与四站约定一致（GitHub / 抖音 / B站 为外链，微信 / QQ / 邮箱为 `https://ykdx.us.ci/contact#<id>` 站内锚点），详见 `参考-README.md` §2。

## 14. 改这里的常见任务

| 想做的事 | 改哪里 |
|---|---|
| 加题 | `data/test.json` 的 `questions[]` 追加，`scores` 键必须是维度 `id` |
| 改维度名称 / 描述 | `data/test.json` 的 `dimensions[]` **+ `page-test.js` 的 `DIMENSIONS`（开场图标签）** |
| 加/删维度 | 三处：`test.json` 的 `dimensions`、`page-test.js` 的 `DIMENSIONS`、`test.css` 里雷达图/标签的间距（**当前 12 维是按 `360/12 = 30°` 算的，改数量必须重算角度**） |
| 改题数模式 | `index.html` 的 `[data-count]` + `test.js` 的 `INTRO_DESCS` |
| 改历史条数 | `test.js` 的 `MAX_HISTORY`（默认 10） |
| 清空用户历史 | 删除 `localStorage` 键 `persona-test-history` |
| 改计分权重 | `test.json` 各选项的 `scores` 数值（**归一化会自动适配，不用改 JS**） |
| 改归一化 / 舍入 | `test.js` 的 `normalizeToPercent()`（**最大余数法那一段不要删**，否则总和不再是 100%） |
| 改雷达图大小 / 位置 | `CX/CY/R_INNER/R_MID/R_OUTER/R_LABEL` —— **`page-test.js` 与 `test.js` 各一份，共 8 处** |
| 改开场雷达图动画节奏 | `page-test.js` 的 `DURATION`（默认 3000ms）、`easeInOutCubic` |
| 改结果雷达图最小值 | `test.js` 的 `MIN_RATIO`（默认 0.2，避免 0 分维度塌到圆心） |
| 改用时显示格式 | `test.js` 的 `formatDuration()` |
| 加一个视图 | `index.html` 加 `<article class="test-card" id="…" hidden>` + `showScreen()` 加一行 + `test.js` 的 DOM 引用与绑定 |