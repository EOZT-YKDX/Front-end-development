import { getDirection, getNextDirection, setDirection } from './game.js'

const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
}

const KEY_MAP = {
  arrowup: DIRECTIONS.up,
  arrowdown: DIRECTIONS.down,
  arrowleft: DIRECTIONS.left,
  arrowright: DIRECTIONS.right,
  w: DIRECTIONS.up,
  s: DIRECTIONS.down,
  a: DIRECTIONS.left,
  d: DIRECTIONS.right
}

const SWIPE_THRESHOLD = 20

function isReversal(from, to) {
  return from.x === -to.x && from.y === -to.y
}

function isSame(from, to) {
  return from.x === to.x && from.y === to.y
}

function isPauseKey(event) {
  return event.code === 'Space' || event.key === ' '
}

function requestDirection(next) {
  if (!next) return

  const current = getDirection()
  const pending = getNextDirection()

  if (isReversal(current, next)) return
  if (isReversal(pending, next)) return
  if (isSame(pending, next)) return

  setDirection(next)
}

function resolveKey(event) {
  return KEY_MAP[event.key.toLowerCase()] || null
}

// 位移差绝对值更大的一轴决定滑动方向
function resolveSwipe(dx, dy) {
  if (Math.abs(dx) > Math.abs(dy)) {
    return dx > 0 ? DIRECTIONS.right : DIRECTIONS.left
  }

  return dy > 0 ? DIRECTIONS.down : DIRECTIONS.up
}

function exceedsThreshold(dx, dy) {
  return Math.abs(dx) >= SWIPE_THRESHOLD || Math.abs(dy) >= SWIPE_THRESHOLD
}

export function bindInput(options = {}) {
  const onTogglePause = typeof options.onTogglePause === 'function' ? options.onTogglePause : null

  let tracking = false
  let startX = 0
  let startY = 0

  function handleKeyDown(event) {
    if (isPauseKey(event)) {
      event.preventDefault()
      if (event.repeat) return
      if (onTogglePause) onTogglePause()
      return
    }

    const next = resolveKey(event)
    if (!next) return

    event.preventDefault()
    requestDirection(next)
  }

  // 按下时只记起点，不立刻改变方向
  function handlePointerDown(event) {
    tracking = true
    startX = event.clientX
    startY = event.clientY
  }

  // 移动中达到阈值就换向，并把起点前移，支持一次按下连续滑动多次
  function handlePointerMove(event) {
    if (!tracking) return

    const dx = event.clientX - startX
    const dy = event.clientY - startY

    if (!exceedsThreshold(dx, dy)) return

    requestDirection(resolveSwipe(dx, dy))

    startX = event.clientX
    startY = event.clientY
  }

  function handlePointerUp(event) {
    if (!tracking) return

    tracking = false

    const dx = event.clientX - startX
    const dy = event.clientY - startY

    if (!exceedsThreshold(dx, dy)) return

    requestDirection(resolveSwipe(dx, dy))
  }

  function handlePointerCancel() {
    tracking = false
  }

  window.addEventListener('keydown', handleKeyDown)
  window.addEventListener('pointerdown', handlePointerDown)
  window.addEventListener('pointermove', handlePointerMove)
  window.addEventListener('pointerup', handlePointerUp)
  window.addEventListener('pointercancel', handlePointerCancel)

  return function unbind() {
    window.removeEventListener('keydown', handleKeyDown)
    window.removeEventListener('pointerdown', handlePointerDown)
    window.removeEventListener('pointermove', handlePointerMove)
    window.removeEventListener('pointerup', handlePointerUp)
    window.removeEventListener('pointercancel', handlePointerCancel)
  }
}