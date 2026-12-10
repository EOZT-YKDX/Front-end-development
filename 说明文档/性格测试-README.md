# 前端开发 · 性格测试

> 改性格测试前先读 `铁律-README.md`。跨项目共享内容见 `公共骨架-README.md`。

## 1. 项目定位

**纯单页应用**（无独立 URL、无后端），域名 `https://character.ykdx.us.ci`。四个视图（开场 / 答题 / 结果 / 历史）同页切换，并在开场视图内提供**三种测试类型**切换：

| `type` | 展示名 | 数据文件 | 维度 / 轴 | 题量 | 题型 |
|---|---|---|---|---|---|
| `cat`（默认） | Cati 小猫 | `data/cat.json` | 8 个猫系维度 | 60 | 双选项（每题自带 `options` + `scores`） |
| `mbti` | MBTI | `data/mbti.json` | 4 轴 → 16 型人格 | 40 | 5 点量表（全局 `scale`，每题声明 `axis`/`pole`/`reverse`） |
| `persona` | 情感人设 | `data/persona.json` | 12 个情感维度 | 71 | 双选项（每题自带 `options` + `scores`） |

> 三类型共用同一套答题 / 计分 / 结果 / 历史引擎（`test.js`），只是数据来源与「双选项 vs 量表」两种渲染路径不同。**结果全程本地计算，只写入浏览器 `localStorage`**。

## 2. 文件结构（行数为快照，会漂移）

| 文件 | 行数 | 说明 |
|---|---|---|
| `index.html` | 270 | 入口，四视图 + 类型切换按钮（`data-type`）+ 题数按钮（`data-count`） |
| `data/site.json` | 12 | `nav_title`（「遇见未知的自己」）+ `footer` |
| `data/cat.json` | 571 | Cati 小猫：8 维 + 60 题 |
| `data/persona.json` | 2506 | 情感人设：12 维 + 71 题 |
| `data/mbti.json` | 661 | MBTI：4 轴 + 16 型 + 5 点 `scale` + 40 题 |
| `static/css/common/loader.css` | 753 | 与其余三站**字节相同** |
| `static/css/common/init.css` | 178 | 独立版本：`--page-max-width: 1600px` |
| `static/css/common/nav.css` | 523 | 与游戏 / 工具**字节相同** |
| `static/css/common/base.css` | 372 | 独立版本：**无「聚光灯卡片」段** |
| `static/css/test/test.css` | 1969 | 本项目独有，13 个区块 |
| `static/js/common/loader.js` | 165 | 与其余三站字节相同 |
| `static/js/common/test-common.js` | 224 | 导出 `window.TestApp` |
| `static/js/test/test.js` | 1666 | 答题 / 计分 / 结果 / 历史核心 |
| `static/js/test/page-test.js` | 271 | `App.register("test", …)` + 开场雷达图 |
| `static/js/test/page.js` | 45 | 触发 `App.render()` 并回调 `__testPageReady()` |
| `sitemap.xml` | 10 | 1 个 `<url>`（单页应用） |

> 另有 `robots.txt`（11 行）不计入上表。**性格测试没有 `_headers`**。

## 3. 数据文件（三个题库 + site.json）

### 3.1 顶层结构（无包裹键）

三个题库 JSON **都是顶层裸键**（无 `test` / `cat` / `persona` 包裹），与 `App.register("test", …)`、`<body data-page="test">` 三方一致。每个题库含 `label` / `title` / `lead` / `intro`：

```json
{
  "label": "Cati / 测试",
  "title": "测测你的 Cati",
  "lead": "……",
  "intro": {
    "title": "……",
    "desc": "……",
    "descSub": "……",
    "descs": { "20": "……", "40": "……", "60": "……" }
  },
  "dimensions": [ /* cat 8 项 / persona 12 项 */ ]
}
```

> 开场文案（`intro.desc` / `intro.descSub` / `intro.descs[20/40/60]`）现在**读自 JSON**，不再硬编码在 JS 里（旧的 `INTRO_DESCS` 已删除）。加题数模式只需改 JSON 的 `descs` + HTML 的 `[data-count]` 按钮。

### 3.2 `cat.json` / `persona.json` 的 `dimensions[]`

每项含 `id` / `name` / `tagline`（一句话）/ `desc`（长段落，结果页与折叠面板共用）。**顺序即雷达图顶点顺序**。

