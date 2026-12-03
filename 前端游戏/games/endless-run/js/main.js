import * as config from './config.js'
import { createRenderer } from './renderer.js'
import { createGame } from './game.js'
import { bindInput } from './input.js'

/* ------------------------------------------------------------------
 * 入口模块
 * 负责初始化渲染器与玩法，用单个 rAF 循环依次驱动输入、玩法与渲染，
 * 同步悬浮 UI 与结算弹窗，并监听金币的跨标签页变化。
 * ---------------------------------------------------------------- */

const canvas = document.getElementById('gameCanvas')
const stageEl = document.getElementById('stage')

const countValueEl = document.getElementById('countValue')
const coinValueEl = document.getElementById('coinValue')
const distanceValueEl = document.getElementById('distanceValue')

const pauseOverlayEl = document.getElementById('pauseOverlay')
const pauseHintEl = pauseOverlayEl ? pauseOverlayEl.querySelector('.pause-hint') : null
const startOverlayEl = document.getElementById('startOverlay')
const startButtonEl = document.getElementById('startButton')

const overlayEl = document.getElementById('overlay')
const overlayLabelEl = document.getElementById('overlayLabel')
const overlayTitleEl = document.getElementById('overlayTitle')
const overlayCoinEl = document.getElementById('overlayCoin')
const overlayDistanceEl = document.getElementById('overlayDistance')

const restartButtonEl = document.getElementById('restartButton')
const overlayRestartButtonEl = document.getElementById('overlayRestartButton')

const renderer = createRenderer(canvas, stageEl)
const game = createGame({
  renderer,
  onFinish: handleFinish
})

// 暂停标记放在入口层：玩法模块只认 RUNNING，暂停时直接跳过它的 update
let paused = false

const input = bindInput(stageEl, game, {
  onTogglePause: togglePause,
  isPaused: () => paused
})

// 记录上次写入的值，没变化就不碰 DOM，避免每帧产生多余的重绘
const shownUi = { count: -1, coin: -1, distance: -1 }
// 距离文本的上次刷新时刻：距离每帧都在涨，按固定间隔节流，
// 否则 Math.floor 之后几乎每帧都会命中「有变化」，等于每秒写三十次 DOM。
// 初值取一个远早于当前时刻的数，首帧就能正常写入，不会被节流窗口挡住
const DISTANCE_UI_INTERVAL_MS = 100
let lastDistanceUiAt = -DISTANCE_UI_INTERVAL_MS

function syncUi(force = false) {
  const state = game.getState()

  if (force) {
    shownUi.count = -1
    shownUi.coin = -1
    shownUi.distance = -1
    lastDistanceUiAt = -DISTANCE_UI_INTERVAL_MS
  }

  if (state.currentCount !== shownUi.count) {
    countValueEl.textContent = String(state.currentCount)
    shownUi.count = state.currentCount
  }

  if (state.coinTotal !== shownUi.coin) {
    coinValueEl.textContent = String(state.coinTotal)
    shownUi.coin = state.coinTotal
  }

  const meters = Math.floor(state.runDistance)
  if (meters === shownUi.distance) return

  // 距离按固定间隔节流：跳过时故意不更新 shownUi.distance，
  // 下一次比对仍然算「有变化」，间隔一到就会补写最新值，不会漏掉最终数字
  const now = performance.now()
  if (!force && now - lastDistanceUiAt < DISTANCE_UI_INTERVAL_MS) return

  distanceValueEl.textContent = meters + ' m'
  shownUi.distance = meters
  lastDistanceUiAt = now
}

function showOverlay(label, title) {
  const state = game.getState()
  overlayLabelEl.textContent = label
  overlayTitleEl.textContent = title
  overlayCoinEl.textContent = String(state.coinTotal)
  overlayDistanceEl.textContent = String(Math.floor(state.runDistance))
  overlayEl.classList.add('is-visible')
  overlayEl.setAttribute('aria-hidden', 'false')
}

function hideOverlay() {
  overlayEl.classList.remove('is-visible')
  overlayEl.setAttribute('aria-hidden', 'true')
}

function showPauseOverlay() {
  // 每次弹出前重新判定一次，横竖屏切换或外接键鼠后文案能立刻跟上
  syncPauseHint()
  pauseOverlayEl.classList.add('is-visible')
  pauseOverlayEl.setAttribute('aria-hidden', 'false')
}

function hidePauseOverlay() {
  pauseOverlayEl.classList.remove('is-visible')
  pauseOverlayEl.setAttribute('aria-hidden', 'true')
}

// 待命遮罩：进入游戏与重开后先停在这里，等玩家点「开始游戏」再放行
function showStartOverlay() {
  startOverlayEl.classList.add('is-visible')
  startOverlayEl.setAttribute('aria-hidden', 'false')
}

function hideStartOverlay() {
  startOverlayEl.classList.remove('is-visible')
  startOverlayEl.setAttribute('aria-hidden', 'true')
}

