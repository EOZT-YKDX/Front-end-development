import { CANVAS_WIDTH } from './config.js'

function clamp(value, min, max) {
  if (value < min) return min
  if (value > max) return max
  return value
}

function isPauseKey(event) {
  return event.code === 'Space' || event.key === ' '
}

export function bindInput(canvas, paddle, options = {}) {
  const onTogglePause = typeof options.onTogglePause === 'function' ? options.onTogglePause : null

  function moveTo(clientX) {
    const rect = canvas.getBoundingClientRect()
    if (rect.width === 0) return

    const scaleX = CANVAS_WIDTH / rect.width
    const pointerX = (clientX - rect.left) * scaleX

    paddle.x = clamp(pointerX - paddle.width / 2, 0, CANVAS_WIDTH - paddle.width)
  }

  function handlePointerMove(event) {
    moveTo(event.clientX)
  }

  function handlePointerDown(event) {
    moveTo(event.clientX)
  }

  // 空格切换暂停：长按只触发一次，同时拦住默认的页面滚动
  function handleKeyDown(event) {
    if (!isPauseKey(event)) return

    event.preventDefault()
    if (event.repeat) return
    if (onTogglePause) onTogglePause()
  }

  canvas.addEventListener('pointermove', handlePointerMove)
  canvas.addEventListener('pointerdown', handlePointerDown)
  window.addEventListener('keydown', handleKeyDown)

  function unbind() {
    canvas.removeEventListener('pointermove', handlePointerMove)
    canvas.removeEventListener('pointerdown', handlePointerDown)
    window.removeEventListener('keydown', handleKeyDown)
  }

  return unbind
}