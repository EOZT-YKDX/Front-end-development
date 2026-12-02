export function createGame({ physics, config, onReset }) {
  const BEST_KEY = 'wm_best'
  const HISTORY_KEY = 'wm_history'
  const HISTORY_SIZE = 3
  const FRUIT_LABEL = 'fruit'
  const STILL_DELTA = 1.5
  const STILL_FRAMES = 20
  const LINE_MARGIN = 0
  const MIN_AGE_FRAMES = 45
  const OVER_LINE_FRAMES = 45

  let score = 0
  let best = readBest()
  let history = readHistory()
  let gameOver = false
  let aimX = config.LOGICAL_WIDTH / 2
  let currentLevel = randomDropLevel()
  let nextLevel = randomDropLevel()
  let fruits = []
  let cooldownMs = 0
  let mergeQueue = []

  function readBest() {
    try {
      const raw = localStorage.getItem(BEST_KEY)
      const value = Number.parseInt(raw, 10)
      return Number.isFinite(value) ? value : 0
    } catch {
      return 0
    }
  }

  function writeBest(value) {
    try {
      localStorage.setItem(BEST_KEY, String(value))
    } catch {
      return
    }
  }

  function readHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY)
      const list = JSON.parse(raw)
      if (!Array.isArray(list)) return []
      return list.filter((item) => {
        return Number.isFinite(item)
      }).slice(0, HISTORY_SIZE)
    } catch {
      return []
    }
  }

  function writeHistory(list) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list))
    } catch {
      return
    }
  }

  function recordHistory(value) {
    history = [value, ...history].slice(0, HISTORY_SIZE)
    writeHistory(history)
  }

  function addScore(points) {
    score += points
    if (score > best) {
      best = score
      writeBest(best)
    }
  }

  function randomDropLevel() {
    const levels = config.FRUITS
      .map((fruit, level) => ({ level, name: fruit.name }))
      .filter((item) => config.DROP_NAMES.includes(item.name))
      .map((item) => item.level)
    if (levels.length > 0) {
      return levels[Math.floor(Math.random() * levels.length)]
    }
    const limit = Math.min(2, config.maxLevel())
    return Math.floor(Math.random() * (limit + 1))
  }

  function getState() {
    return {
      score,
      best,
      history,
      gameOver,
      aimX,
      currentLevel,
      nextLevel,
      fruits
    }
  }

  function setAimX(x) {
    aimX = Math.max(0, Math.min(x, config.LOGICAL_WIDTH))
    return aimX
  }

  function handleCollisionStart(event) {
    const pairs = event.pairs ?? []
    pairs.forEach((pair) => {
      const a = pair.bodyA
      const b = pair.bodyB
      if (a.label !== FRUIT_LABEL || b.label !== FRUIT_LABEL) return
      if (a.fruitLevel !== b.fruitLevel) return
      if (a.fruitLevel >= config.maxLevel()) return
      if (a.merged || b.merged) return
      a.merged = true
      b.merged = true
      mergeQueue.push({ a, b, level: a.fruitLevel })
    })
  }

  function resolveMerges() {
    const pending = mergeQueue
    mergeQueue = []
    pending.forEach((item) => {
      const x = (item.a.position.x + item.b.position.x) / 2
      const y = (item.a.position.y + item.b.position.y) / 2
      physics.removeFruit(item.a)
      physics.removeFruit(item.b)
      physics.addFruit(x, y, item.level + 1)
      addScore((item.level + 1) * 2)
    })
  }

  function topY(body) {
    const radius = body.circleRadius ?? 0
    return body.position.y - radius
  }

  function trackStill(body) {
    const last = body.lastPos
    const delta = last ? Math.hypot(body.position.x - last.x,
      body.position.y - last.y) : Infinity
    body.lastPos = { x: body.position.x, y: body.position.y }
    body.stillFrames = delta < STILL_DELTA
      ? (body.stillFrames ?? 0) + 1
      : 0
  }

  function isOverflow(body) {
    if ((body.age ?? 0) < MIN_AGE_FRAMES) return false
    if ((body.stillFrames ?? 0) < STILL_FRAMES) return false
    return topY(body) < config.LINE_Y - LINE_MARGIN
  }

  function checkWarningLine() {
    if (gameOver) return
    let peak = 0
    fruits.forEach((body) => {
      body.age = (body.age ?? 0) + 1
      trackStill(body)
      body.overFrames = isOverflow(body) ? (body.overFrames ?? 0) + 1 : 0
      if (body.overFrames > peak) peak = body.overFrames
    })
    if (peak >= OVER_LINE_FRAMES) finish()
  }

  function finish() {
    if (gameOver) return
    gameOver = true
    recordHistory(score)
  }

  function clearEnginePairs() {
    const engine = physics.engine
    const matter = globalThis.Matter
    if (!engine || !matter) return
    matter.Engine.clear(engine)
  }

  function drop() {
    if (gameOver || cooldownMs > 0) return null
    const body = physics.addFruit(aimX, config.DROP_Y, currentLevel)
    if (!body) return null
    cooldownMs = config.DROP_COOLDOWN_MS
    currentLevel = nextLevel
    nextLevel = randomDropLevel()
    fruits = physics.allFruits()
    return body
  }

  function update(deltaMs) {
    if (gameOver) return getState()
    cooldownMs = Math.max(0, cooldownMs - deltaMs)
    resolveMerges()
    fruits = physics.allFruits()
    checkWarningLine()
    return getState()
  }

  function reset() {
    physics.onCollisionStart(null)
    physics.clear()
    clearEnginePairs()
    physics.onCollisionStart(handleCollisionStart)

    score = 0
    best = readBest()
    history = readHistory()
    gameOver = false
    aimX = config.LOGICAL_WIDTH / 2
    currentLevel = randomDropLevel()
    nextLevel = randomDropLevel()
    fruits = []
    cooldownMs = 0
    mergeQueue = []
    if (onReset) onReset()
  }

  physics.onCollisionStart(handleCollisionStart)

  return {
    update,
    drop,
    setAimX,
    reset,
    getState
  }
}