- **Cati 8 维**：孟买猫 `black` / 金渐层 `golden` / 银渐层 `silver` / 奶牛猫 `cow` / 布偶 `ragdoll` / 暹罗 `siamese` / 狸花 `tabby` / 橘猫 `orange`。
- **情感人设 12 维**：重力 `gravity` / 浮力 `buoyancy` / 电波 `radio` / 深海 `deepsea` / 月光 `moonlight` / 地雷 `landmine` / 郁娇 `melancoly`（**注意 `id` 少一个 `h`，历史拼写勿「修正」**）/ 傲沉 `tsunsink`（自定义拼写，非 `tsundere`）/ 清醒 `sober` / 守护 `guardian` / 依赖 `dependent` / 轻浮 `frivolous`。

**`questions[]`（双选项）**：每题 `id` / `text` / `options`，每个选项 `text` + `scores`：

```json
{ "id": "q1", "text": "……",
  "options": [
    { "text": "……", "scores": { "gravity": 3, "guardian": 1 } },
    { "text": "……", "scores": { "buoyancy": 3, "sober": 1 } }
  ]
}
```

- `scores` 的键**必须是 `dimensions` 里的 `id`**，否则计分时被 `if (dimId in totals)` 静默丢弃。
- 一个选项通常「主维度 +3、副维度 +1」；**同一题内各选项的主维度应尽量分散**，否则抽题时维度覆盖失衡。

### 3.3 `mbti.json` 的 `axes[]` / `personalities` / `scale`

**`axes[]`（4 项）**，每项 `id` / `name` / `poles[2]`（每极 `id` + `name`）：

| 轴 `id` | 左极 | 右极 |
|---|---|---|
| `EI` | `E` 外向 | `I` 内向 |
| `SN` | `S` 实感 | `N` 直觉 |
| `TF` | `T` 思考 | `F` 情感 |
| `JP` | `J` 判断 | `P` 知觉 |

**`personalities`**：以 16 个四字母 `code`（`INTJ` / `INTP` / …）为键的对象，每项 `name` / `tagline` / `desc`。结果按 `axes` 逐轴比较两极得分拼出 code 后查表。

**`scale`（5 点量表，全局共用）**：`非常不同意(-2)` / `不同意(-1)` / `不确定(0)` / `同意(1)` / `非常同意(2)`。

**`questions[]`（40 题，非多选）**：每题 `id` / `axis` / `pole` / `reverse` / `text`（陈述句）。选项由 `scale` 统一提供，`pole` 表示该题正向计分到哪一极，`reverse: true` 时把量表值取反。

## 4. 测试类型切换

- HTML：`#testTypeSwitch` 内含 `.test-type-slider` 滑块 + 三个 `button.test-type-btn`（`data-type="cat" | "mbti" | "persona"`）。
- JS：`switchType(type)` 更新 `activeType`，`applyActiveTestMeta()` 重写开场 kicker / 标题 / 说明，`rebuildIntroRadar()` 用 `radarNamesForActive()` 按当前类型重建开场雷达图，`syncTypeSwitchUI()` / `syncTypeSlider()` 同步按钮选中态与滑块位移。
- 默认类型为 `cat`（`let activeType = "cat"`）。

## 5. 题数模式与开场文案

开场三个题数按钮（HTML）：`data-count="20" | "40" | "60"`。

**流程**：点「开始测试」→ 隐藏 `#testStartActions`、显示 `#testModes` → 点题数按钮 → `startTest(count)` → `currentCount` 被记住（`PROGRESS_KEY` 持久化），下次沿用。

**文案切换**（`introDescForCount(count)` 读 JSON 的 `intro.descs[count]`，缺省回退 `intro.desc`）：

| 函数 | 用于 | 延迟 |
|---|---|---|
| `scheduleIntroDesc(count, delay)` | 悬停 / 聚焦 / 移出 / 失焦（快速划过只在最后一处生效） | `INTRO_DESC_DELAY = 200ms` |
| `applyIntroDesc(count)` | 点击开始、返回等确定性操作（清掉待执行任务） | 立即 |

`reserveIntroDescHeight()`：实测默认文案与三种模式文案的最大 `offsetHeight` 写入 `min-height`，防「1 行 ↔ 2 行」切换时下方按钮跳动。

## 6. 抽题算法（两套，按类型分流）

### 6.1 `pickRandomQuestions(pool, count)` —— cat / persona

**按维度分层轮转，不是纯随机**：

