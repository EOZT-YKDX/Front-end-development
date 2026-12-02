import { LOGICAL_WIDTH, LOGICAL_HEIGHT } from './config.js'

export function bindInput(canvas, { onAim, onDrop }) {
  function toLogical(event) {
    const rect = canvas.getBoundingClientRect()
    const scaleX = LOGICAL_WIDTH / rect.width
    const scaleY = LOGICAL_HEIGHT / rect.height
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY
    }
  }

  function handlePointerMove(event) {
    const point = toLogical(event)
    onAim(point.x)
  }

  function handlePointerDown(event) {
    const point = toLogical(event)
    onAim(point.x)
    onDrop(point)
  }

  canvas.addEventListener('pointermove', handlePointerMove)
  canvas.addEventListener('pointerdown', handlePointerDown)

  function unbind() {
    canvas.removeEventListener('pointermove', handlePointerMove)
    canvas.removeEventListener('pointerdown', handlePointerDown)
  }

  return unbind
}