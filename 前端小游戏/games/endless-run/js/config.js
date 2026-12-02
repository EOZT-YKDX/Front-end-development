// 金币存储 key：沿用站点 {game_id}_{key} 规范，与其他游戏互不干扰
export const COIN_STORAGE_KEY = 'endless_coin'

// 开局人数与队伍起始坐标：开局固定三个人并排站，中间那个是领队
export const INITIAL_COUNT = 3
export const TEAM_START_X = 0

// 开局速度与加速曲线：跑得越远越快，到 MAX_SPEED 封顶后保持最高速一直跑。
// 上限不宜过高：高速下换道仍要留出反应余量，也避免单帧步长超过碰撞窗口
export const BASE_SPEED = 12
export const SPEED_PER_METER = 0.012
export const MAX_SPEED = 20

// 地面平面长度：只决定静态赛道铺多长，与「跑多远」无关，本局没有终点
export const TRACK_LENGTH = 400

// 难度分级：每跑 DIFFICULTY_STEP 米升一级，陷阱数量与门的惩罚力度随之上升
export const DIFFICULTY_STEP = 120
export const MAX_DIFFICULTY = 6
// 难度升到该等级后每块放两个陷阱，障碍明显变密
export const TRAP_DENSITY_STEP = 3

// 单帧步长上限：切回标签页时不会因为间隔过长而瞬移
export const MAX_FRAME_DELTA = 0.05

// 游戏状态：ready 待命（画面静止、等待玩家点开始），running 正常推进，
// over 冻结画面并弹窗；暂停由入口层单独标记，不进入玩法状态机
export const GAME_STATE = {
  READY: 'ready',
  RUNNING: 'running',
  OVER: 'over'
}

// 当前速度：随已跑距离线性增长，封顶 MAX_SPEED，渲染与玩法共用同一公式
export function getSpeedForDistance(distance) {
  const speed = BASE_SPEED + distance * SPEED_PER_METER
  return Math.min(speed, MAX_SPEED)
}

// 当前难度等级：从 0 开始，跑得越远等级越高，用于决定障碍密度
export function getDifficulty(distance) {
  return Math.min(Math.floor(distance / DIFFICULTY_STEP), MAX_DIFFICULTY)
}

// 移动端判定：优先看指针类型，没有 matchMedia 时退化到视口宽度。
// 必须先判精确指针：桌面浏览器嵌在几百像素宽的 iframe 里时，
// 只按宽度会把它误判成移动端，白白关掉抗锯齿、降材质、锁 30 帧
function detectMobile() {
  if (typeof window.matchMedia === 'function') {
    if (window.matchMedia('(pointer: coarse)').matches) return true
    if (window.matchMedia('(pointer: fine)').matches) return false
  }
  return window.innerWidth <= 820
}

export const isMobile = detectMobile()

// 触屏判定：只用来决定要不要展示键盘文案，与上面的性能分级无关。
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

// 目标帧率：移动端 30 帧，桌面端 60 帧。主循环整体按它节流，
// 输入、位移、碰撞、人群矩阵与画面提交都走同一个节奏。
// 玩法按真实时间推进，30 帧下手感与 60 帧一致，但每秒的计算量减半，
// 是低端机上最稳的一档
export const MAX_RENDER_FPS = isMobile ? 30 : 60

// 像素比封顶：移动端压到 1.25，桌面端 2。
// 手机上 devicePixelRatio 常见是 3，从 1.5 降到 1.25 后要着色的像素只剩 69%，
// 画面细节几乎看不出差别，填充率压力却明显下降
export const MAX_PIXEL_RATIO = isMobile ? 1.25 : 2

// 尺寸变化防抖窗口：移动端地址栏收起 / 展开、外层 iframe 跟随视口抖动，
// 会在几百毫秒内连发十几次 resize。这里只取最后一次稳定尺寸去适配画布，
// 避免连续重新分配 WebGL 后备缓冲造成的整段卡顿
export const RESIZE_DEBOUNCE_MS = 180

// 金币落盘延迟：localStorage 写入是同步磁盘操作，一串金币连着捡时
// 每枚都写一次会在跑动中卡顿。现在落盘改到 requestIdleCallback 的空闲期执行，
// 这个值退化为「兜底超时」：页面持续繁忙时最多等这么久也会把金币写出去。
// 结算、重开、页面隐藏、pagehide 都会强制 flush，所以放宽到 3 秒也不会丢金币
export const COIN_SAVE_DELAY_MS = 3000