1. 按 `dimensions` 建 N 个候选池，每题只要某选项能给某维度计分就进该维度池（同题同维度只进一次，`covered` 去重）
2. 每池先 `shuffle`
3. 轮转抽取：每轮按 `shuffle(dims)` 顺序各维度各取一题（`used[q.id]` 防重复），直到取满 `count`
4. 轮转取不满时用剩余题随机补齐
5. 最后整体再 `shuffle` 一次打散维度顺序

> 保证**每个维度至少有一道能为之计分的题**，避免「抽到 20 题但某维度 0 分」导致雷达图塌陷。

### 6.2 `pickMbtiQuestions(pool, count)` —— mbti

按 `axes` 建「正向 / 反向」两个桶（`forward[id]` / `reverse[id]`），轮转抽取保证每条轴都有正反向题覆盖，避免「某轴全是正向题」造成的系统性偏差。

`shuffle()` 是 Fisher-Yates，**不修改原数组**（先 `slice()`）。

## 7. 计分

### 7.1 cat / persona：三段式（原始分 → 得分率 → 最大余数法）

**三步都不能省**，是全项目最容易改错的地方：

1. **`computeTotals()`**：对本次抽中的题累加 `totals[dimId]`（用户所选选项的 `scores`）与 `maxPossible[dimId]`（该题所有选项中该维度的**最大值**）。
2. **`normalizeToPercent(totals, maxPossible)`**：`rates[id] = totals/maxPossible`（得分率）→ `exact[id] = rates/rateSum * 100`（归一化到 100%）。`rateSum <= 0`（全 0 分）时退化为平均分配。
3. **最大余数法归整**：`exact` 取 `floor` 求和，`100 - allocated` 为待分配余数，按「小数部分降序 → 精确值降序」排序，前 `remain` 个各 +1。

> 效果：N 个维度加起来**恒等于 100%**，不会出现 99% / 101%。

**`buildSortedScores(map, totals)`**：按百分比降序；百分比相同按原始分决胜，保证同一组答案结果稳定。

### 7.2 mbti：轴计分 + 查表

- `mbtiScaleValue(q, idx)`：`scale[idx].value * (q.reverse ? -1 : 1)`，累加到 `poleTotals[`q.pole`]`。
- `computeMbtiTotals()`：按 8 个极（E/I/S/N/T/F/J/P）汇总。
- `buildMbtiResult(totals)`：逐轴比较两极得分，高者入 code（`EI`/`SN`/`TF`/`JP` 各取一字母），拼出四字母后查 `personalities[code]`。
- `renderMbtiResult(mbti, duration)`：结果页展示 code + 人格名 + `tagline` + `desc`，雷达图用 `renderResultRadar(axisMap, radarDims)`（4 轴）。

## 8. 结果页渲染（结果页与历史详情共用）

| 区域 | 写入内容 | DOM |
|---|---|---|
| 主导结果 | cat/persona：`top.id` 对应的 `name`；mbti：`code` | `#testResultPersona` |
| 一句话 | 对应 `tagline` | `#testResultTagline` |
| 百分比 | `top.value + "%"` | `#testResultValue` |
| 用时 | `formatDuration(ms)`（<60 秒按秒，否则「分 + 秒」） | `#testResultDuration` |
| 长解释 | 对应 `desc` | `#testResultDesc` |
| 质量提示 | `assessAnswerQuality` 命中时显示 | `#testQualityWarning` |
| 次要维度 | `renderAnalysis(sorted)`：第 2/3/4 名 | `#testAnalysis` |
| 雷达图 | `renderResultRadar(map, dims)` | `#testResultRadar` |

**`durationMs` 三态**（历史详情能复用的关键）：`number` → 正常显示；`null` → 留空（旧记录没用时）；`undefined` → `Date.now() - startedAt` 现算。

**`renderAnalysis(sorted)`**：最多 3 个折叠卡片（开关按钮 + 折叠区）。`aria-expanded` / `aria-hidden` 与 `is-open` 同步；**事件用委托**绑在 `#testAnalysis` 容器上（`e.target.closest(".test-analysis-toggle")`），重绘无需重新绑。

**作答质量检测 `assessAnswerQuality(duration)`**（结果页与历史共用）：检测「答题过快（平均 <1.5 秒）/ 连续同一选项 / 长度 2 或 3 的周期重复 / MBTI 选『不确定』>50%」，命中则经 `qualityWarningText()` 提示「结果可能不准确」。

## 9. 雷达图（两套实现，维度随类型动态变化）

