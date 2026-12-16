import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  PADDLE_WIDTH,
  PADDLE_HEIGHT,
  PADDLE_COLOR,
  PADDLE_BOTTOM_OFFSET,
  BALL_RADIUS,
  BALL_COLOR,
  BALL_REST_OFFSET,
  BRICK_ROWS,
  BRICK_COLS,
  BRICK_GAP,
  BRICK_HEIGHT,
  BRICK_TOP,
  BRICK_SIDE_MARGIN,
  BRICK_COLORS
} from './config.js'
import { draw, drawPauseText } from './renderer.js'
import { bindInput } from './input.js'
import { findBrickCollision, bounceOffBrick } from './physics.js'

const BALL_SPEED = 420
const START_ANGLE = Math.PI / 3.4
const MAX_BOUNCE_ANGLE = Math.PI / 3
const MAX_DELTA = 1 / 30
const SERVE_DELAY = 0.9

const START_LIVES = 3
const SCORE_PER_BRICK = 10
const BEST_KEY = 'breakout_best'

const STATE_START = 'start'
const STATE_PLAYING = 'playing'
const STATE_OVER = 'over'
const STATE_WIN = 'win'

const canvas = document.getElementById('gameCanvas')
const ctx = canvas.getContext('2d')
const scoreEl = document.getElementById('score')
const livesEl = document.getElementById('lives')
const overlayEl = document.getElementById('overlay')
const overlayTitleEl = document.getElementById('overlayTitle')
const overlayDescEl = document.getElementById('overlayDesc')
const overlayScoreEl = document.getElementById('overlayScore')
const startButtonEl = document.getElementById('startButton')

const paddle = {
  x: (CANVAS_WIDTH - PADDLE_WIDTH) / 2,
  y: CANVAS_HEIGHT - PADDLE_BOTTOM_OFFSET - PADDLE_HEIGHT,
  width: PADDLE_WIDTH,
  height: PADDLE_HEIGHT,
  color: PADDLE_COLOR
}

const ball = {
  x: paddle.x + paddle.width / 2,
  y: paddle.y - BALL_RADIUS - BALL_REST_OFFSET,
  radius: BALL_RADIUS,
  color: BALL_COLOR,
  vx: 0,
  vy: 0
}

function createBricks() {
  const available = CANVAS_WIDTH - BRICK_SIDE_MARGIN * 2
  const brickWidth = (available - BRICK_GAP * (BRICK_COLS - 1)) / BRICK_COLS
  const bricks = []

  for (let row = 0; row < BRICK_ROWS; row += 1) {
    for (let col = 0; col < BRICK_COLS; col += 1) {
      bricks.push({
        x: BRICK_SIDE_MARGIN + col * (brickWidth + BRICK_GAP),
        y: BRICK_TOP + row * (BRICK_HEIGHT + BRICK_GAP),
        width: brickWidth,
        height: BRICK_HEIGHT,
        color: BRICK_COLORS[row % BRICK_COLORS.length],
        alive: true
      })
    }
  }

  return bricks
}

const bricks = createBricks()

let state = STATE_START
let score = 0
let lives = START_LIVES
let best = readBest()
let serveDelay = 0
let lastTime = 0
let paused = false

function readBest() {
  try {
    const value = Number.parseInt(localStorage.getItem(BEST_KEY), 10)
    if (Number.isFinite(value) && value > 0) return value
    return 0
  } catch {
    return 0
  }
}

function saveBest(value) {
  try {
    localStorage.setItem(BEST_KEY, String(value))
  } catch {
    return
  }
}

function setupCanvas() {
  const dpr = window.devicePixelRatio || 1
  const rect = canvas.getBoundingClientRect()
  const displayWidth = rect.width || CANVAS_WIDTH
  const displayHeight = rect.height || CANVAS_HEIGHT

  // 画布铺满舞台后按实际显示尺寸渲染，避免被拉伸放大后发虚
  canvas.width = Math.round(displayWidth * dpr)
  canvas.height = Math.round(displayHeight * dpr)

  const scaleX = (displayWidth / CANVAS_WIDTH) * dpr
  const scaleY = (displayHeight / CANVAS_HEIGHT) * dpr
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0)
}

function updateHud() {
  scoreEl.textContent = String(score)
  livesEl.textContent = String(lives)
}

function followPaddle() {
  ball.vx = 0
  ball.vy = 0
  ball.x = paddle.x + paddle.width / 2
  ball.y = paddle.y - ball.radius - BALL_REST_OFFSET
}

function attachBall() {
  followPaddle()
  serveDelay = SERVE_DELAY
}

function launchBall() {
  serveDelay = 0
  ball.vx = BALL_SPEED * Math.sin(START_ANGLE)
  ball.vy = -BALL_SPEED * Math.cos(START_ANGLE)
}

function resetBricks() {
  for (const brick of bricks) {
    brick.alive = true
  }
}

