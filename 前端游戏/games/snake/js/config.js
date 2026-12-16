export const CELL_SIZE = 20
export const GRID_COLS = 20
export const GRID_ROWS = 20

export const CANVAS_WIDTH = CELL_SIZE * GRID_COLS
export const CANVAS_HEIGHT = CELL_SIZE * GRID_ROWS

export const INITIAL_SPEED = 140

// 移动端判定：优先看指针类型，没有 matchMedia 时退化到视口宽度
function detectMobile() {
  if (typeof window.matchMedia === 'function') {
    const coarsePointer = window.matchMedia('(pointer: coarse)')
    if (coarsePointer.matches) return true
  }
  return window.innerWidth <= 820
}

// 运行时重新判定一次设备类型：用于底部操作提示这类需要跟随窗口变化的文案
export function isMobileView() {
  return detectMobile()
}

// 触屏判定：只用来决定要不要展示键盘文案，与上面的布局分级无关。
// 先看指针类型，明确是精确指针（鼠标 / 触控板）就判为非触屏，
// 只有浏览器不支持指针查询时才退回视口宽度。
// 不按宽度一刀切：桌面端窗口拉窄、游戏面板里的 iframe 只有几百像素宽，
// 这些情况仍然是桌面设备，键盘提示要照常显示
export function isTouchDevice() {
  if (typeof window.matchMedia === 'function') {
    if (window.matchMedia('(pointer: coarse)').matches) return true
    if (window.matchMedia('(pointer: fine)').matches) return false
  }
  return window.innerWidth <= 820
}

export const COLORS = {
  background: '#0e1216',
  gridLine: '#1c222a',
  gridLineMajor: '#242c36',
  snakeHead: '#7ee787',
  snakeBody: '#3fbf5a',
  food: '#ff7b72',
  text: '#e6ebf2'
}