两处 `<svg class="radar" viewBox="0 0 240 240">`，**几何参数与 class 一致**，数据来源不同：

| 位置 | 生成者 | 数据 | 动画 |
|---|---|---|---|
| 开场 `.radar-wrapper .radar` | `page-test.js` 的 `buildRadar()` | `randomRatios()` 随机（0.2 ~ 1.0） | 每 3 秒 `easeInOutCubic` 逐帧变形 |
| 结果 `#testResultRadar .radar` | `test.js` 的 `renderResultRadar(map, dims)` | 真实占比，按 `maxValue` 归一化，最低 `MIN_RATIO = 0.2` | 无（静态） |

**维度数随类型动态更新**：

- `page-test.js` 的 `DIMENSIONS` 是 `let` 变量，`buildIntroRadar(names)` 会 `DIMENSIONS = names.slice()` 覆盖（`radarNamesForActive()` 对 mbti 返回 `axes[].name`，否则返回 `dimensions[].name`）；角度步长用 `360 / DIMENSIONS.length` 动态计算。
- `test.js` 的 `renderResultRadar(map, dims)` 接收 `dims` 参数：cat 8 / persona 12 / mbti 4。

**共用几何常量**（`page-test.js` 与 `test.js` 各写一份，**改必须改两处**）：`CX=CY=120`、`R_INNER=26`、`R_MID=52`、`R_OUTER=78`、`R_LABEL=100`，起始角 `-90°`（正上方）。

**无障碍**：开场图 `aria-hidden="true"` + `role="presentation"`；结果图 `role="img"` + `aria-label`。**减少动态**：开场图命中 `prefers-reduced-motion: reduce` 时只画一组静态数据。

## 10. 本地历史记录 + 断点续做

**存储约定**：

| 项 | 值 |
|---|---|
| `STORAGE_KEY` | `"persona-test-history"`（**历史沿用旧键名，勿改**，否则用户历史丢失） |
| `PROGRESS_KEY` | `"persona-test-progress"`（断点续做，存 `{testType, answers, current, currentQuestions, currentCount}`） |
| `MAX_HISTORY` | `10` |
| 结构 | `Array<entry>`，新的 `unshift` 到头部，超 10 条 `slice(0, 10)` |
| 写失败 | 隐私模式等 `try/catch` **静默忽略**，不影响本次结果展示 |

**`entry` 字段（`version: 3`，`testType` 区分类型）**：

```json
{
  "id": 1735689600000,
  "time": 1735689600000,
  "testType": "cat" | "mbti" | "persona",
  "persona": "孟买猫" /* 或 mbti 时为 code */,
  "code": "INTJ" /* 仅 mbti */,
  "scores": { ... } /* 归一化后百分比 */,
  "totals": { ... } /* 原始分，平分时决胜 */,
  "duration": 73400,
  "questionIds": ["q3", ...],
  "questionCount": 20,
  "version": 3
}
```

- mbti 额外存 `name` / `axisData`（`rebuildMbtiResultFromAxisData` 复用）；旧记录缺字段时列表显示「旧版结果」不报错。
- 列表项 `role="button"` + `tabindex="0"`，同时绑 `click` 与 `keydown`（Enter / Space，空格 `preventDefault()`）。

**函数分工**：`loadHistory()`（读 + 校验）/ `saveHistory()`（构造 + 截断）/ `renderHistory()` / `clearHistory()` / `openHistory()` / `openHistoryDetail()`（从 entry 重建 `sorted`/`map` 再调 `renderResult`，实现「详情 100% 复用结果页」）。

**断点续做**：`loadProgress()` / `saveProgress()` / `clearProgress()` / `updateResumeButton()`。进度只对当前 `testType` 有效（切类型后旧进度不显示），`testResume` 按钮文案含类型名。

## 11. 脚本加载顺序

```
body 顶部：loader.js
body 底部：test-common.js → test.js → page-test.js → page.js
```

| 顺序约束 | 原因 |
|---|---|
| `test-common.js` 最先 | `test.js` 与 `page-test.js` **都在加载期**写 `const App = window.TestApp` |
| `page-test.js` 在 `page.js` 之前 | 它要先 `App.register("test", …)`，否则 `renderers[page]` 不存在 |
| `page.js` 永远最后 | 触发 `App.render()` 并回调 `__testPageReady()` |

> 详见 `公共骨架-README.md` §7。**不要照抄博客或工具的顺序**。

## 12. 样式文件与区块

