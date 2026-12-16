import { LOGICAL_WIDTH, LOGICAL_HEIGHT, FRUITS } from './config.js'

const GRAVITY_Y = 1.1
const POSITION_ITERATIONS = 8
const VELOCITY_ITERATIONS = 6
const WALL_THICKNESS = 50
const WALL_RESTITUTION = 0.05
const WALL_FRICTION = 0.6
const FRUIT_LABEL = 'fruit'
const WALL_LABEL = 'wall'
const FRUIT_RESTITUTION = 0.12
const FRUIT_FRICTION = 0.45
const FRUIT_FRICTION_STATIC = 1.2
const FRUIT_FRICTION_AIR = 0.002
const FRUIT_DENSITY = 0.0012
const FRUIT_SLOP = 0.02

export function createPhysics() {
  const { Engine, Bodies, Composite, Events } = globalThis.Matter

  const engine = Engine.create()
  engine.gravity.y = GRAVITY_Y
  engine.positionIterations = POSITION_ITERATIONS
  engine.velocityIterations = VELOCITY_ITERATIONS

  const world = engine.world

  const wallOptions = {
    isStatic: true,
    label: WALL_LABEL,
    restitution: WALL_RESTITUTION,
    friction: WALL_FRICTION
  }

  const half = WALL_THICKNESS / 2
  const wallHeight = LOGICAL_HEIGHT + WALL_THICKNESS * 2
  const wallWidth = LOGICAL_WIDTH + WALL_THICKNESS * 2

  const walls = [
    Bodies.rectangle(-half, LOGICAL_HEIGHT / 2, WALL_THICKNESS, wallHeight,
      wallOptions),
    Bodies.rectangle(
      LOGICAL_WIDTH + half,
      LOGICAL_HEIGHT / 2,
      WALL_THICKNESS,
      wallHeight,
      wallOptions
    ),
    Bodies.rectangle(
      LOGICAL_WIDTH / 2,
      LOGICAL_HEIGHT + half,
      wallWidth,
      WALL_THICKNESS,
      wallOptions
    )
  ]

  Composite.add(world, walls)

  let collisionHandler = null

  function handleCollisionStart(event) {
    if (collisionHandler) collisionHandler(event)
  }

  Events.on(engine, 'collisionStart', handleCollisionStart)

  function addFruit(x, y, level) {
    const index = Math.min(Math.max(level, 0), FRUITS.length - 1)
    const body = Bodies.circle(x, y, FRUITS[index].radius, {
      label: FRUIT_LABEL,
      restitution: FRUIT_RESTITUTION,
      friction: FRUIT_FRICTION,
      frictionStatic: FRUIT_FRICTION_STATIC,
      frictionAir: FRUIT_FRICTION_AIR,
      density: FRUIT_DENSITY,
      slop: FRUIT_SLOP
    })
    body.fruitLevel = index
    Composite.add(world, body)
    return body
  }

  function removeFruit(body) {
    if (body) Composite.remove(world, body)
  }

  function allFruits() {
    return Composite.allBodies(world).filter((body) => {
      return body.label === FRUIT_LABEL
    })
  }

  function onCollisionStart(handler) {
    collisionHandler = handler
  }

  function step(deltaMs) {
    Engine.update(engine, deltaMs)
  }

  function clear() {
    const fruits = allFruits()
    if (fruits.length > 0) Composite.remove(world, fruits)
  }

  return {
    engine,
    world,
    addFruit,
    removeFruit,
    allFruits,
    onCollisionStart,
    step,
    clear
  }
}