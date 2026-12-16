/**
 * 2048 核心算法：压缩、合并、随机生成新数字
 *
 * 设计思路
 * 直接为“上 / 下 / 左 / 右”写四套遍历逻辑很容易出错，因为下标递增的方向、
 * 目标边、合并的先后顺序都不一样。这里改用“线（line）”的抽象：
 *
 *   1. 把棋盘按方向切成若干条线，每条线转成一维数组；
 *   2. 一维数组的约定是：下标 0 永远代表“移动方向上最靠前”的那一格，
 *      也就是所有方块最终要挤过去的位置；
 *   3. 于是四个方向只需要同一套「压缩 → 合并」逻辑，方向差异全部收敛在
 *      坐标换算函数 cellOf() 里；
 *   4. 处理完再把一维数组写回新棋盘。
 *
 * 所有移动函数都不修改传入的 grid，而是读原棋盘、写新棋盘，
 * 避免边遍历边赋值导致数据被覆盖（例如向左移动时第二列读到已被改过的第一列）。
 */

import {
  GRID_ROWS,
  GRID_COLS,
  EMPTY,
  SPAWN_VALUES,
  SPAWN_FOUR_CHANCE
} from './config.js'

// 支持的四个移动方向，供调用方校验输入
export const DIRECTIONS = ['left', 'right', 'up', 'down']

/**
 * 创建一个全 0（EMPTY）的棋盘
 * 每一行都单独创建数组，避免多行共享同一个引用（那样改一行会连带改掉所有行）
 */
export function createEmptyGrid() {
  const grid = []

  for (let row = 0; row < GRID_ROWS; row += 1) {
    const line = []
    for (let col = 0; col < GRID_COLS; col += 1) line.push(EMPTY)
    grid.push(line)
  }

  return grid
}

/**
 * 复制一份棋盘
 * 棋盘元素都是数字（基本类型），所以逐行 slice 即可完成深拷贝
 */
export function cloneGrid(grid) {
  return grid.map((line) => line.slice())
}

function isDirection(direction) {
  return DIRECTIONS.includes(direction)
}

// 左右移动时，一条“线”是一整行；上下移动时，一条“线”是一整列
function isHorizontal(direction) {
  return direction === 'left' || direction === 'right'
}

// 一共要处理多少条线：左右移动按行数，上下移动按列数
function lineCount(direction) {
  return isHorizontal(direction) ? GRID_ROWS : GRID_COLS
}

// 每条线上有多少格：左右移动按列数，上下移动按行数
function lineLength(direction) {
  return isHorizontal(direction) ? GRID_COLS : GRID_ROWS
}

/**
 * 坐标换算：方向 + 第几条线 + 线上的第几步 → 棋盘坐标 { row, col }
 *
 * step = 0 始终表示“沿移动方向最靠前”的格子，这是整个算法能统一的关键：
 *   向左：step 0 是最左列，step 3 是最右列
 *   向右：step 0 是最右列，step 3 是最左列
 *   向上：step 0 是最上行，step 3 是最下行
 *   向下：step 0 是最下行，step 3 是最上行
 *
 * 因此无论哪个方向，一维数组中“下标小 = 更靠近目标端”，
 * 压缩时统一往数组头部挤，合并时统一从头部往后扫。
 */
function cellOf(direction, index, step) {
  switch (direction) {
    case 'left':
      return { row: index, col: step }
    case 'right':
      return { row: index, col: GRID_COLS - 1 - step }
    case 'up':
      return { row: step, col: index }
    case 'down':
      return { row: GRID_ROWS - 1 - step, col: index }
    default:
      return { row: index, col: step }
  }
}

/**
 * 按方向从棋盘上抽出一条线，转成一维数组
 * 返回数组的长度为 lineLength(direction)，下标 0 靠近移动目标端
 */
export function readLine(grid, direction, index) {
  const line = []
  const length = lineLength(direction)

  for (let step = 0; step < length; step += 1) {
    const cell = cellOf(direction, index, step)
    line.push(grid[cell.row][cell.col])
  }

  return line
}

/**
 * 把一维数组写回目标棋盘对应的那一行/那一列
 * 注意写入的是新棋盘 next，原棋盘始终保持只读
 */
function writeLine(target, direction, index, line) {
  const length = lineLength(direction)

  for (let step = 0; step < length; step += 1) {
    const cell = cellOf(direction, index, step)
    target[cell.row][cell.col] = line[step]
  }
}

/**
 * 压缩：去掉所有 0，让数字向目标端靠拢，不做任何相加
 *   [0, 2, 0, 4] → [2, 4]
 *   [0, 0, 0, 0] → []
 * 返回值长度会比原数组短，这是有意为之，交给 mergeLine 补齐
 */
export function compressLine(line) {
  return line.filter((value) => value !== EMPTY)
}

/**
 * 合并：对“已压缩”的一维数组做相邻同值相加，并补 0 到指定长度
 *
 * 为什么必须先压缩：如果跳过压缩直接扫描，像 [2, 0, 2, 2] 这样的线，
 * 第一对“相邻”其实是隔着一个空格的，判断逻辑会变得非常绕。
 * 压缩后变成 [2, 2, 2]，就只剩纯粹的“相邻”情况。
 *
 * 「同一轮内不能二次合并」的实现方式：
 * 合并成功后执行 i += 1，跳过已被吃掉的那一格；合并结果直接写入 result，
 * 之后循环再也不会回头访问它，所以新生成的数字本轮不可能再次参与合并。
 * 对照例子：
 *   [2, 2, 4]    → [4, 4]      第一个 4 不会立刻和后面的 4 合成 8
 *   [2, 2, 2, 2] → [4, 4]      而不是 [8]
 *   [4, 4, 8]    → [8, 8]      而不是 [16]
 *   [2, 2, 2]    → [4, 2]      剩余单个 2 原样保留
 *
 * 返回值：
 *   line  —— 补零后、长度与棋盘线长相等的数组，可直接写回棋盘
 *   score —— 本轮合并产生的分数（2048 规则：得分等于合成出的新数字）
 */
