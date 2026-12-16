import {
  CELL_SIZE,
  GRID_COLS,
  GRID_ROWS,
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  COLORS
} from './config.js'

const LINE_WIDTH = 1
const HALF_PIXEL = LINE_WIDTH / 2
const MAJOR_STEP = 5

const SNAKE_PADDING = 1
const CELL_RADIUS = 3
const EYE_RADIUS = 1.8
const EYE_FORWARD = 5
const EYE_SPREAD = 4
const FOOD_INSET = 3

function isMajor(index) {
  return index % MAJOR_STEP === 0
}

function drawVerticalLines(ctx) {
  ctx.lineWidth = LINE_WIDTH

  for (let col = 1; col < GRID_COLS; col += 1) {
    const x = col * CELL_SIZE + HALF_PIXEL

    ctx.strokeStyle = isMajor(col) ? COLORS.gridLineMajor : COLORS.gridLine

    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, CANVAS_HEIGHT)
    ctx.stroke()
  }
}

function drawHorizontalLines(ctx) {
  ctx.lineWidth = LINE_WIDTH

  for (let row = 1; row < GRID_ROWS; row += 1) {
    const y = row * CELL_SIZE + HALF_PIXEL

    ctx.strokeStyle = isMajor(row) ? COLORS.gridLineMajor : COLORS.gridLine

    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(CANVAS_WIDTH, y)
    ctx.stroke()
  }
}

export function drawBackground(ctx) {
  ctx.fillStyle = COLORS.background
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
}

export function drawGrid(ctx) {
  drawBackground(ctx)
  drawVerticalLines(ctx)
  drawHorizontalLines(ctx)
}

function drawCell(ctx, cell, color) {
  const x = cell.x * CELL_SIZE + SNAKE_PADDING
  const y = cell.y * CELL_SIZE + SNAKE_PADDING
  const size = CELL_SIZE - SNAKE_PADDING * 2

  ctx.fillStyle = color
  ctx.beginPath()
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, size, size, CELL_RADIUS)
  } else {
    ctx.rect(x, y, size, size)
  }
  ctx.fill()
}

function drawEyes(ctx, cell, direction) {
  const centerX = cell.x * CELL_SIZE + CELL_SIZE / 2
  const centerY = cell.y * CELL_SIZE + CELL_SIZE / 2

  const forwardX = direction.x * EYE_FORWARD
  const forwardY = direction.y * EYE_FORWARD
  const spreadX = -direction.y * EYE_SPREAD
  const spreadY = direction.x * EYE_SPREAD

  ctx.fillStyle = COLORS.background

  ctx.beginPath()
  ctx.arc(centerX + forwardX + spreadX, centerY + forwardY + spreadY, EYE_RADIUS, 0, Math.PI * 2)
  ctx.fill()

  ctx.beginPath()
  ctx.arc(centerX + forwardX - spreadX, centerY + forwardY - spreadY, EYE_RADIUS, 0, Math.PI * 2)
  ctx.fill()
}

export function drawSnake(ctx, snake, direction) {
  if (!snake || snake.length === 0) return

  for (let i = snake.length - 1; i >= 1; i -= 1) {
    drawCell(ctx, snake[i], COLORS.snakeBody)
  }

  const head = snake[0]
  drawCell(ctx, head, COLORS.snakeHead)
  if (direction) drawEyes(ctx, head, direction)
}

export function drawFood(ctx, food) {
  if (!food) return

  const x = food.x * CELL_SIZE + CELL_SIZE / 2
  const y = food.y * CELL_SIZE + CELL_SIZE / 2

  ctx.fillStyle = COLORS.food
  ctx.beginPath()
  ctx.arc(x, y, CELL_SIZE / 2 - FOOD_INSET, 0, Math.PI * 2)
  ctx.fill()
}

export function drawScene(ctx, snake, direction, food) {
  drawGrid(ctx)
  drawFood(ctx, food)
  drawSnake(ctx, snake, direction)
}

export function drawOverlayText(ctx, title, subtitle) {
  const centerX = CANVAS_WIDTH / 2
  const centerY = CANVAS_HEIGHT / 2

  ctx.save()

  ctx.fillStyle = 'rgba(9, 11, 14, 0.82)'
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  ctx.fillStyle = COLORS.text
  ctx.font = '500 18px system-ui, -apple-system, "Segoe UI", sans-serif'
  ctx.fillText(title, centerX, centerY - 8)

  if (subtitle) {
    ctx.globalAlpha = 0.65
    ctx.font = '11px system-ui, -apple-system, "Segoe UI", sans-serif'
    ctx.fillText(subtitle, centerX, centerY + 16)
  }

  ctx.restore()
}