/* ------------------------------------------------------------------
 * 赛道几何
 * ---------------------------------------------------------------- */

export const TRACK_WIDTH = 6
export const TRACK_START_Z = 5
export const RAIL_HEIGHT = 0.5
export const RAIL_THICKNESS = 0.2

export const CAMERA_FOV = 60
export const CAMERA_NEAR = 0.1
export const CAMERA_FAR = 500
export const CAMERA_POSITION = { x: 0, y: 3.2, z: 7 }
export const CAMERA_TARGET = { x: 0, y: 0.6, z: -12 }

// 赛道分块：每块固定 24 单位；活跃块数在移动端降到 5 块。
// 每少铺一块就少一整套门 / 金币 / 陷阱，绘制调用按块数线性下降；
// 雾的远端同步收紧，最远一块仍在雾里淡出，不会看到物件凭空出现
export const CHUNK_LENGTH = 24
export const CHUNK_COUNT = isMobile ? 5 : 8

// 块内三类物件的摆放偏移：门最靠前、金币居中、陷阱在块尾。
// 金币固定落在空跑道（安全道）上，所以「门→金币」这段就是玩家从加号门
// 换到安全道的窗口，留 7.2 个单位；「门→陷阱」13.2 个单位、最高速下约
// 0.66 秒，「陷阱→下一块门」10.8 个单位、约 0.54 秒，都超过横移一格所需的
// 0.29 秒（键盘 7 单位/秒 × 2 单位），前后余量一致且不会来不及
export const CHUNK_GATE_OFFSET = CHUNK_LENGTH * 0.3
export const CHUNK_COIN_OFFSET = CHUNK_LENGTH * 0.6
export const CHUNK_TRAP_OFFSET = CHUNK_LENGTH * 0.85

// 块尾物件跑到镜头后方才回收，避免物件还在画面里就被收走
export const CHUNK_RECYCLE_Z = CHUNK_TRAP_OFFSET + CAMERA_POSITION.z + 4

// 雾的远端跟随实际铺设长度：最远一块的尾部刚好淡出，赛道尽头不会露出硬边
export const FOG_NEAR = 45
export const FOG_FAR = CHUNK_COUNT * CHUNK_LENGTH - 8

export const COLORS = {
  background: '#0e1216',
  track: '#252d36',
  rail: '#7ee787',
  unit: '#eef2f7',
  leader: '#0a0c10',
  gateText: '#7ee787',
  gatePlus: '#7ee787',
  gateMinus: '#ff7b72',
  gateTimes: '#79c0ff',
  gateDivide: '#ffb86c',
  coin: '#ffd54a',
  trap: '#ff5c5c',
  ambient: '#ffffff',
  directional: '#e6ebf2'
}

/* ------------------------------------------------------------------
 * 橡皮人群
 * ---------------------------------------------------------------- */

// 橡皮人尺寸与排布间距
export const UNIT_WIDTH = 0.34
export const UNIT_HEIGHT = 0.56
export const UNIT_GAP = 0.12
// 单个小人的碰撞半宽：尖刺按小人逐个判定横向覆盖时使用
export const UNIT_HALF_WIDTH = UNIT_WIDTH / 2

// 实例容量上限：移动端自动降级，避免低端机实例过多掉帧。
// 人数上限就等于它，移动端 64 人已经远超单屏能看清的密度
export const MAX_INSTANCE_COUNT = 240
export const MOBILE_MAX_INSTANCE_COUNT = 64

export const instanceLimit = isMobile ? MOBILE_MAX_INSTANCE_COUNT : MAX_INSTANCE_COUNT

// 人数上限与实例上限一致，HUD 显示的数字永远等于画面里能看到的数量
export const MAX_TEAM_COUNT = instanceLimit

// 人群所在 Z 位置：站在队伍当前的行进位置上
export const CROWD_ANCHOR_Z = 0

// 领队前置距离：跑动方向是 -Z，领队站得比同伴靠前一点，
// 画面上能一眼认出那个黑色的小人，判定运算门时也只认他
export const LEADER_FORWARD_Z = 0.35

