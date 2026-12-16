import * as config from './config.js'

/* ------------------------------------------------------------------
 * 玩法模块
 * 维护队伍人数、金币、已跑距离与状态机，负责赛道分块推进、对象池复用、
 * 运算门 / 金币 / 陷阱的碰撞结算，以及失败判定。
 * 本局没有终点：速度与障碍密度都随距离递增，直到人数归零结束。
 * 渲染与输入只通过这里暴露的方法读写状态，不直接碰这些内部数据。
 * ---------------------------------------------------------------- */

function randomInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1))
}

// 门上的运算与数值：难度越高，加号给得越少、减号与除号扣得越狠。
// forcedOp 用于强制指定运算符（每排留一扇保底加号门时使用）。
// 结果写进复用对象里返回：调用方拿到就立刻取 op / value 用掉，
// 不保存引用，所以每次填块不必新建三个小对象交给 GC
const gateSpec = { op: '+', value: 1 }

function randomGateSpec(difficulty, forcedOp) {
  const op = forcedOp || config.GATE_OPS[Math.floor(Math.random() * config.GATE_OPS.length)]
  gateSpec.op = op

  if (op === '+') {
    gateSpec.value = randomInt(2, Math.max(3, 6 - difficulty))
  } else if (op === '-') {
    gateSpec.value = randomInt(1, 3 + Math.floor(difficulty * 0.5))
  } else {
    const growth = Math.min(2, Math.floor(difficulty / 2))
    gateSpec.value = randomInt(2, 3 + growth)
  }

  return gateSpec
}

// XZ 平面的 AABB 相交判定：两个盒子在两条轴上都有重叠才算碰到
function isOverlapping(minAX, maxAX, minAZ, maxAZ, minBX, maxBX, minBZ, maxBZ) {
  return minAX < maxBX && maxAX > minBX && minAZ < maxBZ && maxAZ > minBZ
}

function clampTeamX(value) {
  if (value < config.TEAM_MIN_X) return config.TEAM_MIN_X
  if (value > config.TEAM_MAX_X) return config.TEAM_MAX_X
  return value
}

// 金币持久化：key 采用站点统一的 {game_id}_{key} 命名（endless_coin），
// 只存金币，不与其他游戏数据冲突；读写全部包 try/catch，
// 隐私模式或禁用 localStorage 时自动退化为纯内存值，不抛错。
function readCoinTotal() {
  try {
    const value = Number.parseInt(window.localStorage.getItem(config.COIN_STORAGE_KEY), 10)
    return Number.isFinite(value) && value > 0 ? value : 0
  } catch {
    return 0
  }
}