// 暂停卡片里的「按空格继续」只在桌面端有意义：
// 触屏设备没有空格键，整条收起，只留标题。
// 用 JS 判定而不是 CSS 媒体查询，是因为外层 iframe 的宽度常常只有几百像素，
// 单看宽度会把桌面端误判成移动端
function syncPauseHint() {
  if (!pauseHintEl) return

  pauseHintEl.hidden = config.isTouchDevice()
}

// 点「开始游戏」：遮罩收起，玩法从待命态切到正式推进。
// 时间基准一并清零，开跑第一帧步长为 0，不会先跳一段
function startGame() {
  if (!game.start()) return

  hideStartOverlay()
  input.reset()
  paused = false
  hidePauseOverlay()
  resetTimeBaseline()
  requestRender()
}

// 暂停切换：只在真正对局中生效，结算与暂停状态下不重复触发
function togglePause() {
  if (!game.isRunning()) return

  paused = !paused
  // 暂停 / 恢复都会让画面从静止变成静止，补画一帧把状态更新到屏幕上
  requestRender()

  if (paused) {
    // 冻住画面时清掉输入，避免恢复后还按着方向键继续跑
    input.reset()
    showPauseOverlay()
    return
  }

  // 恢复时丢掉这一帧的时间差，避免积攒的时间让赛道瞬移一段
  resetTimeBaseline()
  hidePauseOverlay()
}

// 结算：本局只有人数归零这一种结束方式，清空输入后弹窗
function handleFinish() {
  input.reset()
  paused = false
  hidePauseOverlay()
  // 结算时把还在延迟队列里的金币立刻落盘，刷新前也不会丢
  game.flushCoinTotal()
  // 结算后主循环不再每帧同步 UI，这里强制写一次，距离与人数立刻落到最终值
  syncUi(true)
  showOverlay('GAME OVER', '队伍全灭')
  requestRender()
}

// 按槽位重排人群：传入每个小人的生死状态与阵型版本号，
// 渲染层据此把阵亡的格子空出来，幸存者留在原位置
function layoutCrowd() {
  const state = game.getState()
  renderer.layoutCrowd(state.teamX, state.units, state.crowdVersion)
}

// 重新开始：玩法状态复位、输入清空、UI 与人群强制重排，
// 复位后重新盖上开始遮罩，等玩家再点一次「开始游戏」
function restartGame() {
  input.reset()
  paused = false
  // 重开前先落盘，避免延迟写入被下一局的计数覆盖
  game.flushCoinTotal()
  game.restart()

  hideOverlay()
  hidePauseOverlay()
  renderer.invalidateCrowd()
  layoutCrowd()
  syncUi(true)
  showStartOverlay()

  // 上一帧时间清零，重开后第一帧步长为 0，不会突然跳一段
  resetTimeBaseline()
  requestRender()
}

// 主循环：输入、玩法、排布、UI 与渲染合并进同一个 rAF，并统一按目标帧率节流。
// 原先拆成三个独立循环，每帧要排三次回调、各自维护一份时间基准；
// 而且 120Hz 手机上玩法与人群矩阵会每秒重算 120 次，画面却只提交 30 次，
// 多出来的计算全是白烧。合并后每个节流周期只做一遍，顺序仍是
// 「先读输入、再推进玩法、最后提交画面」，位移与碰撞都按真实时间推进，
// 判定结果与拆分时完全一致
const minTickInterval = 1000 / config.MAX_RENDER_FPS

// 到点阈值：允许比目标周期短一截就算「该推进了」。
// 固定 1.5ms 的容差在 60Hz 屏幕上太苛刻：两帧间隔正常是 33.3ms，
// 只要浏览器把某一帧早交了几毫秒（31.8ms），就会判定没到点而整帧跳过，
// 下一次推进就拖到 48ms，画面于是出现「一顿一顿」的节奏。
// 按周期留 10% 的余量后，正常的帧抖动都能落在窗口内，
// dt 仍按真实间隔计算，速度与判定不会因此变快
const tickTolerance = minTickInterval * 0.1
let lastTickTime = 0

// 时间基准重置标记：开局、恢复、重开、标签页切回时置位，
// 下一个节流周期的步长直接取 0，避免把停顿的时间一次性补进来
let timeBaselineReset = true

// 画面脏标记：只有对局进行中才需要连续出帧。
// 待命、暂停、结算时场景是静止的，只在尺寸变化或状态切换时补画一帧，
// 空闲状态下 rAF 里几乎不做 GPU 工作，手机不会因为挂着游戏页持续发热
let renderDirty = true

function requestRender() {
  renderDirty = true
}

// 丢弃已累积的时间：下次真正推进时从 0 步长起步
function resetTimeBaseline() {
  timeBaselineReset = true
}

