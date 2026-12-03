export const CANVAS_WIDTH = 800
export const CANVAS_HEIGHT = 600

export const PADDLE_WIDTH = 120
export const PADDLE_HEIGHT = 16
export const PADDLE_COLOR = '#35e9ff'
export const PADDLE_BOTTOM_OFFSET = 48
export const PADDLE_RADIUS = 8

export const BALL_RADIUS = 9
export const BALL_COLOR = '#ffe45c'
export const BALL_REST_OFFSET = 12

export const BRICK_ROWS = 5
export const BRICK_COLS = 10
export const BRICK_GAP = 8
export const BRICK_HEIGHT = 24
export const BRICK_TOP = 72
export const BRICK_SIDE_MARGIN = 40
export const BRICK_RADIUS = 5
export const BRICK_COLORS = ['#ff3fd0', '#8a5bff', '#35e9ff', '#4dffb1', '#ffe45c']

export const BG_TOP = '#070b1e'
export const BG_BOTTOM = '#03040a'
export const GRID_COLOR = 'rgba(90, 130, 255, 0.10)'
export const GRID_SIZE = 40
export const STAR_COLOR = 'rgba(231, 243, 255, 0.55)'
export const STAR_COUNT = 70
export const STAR_SEED = 20240501

export const GLOW_BLUR = 18

// 触屏判定：只用来决定要不要展示键盘文案。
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