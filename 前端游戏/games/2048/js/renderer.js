import { GRID_ROWS, GRID_COLS, EMPTY, TILE_COLORS, TILE_FALLBACK_COLOR } from './config.js'

const CONTAINER_ID = 'tile-container'
const CELL_COUNT = GRID_ROWS * GRID_COLS

const tileEls = []

function getContainer() {
  return document.getElementById(CONTAINER_ID)
}

function createTile(container, index) {
  const el = document.createElement('div')

  el.className = 'tile is-empty'
  el.dataset.index = String(index)
  el.style.visibility = 'hidden'
  container.appendChild(el)

  return el
}

function ensureTiles(container) {
  if (tileEls.length === CELL_COUNT && tileEls[0].parentElement === container) return

  container.textContent = ''
  tileEls.length = 0

  for (let index = 0; index < CELL_COUNT; index += 1) {
    tileEls.push(createTile(container, index))
  }
}

function hideTile(el) {
  el.classList.add('is-empty')
  el.classList.remove('is-new', 'is-merged')
  el.style.visibility = 'hidden'
  el.textContent = ''
  delete el.dataset.value
}

export function renderTile(el, value) {
  if (!el) return

  if (!value || value === EMPTY) {
    hideTile(el)
    return
  }

  const colors = TILE_COLORS[value] || TILE_FALLBACK_COLOR

  el.classList.remove('is-empty')
  el.dataset.value = String(value)
  el.textContent = String(value)
  el.style.background = colors.background
  el.style.color = colors.color
  el.style.visibility = 'visible'
}

export function renderGrid(grid, container = getContainer()) {
  if (!container || !Array.isArray(grid)) return

  ensureTiles(container)

  for (let row = 0; row < GRID_ROWS; row += 1) {
    const line = grid[row]
    if (!Array.isArray(line)) continue

    for (let col = 0; col < GRID_COLS; col += 1) {
      renderTile(tileEls[row * GRID_COLS + col], line[col])
    }
  }
}

export function clearGrid() {
  tileEls.forEach(hideTile)
}