import { CANVAS_WIDTH, CANVAS_HEIGHT, CELL_SIZE, INITIAL_SPEED, isMobileView, isTouchDevice } from './config.js'
import { drawScene, drawOverlayText } from './renderer.js'
import { getSnake, getDirection, getFood, getScore, isAlive, isWon, update, reset } from './game.js'
import { bindInput } from './input.js'

const STEP_INTERVAL = CELL_SIZE / INITIAL_SPEED
const MAX_DELTA = 0.25
const BEST_KEY = 'snake_best'
const HISTORY_KEY = 'snake_history'
const HISTORY_SIZE = 3

// 棋盘基准尺寸：面板里的窗口较矮，固定 400px 即可；
// 全屏后 iframe 铺满屏幕，改按可用高度抬高上限，避免棋盘缩在中间一小块
const BASE_CANVAS_SIZE = 400
// 移动端：屏幕窄、棋盘又受可用宽高限制，基准尺寸抬高一档，
// 让棋盘尽量填满舞台；真正的显示大小仍由 CSS 里的 min(…) 收口
const MOBILE_CANVAS_SIZE = 480
const MAX_CANVAS_SIZE = 880
// 与 CSS 里 calc(100dvh - var(--chrome-height)) 的预算保持一致：
// 扣掉页面边距、顶部条、底部提示与各处间距
const CHROME_HEIGHT = 104
// 移动端顶部条与提示更紧凑，对应 CSS 里 --chrome-height: 76px 的预算
const MOBILE_CHROME_HEIGHT = 76
// 拿不到父文档（跨源或直接独立打开）时的兜底阈值：
// 普通面板里的舞台高度上限是 680px，超过 720px 基本就是全屏了
const FULLSCREEN_HEIGHT = 720

const canvas = document.getElementById('gameCanvas')
const ctx = canvas.getContext('2d')
const stageEl = document.getElementById('stage')
const scoreEl = document.getElementById('score')
const bestEl = document.getElementById('best')
const overlayEl = document.getElementById('overlay')
const overlayLabelEl = document.getElementById('overlayLabel')
const overlayTitleEl = document.getElementById('overlayTitle')
const overlayScoreEl = document.getElementById('overlayScore')
const restartButtonEl = document.getElementById('restartButton')
const panelRestartButtonEl = document.getElementById('panelRestartButton')
const tipTextEl = document.getElementById('tipText')
const histEls = [
  document.getElementById('hist-1'),
  document.getElementById('hist-2'),
  document.getElementById('hist-3')
]

let accumulator = 0
let lastTime = 0
let animationId = 0
let running = false
let paused = false
let best = readBest()
let history = readHistory()
let shownScore = -1
let shownBest = -1
let appliedCanvasSize = 0

function readBest() {
  try {
    const value = Number.parseInt(window.localStorage.getItem(BEST_KEY), 10)
    return Number.isFinite(value) && value > 0 ? value : 0
  } catch {
    return 0
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value))
  } catch {
    return
  }
}

// 最近成绩与合成曼波同一套口径：只存数字数组，最新一条排在最前
function readHistory() {
  try {
    const list = JSON.parse(window.localStorage.getItem(HISTORY_KEY))
    if (!Array.isArray(list)) return []
    return list
      .filter((item) => Number.isFinite(item))
      .slice(0, HISTORY_SIZE)
  } catch {
    return []
  }
}

function saveHistory(list) {
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(list))
  } catch {
    return
  }
}

function recordHistory(value) {
  history = [value, ...history].slice(0, HISTORY_SIZE)
  saveHistory(history)
}

// 画布分辨率跟随实际显示尺寸：棋盘被放大到 880px 时，
// 后备缓冲同步按放大倍数重建，格子边缘不会因为拉伸而糊掉。
// 绘制代码用的仍是 400×400 的逻辑坐标，这里只改变换矩阵
function resizeCanvas() {
  const displayWidth = stageEl ? stageEl.clientWidth : CANVAS_WIDTH

  if (displayWidth <= 0) return

  const dpr = window.devicePixelRatio || 1
  const scale = displayWidth / CANVAS_WIDTH

  const pixelWidth = Math.round(CANVAS_WIDTH * scale * dpr)
  const pixelHeight = Math.round(CANVAS_HEIGHT * scale * dpr)

  if (canvas.width === pixelWidth && canvas.height === pixelHeight) return

  canvas.width = pixelWidth
  canvas.height = pixelHeight

  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0)
  ctx.imageSmoothingEnabled = false
}

