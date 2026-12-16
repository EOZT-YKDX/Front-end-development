import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  BG_TOP,
  BG_BOTTOM,
  GRID_COLOR,
  GRID_SIZE,
  STAR_COLOR,
  STAR_COUNT,
  STAR_SEED,
  GLOW_BLUR,
  PADDLE_COLOR,
  PADDLE_RADIUS,
  BALL_COLOR,
  BRICK_RADIUS,
  isTouchDevice
} from './config.js'

function pseudoRandom(seed) {
  const value = Math.sin(seed * 12.9898) * 43758.5453
  return value - Math.floor(value)
}

function drawBackground(ctx) {
  const gradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT)
  gradient.addColorStop(0, BG_TOP)
  gradient.addColorStop(1, BG_BOTTOM)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

  ctx.strokeStyle = GRID_COLOR
  ctx.lineWidth = 1
  ctx.beginPath()
  for (let x = GRID_SIZE; x < CANVAS_WIDTH; x += GRID_SIZE) {
    ctx.moveTo(x, 0)
    ctx.lineTo(x, CANVAS_HEIGHT)
  }
  for (let y = GRID_SIZE; y < CANVAS_HEIGHT; y += GRID_SIZE) {
    ctx.moveTo(0, y)
    ctx.lineTo(CANVAS_WIDTH, y)
  }
  ctx.stroke()

  ctx.fillStyle = STAR_COLOR
  for (let i = 0; i < STAR_COUNT; i += 1) {
    const seed = STAR_SEED + i
    const x = pseudoRandom(seed) * CANVAS_WIDTH
    const y = pseudoRandom(seed + 7.31) * CANVAS_HEIGHT
    const radius = pseudoRandom(seed + 3.14) * 1.2 + 0.3
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()
  }
}

function roundRectPath(ctx, x, y, width, height, radius) {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, width, height, radius)
    return
  }

  const r = Math.min(radius, width / 2, height / 2)
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + width - r, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + r)
  ctx.lineTo(x + width, y + height - r)
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  ctx.lineTo(x + r, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
}

function drawBrick(ctx, brick) {
  ctx.save()
  ctx.fillStyle = brick.color
  ctx.shadowColor = brick.color
  ctx.shadowBlur = GLOW_BLUR

  ctx.beginPath()
  roundRectPath(ctx, brick.x, brick.y, brick.width, brick.height, BRICK_RADIUS)
  ctx.fill()

  ctx.shadowBlur = 0
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)'
  ctx.beginPath()
  roundRectPath(
    ctx,
    brick.x + 2,
    brick.y + 2,
    brick.width - 4,
    brick.height * 0.32,
    BRICK_RADIUS * 0.6
  )
  ctx.fill()
  ctx.restore()
}

function drawBricks(ctx, bricks) {
  if (!bricks || bricks.length === 0) return

  for (const brick of bricks) {
    if (brick.alive === false) continue
    drawBrick(ctx, brick)
  }
}

function drawPaddle(ctx, paddle) {
  ctx.save()
  ctx.fillStyle = PADDLE_COLOR
  ctx.shadowColor = PADDLE_COLOR
  ctx.shadowBlur = GLOW_BLUR

  ctx.beginPath()
  roundRectPath(ctx, paddle.x, paddle.y, paddle.width, paddle.height, PADDLE_RADIUS)
  ctx.fill()

  ctx.shadowBlur = 0
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'
  ctx.beginPath()
  roundRectPath(ctx, paddle.x + 6, paddle.y + 3, paddle.width - 12, 3, 1.5)
  ctx.fill()
  ctx.restore()
}

function drawBall(ctx, ball) {
  ctx.save()
  ctx.shadowColor = BALL_COLOR
  ctx.shadowBlur = GLOW_BLUR + 6
  ctx.fillStyle = BALL_COLOR

  ctx.beginPath()
  ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2)
  ctx.fill()

  ctx.shadowBlur = 0
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'
  ctx.beginPath()
  ctx.arc(
    ball.x - ball.radius * 0.3,
    ball.y - ball.radius * 0.3,
    ball.radius * 0.35,
    0,
    Math.PI * 2
  )
  ctx.fill()
  ctx.restore()
}

export function draw(ctx, paddle, ball, bricks) {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
  drawBackground(ctx)
  drawBricks(ctx, bricks)
  drawPaddle(ctx, paddle)
  drawBall(ctx, ball)
}

export function drawPauseText(ctx) {
  const centerX = CANVAS_WIDTH / 2
  const centerY = CANVAS_HEIGHT / 2

  ctx.save()

  ctx.fillStyle = 'rgba(3, 4, 10, 0.72)'
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  ctx.fillStyle = BALL_COLOR
  ctx.shadowColor = BALL_COLOR
  ctx.shadowBlur = GLOW_BLUR
  ctx.font = '600 34px system-ui, -apple-system, "Segoe UI", sans-serif'
  ctx.fillText('已暂停', centerX, centerY - 14)

  ctx.shadowBlur = 0

  // 触屏设备没有空格键，暂停时只留标题，不显示键盘操作提示
  if (!isTouchDevice()) {
    ctx.globalAlpha = 0.72
    ctx.fillStyle = BALL_COLOR
    ctx.font = '15px system-ui, -apple-system, "Segoe UI", sans-serif'
    ctx.fillText('按空格继续', centerX, centerY + 26)
  }

  ctx.restore()
}