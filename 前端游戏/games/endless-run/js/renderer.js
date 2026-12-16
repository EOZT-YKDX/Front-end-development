import * as THREE from 'three'
import * as config from './config.js'

/* ------------------------------------------------------------------
 * 渲染模块
 * 负责 Three.js 场景、赛道、护栏、橡皮人群与三类赛道物件的外观。
 * 只对外暴露「造物件 / 贴门牌 / 排人群 / 提交画面」四件事，
 * 不参与人数运算、碰撞、胜负判定等玩法逻辑。
 * ---------------------------------------------------------------- */

// 门牌贴图按「运算符 + 数字」缓存，同一个门型只生成一次画布。
// key 用数值而不是字符串拼接：每次投放门牌都要查一次缓存，
// 拼字符串等于每块赛道白造三个待回收的临时字符串
const GATE_OP_INDEX = { '+': 0, '-': 1, '×': 2, '÷': 3 }
const gateSignMaterials = new Map()

// 门牌贴图分辨率：移动端直接减半。门牌在手机上只占几十像素，
// 缩小后肉眼几乎看不出差别，纹理带宽与采样成本却少一半
const SIGN_WIDTH = config.isMobile ? 128 : 256
const SIGN_HEIGHT = SIGN_WIDTH / 2
const SIGN_FONT_SIZE = SIGN_WIDTH * 0.3
const SIGN_LINE_WIDTH = SIGN_WIDTH * 0.023

// 表面材质：桌面端用 PBR（MeshStandardMaterial），移动端换成兰伯特。
// 兰伯特只在顶点算一次光照，片元阶段不做粗糙度 / 金属度计算，
// 是低端 GPU 上最直接的一档提速，而整体明暗观感基本一致
function createSurfaceMaterial(params) {
  if (!config.isMobile) return new THREE.MeshStandardMaterial(params)

  const { roughness, metalness, ...lambertParams } = params
  return new THREE.MeshLambertMaterial(lambertParams)
}

// 把若干带位移的几何体合并成一个：同一物件内部的零件不再各占一次绘制调用。
// 只合并静态零件（门框、陷阱踏板与尖刺），需要单独换材质的门牌仍然独立。
// 传入的是共享几何体，合并时先克隆再烤进位移，原几何体保持可用
function mergeParts(parts) {
  const sources = parts.map((part) => {
    const clone = part.geometry.clone()
    clone.translate(part.x || 0, part.y || 0, part.z || 0)

    // 统一转成非索引：不同零件索引顺序不同，去掉索引后可直接顺序拼接
    const flat = clone.index ? clone.toNonIndexed() : clone
    return { clone, flat }
  })

  const total = sources.reduce(
    (sum, source) => sum + source.flat.getAttribute('position').count,
    0
  )

  const position = new Float32Array(total * 3)
  const normal = new Float32Array(total * 3)
  const uv = new Float32Array(total * 2)

  let offset = 0
  sources.forEach(({ clone, flat }) => {
    position.set(flat.getAttribute('position').array, offset * 3)
    normal.set(flat.getAttribute('normal').array, offset * 3)
    uv.set(flat.getAttribute('uv').array, offset * 2)
    offset += flat.getAttribute('position').count

    if (flat !== clone) flat.dispose()
    clone.dispose()
  })

  const merged = new THREE.BufferGeometry()
  merged.setAttribute('position', new THREE.BufferAttribute(position, 3))
  merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  merged.computeBoundingSphere()
  return merged
}