function showOverlay(title, desc, buttonText, showScore) {
  overlayTitleEl.textContent = title
  overlayDescEl.textContent = desc
  overlayScoreEl.hidden = !showScore
  overlayScoreEl.querySelector('b').textContent = String(score)
  startButtonEl.textContent = buttonText
  overlayEl.classList.add('is-visible')
  overlayEl.setAttribute('aria-hidden', 'false')
}

function hideOverlay() {
  overlayEl.classList.remove('is-visible')
  overlayEl.setAttribute('aria-hidden', 'true')
}

function bestText() {
  return `最高分 ${best}`
}

function startGame() {
  score = 0
  lives = START_LIVES
  paused = false
  paddle.x = (CANVAS_WIDTH - paddle.width) / 2
  resetBricks()
  attachBall()
  updateHud()
  hideOverlay()
  state = STATE_PLAYING
}

// 只有对局进行中才允许暂停，开始与结束界面交给遮罩按钮处理
function togglePause() {
  if (state !== STATE_PLAYING) return

  paused = !paused
  // 恢复时丢掉这一帧的时间差，避免球瞬移
  lastTime = 0
}

function finish(win) {
  state = win ? STATE_WIN : STATE_OVER
  paused = false

  if (score > best) {
    best = score
    saveBest(best)
  }

  updateHud()

  if (win) {
    showOverlay('通关成功', `全部砖块已被击碎 · ${bestText()}`, '再来一局', true)
    return
  }

  showOverlay('游戏结束', `生命值耗尽 · ${bestText()}`, '再来一局', true)
}

function loseLife() {
  lives -= 1
  updateHud()

  if (lives <= 0) {
    finish(false)
    return
  }

  attachBall()
}

function resolveWalls() {
  if (ball.x - ball.radius < 0) {
    ball.x = ball.radius
    ball.vx = Math.abs(ball.vx)
  }

  if (ball.x + ball.radius > CANVAS_WIDTH) {
    ball.x = CANVAS_WIDTH - ball.radius
    ball.vx = -Math.abs(ball.vx)
  }

  if (ball.y - ball.radius < 0) {
    ball.y = ball.radius
    ball.vy = Math.abs(ball.vy)
  }
}

function resolvePaddle() {
  if (ball.vy <= 0) return

  const left = paddle.x - ball.radius
  const right = paddle.x + paddle.width + ball.radius
  const top = paddle.y - ball.radius
  const bottom = paddle.y + paddle.height

  if (ball.x < left || ball.x > right) return
  if (ball.y < top || ball.y > bottom) return

  const relative = (ball.x - (paddle.x + paddle.width / 2)) / (paddle.width / 2)
  const offset = Math.max(-1, Math.min(1, relative))
  const angle = offset * MAX_BOUNCE_ANGLE

  ball.vx = BALL_SPEED * Math.sin(angle)
  ball.vy = -BALL_SPEED * Math.cos(angle)
  ball.y = paddle.y - ball.radius
}

function resolveBricks() {
  const index = findBrickCollision(ball, bricks)
  if (index < 0) return

  const brick = bricks[index]
  brick.alive = false
  bounceOffBrick(ball, brick)

  score += SCORE_PER_BRICK
  updateHud()

  if (bricks.every((item) => item.alive === false)) {
    finish(true)
  }
}

function update(delta) {
  if (serveDelay > 0) {
    serveDelay -= delta
    followPaddle()
    if (serveDelay <= 0) launchBall()
    return
  }

  ball.x += ball.vx * delta
  ball.y += ball.vy * delta

  resolveWalls()
  resolvePaddle()
  resolveBricks()

  if (state !== STATE_PLAYING) return

  if (ball.y - ball.radius > CANVAS_HEIGHT) {
    loseLife()
  }
}

function frame(now) {
  const delta = lastTime ? Math.min((now - lastTime) / 1000, MAX_DELTA) : 0
  lastTime = now

  // 暂停时冻结画面，球停在原地；发球倒计时期间仍让球贴住挡板
  if (state === STATE_PLAYING) {
    if (!paused) update(delta)
    else if (serveDelay > 0) followPaddle()
  } else {
    followPaddle()
  }

  draw(ctx, paddle, ball, bricks)

  if (paused) drawPauseText(ctx)

  requestAnimationFrame(frame)
}

startButtonEl.addEventListener('click', startGame)

setupCanvas()

// 舞台尺寸随窗口或面板变化时重新计算渲染分辨率
if (typeof ResizeObserver === 'function') {
  const canvasObserver = new ResizeObserver(setupCanvas)
  canvasObserver.observe(canvas)
} else {
  window.addEventListener('resize', setupCanvas)
}

bindInput(canvas, paddle, { onTogglePause: togglePause })
updateHud()
showOverlay(
  '霓虹打砖块',
  '移动鼠标或在屏幕上滑动操控挡板，击碎全部砖块即可通关。',
  '开始游戏',
  false
)
requestAnimationFrame(frame)
notifyReady()

// 通知父页面：画布已绘制、挡板与输入已就绪，载入提示可以收起
function notifyReady() {
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'game-ready' }, '*')
    }
  } catch {
    // 跨域受限时静默忽略，父页面还有超时兜底
  }
}