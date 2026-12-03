import { LOGICAL_WIDTH, LOGICAL_HEIGHT, LINE_Y, DROP_Y, FRUITS } from './config.js'

const BORDER_WIDTH = 2
const BORDER_COLOR = '#3a3a4a'
const LINE_COLOR = '#e74c3c'
const DASH_PATTERN = [8, 6]
const LINE_WIDTH = 2
const AIM_COLOR = 'rgba(240, 240, 245, 0.32)'
const AIM_DASH = [4, 8]
const AIM_WIDTH = 1.5
const SHADOW_COLOR = 'rgba(0, 0, 0, 0.45)'
const SHADOW_BLUR = 12
const SHADOW_OFFSET_Y = 5
const SHADOW_FILL = '#15151c'
const IMAGE_SCALE = 1.04
const TAU = Math.PI * 2

const NEXT_SIZE = 96
const NEXT_PADDING = 0.74
const NEXT_SHADOW_BLUR = 8

const fruitImages = []

function fruitImage(level) {
  const cached = fruitImages[level]
  if (cached) return cached
  const def = FRUITS[level]
  if (!def) return null
  const img = def.img ?? new Image()
  if (!def.img) img.src = def.image
  fruitImages[level] = img
  return img
}

function imageReady(img) {
  return Boolean(img) && img.complete && img.naturalWidth > 0
}

function drawShadow(target, radius, blur, offsetY) {
  target.save()
  target.shadowColor = SHADOW_COLOR
  target.shadowBlur = blur
  target.shadowOffsetY = offsetY
  target.fillStyle = SHADOW_FILL
  target.beginPath()
  target.arc(0, 0, radius, 0, TAU)
  target.fill()
  target.restore()
}

function drawDisc(target, def, level, radius) {
  const img = fruitImage(level)
  if (!imageReady(img)) {
    target.fillStyle = def.color
    target.beginPath()
    target.arc(0, 0, radius, 0, TAU)
    target.fill()
    return
  }
  const size = radius * 2 * IMAGE_SCALE
  target.save()
  target.beginPath()
  target.arc(0, 0, radius, 0, TAU)
  target.clip()
  target.drawImage(img, -size / 2, -size / 2, size, size)
  target.restore()
}

export function createRenderer(canvas, nextCanvas) {
  canvas.width = LOGICAL_WIDTH
  canvas.height = LOGICAL_HEIGHT

  const ctx = canvas.getContext('2d')

  let nextCtx = null
  if (nextCanvas) {
    nextCanvas.width = NEXT_SIZE
    nextCanvas.height = NEXT_SIZE
    nextCtx = nextCanvas.getContext('2d')
  }

  function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT)
    gradient.addColorStop(0, '#1e1e2b')
    gradient.addColorStop(1, '#101018')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT)
  }

  function drawBorder() {
    ctx.save()
    ctx.strokeStyle = BORDER_COLOR
    ctx.lineWidth = BORDER_WIDTH
    const inset = BORDER_WIDTH / 2
    ctx.strokeRect(
      inset,
      inset,
      LOGICAL_WIDTH - BORDER_WIDTH,
      LOGICAL_HEIGHT - BORDER_WIDTH
    )
    ctx.restore()
  }

  function drawWarningLine() {
    ctx.save()
    ctx.strokeStyle = LINE_COLOR
    ctx.lineWidth = LINE_WIDTH
    ctx.setLineDash(DASH_PATTERN)
    ctx.beginPath()
    ctx.moveTo(0, LINE_Y)
    ctx.lineTo(LOGICAL_WIDTH, LINE_Y)
    ctx.stroke()
    ctx.restore()
  }

  function drawAimLine(aimX) {
    const x = Math.max(0, Math.min(aimX, LOGICAL_WIDTH))
    ctx.save()
    ctx.strokeStyle = AIM_COLOR
    ctx.lineWidth = AIM_WIDTH
    ctx.setLineDash(AIM_DASH)
    ctx.beginPath()
    ctx.moveTo(x, DROP_Y)
    ctx.lineTo(x, LINE_Y)
    ctx.stroke()
    ctx.restore()
  }

  function drawFruit(body) {
    const level = body.fruitLevel ?? 0
    const def = FRUITS[level] ?? FRUITS[0]
    const radius = body.circleRadius ?? def.radius
    ctx.save()
    ctx.translate(body.position.x, body.position.y)
    drawShadow(ctx, radius, SHADOW_BLUR, SHADOW_OFFSET_Y)
    drawDisc(ctx, def, level, radius)
    ctx.restore()
  }

  function renderNext(level) {
    if (!nextCtx) return
    const def = FRUITS[level] ?? FRUITS[0]
    const maxRadius = FRUITS[FRUITS.length - 1]?.radius ?? def.radius
    const ratio = maxRadius > 0 ? def.radius / maxRadius : 1
    const radius = NEXT_SIZE / 2 * NEXT_PADDING * (0.55 + 0.45 * ratio)
    nextCtx.clearRect(0, 0, NEXT_SIZE, NEXT_SIZE)
    nextCtx.save()
    nextCtx.translate(NEXT_SIZE / 2, NEXT_SIZE / 2)
    drawShadow(nextCtx, radius, NEXT_SHADOW_BLUR, 2)
    drawDisc(nextCtx, def, level, radius)
    nextCtx.restore()
  }

  function render(state) {
    drawBackground()
    drawBorder()
    drawWarningLine()
    drawAimLine(state.aimX)
    state.fruits.forEach(drawFruit)
    renderNext(state.currentLevel)
  }

  return {
    render
  }
}