export function mergeLine(line, length = GRID_COLS) {
  const result = []
  let score = 0

  for (let i = 0; i < line.length; i += 1) {
    const value = line[i]

    // 理论上 compressLine 已去掉 0，这里再防一手，便于本函数单独复用
    if (value === EMPTY) continue

    const next = line[i + 1]

    if (value === next) {
      const merged = value * 2
      result.push(merged)
      score += merged
      // 关键：跳过被合并掉的第二个格子，保证本轮不会二次合并
      i += 1
    } else {
      result.push(value)
    }
  }

  // 补 0 到原线长度，保证写回棋盘时每一格都有值
  while (result.length < length) result.push(EMPTY)

  return { line: result, score }
}

/**
 * 对单条线完成一次完整移动：压缩 → 合并
 *
 * mergeLine 的输出天然是“靠拢且连续”的（合并结果从头往后依次写入），
 * 所以合并之后不需要再压缩一次，省掉一遍无意义的遍历。
 */
export function slideLine(line, length = GRID_COLS) {
  const compacted = compressLine(line)
  return mergeLine(compacted, length)
}

/**
 * 核心入口：把整个棋盘朝指定方向移动一次
 *
 * 返回 { grid, score, moved }
 *   grid  —— 移动后的新棋盘（入参 grid 不会被修改）
 *   score —— 本次所有线上合并产生的总分
 *   moved —— 是否真的发生了位移或合并
 *
 * moved 的意义：玩家推一个“已经贴在该方向边上、且没有可合并项”的棋盘时，
 * 结果是纹丝不动。此时不应算作一次有效操作，也就不该生成新方块，
 * 否则会出现“顶到墙还在不断长新块”的经典 bug。
 */
export function moveGrid(grid, direction) {
  if (!isDirection(direction)) {
    return { grid: cloneGrid(grid), score: 0, moved: false }
  }

  const next = cloneGrid(grid)
  const count = lineCount(direction)
  let score = 0
  let moved = false

  for (let index = 0; index < count; index += 1) {
    // 从“原棋盘”抽线，避免读到本轮已经被改写的格子
    const source = readLine(grid, direction, index)
    const result = slideLine(source, source.length)

    // 逐格比对移动前后是否一致，任意一格变化即视为有效移动
    for (let step = 0; step < source.length; step += 1) {
      if (result.line[step] !== source[step]) {
        moved = true
        break
      }
    }

    score += result.score
    writeLine(next, direction, index, result.line)
  }

  return { grid: next, score, moved }
}

/**
 * 在空白处随机生成一个新方块
 *
 * 取值概率：2 占 90%，4 占 10%（SPAWN_FOUR_CHANCE 控制）
 * 位置选取：先收集全部空位，再从空位中等概率抽一个。
 * 这比“随机 row/col，撞到非空就重试”更稳：
 *   - 开局两个方块绝不会重叠；
 *   - 棋盘快满时不会陷入大量无效重试。
 *
 * 直接修改传入的 grid（就地落子），并返回 { row, col, value } 供上层做动画；
 * 棋盘已满时返回 null。
 */
export function spawnRandomTile(grid) {
  const cells = []

  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let col = 0; col < GRID_COLS; col += 1) {
      if (grid[row][col] === EMPTY) cells.push({ row, col })
    }
  }

  if (cells.length === 0) return null

  const cell = cells[Math.floor(Math.random() * cells.length)]
  // SPAWN_VALUES = [2, 4]，命中概率分支时取 4，否则取 2
  const value = SPAWN_VALUES[Math.random() < SPAWN_FOUR_CHANCE ? 1 : 0]

  grid[cell.row][cell.col] = value

  return { row: cell.row, col: cell.col, value }
}

/**
 * 一次完整的玩家操作：移动合并 + 仅在有效移动后生成新方块
 *
 * 返回 { grid, score, moved, spawned }
 *   spawned 为 null 表示这次没生成新方块（要么没推动，要么棋盘已满）
 *
 * 这里落子落在 result.grid 上，也就是 moveGrid 新建的那块棋盘，
 * 调用方传入的 grid 依旧保持不变。
 */
export function applyMove(grid, direction) {
  const result = moveGrid(grid, direction)

  if (!result.moved) return { ...result, spawned: null }

  const spawned = spawnRandomTile(result.grid)

  return { ...result, spawned }
}

/**
 * 判断棋盘是否还能继续走
 *
 * 只要满足任一条件就还能动：
 *   1. 存在空格（总能往某个方向推）；
 *   2. 存在左右相邻或上下相邻的相同数字（可以合并）。
 * 两者都不满足即 Game Over。
 *
 * 实现上只检查“右邻”和“下邻”，因为左邻/上邻在遍历到那些格子时
 * 已经被当作“右邻/下邻”检查过了，重复检查没有意义。
 */
export function canMove(grid) {
  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let col = 0; col < GRID_COLS; col += 1) {
      const value = grid[row][col]

      if (value === EMPTY) return true

      const right = col + 1 < GRID_COLS ? grid[row][col + 1] : EMPTY
      const down = row + 1 < GRID_ROWS ? grid[row + 1][col] : EMPTY

      if (value === right || value === down) return true
    }
  }

  return false
}