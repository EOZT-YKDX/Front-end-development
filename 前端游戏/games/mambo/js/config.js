export const LOGICAL_WIDTH = 400
export const LOGICAL_HEIGHT = 640
export const LINE_Y = 100
export const DROP_Y = 48
export const DROP_COOLDOWN_MS = 400
export const STEP_MS = 1000 / 60

const IMAGE_DIR = '../../static/img/mambo'
const MANIFEST_URL = './fruits.json'
const IMAGE_EXTENSIONS = ['webp', 'png', 'jpg', 'jpeg', 'gif']
const PROBE_MAX_INDEX = 30
const PROBE_MISS_LIMIT = 3
const FALLBACK_LEVELS = 5
const MIN_RADIUS = 17
const MAX_RADIUS = 70
const FRUIT_COLOR = '#8d7fc4'

export const FRUITS = []

export const DROP_NAMES = ['1', '2', '3']

function imageUrl(index, ext) {
  return `${IMAGE_DIR}/${index}.${ext}`
}

function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null)
    img.onerror = () => resolve(null)
    img.src = url
  })
}

function extensionOrder(preferred) {
  if (!preferred) return IMAGE_EXTENSIONS
  return [
    preferred,
    ...IMAGE_EXTENSIONS.filter((ext) => ext !== preferred)
  ]
}

async function findImage(index, preferred) {
  const order = extensionOrder(preferred)
  for (const ext of order) {
    const url = imageUrl(index, ext)
    const img = await loadImage(url)
    if (img) return { url, img, ext }
  }
  return null
}

function indexFromName(name, fallback) {
  const value = Number.parseInt(name, 10)
  return Number.isFinite(value) && value > 0 ? value : fallback
}

async function readManifest() {
  try {
    const response = await fetch(MANIFEST_URL)
    if (!response.ok) return null
    const data = await response.json()
    const list = Array.isArray(data) ? data : data.images
    if (!Array.isArray(list)) return null
    const entries = list
      .map((item, position) => {
        if (typeof item === 'string') {
          return { name: String(position + 1), src: item }
        }
        if (item && typeof item.src === 'string') {
          return { name: String(item.name ?? position + 1), src: item.src }
        }
        return null
      })
      .filter(Boolean)
    return entries.length > 0 ? entries : null
  } catch {
    return null
  }
}

async function loadFromManifest(entries, onProgress) {
  let done = 0
  const loaded = await Promise.all(
    entries.map((entry, position) =>
      loadImage(entry.src).then((img) => {
        done += 1
        if (onProgress) onProgress(done / entries.length)
        return {
          index: indexFromName(entry.name, position + 1),
          name: entry.name,
          url: entry.src,
          img
        }
      })
    )
  )
  return loaded.filter((item) => item.img)
}

function radiusFor(value, minValue, maxValue) {
  if (maxValue <= minValue) return MIN_RADIUS
  const ratio = (value - minValue) / (maxValue - minValue)
  return MIN_RADIUS * Math.pow(MAX_RADIUS / MIN_RADIUS, ratio)
}

function buildFruits(found) {
  const minValue = found[0].index
  const maxValue = found[found.length - 1].index
  return found.map((item) => ({
    name: item.name ?? String(item.index),
    radius: Math.round(radiusFor(item.index, minValue, maxValue) * 100) / 100,
    color: FRUIT_COLOR,
    image: item.url,
    img: item.img
  }))
}

async function probeFruits(onProgress) {
  const found = []
  let preferred = null
  let misses = 0

  for (let index = 1; index <= PROBE_MAX_INDEX; index += 1) {
    const item = await findImage(index, preferred)
    if (item) {
      preferred = item.ext
      found.push({ index, url: item.url, img: item.img })
      misses = 0
    } else {
      misses += 1
    }

    // 进度 = 已检查完的编号 / (已检查完的编号 + 最多还会检查的编号)：连续失手
    // PROBE_MISS_LIMIT 次就收工，所以剩下的活儿最多这么多，这个比值只低估、不虚报
    if (onProgress) onProgress(index / (index + PROBE_MISS_LIMIT))

    if (misses >= PROBE_MISS_LIMIT) break
  }

  if (found.length === 0) {
    for (let index = 1; index <= FALLBACK_LEVELS; index += 1) {
      found.push({ index, url: imageUrl(index, IMAGE_EXTENSIONS[0]), img: null })
    }
  }

  return found
}

export async function detectFruits(onProgress) {
  const entries = await readManifest()
  const found = entries ? await loadFromManifest(entries, onProgress) : []

  FRUITS.splice(
    0,
    FRUITS.length,
    ...buildFruits(found.length > 0 ? found : await probeFruits(onProgress))
  )
  return FRUITS
}

export function maxLevel() {
  return Math.max(0, FRUITS.length - 1)
}