| 文件 | 与其余三站的关系 |
|---|---|
| `css/common/loader.css` | 字节完全相同（四站一份） |
| `css/common/init.css` | 独立版本：`--page-max-width: 1600px`（其余三站 1350px），无 `--color-scrim-deep` |
| `css/common/nav.css` | 与游戏 / 工具字节相同 |
| `css/common/base.css` | 独立版本：**没有「聚光灯卡片」段** |
| `css/test/test.css` | 本项目独有，13 个区块 |

**`test.css` 区块顺序**（新增样式请在「响应式」区块之前插入）：

```
顶部右侧返回入口 → 测试页返回入口 → 内页首屏（标签/标题/引言）
→ 内页主体容器 → 空状态/加载失败提示 → 测试卡片
→ 开场：类型切换 + 左侧文案 + 右侧雷达图骨架 → 答题阶段 → 结果阶段
→ 结果阶段：内容分析（次要维度折叠面板）→ 结果阶段：占比雷达图
→ 历史阶段 → 响应式
```

## 13. 部署相关文件

| 文件 | 行数 | 内容 |
|---|---|---|
| `sitemap.xml` | 10 | 1 个 `<url>`（`https://character.ykdx.us.ci/`），`changefreq: monthly`、`priority: 1.0` |
| `robots.txt` | 11 | `User-agent: *` / `Allow: /` / `Disallow: /data/` / `Sitemap: …` |

> 纯单页应用（四视图 + 三类型同页切换，无独立 URL），sitemap 只收录首页。**没有 `_headers`**。
> ⚠️ 本站 `changefreq` 是 `monthly`（题库变动频率低），与工具站的 `weekly` 不同——**不要照抄工具站**。

## 14. 静态资源

```
性格测试/static/img/
├── avatar/                # avatar.png, avatar.webp
└── icons/                 # gallery.svg, github.svg, mail.svg, qq.svg, wechat.svg, douyin.svg, bilibili.svg
```

页脚六个社交图标的链接与四站约定一致（GitHub / 抖音 / B站 外链，微信 / QQ / 邮箱为 `https://ykdx.us.ci/contact#<id>` 站内锚点），详见 `参考-README.md` §2。

## 15. 改这里的常见任务

| 想做的事 | 改哪里 |
|---|---|
| 给 cat / persona 加题 | `data/cat.json` 或 `data/persona.json` 的 `questions[]` 追加，`scores` 键必须是维度 `id` |
| 给 mbti 加题 | `data/mbti.json` 的 `questions[]` 追加，`axis` / `pole` 必须已存在，`reverse` 控制正反向 |
| 改维度名称 / 描述 | 对应 `data/<type>.json` 的 `dimensions[]`（**开场/结果雷达图标签都读 JSON，无需再改 JS**） |
| 加/删维度 | `data/<type>.json` 的 `dimensions` + 确认 `test.css` 雷达图/标签间距（角度由 `360/N` 动态算，`test.css` 的固定间距需按新 N 复核） |
| 改题数模式 | `index.html` 的 `[data-count]` + 对应题库 `intro.descs[count]` |
| 改历史条数 | `test.js` 的 `MAX_HISTORY`（默认 10） |
| 清空用户历史 / 进度 | 删除 `localStorage` 键 `persona-test-history` / `persona-test-progress` |
| 改 cat/persona 计分权重 | 题库各选项 `scores` 数值（归一化自动适配，不用改 JS） |
| 改归一化 / 舍入 | `test.js` 的 `normalizeToPercent()`（**最大余数法不要删**） |
| 改 mbti 计分 | `data/mbti.json` 的 `scale` 各 `value`（或 `test.js` 的 `computeMbtiTotals`） |
| 改雷达图大小 / 位置 | `CX/CY/R_INNER/R_MID/R_OUTER/R_LABEL` —— `page-test.js` 与 `test.js` 各一份，共 8 处 |
| 改开场雷达图动画节奏 | `page-test.js` 的 `DURATION`（默认 3000ms）、`easeInOutCubic` |
| 改结果雷达图最小值 | `test.js` 的 `MIN_RATIO`（默认 0.2） |
| 改用时显示格式 | `test.js` 的 `formatDuration()` |
| 改作答质量阈值 | `test.js` 的 `assessAnswerQuality()` |
| 加一个视图 | `index.html` 加 `<article class="test-card" id="…" hidden>` + `showScreen()` 加一行 + `test.js` 的 DOM 引用与绑定 |