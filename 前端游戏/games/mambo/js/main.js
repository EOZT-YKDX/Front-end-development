import { createPhysics } from './physics.js'
import { createGame } from './game.js'
import { createRenderer } from './renderer.js'
import { bindInput } from './input.js'
import * as config from './config.js'

const MAX_STEPS_PER_FRAME = 5
const CRY_MS = 2200
const LIKE_MS = 2000

const canvas = document.getElementById('game')
const nextCanvas = document.getElementById('next')
const scoreEl = document.getElementById('score')
const bestEl = document.getElementById('best')
const overEl = document.getElementById('over')
const overScoreEl = document.getElementById('over-score')
const restartEl = document.getElementById('restart')
const panelRestartEl = document.getElementById('panel-restart')
const cryEl = document.getElementById('cry')
const likeEl = document.getElementById('like')
const histEls = [
  document.getElementById('hist-1'),
  document.getElementById('hist-2'),
  document.getElementById('hist-3')
]

const popTimers = new Map()

let lastTime = performance.now()
let accumulator = 0
let bestAtStart = 0
let cryShown = false
let likeShown = false

let physics = null
let game = null
let renderer = null

function flash(el, duration) {
  const timer = popTimers.get(el)
  if (timer) clearTimeout(timer)
  el.classList.add('on')
  popTimers.set(el, setTimeout(() => {
    el.classList.remove('on')
    popTimers.delete(el)
  }, duration))
}

function hidePop(el) {
  const timer = popTimers.get(el)
  if (timer) clearTimeout(timer)
  popTimers.delete(el)
  el.classList.remove('on')
}

function onReset() {
  accumulator = 0
  lastTime = performance.now()
  overEl.classList.remove('on')
  hidePop(cryEl)
  hidePop(likeEl)
  cryShown = false
  likeShown = false
  bestAtStart = game.getState().best
  syncHud(game.getState())
}

function syncHud(state) {
  scoreEl.textContent = String(state.score)
  bestEl.textContent = String(state.best)
  histEls.forEach((el, index) => {
    const value = state.history[index]
    el.textContent = value === undefined ? '---' : String(value)
  })

  if (state.gameOver) {
    overScoreEl.textContent = String(state.score)
    overEl.classList.add('on')
    if (!cryShown) {
      cryShown = true
      flash(cryEl, CRY_MS)
    }
  }

  if (!likeShown && state.score > bestAtStart) {
    likeShown = true
    flash(likeEl, LIKE_MS)
  }
}

function frame(now) {
  const elapsed = now - lastTime
  lastTime = now
  accumulator += elapsed

  const running = !game.getState().gameOver
  let steps = 0

  if (running) {
    while (accumulator >= config.STEP_MS && steps < MAX_STEPS_PER_FRAME) {
      physics.step(config.STEP_MS)
      game.update(config.STEP_MS)
      accumulator -= config.STEP_MS
      steps += 1
      if (game.getState().gameOver) break
    }
  }

  const state = game.getState()
  if (state.gameOver || steps === MAX_STEPS_PER_FRAME) accumulator = 0

  syncHud(state)
  renderer.render(state)
  requestAnimationFrame(frame)
}

async function boot() {
  await config.detectFruits(notifyProgress)

  const pops = await config.loadPopImages()
  if (pops) {
    if (pops.cry) cryEl.src = pops.cry
    if (pops.like) likeEl.src = pops.like
  }

  physics = createPhysics()
  game = createGame({ physics, config, onReset })
  renderer = createRenderer(canvas, nextCanvas)

  bindInput(canvas, {
    onAim(x) {
      game.setAimX(x)
    },
    onDrop() {
      game.drop()
    }
  })

  restartEl.addEventListener('click', () => {
    game.reset()
    renderer.render(game.getState())
  })

  if (panelRestartEl) {
    panelRestartEl.addEventListener('click', () => {
      game.reset()
      renderer.render(game.getState())
    })
  }

  bestAtStart = game.getState().best
  syncHud(game.getState())
  renderer.render(game.getState())
  lastTime = performance.now()
  accumulator = 0
  requestAnimationFrame(frame)
  notifyReady()
}

// 通知父页面：水果图已就绪、输入已绑定、首帧已绘制，载入提示可以收起
function notifyReady() {
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'game-ready' }, '*')
    }
  } catch {
    // 跨域受限时静默忽略，父页面还有超时兜底
  }
}

// 上报真实进度：ratio 是 0–1，按已加载完的比例来，不做任何估算
function notifyProgress(ratio) {
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        { type: 'game-progress', value: Math.min(100, Math.max(0, ratio * 100)) },
        '*'
      )
    }
  } catch {
    // 同上，发不出去就停在原处，不影响游戏本身
  }
}

boot()