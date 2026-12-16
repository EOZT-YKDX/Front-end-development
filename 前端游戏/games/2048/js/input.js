/**
 * 输入处理：键盘方向键 + 容器上的指针滑动
 *
 * 职责边界：本模块只负责把用户操作换算成方向字符串
 * （'up' | 'down' | 'left' | 'right'），怎么移动、怎么加分全部交给回调，
 * 因此它不依赖 grid / renderer，可以单独替换成手柄、按钮等其他输入源。
 *
 * 为什么用 Pointer Events 而不是 touch 事件：
 * Pointer Events 把鼠标、触摸、触控笔统一成一套 API，
 * 桌面端按住鼠标拖拽也能滑动，移动端则是手指滑动，
 * 不必再分别维护 touch 与 mouse 两套逻辑。
 */

// 键名统一转小写后查表，兼容大小写与不同键盘布局
const KEY_MAP = {
  arrowup: 'up',
  arrowdown: 'down',
  arrowleft: 'left',
  arrowright: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right'
}

// 位移超过这个像素值才算一次有效滑动，过滤手指轻点、误触
const SWIPE_MIN_DISTANCE = 24

// 主轴分量要明显大于另一轴，避免斜着滑时被判成意外方向
const SWIPE_AXIS_RATIO = 1.2

/**
 * 根据位移差判断滑动方向
 *
 * 1. 先比 |dx| 与 |dy| 找出主轴；
 * 2. 再要求主轴长度达到 SWIPE_MIN_DISTANCE；
 * 3. 最后要求主轴是副轴的 SWIPE_AXIS_RATIO 倍以上，否则视为斜滑、放弃判定。
 *
 * @returns {'up'|'down'|'left'|'right'|null}
 */
function resolveSwipe(dx, dy) {
  const absX = Math.abs(dx)
  const absY = Math.abs(dy)

  if (Math.max(absX, absY) < SWIPE_MIN_DISTANCE) return null

  // 横向为主：向右滑 dx 为正，向左滑 dx 为负
  if (absX >= absY * SWIPE_AXIS_RATIO) return dx > 0 ? 'right' : 'left'

  // 纵向为主：向下滑 dy 为正（屏幕坐标系 Y 轴向下增长）
  if (absY >= absX * SWIPE_AXIS_RATIO) return dy > 0 ? 'down' : 'up'

  return null
}

/**
 * 绑定输入事件
 *
 * @param {(direction: 'up'|'down'|'left'|'right') => void} onDirection 方向回调
 * @param {HTMLElement} [container] 监听滑动的容器，默认取棋盘 #board
 * @returns {() => void} 解绑函数，便于页面卸载或换绑时清理监听
 */
export function bindInput(onDirection, container = document.getElementById('board')) {
  if (typeof onDirection !== 'function') return function noop() {}

  // 容器缺失时退化到 body，保证键盘仍然可用
  const surface = container || document.body

  // 记录当前这次滑动：pointerId 为 null 表示没有正在进行的滑动
  let activeId = null
  let startX = 0
  let startY = 0

  function handleKeyDown(event) {
    // 带修饰键的组合键（如 Ctrl + 方向键）不当作游戏操作
    if (event.metaKey || event.ctrlKey || event.altKey) return

    const direction = KEY_MAP[event.key.toLowerCase()]
    if (!direction) return

    // 阻止方向键滚动页面
    event.preventDefault()
    onDirection(direction)
  }

  function handlePointerDown(event) {
    // 多指触摸时只跟随第一根手指，避免缩放等手势干扰
    if (event.isPrimary === false) return
    // 鼠标只认左键，右键菜单不参与滑动
    if (event.pointerType === 'mouse' && event.button !== 0) return

    activeId = event.pointerId
    startX = event.clientX
    startY = event.clientY

    // 捕获指针：即使手指滑出容器边界，pointerup 仍然会派发到本容器，
    // 否则在边界外松手会丢失终点坐标，滑动被吞掉
    try {
      surface.setPointerCapture(event.pointerId)
    } catch {
      // 部分环境不支持捕获，忽略即可，不影响基本功能
    }
  }

  function handlePointerUp(event) {
    if (event.pointerId !== activeId) return

    activeId = null

    const direction = resolveSwipe(event.clientX - startX, event.clientY - startY)
    if (direction) onDirection(direction)
  }

  function handlePointerCancel(event) {
    // 系统打断（如来电、手势冲突）时只清状态，不触发移动
    if (event.pointerId !== activeId) return
    activeId = null
  }

  function handleTouchStart(event) {
    const touch = event.touches[0]
    if (!touch) return

    activeId = touch.identifier
    startX = touch.clientX
    startY = touch.clientY
  }

  function handleTouchEnd(event) {
    if (activeId === null) return

    // 用 identifier 找回起始的那根手指，多指交错时不会取错坐标
    const touch = Array.from(event.changedTouches).find(
      (item) => item.identifier === activeId
    )

    activeId = null
    if (!touch) return

    const direction = resolveSwipe(touch.clientX - startX, touch.clientY - startY)
    if (direction) onDirection(direction)
  }

  function handleTouchCancel() {
    activeId = null
  }

  const usePointer = typeof window.PointerEvent === 'function'

  if (usePointer) {
    surface.addEventListener('pointerdown', handlePointerDown)
    surface.addEventListener('pointerup', handlePointerUp)
    surface.addEventListener('pointercancel', handlePointerCancel)
  } else {
    // 兜底：极老旧的浏览器没有 Pointer Events，退回 touch 事件
    surface.addEventListener('touchstart', handleTouchStart, { passive: true })
    surface.addEventListener('touchend', handleTouchEnd)
    surface.addEventListener('touchcancel', handleTouchCancel)
  }

  window.addEventListener('keydown', handleKeyDown)

  return function unbind() {
    window.removeEventListener('keydown', handleKeyDown)

    if (usePointer) {
      surface.removeEventListener('pointerdown', handlePointerDown)
      surface.removeEventListener('pointerup', handlePointerUp)
      surface.removeEventListener('pointercancel', handlePointerCancel)
    } else {
      surface.removeEventListener('touchstart', handleTouchStart)
      surface.removeEventListener('touchend', handleTouchEnd)
      surface.removeEventListener('touchcancel', handleTouchCancel)
    }
  }
}