// 队伍半宽：人群变宽后由 getFormationMetrics 接管碰撞盒
export const TEAM_HALF_WIDTH = 0.4
// 赛道边界：留出半宽后队伍不会压到两侧护栏
export const TEAM_MIN_X = -TRACK_WIDTH / 2 + TEAM_HALF_WIDTH
export const TEAM_MAX_X = TRACK_WIDTH / 2 - TEAM_HALF_WIDTH

/* ------------------------------------------------------------------
 * 输入参数
 * ---------------------------------------------------------------- */

// 键盘横向速度（单位/秒）与缓动速率：速率越大跟手越紧
export const KEY_MOVE_SPEED = 7
export const EASE_RATE = 12

// 触屏滑动灵敏度：屏幕像素换算成赛道单位的比例
export const TOUCH_SENSITIVITY = 0.014
// 滑动死区与抖动阈值：过滤手指轻触和微小抖动
export const TOUCH_DEAD_ZONE = 8
export const TOUCH_JITTER = 2

/* ------------------------------------------------------------------
 * 赛道物件：运算门 / 金币 / 陷阱
 * ---------------------------------------------------------------- */

// 三条跑道的中线坐标：运算门按跑道摆放，金币与陷阱落在其中一条
export const LANE_COUNT = 3
export const LANE_XS = [-2, 0, 2]

// 运算门尺寸：门框略窄于跑道，门牌贴在门框正面
export const GATE_WIDTH = 1.8
export const GATE_HEIGHT = 1.7
export const GATE_DEPTH = 0.2
export const GATE_HALF_WIDTH = GATE_WIDTH / 2
export const GATE_HALF_DEPTH = GATE_DEPTH / 2

// 金币尺寸与碰撞盒半宽
export const COIN_RADIUS = 0.28
export const COIN_THICKNESS = 0.1
export const COIN_HALF = 0.3
// 金币悬空高度：与人群腰部齐平，视觉上更像被顺手捡走
export const COIN_HEIGHT = 0.5

// 陷阱尺寸与碰撞盒半宽：被尖刺覆盖到的小人逐个死亡，其余小人正常通过
export const TRAP_WIDTH = 1.0
export const TRAP_DEPTH = 0.9
export const TRAP_HALF_WIDTH = TRAP_WIDTH / 2
export const TRAP_HALF_DEPTH = TRAP_DEPTH / 2

// 队伍碰撞盒进深：人群前后各占半格
export const PLAYER_HALF_DEPTH = 0.6

// 运算门随机取值区间：加号给得多、乘除克制一些，避免人数暴涨暴跌
export const GATE_OPS = ['+', '-', '×', '÷']

// 每种运算符可能出现的数值区间：与 game.js 的 randomGateSpec 严格对应。
// 渲染层用它把全部「运算符 + 数值」组合的门牌贴图在开局前一次性生成，
// 避免跑动过程中第一次遇到某个组合时才现场建画布、上传纹理造成卡顿
export const GATE_SIGN_RANGES = {
  '+': [2, 6],
  '-': [1, 6],
  '×': [2, 5],
  '÷': [2, 5]
}

export const GATE_OP_COLORS = {
  '+': COLORS.gatePlus,
  '-': COLORS.gateMinus,
  '×': COLORS.gateTimes,
  '÷': COLORS.gateDivide
}

/* ------------------------------------------------------------------
 * 人群排布参数
 * 渲染与碰撞共用同一套公式，判定范围才不会和画面对不上。
 * ---------------------------------------------------------------- */

// 阵型行列：只由人数决定。人数不变时行列固定，个别小人死亡只留下空位，
// 幸存者继续站在自己原来的格子上，不会被重新排布挤到别处，
// 所以画面上能直接看出「是哪几个被尖刺扎死」。
// out 可选：复用同一个对象反复写结果，每帧调用时不再产生临时对象
export function getFormationDims(count, limit = instanceLimit, out = null) {
  // 超出实例上限的部分不参与排布
  const visibleCount = Math.min(Math.max(count === undefined ? 1 : count, 1), limit)
  // 人数很少时排成一横排：开局三个人正好并排站，中间那个才是领队。
  // 人数多起来之后回归方阵，避免一条长横排把宽度撑到赛道外
  const columns = visibleCount <= 3 ? visibleCount : Math.ceil(Math.sqrt(visibleCount))
  const rows = Math.max(1, Math.ceil(visibleCount / columns))

  const target = out || {}
  target.columns = columns
  target.rows = rows
  return target
}

