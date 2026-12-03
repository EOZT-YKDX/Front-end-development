function clamp(value, min, max) {
  if (value < min) return min
  if (value > max) return max
  return value
}

function brickCenter(brick) {
  return {
    x: brick.x + brick.width / 2,
    y: brick.y + brick.height / 2
  }
}

function overlaps(ball, brick) {
  const nearestX = clamp(ball.x, brick.x, brick.x + brick.width)
  const nearestY = clamp(ball.y, brick.y, brick.y + brick.height)
  const dx = ball.x - nearestX
  const dy = ball.y - nearestY
  return dx * dx + dy * dy <= ball.radius * ball.radius
}

export function findBrickCollision(ball, bricks) {
  if (!bricks || bricks.length === 0) return -1

  let found = -1
  let bestDistance = Infinity

  for (let index = 0; index < bricks.length; index += 1) {
    const brick = bricks[index]
    if (brick.alive === false) continue
    if (!overlaps(ball, brick)) continue

    const center = brickCenter(brick)
    const dx = ball.x - center.x
    const dy = ball.y - center.y
    const distance = dx * dx + dy * dy

    if (distance < bestDistance) {
      bestDistance = distance
      found = index
    }
  }

  return found
}

export function bounceOffBrick(ball, brick) {
  const center = brickCenter(brick)
  const overlapX = ball.radius + brick.width / 2 - Math.abs(ball.x - center.x)
  const overlapY = ball.radius + brick.height / 2 - Math.abs(ball.y - center.y)

  if (overlapX < overlapY) {
    if (ball.x < center.x) {
      ball.x = brick.x - ball.radius
      ball.vx = -Math.abs(ball.vx)
    } else {
      ball.x = brick.x + brick.width + ball.radius
      ball.vx = Math.abs(ball.vx)
    }
    return
  }

  if (ball.y < center.y) {
    ball.y = brick.y - ball.radius
    ball.vy = -Math.abs(ball.vy)
  } else {
    ball.y = brick.y + brick.height + ball.radius
    ball.vy = Math.abs(ball.vy)
  }
}