// 底部提示按设备类型切换：触屏读滑动操作，桌面读键盘操作。
// 这里用 isTouchDevice 而不是 isMobileView：isMobileView 还带着按宽度分级的
// 布局含义，游戏嵌在窄面板的 iframe 里时会把桌面端误判成移动端
function syncTipText() {
  if (!tipTextEl) return

  // 首次进入把桌面文案记进 dataset，之后每次切换都从这里取，
  // 避免来回切换时把移动端文案当成桌面文案覆盖掉
  if (!tipTextEl.dataset.hintDesktop) {
    tipTextEl.dataset.hintDesktop = tipTextEl.textContent
  }

  tipTextEl.textContent = isTouchDevice()
    ? tipTextEl.getAttribute('data-hint-mobile')
    : tipTextEl.dataset.hintDesktop
}

// 是否处于全屏游玩：游戏跑在首页的全屏舞台 iframe 里，
// 同源时先看父窗口的伪全屏标记，再看全屏元素；
// 跨源或独立打开时退回视口高度判断
function isFullscreen() {
  if (document.fullscreenElement) return true

  try {
    if (window.parent && window.parent !== window && window.parent.document) {
      if (window.parent.__gameStageFullscreen) return true
      return Boolean(window.parent.document.fullscreenElement)
    }
  } catch {
    return window.innerHeight >= FULLSCREEN_HEIGHT
  }

  return window.innerHeight >= FULLSCREEN_HEIGHT
}

// 棋盘基准尺寸跟着窗口大小走：普通面板里的窗口较矮，维持 400px；
// 全屏后 iframe 铺满屏幕，按可用高度抬高上限，避免棋盘缩在中间一小块。
// 真正的显示大小仍由 CSS 里的 min(…, calc(100dvh - var(--chrome-height))) 收口，
// 这里只负责抬高上限，窗口再大也不会把棋盘顶出容器
function computeCanvasSize() {
  const isMobile = isMobileView()
  const baseSize = isMobile ? MOBILE_CANVAS_SIZE : BASE_CANVAS_SIZE
  const chromeHeight = isMobile ? MOBILE_CHROME_HEIGHT : CHROME_HEIGHT

  if (!isFullscreen()) return baseSize

  const available = window.innerHeight - chromeHeight
  return Math.max(baseSize, Math.min(MAX_CANVAS_SIZE, available))
}

function syncBoardSize() {
  const size = computeCanvasSize()

  if (size === appliedCanvasSize) return

  appliedCanvasSize = size
  document.documentElement.style.setProperty('--canvas-size', `${size}px`)
}

// 窗口尺寸变化或进出全屏：重算棋盘基准尺寸、重建画布分辨率，
// 同时重新判定设备类型；改尺寸会清空画布，所以补一帧重绘
function handleLayoutChange() {
  syncBoardSize()
  syncTipText()
  resizeCanvas()
  render()
}

function render() {
  drawScene(ctx, getSnake(), getDirection(), getFood())
  // 触屏设备没有空格键，暂停时只显示标题，不提示键盘操作
  if (paused) drawOverlayText(ctx, '已暂停', isTouchDevice() ? '' : '按空格继续')
}

function syncHud() {
  const score = getScore()

  if (score !== shownScore) {
    scoreEl.textContent = String(score)
    shownScore = score
  }

  // 分数一超过纪录就立刻落盘，刷新或关页面都不会丢
  if (score > best) {
    best = score
    saveBest(best)
  }

  if (best !== shownBest) {
    bestEl.textContent = String(best)
    shownBest = best
  }

  // 最近成绩：空位显示 ---，与合成曼波侧栏保持一致
  histEls.forEach((el, index) => {
    if (!el) return
    const value = history[index]
    el.textContent = value === undefined ? '---' : String(value)
  })
}

function showOverlay(label, title, buttonText, score) {
  if (overlayLabelEl) overlayLabelEl.textContent = label
  if (overlayTitleEl) overlayTitleEl.textContent = title
  if (restartButtonEl) restartButtonEl.textContent = buttonText

  if (score === null) {
    overlayScoreEl.hidden = true
  } else {
    const scoreText = overlayScoreEl.querySelector('b')
    if (scoreText) scoreText.textContent = String(score)
    overlayScoreEl.hidden = false
  }

  overlayEl.classList.add('is-visible')
  overlayEl.setAttribute('aria-hidden', 'false')
}

