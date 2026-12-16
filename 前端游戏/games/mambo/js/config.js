export const LOGICAL_WIDTH = 400
export const LOGICAL_HEIGHT = 640
export const LINE_Y = 100
export const DROP_Y = 48
export const DROP_COOLDOWN_MS = 400
export const STEP_MS = 1000 / 60

// 图床直链：合成曼波已更新为无时间戳的文件名，1.webp~10.webp 即 10 级水果
const IMG_BASE = 'https://fileassets.us.ci/file/mambo'
const FRUIT_COUNT = 10

const MIN_RADIUS = 17
const MAX_RADIUS = 70
const FRUIT_COLOR = '#8d7fc4'

export const FRUITS = []

export const DROP_NAMES = ['1', '2', '3']

function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null)
    img.onerror = () => resolve(null)
    img.src = url
  })
}

function radiusFor(value, minValue, maxValue) {
  if (maxValue <= minValue) return MIN_RADIUS
  const ratio = (value - minValue) / (maxValue - minValue)
  return MIN_RADIUS * Math.pow(MAX_RADIUS / MIN_RADIUS, ratio)
}

// 预加载 10 张水果图并按加载完成比例上报进度，全部来自图床直链，不依赖任何后端代理
export async function detectFruits(onProgress) {
  const entries = Array.from({ length: FRUIT_COUNT }, (_, i) => {
    const index = i + 1
    return { name: String(index), src: `${IMG_BASE}/${index}.webp` }
  })

  let done = 0
  const loaded = await Promise.all(
    entries.map((entry) =>
      loadImage(entry.src).then((img) => {
        done += 1
        if (onProgress) onProgress(done / entries.length)
        return { name: entry.name, src: entry.src, img }
      })
    )
  )

  const found = loaded
    .filter((item) => item.img)
    .map((item) => ({
      name: item.name,
      radius: Math.round(radiusFor(Number(item.name), 1, FRUIT_COUNT) * 100) / 100,
      color: FRUIT_COLOR,
      image: item.src,
      img: item.img
    }))

  FRUITS.splice(0, FRUITS.length, ...found)
  return FRUITS
}

export function maxLevel() {
  return Math.max(0, FRUITS.length - 1)
}

// cry/like 也直接使用图床直链，与入口页面 index.html 中写死的地址保持一致
export async function loadPopImages() {
  return {
    cry: `${IMG_BASE}/cry.webp`,
    like: `${IMG_BASE}/like.webp`
  }
}