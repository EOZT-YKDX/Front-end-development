# 前端开发 · 前端小游戏

> 改小游戏前先读 `铁律-README.md`。跨项目共享内容见 `公共骨架-README.md`。

## 1. 结构

```
index.html                  # 唯一页面：列表区 + 5 个游戏面板（iframe）
data/games.json             # 分类/卡片数据（id 必须与面板 id、游戏目录名一致）
data/site.json
static/js/common/game-common.js    # GameApp 命名空间
static/js/common/loader.js
static/js/games/page.js            # 入口：读数据 → GameApp.render
static/js/games/page-games.js      # 渲染卡片（App.register("games", ...)）
static/js/games/games.js           # 交互：搜索、抽屉、面板切换、iframe 懒加载、重开、全屏
static/css/games/games.css         # 全部样式
games/<id>/{index.html,css/style.css,js/*.js}   # 5 个独立游戏，互不依赖
```

## 2. 面板切换与 iframe 懒加载（`games.js` 核心）

| 函数 | 作用 |
|---|---|
| `openGamePanel(name)` | 隐藏全部 `.game-panel` → 显示 `#panel-<name>` → **首次打开时才把 `iframe[data-src]` 赋给 `src`** → 隐藏首屏 → `scrollToView()` |
| `closeGamePanel()` | 恢复列表、清除侧边栏高亮、滚动回原卡片（`findActiveCard()`，卡片被搜索隐藏时退回列表顶部） |
| `filterGames(keyword)` | 逐分类统计命中数，整块全不中则 `category.hidden = true` |
| `syncSidebarActive(name)` | 抽屉内对应条目加选中态 |
| `renderSidebarMenu(categories)` | 侧边栏复用卡片分组数据，可重复调用 |
| `syncGameHints()` | 桌面/移动提示文案切换，读 `data-hint-mobile` 并缓存 `data-hint-desktop` |
| `bindFrameLoading(panel)` | 给 `iframe[data-src]` 绑 `load`，`load` 时**不再立即收起提示**，而是挂 `READY_FALLBACK_MS`（15s）兜底定时器；真正收起靠子页面 `postMessage({type:"game-ready"})`（`dataset.loadingBound` 防重复绑定） |
| `showFrameLoading(panel)` | 记录本次目标地址到 `dataset.loadingFor`，清掉旧兜底定时器，显示「正在加载游戏，请稍后」 |
| `window` 的 `message` 监听 | 收到 `game-ready` 后按 `frame.contentWindow === event.source` 精确定位来源面板，清定时器并收起提示；非本站 iframe 的同名消息一律忽略 |
| `scrollToView(el, extraGap)` | 用 `--nav-height` Token 计算偏移，`behavior:"smooth"` |
| `window.__gamePageReady` | 由 `page.js` 在数据渲染后调用：绑卡片入口、重绘抽屉、重跑搜索 |

**`data-game-action` 按钮**（`restart` / `fullscreen`）在 `index.html` 里**静态写死**（5 个面板各一对）：

| 动作 | 行为 |
|---|---|
| `restart` | 先 `showFrameLoading(panel)` 显示「正在加载游戏，请稍后」，再 `frame.src = frame.getAttribute("data-src")` 刷新 iframe，等新一局上报 `game-ready` 后才收起提示，并在 `[data-game-message]` 写「已重新开始本局」 |
| `fullscreen` | 对 `.game-frame-stage` 调 `requestFullscreen()`，失败时写「当前浏览器不支持全屏」+ `.is-error` |

> ⚠️ 两者都只作用于 `activeGameName` 对应的面板，**必须先打开面板再点按钮**。

### 载入提示的就绪协议（改游戏必读）

`load` 事件只代表**文档解析完毕**，此时游戏常仍在异步准备资源：`mambo` 要先 `await config.detectFruits()` 逐张探测 `1.webp`…（无 `fruits.json` 时最多 30 次串行请求），`endless-run` 要先建 WebGL 渲染器。若在 `load` 就收起提示，用户会看到**一块空画布 + 无提示**。

因此约定为「子页面主动上报」：