function frame(now) {
  requestAnimationFrame(frame)

  // 距上一次真正推进的间隔；-1 表示还没推进过（首帧），不能参与节流判断，
  // 否则 elapsed 为 0 永远小于阈值，循环会一直空转、再也推进不了
  const sinceLast = lastTickTime ? now - lastTickTime : -1

  // 节流：留 10% 周期余量，让正常的 rAF 抖动也落进窗口，
  // 不会因为某一帧早到几毫秒就整帧跳过、把节奏拖成两倍间隔
  if (sinceLast >= 0 && sinceLast < minTickInterval - tickTolerance) return
  lastTickTime = now

  // 步长取「距上一次真正推进的间隔」，跳过的帧也累进进来，时间不会丢；
  // 首帧与基准重置后的第一帧都取 0，不会突然跳一段
  const dt = timeBaselineReset || sinceLast <= 0
    ? 0
    : Math.min(sinceLast / 1000, config.MAX_FRAME_DELTA)
  timeBaselineReset = false

  // 只有真正在推进对局时才需要读输入、推玩法、重排人群与同步 UI。
  // 待命 / 暂停 / 结算时场景是静止的，这些每帧都跳过，
  // 静止状态下 rAF 里几乎不做任何计算，手机不会因为挂着游戏页持续发热
  const animating = game.isRunning() && !paused

  if (animating) {
    input.update(dt)
    game.update(dt)
    layoutCrowd()
    syncUi()
  }

  // 只有真正在推进对局时才需要连续出帧；待命、暂停、结算都是静止画面，
  // 没有新变化就跳过提交，省下整帧的绘制开销
  if (!animating && !renderDirty) return

  // 脏标记只在真正提交成功后才清：标签页隐藏时 render 会直接返回 false，
  // 若这时也把标记清掉，切回前台就没有补画的那一帧，画面会停在旧状态
  if (renderer.render()) renderDirty = false
}

// 画布跟随窗口尺寸自适应
function resizeRenderer() {
  renderer.resize()
  // 尺寸变化后必须重画一帧，否则静止场景下画面会停在旧分辨率上
  requestRender()
}

// 窗口尺寸变化：画布重新适配。
// 移动端地址栏收起 / 展开、外层 iframe 跟随视口抖动时，resize 会在几百毫秒内
// 连续触发十几次，每次都换一个中间尺寸。若逐个处理，就会连续重新分配 WebGL
// 后备缓冲，正好是那种一两秒的顿挫。这里只取最后一次稳定尺寸来适配
let resizeTimer = 0

function handleWindowResize() {
  if (resizeTimer) clearTimeout(resizeTimer)
  resizeTimer = setTimeout(() => {
    resizeTimer = 0
    // 横竖屏切换、外接键鼠后设备类型可能变了，暂停文案跟着重判一次
    syncPauseHint()
    resizeRenderer()
  }, config.RESIZE_DEBOUNCE_MS)
}

// 标签页重新可见时清掉时间基准，避免积攒的时间一次性补帧
function handleVisibilityChange() {
  if (document.hidden) {
    // 隐藏时把延迟中的金币立刻落盘，移动端切后台被系统回收也不会丢
    game.flushCoinTotal()
    return
  }
  resetTimeBaseline()
  // 隐藏期间提交被跳过，回来时补画一帧，画面不会停在旧状态
  requestRender()
}

// 其他标签页改了金币时同步过来，避免多开页面互相覆盖
function handleStorage(event) {
  if (event.key !== config.COIN_STORAGE_KEY) return

  const value = Number.parseInt(event.newValue, 10)
  game.syncCoinTotal(Number.isFinite(value) && value > 0 ? value : 0)
  syncUi()
}

function bindUiEvents() {
  startButtonEl.addEventListener('click', startGame)
  restartButtonEl.addEventListener('click', restartGame)
  overlayRestartButtonEl.addEventListener('click', restartGame)
}

function init() {
  bindUiEvents()
  window.addEventListener('storage', handleStorage)
  window.addEventListener('resize', handleWindowResize)
  document.addEventListener('visibilitychange', handleVisibilityChange)
  // 页面被关闭 / 跳转时再兜一次底：pagehide 比 beforeunload 在移动端更可靠，
  // 延迟队列里的金币不会因为直接离开页面而丢掉
  window.addEventListener('pagehide', () => game.flushCoinTotal())

  // 移动端显存紧张或切到后台时，系统可能直接回收 WebGL 上下文。
  // 浏览器只有在我们阻止默认行为后才会尝试恢复它，不拦就是永久黑屏。
  // 恢复后补画一帧，画面不会停在上下文丢失的那一刻
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
  }, false)
  canvas.addEventListener('webglcontextrestored', () => {
    resetTimeBaseline()
    requestRender()
  }, false)

  layoutCrowd()
  syncUi()
  syncPauseHint()
  resizeRenderer()

  requestAnimationFrame(frame)
  notifyReady()
}

// 通知父页面：WebGL 渲染器与场景已就绪，载入提示可以收起
function notifyReady() {
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'game-ready' }, '*')
    }
  } catch {
    // 跨域受限时静默忽略，父页面还有超时兜底
  }
}

init()