export function createGame(options = {}) {
  const renderer = options.renderer
  const onCoinChange = typeof options.onCoinChange === 'function' ? options.onCoinChange : null
  const onFinish = typeof options.onFinish === 'function' ? options.onFinish : null

  const state = {
    // 队伍横向坐标：所有左右移动只改 teamX 与 teamTargetX
    teamX: config.TEAM_START_X,
    teamTargetX: config.TEAM_START_X,
    // 每个小人一个槽位，alive 为 false 表示这个位置的人已经死了。
    // 槽位不会因为死亡被删除，所以阵型行列不变，幸存者继续站在原格子，
    // 画面上能直接看出「是哪几个被尖刺扎死」，而不是整体人数被抽掉一批
    units: createUnits(config.INITIAL_COUNT),
    // 当前队伍人数：等于 units 里还活着的人数，达到 0 即失败
    currentCount: config.INITIAL_COUNT,
    // 阵型版本号：人数或生死状态一变就自增，渲染层据此判断是否需要重排
    crowdVersion: 0,
    // 金币总数：跨局累计，落到 localStorage，刷新页面依旧保留
    coinTotal: readCoinTotal(),
    // 本局已跑过的距离：驱动加速曲线、难度分级与结算展示
    runDistance: 0,
    // 开局停在待命态：等玩家点「开始游戏」后才真正推进
    gameState: config.GAME_STATE.READY
  }

  // 新建一整队小人：每个槽位都活着
  function createUnits(count) {
    const units = []
    for (let index = 0; index < count; index += 1) units.push({ alive: true })
    return units
  }

  // 数一遍还活着的人：currentCount 永远由这里算出来，不会和槽位状态脱节
  function countAlive() {
    let alive = 0
    for (let index = 0; index < state.units.length; index += 1) {
      if (state.units[index].alive) alive += 1
    }
    return alive
  }

  // 阵型参数按槽位总数算，与「还活着几个人」无关：
  // 死掉的人只是空出格子，幸存者的站位一点不动。
  // 同帧内会被碰撞、领队、陷阱判定反复调用，按 teamX 缓存一份结果：
  // teamX 一变就重算，其余情况直接复用，省掉每帧多次重复的阵型运算
  let formationCache = null
  let formationCacheTeamX = Number.NaN
  let formationCacheCount = -1
  // 重算时复用的缓冲：横移时 teamX 每帧都在变，缓存几乎每帧失效，
  // 写进固定对象才不会每帧留一个待回收的 metrics
  const formationDimsBuffer = { columns: 1, rows: 1 }
  const formationMetricsBuffer = {
    columns: 1,
    rows: 1,
    spacingX: 0,
    spacingZ: 0,
    halfWidth: 0,
    halfDepth: 0
  }

  function getFormation() {
    if (
      formationCache &&
      formationCacheTeamX === state.teamX &&
      formationCacheCount === state.units.length
    ) {
      return formationCache
    }

    const dims = config.getFormationDims(
      state.units.length,
      config.instanceLimit,
      formationDimsBuffer
    )
    formationCache = config.getFormationMetrics(
      dims.columns,
      dims.rows,
      state.teamX,
      formationMetricsBuffer
    )
    formationCacheTeamX = state.teamX
    formationCacheCount = state.units.length
    return formationCache
  }

  /* --------------------------- 对象池 ------------------------------ */

  // 三类物体各一个池：回收的实例挂在场景里待命，下次生成直接取出来复用
  const objectPools = { gate: [], coin: [], trap: [] }

  function acquireObject(type) {
    const pool = objectPools[type]
    if (pool.length > 0) return pool.pop()
    return renderer.createObject(type)
  }

  function releaseObject(object) {
    object.visible = false
    // 停到赛道下方，既不参与渲染也不会被误判进碰撞
    object.position.set(0, -20, 0)
    objectPools[object.userData.type].push(object)
  }

  /* --------------------------- 赛道分块 ---------------------------- */

  // 选本块的加号门所在跑道。约束同时卡两边：
  // 1) 相对前一块的空跑道最多差一格 —— 玩家刚躲完前一排陷阱，
  //    到这一块门前的距离只够横移一格；
  // 2) 相对本块的空跑道最多差一格 —— 穿过门后要能赶在陷阱前站上空道。
  // 两条约束的交集一定非空（本块空跑道本身就与前一块最多差一格），
  // 所以不会出现「怎么走都掉人」的死局，也不需要玩家跨两条道去抢加号门。
  //
  // 候选表同样复用固定长度数组，避免每次填块都新建一个小数组
  const plusLaneCandidates = new Array(config.LANE_COUNT)
  let plusLaneCount = 0

  function pickPlusLane(prevFreeLane, freeLane) {
    const anchor = prevFreeLane === null ? freeLane : prevFreeLane
    plusLaneCount = 0
    for (let laneIndex = 0; laneIndex < config.LANE_COUNT; laneIndex += 1) {
      if (Math.abs(laneIndex - anchor) <= 1 && Math.abs(laneIndex - freeLane) <= 1) {
        plusLaneCandidates[plusLaneCount] = laneIndex
        plusLaneCount += 1
      }
    }
    return plusLaneCandidates[randomInt(0, plusLaneCount - 1)]
  }

  // 单块里塞入的东西：运算门整排、一串金币、若干陷阱。
  // 用普通 for 循环而不是 forEach：回调函数每次调用都要新建一个闭包，
  // 填块是跑动中反复发生的操作，这笔闭包开销会一点点喂给 GC
  function spawnGateRow(chunk, z, difficulty, plusLane) {
    for (let laneIndex = 0; laneIndex < config.LANE_XS.length; laneIndex += 1) {
      const laneX = config.LANE_XS[laneIndex]
      const gate = acquireObject('gate')
      const spec = randomGateSpec(difficulty, laneIndex === plusLane ? '+' : null)

      gate.userData.op = spec.op
      gate.userData.value = spec.value
      // 每次重新投放都要清掉标记，否则复用出来的门会「一出场就算用过」
      gate.userData.triggered = false
      renderer.setGateSign(gate, spec.op, spec.value)

      gate.position.set(laneX, 0, z)
      gate.visible = true
      chunk.objects.push(gate)
    }
  }

  function spawnCoinLine(chunk, laneIndex, z) {
    const laneX = config.LANE_XS[laneIndex]

    for (let index = 0; index < 4; index += 1) {
      const coin = acquireObject('coin')
      coin.position.set(laneX, config.COIN_HEIGHT, z - index * 0.9)
      coin.rotation.set(0, 0, 0)
      coin.visible = true
      chunk.objects.push(coin)
    }
  }

  function spawnTrap(chunk, laneIndex, z) {
    const trap = acquireObject('trap')
    trap.userData.triggered = false
    trap.position.set(config.LANE_XS[laneIndex], 0, z)
    trap.visible = true
    chunk.objects.push(trap)
  }

  // 上一个陷阱排的空跑道位置：下一排只允许相邻一格，
  // 最高速下也能在一排到下一排之间完成换道，不会出现「隔两格」追不上的情况。
  // 初值为 null，第一块自由选取，之后才受「最多平移一格」的约束
  let lastFreeLane = null

  // 推进空跑道位置：每块最多平移一格，返回本块的空跑道下标
  function advanceFreeLane() {
    if (lastFreeLane === null) {
      lastFreeLane = randomInt(0, config.LANE_COUNT - 1)
      return lastFreeLane
    }
    const step = randomInt(-1, 1)
    lastFreeLane = Math.min(Math.max(lastFreeLane + step, 0), config.LANE_COUNT - 1)
    return lastFreeLane
  }

  // 每块陷阱数量随难度递增；同块的陷阱排在同一横排，
  // 整排始终留出一条完全不设障的跑道，玩家提前站上空道就能整排穿过。
  // 排成横排而不是前后错开，是为了避免躲前一个时必须横穿后一个所在跑道。
  //
  // 跑道候选表复用同一个数组，只用 trapLaneCount 表示有效长度：
  // 每回收一块都要重新填一次，若用 map + filter 现场建数组，
  // 跑动中每隔几秒就会凭空多出一个小数组交给 GC
  const trapLanes = new Array(config.LANE_XS.length)
  let trapLaneCount = 0

  function spawnTraps(chunk, startZ, difficulty, freeLane) {
    // 最低难度保留随机空档，越往后每块必出陷阱
    if (difficulty === 0 && Math.random() > 0.7) return

    trapLaneCount = 0
    for (let laneIndex = 0; laneIndex < config.LANE_XS.length; laneIndex += 1) {
      if (laneIndex === freeLane) continue
      trapLanes[trapLaneCount] = laneIndex
      trapLaneCount += 1
    }

    // 难度每升 TRAP_DENSITY_STEP 级多放一个，最多占满除空跑道外的所有跑道
    const count = Math.min(1 + Math.floor(difficulty / config.TRAP_DENSITY_STEP), trapLaneCount)
    const z = startZ - config.CHUNK_TRAP_OFFSET

    for (let index = 0; index < count; index += 1) {
      // 从剩余跑道里随机挑，两条陷阱不会落在同一条道上
      const pick = randomInt(index, trapLaneCount - 1)
      const laneIndex = trapLanes[pick]
      trapLanes[pick] = trapLanes[index]
      trapLanes[index] = laneIndex

      spawnTrap(chunk, laneIndex, z)
    }
  }

  // 填充一块：门在前、金币在中、陷阱在后，玩家按 Z 递减顺序依次遇到。
  // 先定下本块的空跑道，再据此排加号门，两者才能保持在相邻跑道上
  function fillChunk(chunk, startZ, difficulty) {
    chunk.startZ = startZ
    chunk.difficulty = difficulty

    // prevFreeLane 是前一块的空跑道，用于约束本块加号门的位置
    const prevFreeLane = lastFreeLane === null ? null : lastFreeLane
    const freeLane = advanceFreeLane()

    spawnGateRow(
      chunk,
      startZ - config.CHUNK_GATE_OFFSET,
      difficulty,
      pickPlusLane(prevFreeLane, freeLane)
    )
    // 金币串固定落在本块的空跑道上：金币正好是本块唯一安全的走位奖励，
    // 玩家为了捡金币而站上空道，顺手就把整排陷阱躲掉了。
    // 若随机投放，金币可能压在陷阱那条道，变成「贪金币必挨撞」的恶意引诱
    spawnCoinLine(chunk, freeLane, startZ - config.CHUNK_COIN_OFFSET)
    spawnTraps(chunk, startZ, difficulty, freeLane)
  }

  function recycleChunk(chunk, newStartZ) {
    // 普通 for 循环回收：跑动中每隔几秒就回收一块，
    // forEach 的回调闭包也会被计入这块的临时垃圾
    for (let index = 0; index < chunk.objects.length; index += 1) {
      releaseObject(chunk.objects[index])
    }
    chunk.objects.length = 0

    // 整块接到当前最远块的后方，块间距始终是一个块长，远端不会断档
    fillChunk(chunk, newStartZ, config.getDifficulty(state.runDistance))
  }

  const chunks = []
  for (let index = 0; index < config.CHUNK_COUNT; index += 1) {
    const startZ = -index * config.CHUNK_LENGTH
    const chunk = { startZ, difficulty: 0, objects: [] }
    fillChunk(chunk, startZ, 0)
    chunks.push(chunk)
  }

  /* --------------------------- 人数运算 ---------------------------- */

  // 人数统一走这个入口写入：四则运算、重开都改它。
  // 加人先复用阵型里已经空出来的格子，不够再往队尾补新槽位；
  // 减人从队尾往前让活着的人阵亡，保证「减 N 人」正好死 N 个人。
  // 人数永远落在 [0, MAX_TEAM_COUNT] 区间，不会出现负数
  function setTeamCount(value) {
    const next = Math.round(value)
    const target = Number.isFinite(next) ? Math.min(Math.max(next, 0), config.MAX_TEAM_COUNT) : 0
    const alive = countAlive()

    if (target > alive) {
      // 加人：先把中间空出来的格子填活，空位不够才追加新槽位，
      // 这样阵型不会因为反复加人而越拉越稀
      let need = target - alive
      for (let index = 0; index < state.units.length && need > 0; index += 1) {
        if (state.units[index].alive) continue
        state.units[index].alive = true
        need -= 1
      }

      while (need > 0) {
        state.units.push({ alive: true })
        need -= 1
      }
    } else if (target < alive) {
      // 减人：从队尾往前把活着的槽位标为阵亡，正好死掉差值的数量
      let need = alive - target
      for (let index = state.units.length - 1; index >= 0 && need > 0; index -= 1) {
        if (!state.units[index].alive) continue
        state.units[index].alive = false
        need -= 1
      }

      // 尾部只剩空位时顺手收掉，阵型跟着收紧，不会留一长条空阵型
      while (state.units.length > 0 && !state.units[state.units.length - 1].alive) {
        state.units.pop()
      }
    }

    syncCrowd()
  }

  // 同步人数与阵型版本号：人数永远由还活着的槽位算出来，
  // 版本号自增让渲染层知道阵型变了，需要重排一次
  function syncCrowd() {
    state.currentCount = countAlive()
    state.crowdVersion += 1
  }

  function applyGateEffect(op, value) {
    if (op === '+') {
      setTeamCount(state.currentCount + value)
    } else if (op === '-') {
      setTeamCount(state.currentCount - value)
    } else if (op === '×') {
      setTeamCount(state.currentCount * value)
    } else if (op === '÷') {
      setTeamCount(Math.floor(state.currentCount / value))
    }
  }

  // 金币只加总数，不参与人数运算；捡到即摘除，避免同一枚重复加。
  // 这里只累加内存值并安排一次延迟落盘，不直接写 localStorage：
  // setItem 是同步磁盘 I/O，放在碰撞判定循环里会直接卡住这一帧
  function addCoin() {
    state.coinTotal += 1
    scheduleSaveCoinTotal()
    if (onCoinChange) onCoinChange(state.coinTotal)
  }

  let coinSaveHandle = 0
  // 句柄类型：idle 表示挂的是 requestIdleCallback，timeout 表示 setTimeout 兜底
  let coinSaveIsIdle = false
  // 上一次真正写进 localStorage 的值：金币没变就不再重复写盘。
  // 结算与重开会连着各 flush 一次，页面隐藏时还要兜一次底，
  // 若不比对就每次都 setItem，等于在关键节点白付几次同步磁盘写入
  let lastSavedCoin = state.coinTotal

  // 取消还没执行的落盘任务：两种句柄要分别用对应的取消接口，
  // 混用会留下一个永远不触发的空句柄，之后的落盘就再也排不上了
  function cancelCoinSave() {
    if (!coinSaveHandle) return

    if (coinSaveIsIdle) {
      if (typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(coinSaveHandle)
      }
    } else {
      window.clearTimeout(coinSaveHandle)
    }
    coinSaveHandle = 0
  }

  function scheduleSaveCoinTotal() {
    if (coinSaveHandle) return

    const run = () => {
      coinSaveHandle = 0
      saveCoinTotal()
    }

    // 写盘挪到浏览器空闲帧：localStorage.setItem 是同步磁盘 I/O，
    // 只有落在两帧之间的空闲期执行才不会挤占渲染预算。
    // 原先用固定 1200ms 定时器，正好与赛道分块周期（24 / 速度 = 1.2~2 秒）
    // 同量级，每捡一串金币就必然在那一拍卡一下，正是周期性卡顿的来源。
    // timeout 只是兜底：页面持续繁忙时保证最多等这么久也会写出去。
    // Safari 长期不支持 requestIdleCallback，必须保留 setTimeout 分支
    if (typeof window.requestIdleCallback === 'function') {
      coinSaveIsIdle = true
      coinSaveHandle = window.requestIdleCallback(run, {
        timeout: config.COIN_SAVE_DELAY_MS
      })
      return
    }

    coinSaveIsIdle = false
    coinSaveHandle = window.setTimeout(run, config.COIN_SAVE_DELAY_MS)
  }

  // 立即落盘：结算、重开、页面隐藏 / 关闭时调用，保证不丢已捡的金币
  function flushCoinTotal() {
    cancelCoinSave()
    saveCoinTotal()
  }

  function saveCoinTotal() {
    // 值没变就没有写盘的必要，直接返回
    if (state.coinTotal === lastSavedCoin) return

    try {
      window.localStorage.setItem(config.COIN_STORAGE_KEY, String(state.coinTotal))
      lastSavedCoin = state.coinTotal
    } catch {
      return
    }
  }

  /* --------------------------- 碰撞判定 ---------------------------- */

  // 阵型参数由 config 统一提供，渲染与碰撞共用，判定范围不会和画面对不上
  function getPlayerHalfWidth() {
    return Math.max(config.TEAM_HALF_WIDTH, getFormation().halfWidth)
  }

  function getPlayerHalfDepth() {
    return Math.max(config.PLAYER_HALF_DEPTH, getFormation().halfDepth)
  }

  // 坐标复用对象：尖刺逐人判定与领队坐标都写进这里，
  // 不再每帧为每个小人新建临时对象
  const unitPosition = { x: 0, z: 0 }

  // 一整排尖刺的收集缓冲：同一排最多只有跑道数那么多根，
  // 复用同一个数组并手动记长度，避免每次踩到陷阱都新建一个待回收的数组
  const trapRowBuffer = new Array(config.LANE_XS.length)
  let trapRowCount = 0

  // 领队下标缓存：只在阵型版本号变化（有人增减或阵亡）时才重新选举。
  // 同一帧里碰撞判定要反复取领队，缓存后每帧只需遍历一次人群
  let leaderCacheVersion = -1
  let leaderCacheIndex = -1

  function getLeaderIndexCached() {
    if (leaderCacheVersion === state.crowdVersion) return leaderCacheIndex

    leaderCacheIndex = config.getLeaderIndex(state.units, config.instanceLimit)
    leaderCacheVersion = state.crowdVersion
    return leaderCacheIndex
  }

  // 领队当前位置：黑色领队站在阵型最靠中心的位置并整体前移一点，
  // 运算门只认这一个坐标，所以「只有黑色碰到门才算数」。
  // 领队阵亡后 config.getLeaderIndex 会自动把领队交给下一个靠中心的幸存者，
  // 全队覆灭时返回 null，此时不再有任何门能生效。
  // 坐标写进复用的对象里，避免每帧多次快照各造一个临时对象
  const leaderPosition = { x: 0, z: 0 }

  function getLeaderPosition(metrics) {
    const leaderIndex = getLeaderIndexCached()
    if (leaderIndex < 0) return null

    return config.getUnitPosition(leaderIndex, state.teamX, metrics, true, leaderPosition)
  }

  // 整排门一起标脏：领队横跨在两扇门之间时，两扇门的碰撞盒会同时压到他，
  // 若逐扇结算，同一帧会连吃两次运算。标记整排后同一排只剩第一扇生效
  function triggerGateRow(chunk, gate) {
    const gateZ = gate.position.z

    for (let index = 0; index < chunk.objects.length; index += 1) {
      const other = chunk.objects[index]
      if (other.userData.type !== 'gate') continue
      if (Math.abs(other.position.z - gateZ) > 0.01) continue
      other.userData.triggered = true
    }
  }

  // 离给定横坐标最近的跑道中线：同一排有三扇门，
  // 用它挑出领队真正所在的那一扇，运算结果才不会算到隔壁门上
  function getNearestLaneX(x) {
    let nearest = config.LANE_XS[0]
    for (let index = 1; index < config.LANE_XS.length; index += 1) {
      if (Math.abs(x - config.LANE_XS[index]) < Math.abs(x - nearest)) {
        nearest = config.LANE_XS[index]
      }
    }
    return nearest
  }

  // 领队快照：坐标与所在跑道一起算好，同一帧内的三扇门共用同一份判定依据。
  // 缓冲对象固定复用，只改写字段；一帧里可能刷新好几次，每次都新建对象会白造垃圾
  const leaderSnapshotBuffer = { position: null, laneX: null }

  function getLeaderSnapshot() {
    const position = getLeaderPosition(getFormation())
    leaderSnapshotBuffer.position = position
    leaderSnapshotBuffer.laneX = position ? getNearestLaneX(position.x) : null
    return leaderSnapshotBuffer
  }

  // 从块里摘掉一个物件并回池：金币碰到即消失，不会重复加数。
  // 用「末位换位 + 截断」代替 splice：splice 每次都要新建返回数组并整体
  // 搬移后续元素，一串金币连着捡时等于连续触发小对象分配；
  // 碰撞判定是倒序遍历的，末位元素本帧已经处理过，换到当前位不会被重复结算
  function consumeObject(chunk, objectIndex) {
    const object = chunk.objects[objectIndex]
    const lastIndex = chunk.objects.length - 1
    if (objectIndex !== lastIndex) {
      chunk.objects[objectIndex] = chunk.objects[lastIndex]
    }
    chunk.objects.length = lastIndex
    releaseObject(object)
  }

  // 判定队伍与某个物件是否在这一帧「擦到」：物件本帧朝 +Z 推进了 delta，
  // 它扫过的那一段也要并进判定盒。否则低帧率下单帧步长会超过门 / 金币的
  // 碰撞窗口，物件会从队伍身上直接跳过去，出现「明明穿门却没生效」。
  function isSweptOverlap(minAX, maxAX, minAZ, maxAZ, halfW, halfD, x, z, delta) {
    return isOverlapping(
      minAX, maxAX, minAZ, maxAZ,
      x - halfW, x + halfW,
      z - halfD - delta, z + halfD
    )
  }

  // 结算一整排尖刺：逐个检查每个还活着的小人，谁被这一排的尖刺盖住就标记谁死亡。
  // 死的是具体那几个槽位，不是从总人数里减掉一个数：
  // 幸存者的槽位原封不动，阵型也不重排，画面上看得出是哪几个被扎死。
  //
  // 只看横向、整排一次结算，原因有两条：
  // 1) 尖刺会完整扫过人群的整个纵深，横向上被它盖住的小人必然全部被扎到，
  //    若按纵深逐人判定，第一帧只碰到最前面一排就标脏，后面几排反而全部幸存；
  // 2) 若逐根尖刺分别结算，同一帧里后一根会拿到已经变过的阵型参数，
  //    把没被扎到的幸存者也数进去。整排一次性判定，才严格对应画面。
  function resolveTrapRow(chunk, trap) {
    const trapZ = trap.position.z
    // 复用同一个数组收集本排尖刺，只用 trapRowCount 表示有效长度，
    // 避免每踩一次陷阱都新建一个数组给 GC 收拾
    trapRowCount = 0

    for (let index = 0; index < chunk.objects.length; index += 1) {
      const other = chunk.objects[index]
      if (other.userData.type !== 'trap') continue
      if (other.userData.triggered) continue
      // 同一排的尖刺 z 完全相同，用很小的容差即可分辨不同排
      if (Math.abs(other.position.z - trapZ) > 0.01) continue
      trapRowBuffer[trapRowCount] = other
      trapRowCount += 1
    }

    if (trapRowCount === 0) return 0

    // 阵型按槽位总数算，与还活着几个人无关：这一帧里所有人共用同一套坐标
    const metrics = getFormation()
    let victims = 0

    for (let index = 0; index < state.units.length; index += 1) {
      // 已经死掉的槽位不再参与判定，也不会被重复计数
      if (!state.units[index].alive) continue

      const unit = config.getUnitPosition(index, state.teamX, metrics, false, unitPosition)
      const minUnitX = unit.x - config.UNIT_HALF_WIDTH
      const maxUnitX = unit.x + config.UNIT_HALF_WIDTH

      for (let trapIndex = 0; trapIndex < trapRowCount; trapIndex += 1) {
        const trapX = trapRowBuffer[trapIndex].position.x

        // 横向只要和任意一根尖刺有重叠，这个小人就算被扎到
        if (maxUnitX > trapX - config.TRAP_HALF_WIDTH && minUnitX < trapX + config.TRAP_HALF_WIDTH) {
          // 只让这一个槽位阵亡，旁边的人保持存活
          state.units[index].alive = false
          victims += 1
          break
        }
      }
    }

    // 一个人都没扎到就不算触发：整排尖刺继续留在原地滑过，
    // 玩家后续横移过去压到它，仍然会被判定死亡
    if (victims <= 0) return 0

    // 整排一起标脏，避免同一排的尖刺在同一帧里各结算一次，重复收割
    for (let index = 0; index < trapRowCount; index += 1) {
      trapRowBuffer[index].userData.triggered = true
      // 清掉引用，缓冲区不长期攥着已回收的物体，也不会拖住内存
      trapRowBuffer[index] = null
    }

    // 这里绝对不能收掉尾部空槽：槽位总数一变，阵型行列就跟着变，
    // 幸存者会被重新排布挪位，正好破坏「只死被扎到的、其余原地不动」。
    // 空位留到下一次运算门加减人数时再统一整理
    syncCrowd()

    return victims
  }

  function resolveCollisions(delta) {
    if (state.gameState !== config.GAME_STATE.RUNNING) return

    const halfWidth = getPlayerHalfWidth()
    const halfDepth = getPlayerHalfDepth()
    const minAX = state.teamX - halfWidth
    const maxAX = state.teamX + halfWidth
    const minAZ = config.CROWD_ANCHOR_Z - halfDepth
    const maxAZ = config.CROWD_ANCHOR_Z + halfDepth
    // 领队快照：三扇门共用同一份判定依据，同帧结果才一致。
    // 尖刺扎死领队后会在下面重新取一次，后续门判定立刻交给接任的领队
    let leaderSnapshot = getLeaderSnapshot()

    for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex += 1) {
      const chunk = chunks[chunkIndex]

      // 倒序遍历：碰到就摘除，不会打乱后面的下标
      for (let objectIndex = chunk.objects.length - 1; objectIndex >= 0; objectIndex -= 1) {
        const object = chunk.objects[objectIndex]
        const z = object.position.z

        // 粗筛：还在远处或已经跑过队伍身后的物体直接跳过，省掉逐项 AABB。
        // 物件朝 +Z 推进，z 越小离队伍越远，所以只需按当前 z 判断即可
        if (z > maxAZ + 2 || z < minAZ - 2) continue

        const type = object.userData.type
        const x = object.position.x

        if (type === 'gate') {
          // triggered 标记：同一个门整局只结算一次，反复重叠也不会重复运算
          if (object.userData.triggered) continue

          // 运算门只认黑色领队：领队没碰到就整排跳过，
          // 旁边的小人即使撞在门上也不会让队伍加减人数
          const leader = leaderSnapshot.position
          if (!leader) continue

          // 同一排有三扇门，只认领队最近的那一扇
          if (x !== leaderSnapshot.laneX) continue

          if (isSweptOverlap(
            leader.x - config.UNIT_HALF_WIDTH, leader.x + config.UNIT_HALF_WIDTH,
            leader.z - config.UNIT_HALF_WIDTH, leader.z + config.UNIT_HALF_WIDTH,
            config.GATE_HALF_WIDTH, config.GATE_HALF_DEPTH, x, z, delta
          )) {
            // 整排一起标脏：领队正好卡在两扇门中间时不会同一帧连吃两次运算
            triggerGateRow(chunk, object)
            applyGateEffect(object.userData.op, object.userData.value)

            // 加减人数可能让领队阵亡或换人，立刻刷新快照，
            // 同一帧里后面万一还有门，就按新领队的坐标判定
            leaderSnapshot = getLeaderSnapshot()
          }
        } else if (type === 'coin') {
          if (isSweptOverlap(
            minAX, maxAX, minAZ, maxAZ,
            config.COIN_HALF, config.COIN_HALF, x, z, delta
          )) {
            addCoin()
            consumeObject(chunk, objectIndex)
          }
        } else if (type === 'trap') {
          // triggered 标记：整排尖刺结算过就留在原地，不会在后续帧重复收割
          if (object.userData.triggered) continue

          // 先确认纵深上真的压到尖刺，再看横向有几个小人被扎到
          if (!isSweptOverlap(
            minAX, maxAX, minAZ, maxAZ,
            config.TRAP_HALF_WIDTH, config.TRAP_HALF_DEPTH, x, z, delta
          )) continue

          // 整排一起结算：只死真正被尖刺盖住的小人，站在旁边的小人安然通过。
          // 谁死已经在里面逐个标记好了，这里不再动总人数，避免又从队尾抽掉一批人
          const victims = resolveTrapRow(chunk, object)
          if (victims <= 0) continue

          // 被扎到的可能正是领队，立刻重新选举并刷新快照，
          // 后面还没结算的门就按新领队的坐标判定，不会让已死的人继续吃门
          leaderSnapshot = getLeaderSnapshot()

          // 全队被扎光就立即判负，提前结束本帧结算，防止顺手捡到金币
          if (state.currentCount <= 0) return
        }
      }
    }
  }

  /* --------------------------- 每帧推进 ---------------------------- */

  // 所有物体向镜头方向平移，模拟队伍持续向前跑；返回本帧步长供碰撞判定使用
  function updateChunks(dt) {
    // 速度随已跑距离线性提升：越往后跑越快，到 MAX_SPEED 封顶
    const delta = config.getSpeedForDistance(state.runDistance) * dt
    // 累计行进距离：加速曲线、难度分级与结算展示都读它
    state.runDistance += delta

    // 先算出当前最远端（Z 最小）的块起点，回收时以它为基准往后接
    let farthestZ = Infinity
    for (let index = 0; index < chunks.length; index += 1) {
      chunks[index].startZ += delta
      if (chunks[index].startZ < farthestZ) farthestZ = chunks[index].startZ
    }

    for (let index = 0; index < chunks.length; index += 1) {
      const chunk = chunks[index]

      for (let objectIndex = 0; objectIndex < chunk.objects.length; objectIndex += 1) {
        const object = chunk.objects[objectIndex]
        object.position.z += delta

        // 金币自转，转速与赛道速度无关，看起来更活
        if (object.userData.type === 'coin') {
          object.rotation.y += dt * 2.6
        }
      }

      // 整块跑到队伍身后就回收，并接到最远端继续生成新内容
      if (chunk.startZ > config.CHUNK_RECYCLE_Z) {
        farthestZ -= config.CHUNK_LENGTH
        recycleChunk(chunk, farthestZ)
      }
    }

    return delta
  }

  // 每帧检查胜负：本局没有终点，只有人数归零才会失败
  function checkGameState() {
    if (state.gameState !== config.GAME_STATE.RUNNING) return

    if (state.currentCount <= 0) {
      finishGame(config.GAME_STATE.OVER)
    }
  }

  // 结算：冻结玩法循环，再交给外层弹窗
  function finishGame(nextState) {
    if (state.gameState !== config.GAME_STATE.RUNNING) return

    state.gameState = nextState
    if (onFinish) onFinish(nextState)
  }

  function update(dt) {
    if (state.gameState !== config.GAME_STATE.RUNNING) return

    // 指数缓动与帧率无关，高低刷新率下移动手感一致
    const ease = 1 - Math.exp(-config.EASE_RATE * dt)
    state.teamX = clampTeamX(state.teamX + (state.teamTargetX - state.teamX) * ease)

    // updateChunks 返回本帧实际步长，碰撞判定要用同一个值做扫掠区间，
    // 不能在推进之后再按新距离算一遍速度，否则判定区间与真实位移对不上
    const delta = updateChunks(dt)
    resolveCollisions(delta)
    checkGameState()
  }

  /* --------------------------- 对外接口 ---------------------------- */

  function isRunning() {
    return state.gameState === config.GAME_STATE.RUNNING
  }

  // 键盘方向键：直接推目标坐标，实际坐标由 update 里的缓动追上
  function nudgeTarget(delta) {
    state.teamTargetX = clampTeamX(state.teamTargetX + delta)
  }

  // 触屏滑动：把换算好的绝对坐标写进目标，内部统一做边界收敛
  function setTargetX(value) {
    state.teamTargetX = clampTeamX(value)
  }

  // 重新开始：把所有玩法状态恢复成开局值，金币属于跨局资产，保留不清零。
  // 复位后停在待命态，等玩家点「开始游戏」再真正推进
  function restart() {
    state.gameState = config.GAME_STATE.READY
    state.teamX = config.TEAM_START_X
    state.teamTargetX = config.TEAM_START_X
    state.runDistance = 0

    // 重建整队槽位：上一局阵亡的人不能带进新局，全部恢复为存活
    state.units = createUnits(config.INITIAL_COUNT)
    syncCrowd()

    // 清空所有在跑的物件，重新按块铺设，避免上一局的残留带进新局
    for (let index = 0; index < chunks.length; index += 1) {
      const chunk = chunks[index]
      for (let objectIndex = 0; objectIndex < chunk.objects.length; objectIndex += 1) {
        releaseObject(chunk.objects[objectIndex])
      }
      chunk.objects.length = 0
    }

    // 空跑道基准清空，新一局的陷阱排布从第一块重新随机起步
    lastFreeLane = null

    for (let index = 0; index < chunks.length; index += 1) {
      fillChunk(chunks[index], -index * config.CHUNK_LENGTH, 0)
    }
  }

  // 从待命态正式开跑：只允许从 ready 进入，重复点击不会打乱已开始的节奏
  function start() {
    if (state.gameState !== config.GAME_STATE.READY) return false

    state.gameState = config.GAME_STATE.RUNNING
    return true
  }

  // 其他标签页改了金币时同步过来，避免多开页面互相覆盖。
  // 这个值本来就已经在 localStorage 里了，一并记成「已落盘」，
  // 后续的 flush 不会再把同一个数字重复写一遍
  function syncCoinTotal(value) {
    state.coinTotal = value
    lastSavedCoin = value
  }

  return {
    getState: () => state,
    isRunning,
    nudgeTarget,
    setTargetX,
    update,
    restart,
    start,
    syncCoinTotal,
    flushCoinTotal
  }
}