| 环节 | 位置 | 行为 |
|---|---|---|
| 父页面挂兜底 | `games.js` 的 `armReadyFallback()` | `load` 后启动 `READY_FALLBACK_MS = 15000` 定时器，防止子页面异常时提示永久遮挡画布 |
| 子页面上报进度 | `mambo/js/main.js` 的 `notifyProgress(ratio)` → `config.js` 的 `detectFruits(onProgress)` | `postMessage({ type: 'game-progress', value })`，只报真实做完的量（已检查完的编号 / 探测上限） |
| 子页面发信号 | 各 `games/<id>/js/main.js` 末尾的 `notifyReady()` | `window.parent.postMessage({ type: 'game-ready' }, '*')` |
| 父页面收信号 | `games.js` 的 `message` 监听 | 用 `frame.contentWindow === event.source` 校验来源；`game-progress` 走 `setProgress()`，`game-ready` 清定时器、补到 100 后交给 `revealGame()` |

`game-ready` 到达后**不再立刻隐藏提示层**，而是走一段「进度条走满 → 淡入」的收尾序列，保证进度条先完整显示到 100% 才露出游戏，且**不造假进度**：

1. `setProgress(loading, 100)`：仍由真实 `game-ready` 触发，进度条填充从当前值过渡到 100%。
2. `revealGame(loading)`：`transitionMs()` 读进度条填充当前 `transitionDuration` + `transitionDelay`，用 `setTimeout` 等它走完（不硬编码时长）。
3. 进度条到 100% 后，给 `.game-frame-loading` 加 `is-revealing`（`opacity:0` + `pointer-events:none`，360ms 淡出）——不改 iframe 透明度，而是淡出盖在舞台上的提示层，视觉等价于游戏淡入。
4. 淡出完成后才 `loading.hidden = true`。
5. `showFrameLoading()` 用 `WeakMap` 清理每块提示层排队中的定时器并移除 `is-revealing` / `is-done`，避免重开打断淡入时残留上一轮状态。`prefers-reduced-motion: reduce` 下所有过渡时长归零，序列瞬间走完、无动画直接显示。

**新增游戏必须调用 `notifyReady()`**，且调用点要放在「资源就绪 + 输入已绑定 + 首帧已绘制」之后：

| 游戏 | 调用点 |
|---|---|
| 合成曼波 | `boot()` 内 `await config.detectFruits()` 之后、`requestAnimationFrame(frame)` 之后 |
| 2048 | `startGame()` 之后（初始方块已生成） |
| 贪吃蛇 | `init()` 内 `setupReady()` 之后 |
| 打砖块 | `showOverlay(...)` 与 `requestAnimationFrame(frame)` 之后 |
| 无尽跑酷 | `init()` 内 `resizeRenderer()` 之后 |

> 同步初始化的游戏可能**在 `load` 之前**就上报，此时 `bindFrameLoading` 的 `load` 回调会因 `loading.hidden` 为真而跳过挂定时器。

**其他交互细节**：

- **Esc 关闭面板**：`keydown` 监听 `Escape`，仅当 `activeGameName` 非空时 `closeGamePanel()`
- **`ready: false` 的游戏**：`data/games.json` 里 `ready` 为假的条目在抽屉中渲染成 `.sidebar-menu-link.is-idle`，点击 `preventDefault()` 不做跳转 —— 用来预留「未上线」位（当前 5 个游戏全部 `ready: true`）
- **窗口尺寸变化**：`resize` / `orientationchange` 都触发 `syncGameHints()`

**搜索面板**（`games.js` 顶部 + `game-common.js` 的 `bindScrollHide()`）：

| 行为 | 说明 |
|---|---|
| 展开/收起 | `openSearch()` 给 `#searchPanel` 加 `.active`、`#searchButton` 设 `aria-expanded="true"` 并聚焦 `#searchInput`；`closeSearch()` 反向；`toggleSearch()` 二选一 |
| 触发 | 点 `#searchButton` 切换、点面板外收起、Esc 收起（并关闭抽屉） |
| 提示符图标 | `.game-search-prompt` 为**放大镜 SVG**（`viewBox="0 0 24 24"`，16px，`stroke="currentColor"` 继承 `--color-signal`），尺寸定义在 `games.css` 的 `.game-search-prompt svg` |
| 输入筛选 | `#searchInput` 的 `input` → `filterGames()`（按名称/描述/`data-game` 匹配，见上表） |
| 滚动同步 | `game-common.js` 的 `bindScrollHide()` 给 `.site-nav` 与 `#searchPanel` 同时切 `is-scroll-hidden`，见 `公共骨架-README.md` §5 |

**iframe 结构模板**（加新游戏必须照抄）：

