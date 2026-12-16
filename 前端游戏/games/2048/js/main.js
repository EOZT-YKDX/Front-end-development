/**
 * 2048 主流程：初始化棋盘、处理输入、更新分数与渲染、判定游戏结束
 */
import { START_TILES, SCORE_KEY } from './config.js'
import { createEmptyGrid, applyMove, spawnRandomTile, canMove } from './grid.js'
import { renderGrid } from './renderer.js'
import { bindInput } from './input.js'

const scoreEl = document.getElementById('score')
const bestEl = document.getElementById('best')
const boardEl = document.getElementById('board')
const newGameButtonEl = document.getElementById('newGameButton')
const restartButtonEl = document.getElementById('restartButton')
const overlayEl = document.getElementById('overlay')
const overlayLabelEl = document.getElementById('overlayLabel')
const overlayTitleEl = document.getElementById('overlayTitle')
const overlayScoreEl = document.getElementById('overlayScore')

let grid = []
let score = 0
let best = readBest()
// 结束后锁定输入，直到玩家点“再来一局”
let gameOver = false

/**
 * 读取最高分，localStorage 在隐私模式或被禁用时会抛错，这里统一兜底为 0
 */
function readBest() {
  try {
    const value = Number.parseInt(localStorage.getItem(SCORE_KEY), 10)
    if (Number.isFinite(value) && value > 0) return value
    return 0
  } catch {
    return 0
  }
}

/**
 * 写入最高分，写失败（如超出配额）不影响游戏继续
 */
function saveBest(value) {
  try {
    localStorage.setItem(SCORE_KEY, String(value))
  } catch {
    return
  }
}

function updateHud() {
  if (scoreEl) scoreEl.textContent = String(score)
  if (bestEl) bestEl.textContent = String(best)
}

/**
 * 记录分数并同步最高分
 * 最高分在超过时就地写盘，而不是等 Game Over，避免中途关页丢成绩
 */
function addScore(earned) {
  if (earned <= 0) return

  score += earned

  if (score > best) {
    best = score
    saveBest(best)
  }
}

function showOverlay() {
  if (!overlayEl) return

  if (overlayLabelEl) overlayLabelEl.textContent = 'GAME OVER'
  if (overlayTitleEl) overlayTitleEl.textContent = '游戏结束'
  if (overlayScoreEl) overlayScoreEl.textContent = String(score)

  overlayEl.classList.add('is-visible')
  overlayEl.setAttribute('aria-hidden', 'false')
}

function hideOverlay() {
  if (!overlayEl) return

  overlayEl.classList.remove('is-visible')
  overlayEl.setAttribute('aria-hidden', 'true')
}

/**
 * 处理一次方向指令
 * 只有真正推动了方块（moved）才算有效操作，才会加分、生成新块
 */
function handleMove(direction) {
  if (gameOver) return

  const result = applyMove(grid, direction)
  if (!result.moved) return

  grid = result.grid
  addScore(result.score)

  updateHud()
  renderGrid(grid)

  // 移动后棋盘已满且没有相邻同值，说明再也走不动了
  if (!canMove(grid)) {
    gameOver = true
    showOverlay()
  }
}

/**
 * 开局 / 重开：清空棋盘 → 生成 2 个初始方块 → 重置分数与界面
 */
function startGame() {
  grid = createEmptyGrid()
  score = 0
  gameOver = false

  for (let count = 0; count < START_TILES; count += 1) {
    spawnRandomTile(grid)
  }

  // 重开时以存储里的最高分为准，但仍保留本次会话中更高的记录
  // （localStorage 被禁用时 readBest 返回 0，不能把界面上已有的成绩抹掉）
  best = Math.max(best, readBest())

  hideOverlay()
  updateHud()
  renderGrid(grid)
}

newGameButtonEl?.addEventListener('click', startGame)
restartButtonEl?.addEventListener('click', startGame)

// 滑动监听挂在棋盘容器上：手指在棋盘内按下/抬起才判定方向，
// 不会因为点按钮或页面其他区域的误触而触发移动
bindInput(handleMove, boardEl)

startGame()
notifyReady()

// 通知父页面：初始方块已生成、棋盘已绘制、输入已绑定，载入提示可以收起
function notifyReady() {
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'game-ready' }, '*')
    }
  } catch {
    // 跨域受限时静默忽略，父页面还有超时兜底
  }
}