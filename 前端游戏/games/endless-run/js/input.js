import * as config from './config.js'

/* ------------------------------------------------------------------
 * 输入模块
 * 只负责把键盘 / 触屏操作换算成队伍横向坐标，
 * 不涉及角色模型、门、金币、碰撞等玩法逻辑。
 * ---------------------------------------------------------------- */

// 键名直接按字面量判定横向轴：-1 左移、1 右移、0 无关按键。
// 不做 toLowerCase：方向键长按时 keydown 以每秒几十次重复触发，
// 每次转换都会新建一个字符串，长期累积就是持续不断的 GC 垃圾
function resolveKeyAxis(key) {
  if (key === 'ArrowLeft' || key === 'a' || key === 'A') return -1
  if (key === 'ArrowRight' || key === 'd' || key === 'D') return 1
  return 0
}

// 归一化键名：只用于 Set 去重，命中已知键时才需要统一大小写
function normalizeKey(key) {
  if (key === 'ArrowLeft' || key === 'ArrowRight') return key
  return key.length === 1 ? key.toLowerCase() : key
}

// 空格：暂停 / 继续，与贪吃蛇、打砖块的按键约定保持一致
function isPauseKey(event) {
  return event.code === 'Space' || event.key === ' '
}

export function bindInput(stageEl, game, options = {}) {
  const onTogglePause = typeof options.onTogglePause === 'function' ? options.onTogglePause : null
  const isPaused = typeof options.isPaused === 'function' ? options.isPaused : null

  // 暂停与结算都不接受位移输入：前者冻结画面，后者等弹窗按钮处理
  function canMove() {
    return game.isRunning() && !(isPaused && isPaused())
  }

  // 当前按住的左右键：用集合记录状态，长按产生的重复 keydown 不会叠加位移。
  // 同时把横向轴的和维护在 axisSum 里：每帧只需读这一个数，
  // 不必再遍历集合。遍历（无论 forEach 还是 for...of）都会现造回调或迭代器，
  // 这个函数每秒被调用 30 次，长期累积就是持续的 GC 垃圾
  const pressedKeys = new Set()
  let axisSum = 0

  function pressKey(name, axis) {
    if (pressedKeys.has(name)) return
    pressedKeys.add(name)
    axisSum += axis
  }

  function releaseKey(name, axis) {
    if (!pressedKeys.has(name)) return
    pressedKeys.delete(name)
    axisSum -= axis
  }

  function clearKeys() {
    pressedKeys.clear()
    axisSum = 0
  }

  // 触屏滑动：记录起点与起始坐标，拖动距离直接映射成横向位移
  let touchTracking = false
  let touchStartX = 0
  let touchStartTeamX = 0
  let lastTouchDelta = 0

  function releaseTouch() {
    touchTracking = false
    lastTouchDelta = 0
  }

  function handleKeyDown(event) {
    // 带修饰键的组合键不当作游戏操作
    if (event.metaKey || event.ctrlKey || event.altKey) return

    // 空格先于横轴判定：拦掉页面滚动，长按只触发一次，交给外层切换暂停
    if (isPauseKey(event)) {
      event.preventDefault()
      if (event.repeat) return
      if (onTogglePause) onTogglePause()
      return
    }

    const axis = resolveKeyAxis(event.key)
    if (axis === 0) return

    // 阻止方向键滚动页面
    event.preventDefault()

    // 长按产生的重复 keydown 直接丢掉：按键状态早已记下，
    // 继续往下走只会白做一次键名归一化与 Set 查表
    if (event.repeat) return

    // 暂停或结算后不再响应移动，避免遮罩状态下队伍继续位移
    if (!canMove()) return
    pressKey(normalizeKey(event.key), axis)
  }

  function handleKeyUp(event) {
    releaseKey(normalizeKey(event.key), resolveKeyAxis(event.key))
  }

  // 失焦时清空按键状态，避免切走窗口后队伍一直朝一个方向跑
  function handleWindowBlur() {
    clearKeys()
  }

  function handleTouchStart(event) {
    // 暂停或结算后不接管触摸，弹窗按钮才能正常响应
    if (!canMove()) return

    // 多指同时按下时放弃拖动，避免缩放 / 双指操作产生位移冲突
    if (event.touches.length > 1) {
      releaseTouch()
      return
    }

    const touch = event.touches[0]
    if (!touch) return

    touchTracking = true
    touchStartX = touch.clientX
    touchStartTeamX = game.getState().teamTargetX
    lastTouchDelta = 0
  }

  function handleTouchMove(event) {
    // 未在拖动时不接管事件，弹窗里的按钮点击才能正常触发
    if (!touchTracking) return

    // 阻止页面滚动与滑动穿透，配合 body 上的 touch-action: none
    event.preventDefault()

    if (event.touches.length > 1) {
      releaseTouch()
      return
    }

    const touch = event.touches[0]
    if (!touch) return

    const delta = touch.clientX - touchStartX
    // 死区：轻触或抖动不产生位移
    if (Math.abs(delta) < config.TOUCH_DEAD_ZONE) return
    // 抖动过滤：位移变化不足阈值时不刷新目标，避免坐标被噪声带着抖
    if (Math.abs(delta - lastTouchDelta) < config.TOUCH_JITTER) return

    lastTouchDelta = delta
    game.setTargetX(touchStartTeamX + delta * config.TOUCH_SENSITIVITY)
  }

  function handleTouchEnd() {
    if (!touchTracking) return

    // 松手保留当前位置，不做回弹
    releaseTouch()
  }

  // 每帧推进输入状态：键盘改写目标坐标，实际坐标由玩法模块缓动追上
  function update(dt) {
    if (!canMove()) return

    // 直接读按键时维护好的轴向和：同时按住 A 与 ← 会互相抵消，
    // 不会叠加成双倍速度；这里没有任何遍历，每帧零分配
    if (axisSum !== 0) {
      const direction = axisSum > 0 ? 1 : -1
      game.nudgeTarget(direction * config.KEY_MOVE_SPEED * dt)
    }
  }

  // 结算与重开时清空所有输入状态，避免残留按键带进下一局。
  // 轴向和必须一起归零，否则集合清了但 axisSum 还留着旧值，
  // 下一局一开跑队伍就会自己往一边漂
  function reset() {
    clearKeys()
    releaseTouch()
  }

  stageEl.addEventListener('touchstart', handleTouchStart, { passive: true })
  // touchmove 必须非 passive，才能用 preventDefault 拦住页面滚动
  stageEl.addEventListener('touchmove', handleTouchMove, { passive: false })
  stageEl.addEventListener('touchend', handleTouchEnd)
  stageEl.addEventListener('touchcancel', handleTouchEnd)

  window.addEventListener('keydown', handleKeyDown)
  window.addEventListener('keyup', handleKeyUp)
  window.addEventListener('blur', handleWindowBlur)

  return { update, reset }
}