function showReadyOverlay() {
  showOverlay('READY', '贪吃蛇', '开始游戏', null)
}

function showGameOverOverlay() {
  showOverlay('GAME OVER', '游戏结束', '再来一局', getScore())
}

function showWinOverlay() {
  showOverlay('YOU WIN', '通关', '再来一局', getScore())
}

function hideOverlay() {
  overlayEl.classList.remove('is-visible')
  overlayEl.setAttribute('aria-hidden', 'true')
}

function stopLoop() {
  running = false
  paused = false
  cancelAnimationFrame(animationId)
}

function togglePause() {
  if (!running || !isAlive()) return

  paused = !paused

  if (paused) {
    accumulator = 0
    render()
    return
  }

  lastTime = 0
  render()
}

function finish() {
  stopLoop()

  // 本局结束后把成绩写进最近成绩，再统一刷新侧栏
  recordHistory(getScore())
  syncHud()
  render()

  if (isWon()) {
    showWinOverlay()
    return
  }

  showGameOverOverlay()
}

function step(delta) {
  accumulator += delta

  while (accumulator >= STEP_INTERVAL) {
    accumulator -= STEP_INTERVAL
    update()

    if (!isAlive()) {
      finish()
      return
    }
  }

  syncHud()
  render()
}

function loop(timestamp) {
  if (!running) return

  if (lastTime === 0) lastTime = timestamp

  const delta = Math.min((timestamp - lastTime) / 1000, MAX_DELTA)
  lastTime = timestamp

  if (!paused) step(delta)

  if (!running) return
  animationId = requestAnimationFrame(loop)
}

function startGame() {
  stopLoop()

  reset()
  accumulator = 0
  lastTime = 0
  shownScore = -1
  shownBest = -1

  syncHud()
  render()
  hideOverlay()

  running = true
  animationId = requestAnimationFrame(loop)
}

function setupReady() {
  stopLoop()

  reset()
  accumulator = 0
  lastTime = 0
  shownScore = -1
  shownBest = -1

  syncHud()
  render()
  showReadyOverlay()
}

function handleStorage(event) {
  // 另一个标签页改了最高分或最近成绩：直接重读，避免两边显示不一致
  if (event.key === HISTORY_KEY) {
    history = readHistory()
    syncHud()
    return
  }

  if (event.key !== BEST_KEY) return

  const stored = Number.parseInt(event.newValue, 10)
  const next = Number.isFinite(stored) && stored > 0 ? stored : 0

  if (next === best) return

  best = next
  bestEl.textContent = String(best)
  shownBest = best
}

// 全屏由父页面（首页）对舞台容器发起的，全屏事件落在父文档上，
// 同源时补挂一次监听，否则 Esc 退出全屏后棋盘不会缩回原尺寸
function bindParentFullscreen() {
  try {
    if (window.parent && window.parent !== window && window.parent.document) {
      window.parent.document.addEventListener('fullscreenchange', handleLayoutChange)
    }
  } catch {
    return
  }
}

function init() {
  bindInput({ onTogglePause: togglePause })
  restartButtonEl.addEventListener('click', startGame)
  panelRestartButtonEl.addEventListener('click', setupReady)
  window.addEventListener('storage', handleStorage)
  // 窗口缩放、进出全屏、横竖屏切换都会改变可用空间，棋盘与提示同步更新
  window.addEventListener('resize', handleLayoutChange)
  window.addEventListener('orientationchange', handleLayoutChange)
  document.addEventListener('fullscreenchange', handleLayoutChange)
  bindParentFullscreen()

  // 全屏切换时 resize 事件可能早于布局落定，再挂一个观察器兜底：
  // 舞台一旦真的变了尺寸，就按新的显示宽度重建画布分辨率
  if (typeof ResizeObserver === 'function') {
    const stageObserver = new ResizeObserver(() => {
      resizeCanvas()
      render()
    })
    stageObserver.observe(stageEl)
  }

  // 先按当前窗口算好棋盘尺寸与提示文案，再进入待开局状态
  handleLayoutChange()
  setupReady()
  notifyReady()
}

// 通知父页面：棋盘已绘制、输入已绑定，载入提示可以收起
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