```html
<div class="game-frame-stage">
  <iframe title="..." data-src="./games/<id>/index.html" loading="lazy" allow="fullscreen"></iframe>
  <div class="game-frame-loading" data-game-loading hidden>
    <span>正在加载游戏，请稍后</span>
    <div class="game-frame-progress" data-game-progress role="progressbar" aria-label="加载进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" style="--pg-value: 0">
      <span class="game-frame-progress-fill"></span>
    </div>
  </div>
</div>
```

> 提示行是**纵向 flex**：文字一行、进度条一行。轨道 `.game-frame-progress` 的 `--pg-value`（0–100）由 `games.js` 的 `setProgress()` 写入，填充条 `.game-frame-progress-fill` 靠 `translate` 位移露出，未到的部分被轨道 `overflow: hidden` 裁掉。**初始值写在 HTML 上**，脚本没跑也能看见文字与轨道。

> **必须写 `data-src` 而不是 `src`**（否则懒加载失效，见 `铁律-README.md` 第 7 条）。
> **必须带 `data-game-loading` 提示行**（否则静默缺失载入提示，见 `铁律-README.md` 第 8 条）。

## 3. 五个游戏的技术对照

| 游戏 | 目录 | 渲染 | 关键实现 |
|---|---|---|---|
| 合成曼波 | `games/mambo/` | Canvas 2D | **Matter.js 0.20.0（CDN）物理合成**；图片按 `1.webp`…`10.webp` 探测加载 |
| 2048 | `games/2048/` | DOM 网格 | 纯网格算法，无 Canvas |
| 贪吃蛇 | `games/snake/` | Canvas 2D | 固定时间步长循环 |
| 打砖块 | `games/breakout/` | Canvas 2D | 自写碰撞（`physics.js`） |
| 无尽跑酷 | `games/endless-run/` | **Three.js** 3D | 队伍人数运算门、金币累计、难度分级 |

**各游戏文件职责**（模块划分统一：`config / game / physics / renderer / input / main`）：

### 合成曼波 `games/mambo/js/`

| 文件 | 关键导出/常量 |
|---|---|
| `config.js` | `LOGICAL_WIDTH=400`、`LOGICAL_HEIGHT=640`、`LINE_Y=100`（死亡线）、`DROP_Y=48`、`DROP_COOLDOWN_MS=400`、`STEP_MS=1000/60`；`FRUITS` 由 `./fruits.json` 清单 + 图片探测动态构建；`detectFruits(onProgress)` 接收进度回调，`probeFruits` 每检查完一个编号就回调一次（`index / (index + PROBE_MISS_LIMIT)`，即已检查完的编号占「已做 + 最多还会做」的比），`loadFromManifest` 每加载完一张回调一次（`done / entries.length`），全程只报真实做完的量、比值单调递增；`DROP_NAMES=['1','2','3']`（只有前三级可掉落） |
| `physics.js` | `createPhysics()` 封装 Matter.js，暴露 `addFruit / removeFruit / allFruits / onCollisionStart / step / clear` |
| `game.js` | `createGame({physics, config, onReset})`；`handleCollisionStart()` 收集同 level 碰撞对 → `mergeQueue` → `resolveMerges()` 合成升级；`HISTORY_SIZE=3` 最近成绩；`STILL_FRAMES=20` / `OVER_LINE_FRAMES=45` 判定卡死与越线 |
| `renderer.js` | Canvas 绘制水果图 + 死亡线 |
| `main.js` | `MAX_STEPS_PER_FRAME=5`、`CRY_MS=2200`、`LIKE_MS=2000`；`flash(el,duration)` / `hidePop(el)` 控制 `cry.webp`、`like.webp` 表情弹窗；`notifyProgress(ratio)` 向父页面发 `game-progress`，`notifyReady()` 发 `game-ready` |

**侧栏重新开始**：`games/mambo/index.html` 最高分区 `.panel-item` 内含 `button#panel-restart.panel-restart`（最高分下方），`main.js` 里 `panelRestartEl` 点击调 `game.reset()` + `renderer.render(game.getState())`，与游戏结束界面的「再来一局」(`#restart`) 走同一套 `reset()`，样式中 `.panel-restart` 为满宽红色系按钮并带 `:hover` / `:active` 与窄屏媒体查询。

### 2048 `games/2048/js/`