// 阵型间距与半宽 / 半深：列数固定，队伍贴边时可用宽度变小，
// 按剩余空间收紧横向间距，保证人群不出护栏。
// out 可选：复用同一个对象反复写结果，每帧调用时不再产生临时对象
export function getFormationMetrics(columns, rows, teamX, out = null) {
  const usableHalfWidth = TRACK_WIDTH / 2 - UNIT_WIDTH / 2 - Math.abs(teamX)
  const maxSpacing = columns > 1 ? usableHalfWidth * 2 / (columns - 1) : Infinity
  const spacingX = Math.max(0.02, Math.min(UNIT_WIDTH + UNIT_GAP, maxSpacing))
  const spacingZ = UNIT_WIDTH + UNIT_GAP

  const target = out || {}
  target.columns = columns
  target.rows = rows
  target.spacingX = spacingX
  target.spacingZ = spacingZ
  target.halfWidth = (columns - 1) * spacingX / 2 + UNIT_WIDTH / 2
  target.halfDepth = (rows - 1) * spacingZ / 2 + UNIT_WIDTH / 2
  return target
}

// 单个小人在人群里的固定微偏移：让人群不是死板方阵，且每帧稳定不抖动。
// 渲染排布与尖刺逐人判定都调用它，画面里被尖刺盖住的小人正好就是判定死亡的那些。
// 结果只与槽位下标有关，算一次就缓存：原先每帧每人要算两次 sin，
// 满员时一帧上百次三角函数，缓存后整局只算一遍
const jitterCache = []

export function getUnitJitter(index) {
  const cached = jitterCache[index]
  if (cached) return cached

  const seed = index * 0.618 + 0.37
  const jitter = {
    x: Math.sin(seed * 12.9898) * 0.05,
    z: Math.sin(seed * 78.233) * 0.05
  }
  jitterCache[index] = jitter
  return jitter
}

// 按实例下标算出小人的实际中心坐标：列优先排布，整体跟随 teamX 平移。
// metrics 由 getFormationMetrics 算得，调用方传入可以避免重复计算。
// isLeader 为 true 时整体前移 LEADER_FORWARD_Z，领队因此站得比同伴靠前。
// out 可选：复用同一个对象反复写坐标，省掉每帧每人一个临时对象
export function getUnitPosition(index, teamX, metrics, isLeader = false, out = null) {
  const column = index % metrics.columns
  const row = Math.floor(index / metrics.columns)
  const jitter = getUnitJitter(index)
  const target = out || {}

  target.x = teamX + (column - (metrics.columns - 1) / 2) * metrics.spacingX + jitter.x
  target.z =
    CROWD_ANCHOR_Z +
    (row - (metrics.rows - 1) / 2) * metrics.spacingZ +
    jitter.z -
    (isLeader ? LEADER_FORWARD_Z : 0)

  return target
}

// 领队选举用的行列缓冲：每次门 / 陷阱结算都会让阵型版本号变化，
// 进而重算一次领队下标。若这里每次现建一个行列对象，
// 跑动中就是持续不断的小对象分配，复用同一个缓冲即可
const leaderDimsBuffer = { columns: 1, rows: 1 }

// 领队槽位：阵型里离中心最近的那个还活着的小人。
// 开局三个人并排时正好是中间那一位；领队阵亡后由下一个靠中心的幸存者接任，
// 保证「黑色领队」始终存在，运算门也不会因为领队消失而彻底失效
export function getLeaderIndex(units, limit = instanceLimit) {
  const slotCount = Math.min(Math.max(units.length, 0), limit)
  if (slotCount <= 0) return -1

  const dims = getFormationDims(slotCount, limit, leaderDimsBuffer)
  const centerColumn = (dims.columns - 1) / 2
  const centerRow = (dims.rows - 1) / 2

  let leaderIndex = -1
  let bestDistance = Infinity

  for (let index = 0; index < slotCount; index += 1) {
    if (!units[index].alive) continue

    const column = index % dims.columns
    const row = Math.floor(index / dims.columns)
    // 用曼哈顿距离挑中心位，比较结果直观且不受抖动影响
    const distance = Math.abs(column - centerColumn) + Math.abs(row - centerRow)

    if (distance < bestDistance) {
      bestDistance = distance
      leaderIndex = index
    }
  }

  return leaderIndex
}