import { GRID_COLS, GRID_ROWS } from './config.js'

const START_X = Math.floor(GRID_COLS / 2)
const START_Y = Math.floor(GRID_ROWS / 2)
const INITIAL_LENGTH = 3
const SCORE_PER_FOOD = 10
const FOOD_PICK_ATTEMPTS = 200

const DIRECTION_RIGHT = { x: 1, y: 0 }

const state = {
  snake: [],
  direction: { ...DIRECTION_RIGHT },
  nextDirection: { ...DIRECTION_RIGHT },
  food: null,
  score: 0,
  alive: true,
  won: false
}

function createSnake() {
  const snake = []
  for (let i = 0; i < INITIAL_LENGTH; i += 1) {
    snake.push({ x: START_X - i, y: START_Y })
  }
  return snake
}

function isOccupied(x, y) {
  return state.snake.some((cell) => cell.x === x && cell.y === y)
}

function pickFreeCell() {
  for (let attempt = 0; attempt < FOOD_PICK_ATTEMPTS; attempt += 1) {
    const x = Math.floor(Math.random() * GRID_COLS)
    const y = Math.floor(Math.random() * GRID_ROWS)
    if (!isOccupied(x, y)) return { x, y }
  }

  const free = []
  for (let y = 0; y < GRID_ROWS; y += 1) {
    for (let x = 0; x < GRID_COLS; x += 1) {
      if (!isOccupied(x, y)) free.push({ x, y })
    }
  }

  if (free.length === 0) return null
  return free[Math.floor(Math.random() * free.length)]
}

function isOutside(cell) {
  return cell.x < 0 || cell.x >= GRID_COLS || cell.y < 0 || cell.y >= GRID_ROWS
}

function hitsBody(cell, body) {
  return body.some((segment) => segment.x === cell.x && segment.y === cell.y)
}

function isFoodAt(cell) {
  return state.food !== null && state.food.x === cell.x && state.food.y === cell.y
}

export function reset() {
  state.snake = createSnake()
  state.direction = { ...DIRECTION_RIGHT }
  state.nextDirection = { ...DIRECTION_RIGHT }
  state.score = 0
  state.alive = true
  state.won = false
  state.food = pickFreeCell()
}

export function getSnake() {
  return state.snake
}

export function getDirection() {
  return state.direction
}

export function getNextDirection() {
  return state.nextDirection
}

export function getFood() {
  return state.food
}

export function getScore() {
  return state.score
}

export function isAlive() {
  return state.alive
}

export function isWon() {
  return state.won
}

export function setDirection(direction) {
  state.nextDirection = { x: direction.x, y: direction.y }
}

export function update() {
  if (!state.alive) return

  state.direction = state.nextDirection

  const head = state.snake[0]
  const nextHead = {
    x: head.x + state.direction.x,
    y: head.y + state.direction.y
  }

  if (isOutside(nextHead)) {
    state.alive = false
    return
  }

  const ateFood = isFoodAt(nextHead)
  const body = ateFood ? state.snake : state.snake.slice(0, -1)

  if (hitsBody(nextHead, body)) {
    state.alive = false
    return
  }

  state.snake.unshift(nextHead)

  if (!ateFood) {
    state.snake.pop()
    return
  }

  state.score += SCORE_PER_FOOD
  state.food = pickFreeCell()

  if (state.food === null) {
    state.won = true
    state.alive = false
  }
}

reset()