| 文件 | 关键导出/常量 |
|---|---|
| `config.js` | `GRID_SIZE=4`、`EMPTY=0`、`START_TILES=2`、`SPAWN_VALUES=[2,4]`、`SPAWN_FOUR_CHANCE=0.1`、`SCORE_KEY='2048_best'`、`TILE_COLORS` |
| `grid.js`（**纯函数，无 DOM，最易改**） | `createEmptyGrid / cloneGrid / readLine / writeLine / compressLine / mergeLine / slideLine / moveGrid / spawnRandomTile / applyMove / canMove` |
| `renderer.js` | `ensureTiles()` 只建一次 16 个 `.tile` 节点复用；`renderTile(el,value)` 改 class/颜色/数字 |
| `main.js` | `readBest / saveBest`（localStorage 异常兜底为 0）、`addScore`（超最高分立即写盘，不等 Game Over） |

### 贪吃蛇 `games/snake/js/`

| 文件 | 关键导出/常量 |
|---|---|
| `config.js` | `CELL_SIZE=20`、`GRID_COLS=GRID_ROWS=20`、`INITIAL_SPEED=140`、`COLORS`；`detectMobile()` 先看 `(pointer: coarse)` 再看 `innerWidth <= 820` |
| `game.js`（纯逻辑） | `reset / getSnake / getDirection / getNextDirection / getFood / getScore / isAlive / isWon / setDirection / update` |
| `main.js` | `STEP_INTERVAL = CELL_SIZE / INITIAL_SPEED`、`MAX_DELTA=0.25`、`BEST_KEY='snake_best'`；`BASE_CANVAS_SIZE=400`、`MAX_CANVAS_SIZE=880`、`CHROME_HEIGHT=140`、`FULLSCREEN_HEIGHT=720` |

**主循环模板**（其他游戏照抄）：

```js
function loop(timestamp) {
  if (!running) return
  if (lastTime === 0) lastTime = timestamp
  const delta = Math.min((timestamp - lastTime) / 1000, MAX_DELTA)
  lastTime = timestamp
  if (!paused) step(delta)
  animationId = requestAnimationFrame(loop)
}
```

### 打砖块 `games/breakout/js/`

| 文件 | 关键导出/常量 |
|---|---|
| `config.js` | `CANVAS_WIDTH=800`、`CANVAS_HEIGHT=600`、`PADDLE_WIDTH=120`、`BALL_RADIUS=9`、`BRICK_ROWS=5`、`BRICK_COLS=10`、`BRICK_TOP=72`、`BRICK_SIDE_MARGIN=40`、`BRICK_COLORS`、渐变背景色 |
| `physics.js` | `findBrickCollision(ball,bricks)` + `bounceOffBrick(ball,brick)`（按穿透深度决定反弹轴） |
| `main.js` | `BEST_KEY='breakout_best'`；`paddle`/`ball`/`bricks` 状态对象；`createBricks / setupCanvas / followPaddle / attachBall / launchBall / resetBricks / showOverlay / finish / loseLife / resolveWalls / resolvePaddle`；3 条命 |

### 无尽跑酷 `games/endless-run/js/`