function getGateSignMaterial(op, value) {
  // 数值 key：运算符占高位、数值占低位，同一个组合只建一次画布与纹理。
  // 命中缓存就直接返回，运行期不再有建画布、绘字、上传纹理的开销
  const key = (GATE_OP_INDEX[op] || 0) * 16 + value
  const cached = gateSignMaterials.get(key)
  if (cached) return cached

  const textureCanvas = document.createElement('canvas')
  textureCanvas.width = SIGN_WIDTH
  textureCanvas.height = SIGN_HEIGHT
  const ctx = textureCanvas.getContext('2d')
  const opColor = config.GATE_OP_COLORS[op] || config.COLORS.gateText

  // 深色面板 + 运算色描边，和赛道、UI 的配色体系保持一致
  ctx.fillStyle = '#12161b'
  ctx.fillRect(0, 0, SIGN_WIDTH, SIGN_HEIGHT)
  ctx.strokeStyle = opColor
  ctx.lineWidth = SIGN_LINE_WIDTH
  ctx.strokeRect(
    SIGN_LINE_WIDTH,
    SIGN_LINE_WIDTH,
    SIGN_WIDTH - SIGN_LINE_WIDTH * 2,
    SIGN_HEIGHT - SIGN_LINE_WIDTH * 2
  )

  ctx.fillStyle = opColor
  ctx.font = `bold ${SIGN_FONT_SIZE}px system-ui, -apple-system, "Segoe UI", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(`${op}${value}`, SIGN_WIDTH / 2, SIGN_HEIGHT * 0.53)

  const texture = new THREE.CanvasTexture(textureCanvas)
  texture.colorSpace = THREE.SRGBColorSpace

  // 门牌画布是满铺的深色面板，四边到角都填满了颜色、alpha 全为 255，
  // 根本不需要混合。按不透明材质渲染就能进不透明队列：保留深度写入、
  // 可以按深度提前剔除被遮住的像素，也不参与每帧透明排序。
  // 原先设成 transparent 会让每块赛道的门牌都排进透明通道，
  // 移动端等于白付一次排序 + 一次混合 + 一次过度绘制
  const material = new THREE.MeshBasicMaterial({
    map: texture
  })
  gateSignMaterials.set(key, material)
  return material
}

export function createRenderer(canvas, stageEl) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(config.COLORS.background)
  // 远端用同色雾遮住赛道尽头，避免露出硬边
  scene.fog = new THREE.Fog(config.COLORS.background, config.FOG_NEAR, config.FOG_FAR)

  const camera = new THREE.PerspectiveCamera(
    config.CAMERA_FOV,
    stageEl.clientWidth / stageEl.clientHeight,
    config.CAMERA_NEAR,
    config.CAMERA_FAR
  )
  camera.position.set(
    config.CAMERA_POSITION.x,
    config.CAMERA_POSITION.y,
    config.CAMERA_POSITION.z
  )
  camera.lookAt(
    config.CAMERA_TARGET.x,
    config.CAMERA_TARGET.y,
    config.CAMERA_TARGET.z
  )

  // 移动端关闭抗锯齿并优先独显，是低端机上最直接的一档提速。
  // 画面本身是深色低对比，关掉抗锯齿后锯齿几乎看不出来；
  // 关掉 alpha / stencil 缓冲，省下每帧的清屏与显存带宽
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !config.isMobile,
    alpha: false,
    stencil: false,
    powerPreference: 'high-performance'
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, config.MAX_PIXEL_RATIO))

  // 开局前把所有门牌贴图一次性建好并上传显存：一张贴图要建画布、绘字、
  // 首次参与渲染时上传显存。若留到跑动中第一次遇到某个「运算符 + 数值」
  // 才现场做，那一帧就要同时付建图与上传两笔开销，正好卡出一顿。
  // 全部组合不过二十来张，用 renderer 的预热通道一次性付清
  Object.keys(config.GATE_SIGN_RANGES).forEach((op) => {
    const [min, max] = config.GATE_SIGN_RANGES[op]
    for (let value = min; value <= max; value += 1) {
      renderer.initTexture(getGateSignMaterial(op, value).map)
    }
  })

  const ambientLight = new THREE.AmbientLight(config.COLORS.ambient, 0.75)
  scene.add(ambientLight)

  const directionalLight = new THREE.DirectionalLight(config.COLORS.directional, 1.1)
  directionalLight.position.set(6, 12, 8)
  scene.add(directionalLight)

  /* ---------------------------- 赛道本体 ---------------------------- */

  // 赛道平面绕 X 轴放平后沿 Z 轴铺开
  const trackCenterZ = config.TRACK_START_Z - config.TRACK_LENGTH / 2
  const trackGeometry = new THREE.PlaneGeometry(config.TRACK_WIDTH, config.TRACK_LENGTH)
  const trackMaterial = createSurfaceMaterial({
    color: config.COLORS.track,
    roughness: 0.9,
    metalness: 0.05
  })
  const track = new THREE.Mesh(trackGeometry, trackMaterial)
  track.rotation.x = -Math.PI / 2
  track.position.set(0, 0, trackCenterZ)
  scene.add(track)

  // 两侧护栏：长方体沿 Z 轴拉伸，贴在赛道外沿
  const railGeometry = new THREE.BoxGeometry(
    config.RAIL_THICKNESS,
    config.RAIL_HEIGHT,
    config.TRACK_LENGTH
  )
  const railMaterial = createSurfaceMaterial({
    color: config.COLORS.rail,
    roughness: 0.5,
    metalness: 0.2,
    emissive: new THREE.Color(config.COLORS.rail),
    emissiveIntensity: 0.18
  })

  const railOffsetX = config.TRACK_WIDTH / 2 + config.RAIL_THICKNESS / 2
  const railLeft = new THREE.Mesh(railGeometry, railMaterial)
  railLeft.position.set(-railOffsetX, config.RAIL_HEIGHT / 2, trackCenterZ)
  scene.add(railLeft)

  const railRight = new THREE.Mesh(railGeometry, railMaterial)
  railRight.position.set(railOffsetX, config.RAIL_HEIGHT / 2, trackCenterZ)
  scene.add(railRight)

  /* --------------------------- 橡皮人群 ---------------------------- */

  const unitGeometry = new THREE.BoxGeometry(
    config.UNIT_WIDTH,
    config.UNIT_HEIGHT,
    config.UNIT_WIDTH
  )
  const unitMaterial = createSurfaceMaterial({
    color: config.COLORS.unit,
    roughness: 0.55,
    metalness: 0.05
  })

  // 容量按上限一次分配，后续增删人数只改 count，不再重建缓冲
  const crowd = new THREE.InstancedMesh(unitGeometry, unitMaterial, config.instanceLimit)
  crowd.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  // 实例分布随队伍移动，交给包围球剔除容易误剔，这里直接关掉
  crowd.frustumCulled = false
  crowd.count = 0
  scene.add(crowd)

  const unitDummy = new THREE.Object3D()

  // 领队用黑色实例色区分：普通小人保持材质原色，只有领队被染成深黑。
  // instanceColor 与材质颜色相乘，所以白色 = 原色，黑色 = 全黑
  const normalUnitColor = new THREE.Color(0xffffff)
  const leaderUnitColor = new THREE.Color(config.COLORS.leader)

  // 记录上一次提交的阵型版本、行列与横向间距。
  // 矩阵里存的是「相对队伍中心」的坐标，整体横移交给 crowd.position.x，
  // 所以纯横移只要格子形状没变，改一个 position 就够了，不必重写全部实例矩阵
  let lastLayoutVersion = -1
  let lastLayoutColumns = -1
  let lastLayoutRows = -1
  let lastLayoutSpacingX = Number.NaN

  // 上一次写进实例缓冲的颜色标记（1 = 领队黑，0 = 普通白）。
  // 颜色只跟「谁是领队」有关，逐个比对后没有变化就整块跳过上传，
  // 避免每帧把整段颜色缓冲重新送到显存
  const lastColorFlags = []

  // 复用同一个坐标对象，避免每人每帧新建临时对象产生 GC 压力
  const unitPosition = { x: 0, z: 0 }
  // 阵型行列与间距也复用：每帧都要算一遍，新建对象同样会制造垃圾
  const formationDims = { columns: 1, rows: 1 }
  const formationMetrics = {
    columns: 1,
    rows: 1,
    spacingX: 0,
    spacingZ: 0,
    halfWidth: 0,
    halfDepth: 0
  }

  // 按槽位排布人群：每个槽位对应阵型里的一个固定格子，
  // 死掉的槽位只是不再绘制，幸存者仍然站在自己原来的格子上，
  // 所以画面里被尖刺扎死的那几个会原地消失，旁边的人不会挪位
  function layoutCrowd(teamX, units, version) {
    // 人数先按容量上限截断，移动端超出部分不再渲染
    const limit = config.instanceLimit
    const slotCount = Math.min(Math.max(units.length, 0), limit)

    // 阵型行列按槽位总数算，与存活人数无关，格子位置才不会被重排
    const dims = config.getFormationDims(slotCount, limit, formationDims)
    const metrics = config.getFormationMetrics(dims.columns, dims.rows, teamX, formationMetrics)

    // 纯横移：生死没变、行列没变、横向间距也没被护栏挤窄，
    // 说明阵型形状和上一帧完全一致，只是整体挪了个位置。
    // 这时只更新 crowd.position.x，矩阵与颜色缓冲都不用碰。
    // 贴边时可用宽度变小、间距会被压缩，那种情况必须重排
    if (
      version === lastLayoutVersion &&
      metrics.columns === lastLayoutColumns &&
      metrics.rows === lastLayoutRows &&
      metrics.spacingX === lastLayoutSpacingX
    ) {
      crowd.position.x = teamX
      return
    }

    lastLayoutVersion = version
    lastLayoutColumns = metrics.columns
    lastLayoutRows = metrics.rows
    lastLayoutSpacingX = metrics.spacingX
    crowd.position.x = teamX

    // 领队下标：碰撞判定与渲染都从这里取，画面上黑的那个人就是真正能触发门的人
    const leaderIndex = config.getLeaderIndex(units, limit)

    // 存活的小人依次写入实例矩阵，死掉的槽位直接跳过，
    // 但坐标仍按它原来的格子下标计算，位置不会跟着前移。
    // 坐标按 teamX = 0 计算，横移统一由 crowd.position.x 承担
    let instanceIndex = 0
    let colorDirty = false

    for (let slot = 0; slot < slotCount; slot += 1) {
      if (!units[slot].alive) continue

      const isLeader = slot === leaderIndex
      const position = config.getUnitPosition(slot, 0, metrics, isLeader, unitPosition)

      unitDummy.position.set(position.x, config.UNIT_HEIGHT / 2, position.z)
      unitDummy.updateMatrix()
      crowd.setMatrixAt(instanceIndex, unitDummy.matrix)

      // 只有这个实例的颜色真的变了才写缓冲，并标记需要上传
      const flag = isLeader ? 1 : 0
      if (lastColorFlags[instanceIndex] !== flag) {
        crowd.setColorAt(instanceIndex, isLeader ? leaderUnitColor : normalUnitColor)
        lastColorFlags[instanceIndex] = flag
        colorDirty = true
      }

      instanceIndex += 1
    }

    crowd.count = instanceIndex
    crowd.instanceMatrix.needsUpdate = true
    if (colorDirty && crowd.instanceColor) crowd.instanceColor.needsUpdate = true
  }

  // 重开后阵型与坐标都变了，清掉缓存强制下一帧重排
  function invalidateCrowd() {
    lastLayoutVersion = -1
    lastLayoutColumns = -1
    lastLayoutRows = -1
    lastLayoutSpacingX = Number.NaN
    lastColorFlags.length = 0
  }

  /* --------------------------- 赛道物件 ---------------------------- */

  // 门框、金币、陷阱的几何体与材质全局共享，池化复用时不再重复创建
  const gatePostGeometry = new THREE.BoxGeometry(0.14, config.GATE_HEIGHT, config.GATE_DEPTH)
  const gateBeamGeometry = new THREE.BoxGeometry(config.GATE_WIDTH, 0.14, config.GATE_DEPTH)
  const gateSignGeometry = new THREE.PlaneGeometry(config.GATE_WIDTH - 0.24, 0.66)

  const gateFrameMaterial = createSurfaceMaterial({
    color: '#39434f',
    roughness: 0.7,
    metalness: 0.25
  })

  // 门框三根横竖梁预先合并成一个几何体：整扇门从 3 次绘制降到 1 次，
  // 叠加 5 块赛道、每块两扇门，移动端每帧少掉约二十次绘制调用
  const gateFrameGeometry = mergeParts([
    { geometry: gatePostGeometry, x: -config.GATE_HALF_WIDTH + 0.07, y: config.GATE_HEIGHT / 2 },
    { geometry: gatePostGeometry, x: config.GATE_HALF_WIDTH - 0.07, y: config.GATE_HEIGHT / 2 },
    { geometry: gateBeamGeometry, y: config.GATE_HEIGHT - 0.07 }
  ])

  // 金币段数在移动端降到 12：圆面边缘在手机上只有几个像素，
  // 顶点数从 18 段减到 12 段省下约三成三角面，视觉上仍是完整圆形
  const coinGeometry = new THREE.CylinderGeometry(
    config.COIN_RADIUS,
    config.COIN_RADIUS,
    config.COIN_THICKNESS,
    config.isMobile ? 12 : 18
  )
  // 圆面转成朝镜头，之后绕 Y 轴自转就是经典的金币翻面效果
  coinGeometry.rotateX(Math.PI / 2)

  const coinMaterial = createSurfaceMaterial({
    color: config.COLORS.coin,
    roughness: 0.3,
    metalness: 0.6,
    emissive: new THREE.Color(config.COLORS.coin),
    emissiveIntensity: 0.35
  })

  const trapBaseGeometry = new THREE.BoxGeometry(
    config.TRAP_WIDTH,
    0.14,
    config.TRAP_DEPTH
  )
  // 尖刺是四棱锥：3 段已是最低可辨识的锥形，桌面端保留 4 段更圆润
  const trapSpikeGeometry = new THREE.ConeGeometry(0.16, 0.6, config.isMobile ? 3 : 4)

  const trapMaterial = createSurfaceMaterial({
    color: config.COLORS.trap,
    roughness: 0.5,
    metalness: 0.3,
    emissive: new THREE.Color(config.COLORS.trap),
    emissiveIntensity: 0.3
  })

  // 踏板 + 三根尖刺同样预合并：一块陷阱由 4 次绘制降到 1 次
  const trapGeometry = mergeParts([
    { geometry: trapBaseGeometry, y: 0.07 },
    { geometry: trapSpikeGeometry, x: -0.3, y: 0.44 },
    { geometry: trapSpikeGeometry, y: 0.44 },
    { geometry: trapSpikeGeometry, x: 0.3, y: 0.44 }
  ])

  // 合并后原始零件几何体不再使用，立刻释放显存
  gatePostGeometry.dispose()
  gateBeamGeometry.dispose()
  trapBaseGeometry.dispose()
  trapSpikeGeometry.dispose()

  function createGateObject() {
    const group = new THREE.Group()

    const frame = new THREE.Mesh(gateFrameGeometry, gateFrameMaterial)

    // 门牌默认朝 +Z（镜头方向），生成时再按运算符替换材质
    const sign = new THREE.Mesh(gateSignGeometry, getGateSignMaterial('+', 1))
    sign.position.set(0, config.GATE_HEIGHT * 0.62, config.GATE_HALF_DEPTH + 0.01)

    group.add(frame, sign)
    group.visible = false
    group.userData = { type: 'gate', sign, op: '+', value: 1, triggered: false }

    scene.add(group)
    return group
  }

  function createCoinObject() {
    const mesh = new THREE.Mesh(coinGeometry, coinMaterial)
    mesh.visible = false
    mesh.userData = { type: 'coin' }

    scene.add(mesh)
    return mesh
  }

  function createTrapObject() {
    const mesh = new THREE.Mesh(trapGeometry, trapMaterial)
    mesh.visible = false
    mesh.userData = { type: 'trap' }

    scene.add(mesh)
    return mesh
  }

  const objectFactories = {
    gate: createGateObject,
    coin: createCoinObject,
    trap: createTrapObject
  }

  // 按类型造一个新物件；池里没有存货时才真正创建
  function createObject(type) {
    return objectFactories[type]()
  }

  // 给运算门换上门牌：材质按运算符 + 数值缓存，不重复生成贴图
  function setGateSign(gate, op, value) {
    gate.userData.sign.material = getGateSignMaterial(op, value)
  }

  /* --------------------------- 画面提交 ---------------------------- */

  // 渲染循环只负责提交画面；标签页隐藏时暂停提交，省电也省发热。
  // 返回值表示这一帧是否真的画出去了：调用方据此决定脏标记能不能清，
  // 隐藏期间被跳过的提交不能把脏标记吃掉，否则回到前台会少补一帧
  function render() {
    if (document.hidden) return false
    renderer.render(scene, camera)
    return true
  }

  // 画布跟随窗口尺寸自适应：相机宽高比与舞台尺寸同步，画布始终铺满舞台
  // 上一次提交给 WebGL 的尺寸与像素比：三者都没变时直接跳过，
  // 避免重复 setSize 重新分配后备缓冲
  let lastWidth = -1
  let lastHeight = -1
  let lastPixelRatio = -1

  function resize() {
    const width = stageEl.clientWidth
    const height = stageEl.clientHeight
    if (width === 0 || height === 0) return

    // 缩放或换屏后 devicePixelRatio 会变，这里重新按上限取值，避免糊或过采样
    const pixelRatio = Math.min(window.devicePixelRatio || 1, config.MAX_PIXEL_RATIO)

    // 尺寸与像素比完全一致时什么都不用做。移动端滚动页面、地址栏收起展开、
    // 外层 iframe 跟随视口抖动都会连续触发 resize，而每次 setSize 都要
    // 重新分配整块 WebGL 后备缓冲，正是那种一两秒的顿挫来源
    if (
      width === lastWidth &&
      height === lastHeight &&
      pixelRatio === lastPixelRatio
    ) {
      return
    }

    lastWidth = width
    lastHeight = height
    lastPixelRatio = pixelRatio

    renderer.setPixelRatio(pixelRatio)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
  }

  return {
    createObject,
    setGateSign,
    layoutCrowd,
    invalidateCrowd,
    render,
    resize
  }
}