| 文件 | 关键导出/常量 |
|---|---|
| `config.js` | `COIN_STORAGE_KEY='endless_coin'`、`INITIAL_COUNT=3`、`TEAM_START_X=0`、`BASE_SPEED=12`、`SPEED_PER_METER=0.012`、`MAX_SPEED=20`、`TRACK_LENGTH=400`、`DIFFICULTY_STEP=120`、`MAX_DIFFICULTY=6`、`TRAP_DENSITY_STEP=3`、`MAX_FRAME_DELTA=0.05`、`MAX_RENDER_FPS=isMobile?30:60`、`MAX_PIXEL_RATIO=isMobile?1.25:2`、`GAME_STATE={READY,RUNNING,OVER}`；`getSpeedForDistance()` / `getDifficulty()` / `getFormationDims(count,limit,out)` / `getFormationMetrics(columns,rows,teamX,out)` / `getUnitPosition(index,teamX,metrics,isLeader,out)` / `getUnitJitter(index)`（内部 `jitterCache` 缓存三角函数结果） / `getLeaderIndex(units,limit)`（返回最靠中心且存活的槽位下标，全灭时返回 -1）—— **`getFormationDims` / `getFormationMetrics` / `getUnitPosition` 三个函数都支持传入 `out` 复用对象，不传才新建** |
| `game.js` | `state` 含 `units[]`（每个 `{alive}`）、`teamX`、`teamTargetX`、`currentCount`、`crowdVersion`、`runDistance`、`coinTotal`；`setTeamCount()` 处理 `+ - * /` 运算门；`onCoinChange` 回调写 `localStorage`；每帧开销有三处缓存：`getFormation()`（按 `teamX` + 人数缓存阵型行列与间距）、`getLeaderIndexCached()`（按 `crowdVersion` 缓存领队下标）、`leaderSnapshotBuffer` / `leaderPosition` / `unitPosition` 复用坐标对象 |
| `input.js` | `bindInput(stageEl, game, options)`；键盘用 `Set` 记录按住方向避免 keydown 重复叠加；`touchstart/move/end` 支持滑动换道 |
| `renderer.js` | `createRenderer(canvas, stageEl)`（Three.js 场景、门牌贴图、赛道纹理）；`layoutCrowd(teamX,units,version)` 把实例矩阵存成「相对队伍中心」的坐标，横移只改 `crowd.position.x`（`columns` / `rows` / `spacingX` 均未变时直接短路，纯横移不重写矩阵），`lastColorFlags[]` 逐实例比对后才写颜色缓冲，`invalidateCrowd()` 清空标记强制重排 |
| `main.js` | `syncUi()` 用 `shownUi` 缓存避免每帧写 DOM；`togglePause / showStartOverlay / showPauseOverlay / handleFinish / layoutCrowd / requestRender / resetTimeBaseline / frame / resizeRenderer`；`frame` 是唯一 rAF 循环，**整体**按 `MAX_RENDER_FPS` 节流（输入、玩法、排布、UI、渲染同一节奏，120Hz 屏不会白算），顺序为「输入 → 玩法 → 排布 → UI → 渲染」，用 `renderDirty` 让待命 / 暂停 / 结算等静止画面跳过提交，`resetTimeBaseline()` 在开局 / 恢复 / 重开 / 标签页切回时丢弃累积时间；监听 `storage` 事件实现多标签页金币同步 |

## 4. 五个游戏的输入约定（`input.js` 统一模式）

所有游戏的 `input.js` 都遵守「**只换算输入，不碰玩法**」的职责边界。

| 游戏 | 导出函数 | 支持的输入 | 空格暂停 | 关键常量 |
|---|---|---|---|---|
| 2048 | `bindInput(onDirection, container)` | 方向键 / WASD + Pointer Events 滑动 | ❌ **没有**（暂停/重开靠页面按钮 `#newGameButton`、`#restartButton`） | `SWIPE_MIN_DISTANCE = 24`、`SWIPE_AXIS_RATIO = 1.2` |
| 贪吃蛇 | `bindInput(...)` | 方向键 / WASD + touch 滑动 | ✅ `isPauseKey()` | `SWIPE_THRESHOLD = 20`，用 `isReversal()` 拦反向 |
| 打砖块 | `bindInput(canvas, paddle, options)` | 指针移动 / 按下（挡板跟随） | ✅ `isPauseKey()` + `onTogglePause` | 内部 `clamp()` 限位 |
| 合成曼波 | `bindInput(canvas, { onAim, onDrop })` | pointermove 瞄准 + pointerdown 下落 | ❌ **没有**（只有这两个监听） | 无（只回调） |
| 无尽跑酷 | `bindInput(stageEl, game, options)` | 左右键换道 + 滑动 | ✅ `isPauseKey()` + `options.onTogglePause` | `pressedKeys` 用 `Set` 防重复叠加 |

**共同点（新增游戏照抄即可）**：

1. **`input.js` 只做「输入 → 意图」的换算，不碰玩法**：2048 只吐 `'up'|'down'|'left'|'right'`，曼波只回调 `onAim(x)` / `onDrop(point)`，跑酷只改 `game` 的换道目标。要加手柄、加屏幕按钮，只改 `input.js` 即可。
2. **三个有暂停的游戏统一用 `isPauseKey(event)`**：判定 `event.code === 'Space' || event.key === ' '`，且 `event.repeat` 时直接返回，避免长按连发（打砖块与跑酷都先 `preventDefault()` 再判 `repeat`）。**2048 和曼波没有暂停概念**。
3. **坐标系换算必须用 `getBoundingClientRect()` + 缩放比**，不能直接用 `event.clientX`：
   ```js
   const rect = canvas.getBoundingClientRect()
   const scaleX = CANVAS_WIDTH / rect.width
   const pointerX = (event.clientX - rect.left) * scaleX
   ```
   曼波要同时算 `scaleX / scaleY`（逻辑尺寸 `400 × 640` 与画布显示尺寸不同）；打砖块只算 `scaleX`，并在 `rect.width === 0`（画布被隐藏）时直接 `return` 防除零。
4. **滑动/拖拽用 Pointer Events**：2048 的滑动、打砖块的挡板、曼波的瞄准全部走 `pointer*` 事件，一套 API 覆盖鼠标/触摸/触控笔。**只有贪吃蛇和跑酷仍用 `touch*` 事件**。
5. **返回值不统一**：2048 / 贪吃蛇 / 打砖块 / 曼波返回**解绑函数**；无尽跑酷返回 `{ update, reset }`（需要每帧 `update()` 推进按住方向的位移），**没有解绑函数**。要统一时先改 `endless-run/js/main.js` 里的调用处。

## 5. 本地存储键汇总（清档 / 改键名时对照）

5 个游戏各自独立，**键名互不冲突，也不共用前缀**。

| 游戏 | 键名 | 定义位置 | 存储内容 |
|---|---|---|---|
| 贪吃蛇 | `snake_best` | `games/snake/js/main.js`（`BEST_KEY` 常量） | 最高分（纯数字字符串） |
| 2048 | `2048_best` | `games/2048/js/config.js`（`SCORE_KEY`） | 最高分 |
| 打砖块 | `breakout_best` | `games/breakout/js/main.js`（`BEST_KEY` 常量） | 最高分 |
| 合成曼波 | `wm_best` | `games/mambo/js/game.js`（模块内常量） | 最高分 |
| 合成曼波 | `wm_history` | `games/mambo/js/game.js`（模块内常量） | 最近 3 局成绩（JSON 数组） |
| 无尽跑酷 | `endless_coin` | `games/endless-run/js/config.js`（`COIN_STORAGE_KEY`） | 累计金币 |

**键名有 3 种定义方式**：

- `main.js` 内联常量（蛇 `snake_best`、砖块 `breakout_best`）
- `config.js` 导出常量（2048 `SCORE_KEY`、跑酷 `COIN_STORAGE_KEY`）
- `game.js` 内联常量（曼波 `wm_best` / `wm_history`）

**想统一改名得分别改这 6 处**，无跨游戏引用。

**跑酷额外有跨标签页同步**：`main.js` 的 `handleStorage(event)` 用 `event.key !== config.COIN_STORAGE_KEY` 过滤，然后 `window.addEventListener('storage', handleStorage)` 注册。**它引用的是 `config.COIN_STORAGE_KEY` 而非硬编码字符串**，所以只改 `config.js` 一处即自动生效。

## 6. 小游戏相关静态资源

```
前端小游戏/static/img/
├── mambo/                 # 1.webp … 10.webp（10 个水果等级）+ cry.webp + like.webp（表情弹窗），共 12 个文件
├── avatar/                # avatar.png, avatar.webp
└── icons/                 # gallery.svg, github.svg, mail.svg, qq.svg, wechat.svg, douyin.svg, bilibili.svg
```

**关键点**：

- **合成曼波水果图路径**：`前端小游戏/static/img/mambo/`，`config.js` 里写 `IMAGE_DIR = '../../static/img/mambo'`（相对 `games/mambo/` 解析）。**移动该目录必须同步改这一行**。
- `cry.webp` / `like.webp` 与水果编号图同目录，所以 `PROBE_MAX_INDEX = 30` 的探测不会误把它们当水果（探测只拼 `1.webp` 这种纯数字名）。

## 7. 部署相关文件

| 文件 | 行数（快照） | 内容 |
|---|---|---|
| `sitemap.xml` | 50 | **6 个 `<url>`**：首页（`priority 1.0` / `weekly` / `lastmod 2026-12-01`）+ 5 个游戏页（`games/mambo|2048|snake|breakout|endless-run/`，均 `priority 0.7` / `yearly` / `lastmod 2026-11-15`） |
| `robots.txt` | 15 | `User-agent: *` / `Allow: /` / `Disallow: /data/` / `Disallow: /games/*/js/` / `Disallow: /games/*/css/` / `Sitemap: https://games.ykdx.us.ci/sitemap.xml` |

> 小游戏是四站中**唯一有多个独立可访问 URL** 的站点（每个游戏目录下都有 `index.html`，可被 iframe 单独加载），所以 sitemap 收录全部 6 个 URL。
> ⚠️ `robots.txt` 拦截了 `games/*/js/` 与 `games/*/css/`，意味着**非 Google 爬虫看到的是空 iframe 壳**（内容全靠 JS 渲染）。若要提升收录，需在各游戏 `index.html` 补 `<noscript>` 摘要。
> **没有 `_headers`**（无敏感头需求）。