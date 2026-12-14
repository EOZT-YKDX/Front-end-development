/**
 * 圣诞树特效
 * 纯 Canvas 渲染：星云、倒影、地面光晕、实心树冠、树顶星、飘雪
 * 全局 30fps 限帧 + DPR 上限 1.5 + 预渲染光晕贴图复用，桌面双树 / 移动单树
 */

(function () {
    "use strict";

    const canvas = document.getElementById("scene");
    const ctx = canvas.getContext("2d");
    let W = 0, H = 0, DPR = 1;
    let groundY = 0;

    // 统一暖金 / 暖白色调（星尘感）：远景树偏淡金，近景树偏暖白
    const PALETTES = {
        gold: [[255, 206, 118], [255, 226, 178], [255, 246, 228]],
        cream: [[255, 220, 158], [255, 238, 208], [255, 250, 242]]
    };

    let snow = [];
    let trees = [];
    let groundSparkle = [];
    let groundFog = [];
    let nebulae = [];
    const WHITE = [255, 255, 255];        // 背景星星固定色（复用，避免帧循环新建数组）
    const SPARKLE_WARM = [255, 230, 200]; // 地面暖色闪烁
    const SPARKLE_COOL = [220, 235, 255]; // 地面冷色闪烁
    const FOG_COLOR = [255, 242, 224];    // 前景雾气暖白（共享引用）
    let isMobile = false; // 窄屏/移动端标记，用于减粒子
    let lastRun = 0;      // 30fps 帧率限制用

    // 树干配色：暗金棕，温暖自然，融入地面
    const TRUNK_COLORS = [
        [96, 74, 46],   // 暗金棕
        [80, 60, 36],   // 暗金（更深）
        [110, 86, 54],  // 暖金棕
        [90, 74, 56]    // 暖灰金
    ];

    // ===== 预渲染 ❄ 雪花贴图：一次性画好，之后用 drawImage 缩放复用，避免每帧 fillText 的文字栅格化开销 =====
    const snowSprite = (function () {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const sc = c.getContext('2d');
        // 柔和白色光晕打底，让雪花更软、更梦幻，弱化“方正”感（一次性预渲染，无帧循环开销）
        const glow = sc.createRadialGradient(32, 32, 2, 32, 32, 32);
        glow.addColorStop(0, 'rgba(255,255,255,0.45)');
        glow.addColorStop(0.65, 'rgba(255,255,255,0.12)');
        glow.addColorStop(1, 'rgba(255,255,255,0)');
        sc.fillStyle = glow;
        sc.fillRect(0, 0, 64, 64);
        sc.textAlign = 'center';
        sc.textBaseline = 'middle';
        sc.font = '52px "Segoe UI Symbol", "Noto Sans SC", sans-serif';
        sc.fillStyle = 'rgba(255,255,255,0.85)';
        sc.fillText('❄', 32, 32);
        return c;
    })();

    // ===== 预渲染粒子光晕贴图：一次性用径向渐变画好柔边光晕圆点，帧循环用 drawImage 复用，避免逐帧 arc+fill 与动态渐变 =====
    function makeGlowSprite(color) {
        const size = 64;
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const g = c.getContext('2d');
        const half = size / 2;
        const grad = g.createRadialGradient(half, half, 0, half, half, half);
        const col = color.join(',');
        grad.addColorStop(0, 'rgba(' + col + ',1)');
        grad.addColorStop(0.5, 'rgba(' + col + ',0.6)');
        grad.addColorStop(1, 'rgba(' + col + ',0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, size, size);
        return c;
    }

    // 大范围柔和径向光晕（星云 / 地面倒影光晕用），alpha 烘焙进贴图
    function makeRadialSprite(color, alpha) {
        const size = 256;
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const g = c.getContext('2d');
        const half = size / 2;
        const grad = g.createRadialGradient(half, half, 0, half, half, half);
        const col = color.join(',');
        grad.addColorStop(0, 'rgba(' + col + ',' + alpha + ')');
        grad.addColorStop(1, 'rgba(' + col + ',0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, size, size);
        return c;
    }

    // 树顶星金色光晕（一次性预渲染，帧循环按呼吸缩放复用）
    const starGlowSprite = (function () {
        const size = 256;
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const g = c.getContext('2d');
        const half = size / 2;
        const grad = g.createRadialGradient(half, half, 0, half, half, half);
        grad.addColorStop(0, 'rgba(255,244,214,0.55)');
        grad.addColorStop(0.5, 'rgba(255,230,190,0.16)');
        grad.addColorStop(1, 'rgba(255,230,190,0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, size, size);
        return c;
    })();

    // 地面倒影光晕：暖/冷各预渲染一份
    const poolWarmSprite = makeRadialSprite([255, 214, 235], 0.16);
    const poolCoolSprite = makeRadialSprite([200, 224, 255], 0.16);
    // 树底雪地光斑：柔和的暖白色径向渐变，模拟雾气/雪地
    const snowGlowSprite = makeRadialSprite([255, 240, 222], 0.18);
    // 树干柔影：极暗径向渐变（中心暗、边缘淡出），自然融入地面
    const trunkGlowSprite = makeRadialSprite([42, 32, 24], 0.5);

    // ===== 极光背景：暗紫 + 暗青的极低透明度渐变，模拟极光扫过的光影（一次预渲染，帧循环 drawImage 漂移复用）=====
    let auroraSprite = null;
    let auroraPad = 0;
    function buildAurora() {
        auroraPad = Math.ceil(W * 0.22); // 左右各留出漂移空间
        const w = W + auroraPad * 2;
        const h = H;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const g = c.getContext('2d');
        const m = Math.max(w, h);

        // 整体极淡纵向渐变打底（暗青 → 暗紫 → 暗青），保持深邃感
        const lg = g.createLinearGradient(0, 0, 0, h);
        lg.addColorStop(0, 'rgba(15,58,56,0.06)');
        lg.addColorStop(0.5, 'rgba(43,16,85,0.05)');
        lg.addColorStop(1, 'rgba(15,58,56,0.07)');
        g.fillStyle = lg;
        g.fillRect(0, 0, w, h);

        // 下方暗紫色光晕
        let rg = g.createRadialGradient(w * 0.34, h * 0.96, 0, w * 0.34, h * 0.96, m * 0.55);
        rg.addColorStop(0, 'rgba(43,16,85,0.20)');
        rg.addColorStop(0.55, 'rgba(43,16,85,0.07)');
        rg.addColorStop(1, 'rgba(43,16,85,0)');
        g.fillStyle = rg;
        g.fillRect(0, 0, w, h);

        // 下方暗青色光晕
        rg = g.createRadialGradient(w * 0.68, h * 0.86, 0, w * 0.68, h * 0.86, m * 0.5);
        rg.addColorStop(0, 'rgba(15,58,56,0.20)');
        rg.addColorStop(0.55, 'rgba(15,58,56,0.07)');
        rg.addColorStop(1, 'rgba(15,58,56,0)');
        g.fillStyle = rg;
        g.fillRect(0, 0, w, h);

        auroraSprite = c;
    }

    // 粒子光晕贴图缓存：按颜色 key 建一张，颜色来自各粒子初始化时的固定值
    let glowSprites = {};
    function buildGlowSprites() {
        const keys = {};
        const add = function (c) { keys[c[0] + ',' + c[1] + ',' + c[2]] = c; };
        for (let i = 0; i < trees.length; i++) {
            const ps = trees[i].particles;
            for (let j = 0; j < ps.length; j++) add(ps[j].color);
        }
        add(WHITE);
        add(SPARKLE_WARM);
        add(SPARKLE_COOL);
        add(FOG_COLOR);
        glowSprites = {};
        for (const key in keys) glowSprites[key] = makeGlowSprite(keys[key]);
    }

    function rand(min, max) { return min + Math.random() * (max - min); }
    function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
    function mix(a, b, k) {
        return [
            Math.round(a[0] + (b[0] - a[0]) * k),
            Math.round(a[1] + (b[1] - a[1]) * k),
            Math.round(a[2] + (b[2] - a[2]) * k)
        ];
    }

    function resize() {
        isMobile = window.innerWidth < 768;
        DPR = Math.min(window.devicePixelRatio || 1, 1.5); // 强制限制 DPR，避免高分屏画布无限放大
        W = window.innerWidth;
        H = window.innerHeight;
        canvas.width = W * DPR;
        canvas.height = H * DPR;
        canvas.style.width = W + "px";
        canvas.style.height = H + "px";
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        groundY = H * 0.82;
        buildScene();
    }

    // ===== 树冠几何信息（实心图形渲染：不再使用粒子，仅保存圆锥体几何参数）=====
    function buildTree(cx, topY, height, maxHalf, palette) {
        return { cx, topY, height, maxHalf, palette, particles: [] };
    }

    // ===== 装饰球/铃铛：沿圆锥表面随机分布的彩色小圆点 =====
    const ORNAMENT_COLORS = [
        [232, 74, 74],    // 红
        [255, 200, 96],   // 金
        [168, 122, 58]    // 暗金
    ];
    function buildOrnaments(tree) {
        const list = [];
        const count = 15 + Math.floor(Math.random() * 6); // 15~20 个
        for (let i = 0; i < count; i++) {
            const t = rand(0.08, 0.92);        // 高度（避开树顶星与树底）
            const u = rand(0.72, 0.98);        // 贴近圆锥表面
            const half = t * tree.maxHalf * rand(0.92, 1.0);
            const xOffset = (Math.random() > 0.5 ? 1 : -1) * half * u;
            let y = tree.topY + t * tree.height;
            y += Math.abs(xOffset) * 0.15;
            const c = pick(ORNAMENT_COLORS);
            list.push({
                x: tree.cx + xOffset,
                y: y,
                r: rand(2.2, 3.6),
                colorCss: 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')',
                phase: Math.random() * Math.PI * 2,
                speed: rand(0.6, 1.6)
            });
        }
        return list;
    }

    // ===== 树冠分层：分 6 层，每层底部粒子更密集、向下垂落，层层叠加构建毛茸茸的树冠 =====
    const CROWN_LAYERS = 6;
    // ===== 树冠静态星尘：离屏预渲染，一次生成，帧循环仅 drawImage 一次 =====
    function buildCrownSparkle(tree) {
        const cx = tree.cx;
        const topY = tree.topY;
        const height = tree.height;
        const bottomY = topY + height;
        const maxHalf = tree.maxHalf;

        // 边缘向外散射 / 分层下垂的最大距离，预留画布余量
        const scatter = maxHalf * 0.24;
        const droop = maxHalf * 0.18;
        // 底部星尘裙向下弥漫到地面雾气的距离（覆盖树桩 + 部分雾气）
        const groundY = tree.trunk ? (tree.trunk.topY + tree.trunk.height) : bottomY;
        const skirtDown = groundY - bottomY + maxHalf * 0.32;
        const padX = scatter + 8;
        const padTop = 8;
        const padBottom = droop + skirtDown + 8;
        const left = cx - maxHalf - padX;
        const top = topY - padTop;
        const w = Math.ceil((maxHalf + padX) * 2);
        const h = Math.ceil(height + padTop + padBottom);

        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const g = c.getContext('2d');

        // 叠加发光：透明底上逐层相加，圆与圆重叠处更亮（最终整块用 lighter 贴回树冠）
        g.globalCompositeOperation = 'lighter';

        const warmWhite = [255, 248, 230];
        const lightGold = [255, 216, 130];
        const deepYellow = [255, 186, 74];   // 少许深黄色

        // 粒子颜色：以淡金/暖白为主，少量深黄，贴近示意图暖金云团色调
        function pickCol() {
            const r = Math.random();
            if (r < 0.42) return lightGold;
            if (r < 0.85) return warmWhite;
            return deepYellow;
        }
        const count = 300 + Math.floor(Math.random() * 201); // 300~500

        function paint(px, py, col, bright, coreR) {
            const layers = [
                [coreR * 3.4, bright * 0.16],
                [coreR * 1.9, bright * 0.42],
                [coreR, bright]
            ];
            for (let k = 0; k < layers.length; k++) {
                g.fillStyle = 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + layers[k][1].toFixed(3) + ')';
                g.beginPath();
                g.arc(px, py, layers[k][0], 0, Math.PI * 2);
                g.fill();
            }
        }

        g.save();
        g.translate(-left, -top);

        // 1) 螺旋上升圆锥主体：粒子沿螺旋线从底端(宽)缠绕到顶端(尖)，加随机偏移让光带具有一定宽度
        const totalN = Math.floor(count * 3.2);       // 增加粒子数量，形成密集实心圆锥光效
        const turns = 12;                              // 螺旋圈数
        for (let i = 0; i < totalN; i++) {
            const t = i / totalN;  // 0=底端 1=顶端（确定性螺旋，非随机）
            const y = height * (1 - t);                // 高度：t 增大，y 升高（屏幕坐标越小越靠上）
            const r = maxHalf * (1 - t);               // 半径：t 增大，半径减小（底宽顶尖）
            const angle = t * turns * Math.PI * 2;     // 螺旋角度
            // 少量随机偏移：让螺旋光带看起来有一定宽度（径向 / 角度 / 纵向）
            const jr = r + (Math.random() - 0.5) * maxHalf * 0.16;
            const ja = angle + (Math.random() - 0.5) * 0.9;
            const jy = y + (Math.random() - 0.5) * height * 0.04;
            const x = Math.cos(ja) * jr;
            const z = Math.sin(ja) * jr;
            const px = cx + x;
            const py = topY + jy + z * 0.24;          // z 投影到屏幕 y，扁平透视
            const bright = 0.18 + 0.82 * Math.random() * (0.4 + 0.6 * t);
            const col = pickCol();
            const coreR = rand(0.6, 1.5);
            paint(px, py, col, bright, coreR);

            // 彩球装饰：约 3% 概率在该粒子坐标处绘制较大实心圆，带同色 shadowBlur 发光
            if (Math.random() < 0.03) {
                const ballColors = ['#ff3333', '#ffd700', '#ffffff'];
                const ballColor = ballColors[Math.floor(Math.random() * ballColors.length)];
                const ballR = rand(3, 5.5);
                g.save();
                g.shadowBlur = ballR * 2.5;
                g.shadowColor = ballColor;
                g.fillStyle = ballColor;
                g.beginPath();
                g.arc(px, py, ballR, 0, Math.PI * 2);
                g.fill();
                g.restore();
            }
        }

        // 2) 左右斜边游离碎星：大量细小粒子沿轮廓向外不规则散落，打碎任何三角形几何轮廓
        const edgeN = Math.floor(count * 1.15);
        for (let i = 0; i < edgeN; i++) {
            const t = Math.random();                 // 0 顶 1 底
            const side = Math.random() < 0.5 ? -1 : 1;
            const ex = cx + side * maxHalf * t;      // 斜边基准 x
            const ey = topY + t * height;            // 斜边基准 y
            const outward = Math.pow(Math.random(), 1.5) * scatter * (0.35 + 0.65 * t);
            const px = ex + side * outward;
            const py = ey + (Math.random() - 0.5) * maxHalf * 0.16;
            const col = pickCol();
            const bright = 0.25 + 0.75 * Math.random();
            const coreR = rand(0.3, 1.0);
            paint(px, py, col, bright, coreR);
        }

        // 3) 底边碎星：沿底部向外散落，配合分层下垂彻底打破平底
        const bottomN = Math.floor(count * 0.5);
        for (let i = 0; i < bottomN; i++) {
            const fx = Math.random();
            const px = cx - maxHalf + fx * maxHalf * 2;
            const py = bottomY + Math.pow(Math.random(), 1.6) * maxHalf * 0.14;
            const col = pickCol();
            const bright = 0.4 + 0.6 * Math.random();
            const coreR = rand(0.3, 1.0);
            paint(px, py, col, bright, coreR);
        }

        // 4) 分层下垂：6 层，每层底部粒子更密集、向下垂落，层层叠加营造树枝下垂感
        const perLayer = Math.floor(count * 0.6 / CROWN_LAYERS);
        for (let k = 0; k < CROWN_LAYERS; k++) {
            const ub = (k + 1) / CROWN_LAYERS;   // 该层底部高度分数
            const yL = topY + ub * height;       // 该层底部 y
            const wL = maxHalf * ub;             // 该层底部半宽
            for (let j = 0; j < perLayer; j++) {
                const fx = Math.random() * 2 - 1;
                const edgeF = Math.abs(fx);
                const xBase = cx + fx * wL;
                const outward = edgeF * Math.pow(Math.random(), 1.5) * scatter * 0.7;
                const px = xBase + (fx >= 0 ? outward : -outward);
                const drop = Math.random() * maxHalf * 0.12 + edgeF * maxHalf * 0.08;
                const py = yL + drop - maxHalf * 0.02;
                const col = pickCol();
                const bright = 0.5 + 0.5 * Math.random();
                const coreR = rand(0.4, 1.2);
                paint(px, py, col, bright, coreR);
            }
        }

        // 5) 底部星尘裙：从树冠底部向两侧弥漫、向下融入地面雾气，营造发光星尘托起树的仙气感
        const skirtN = Math.floor(count * 0.55);
        for (let i = 0; i < skirtN; i++) {
            const fx = Math.random() * 2 - 1;                          // -1..1 两侧
            const spread = Math.pow(Math.abs(fx), 0.75) * maxHalf * 1.45;
            const px = cx + fx * spread;                               // 向两侧弥漫
            const down = Math.pow(Math.random(), 1.35);                // 偏上密集、向下稀疏
            const py = bottomY + down * (skirtDown - maxHalf * 0.05);
            const edgeFade = 1 - Math.min(1, Math.abs(fx) * 0.55) * 0.45;
            const bright = (0.3 + 0.7 * Math.random()) * edgeFade;
            const col = pickCol();
            const coreR = rand(0.4, 1.3);
            paint(px, py, col, bright, coreR);
        }

        g.restore();

        return { canvas: c, x: left, y: top };
    }
    // ===== 组装完整树 =====
    function buildTreeFull(cx, topY, crownH, trunkH, maxHalf, palette, isFar) {
        const tree = buildTree(cx, topY, crownH, maxHalf, palette);
        tree.trunk = {
            topY: topY + crownH,
            height: trunkH,
            halfTop: maxHalf * 0.16,
            halfBottom: maxHalf * 0.20
        };
        tree.ornaments = buildOrnaments(tree);
        tree.sparkle = buildCrownSparkle(tree);
        if (isFar) tree.isFar = true;
        return tree;
    }

    function buildSnow() {
        snow = [];
        const n = Math.round(W * H / 19000 * (isMobile ? 0.7 : 0.72)); // 进一步降低数量，不抢树的风头
        for (let i = 0; i < n; i++) {
            const near = Math.random() < 0.4;
            snow.push({
                x: rand(0, W), y: rand(0, H),
                near,
                size: near ? rand(12, 18) : rand(5, 9),
                speed: near ? rand(1.1, 2.2) : rand(0.3, 0.9),
                drift: near ? rand(-0.6, 0.6) : rand(-0.25, 0.25),
                sway: near ? rand(0.4, 0.9) : rand(0.15, 0.4),
                alpha: near ? rand(0.42, 0.6) : rand(0.12, 0.26), // 降低透明度，做出景深（模糊）效果
                phase: Math.random() * Math.PI * 2
            });
        }
    }

    function buildGround() {
        groundSparkle = [];
        const n = Math.round(W / 8 * (isMobile ? 0.5 : 1));
        for (let i = 0; i < n; i++) {
            groundSparkle.push({
                x: rand(0, W),
                y: groundY + rand(4, H - groundY - 4),
                r: rand(0.4, 1.2),
                phase: Math.random() * Math.PI * 2,
                speed: rand(0.8, 2.4),
                warm: Math.random() > 0.5
            });
        }
    }

    // 前景雾气：树底部叠加的半透明模糊星尘，增加空间深度
    function buildFog() {
        groundFog = [];
        for (const t of trees) {
            const n = Math.round(Math.min(W, H) * (isMobile ? 0.22 : 0.14));
            for (let i = 0; i < n; i++) {
                groundFog.push({
                    x: t.cx + rand(-t.maxHalf * 1.0, t.maxHalf * 1.0),
                    y: groundY + rand(-8, H - groundY),
                    r: rand(1.6, 3.6),
                    phase: Math.random() * Math.PI * 2,
                    speed: rand(0.2, 0.7),
                    color: FOG_COLOR
                });
            }
        }
    }

    function buildNebula() {
        nebulae = [];
        const defs = [
            { color: [24, 40, 96], alpha: 0.10 },
            { color: [40, 28, 92], alpha: 0.09 },
            { color: [18, 34, 80], alpha: 0.12 }
        ];
        for (let i = 0; i < defs.length; i++) {
            const d = defs[i];
            nebulae.push({
                x: rand(0, W),
                y: rand(0, H * 0.45),
                r: Math.min(W, H) * rand(0.28, 0.55),
                color: d.color,
                alpha: d.alpha,
                speed: rand(0.05, 0.12),
                drift: rand(30, 90),
                phase: rand(0, Math.PI * 2),
                sprite: makeRadialSprite(d.color, d.alpha)
            });
        }
    }

    function buildScene() {
        const half = isMobile
            ? Math.min(W * 0.32, H * 0.29)
            : Math.min(W * 0.22, H * 0.26);
        const treeH = Math.min(H * 0.56, half * 2.5);
        const trunkH = treeH * 0.14;
        const crownH = treeH - trunkH;

        if (isMobile) {
            const cx = W * 0.5;
            const top = groundY - treeH;
            trees = [buildTreeFull(cx, top, crownH, trunkH, half, PALETTES.cream, false)];
        } else {
            const leftCx = W * 0.28;
            const rightCx = W * 0.72;
            const leftScale = 0.9;
            const leftCrownH = crownH * leftScale;
            const leftTrunkH = trunkH * leftScale;
            const leftTop = groundY - leftCrownH - leftTrunkH;
            const leftHalf = half * leftScale;
            const rightTop = groundY - treeH;
            trees = [
                buildTreeFull(leftCx, leftTop, leftCrownH, leftTrunkH, leftHalf, PALETTES.gold, true),
                buildTreeFull(rightCx, rightTop, crownH, trunkH, half, PALETTES.cream, false)
            ];
        }

        buildSnow();
        buildGround();
        buildFog();
        buildNebula();
        buildAurora();
        buildGlowSprites();
    }

    function glowDot(x, y, r, color, alpha) {
        const sprite = glowSprites[color[0] + ',' + color[1] + ',' + color[2]];
        if (!sprite) return;
        const base = ctx.globalAlpha; // 保留外层 globalAlpha（远景树整体减淡），乘以自身 alpha
        const d = r * 3;
        ctx.globalAlpha = base * alpha;
        ctx.drawImage(sprite, x - d * 0.5, y - d * 0.5, d, d);
        ctx.globalAlpha = base;
    }

    function starPath(cx, cy, outerR, innerR, rot) {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
            const r = i % 2 === 0 ? outerR : innerR;
            const ang = rot - Math.PI / 2 + (i * Math.PI) / 5;
            const x = cx + Math.cos(ang) * r;
            const y = cy + Math.sin(ang) * r;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
    }

    function drawTopDecor(tree, time) {
        const apexY = tree.topY - 4;
        const breathe = 0.5 + 0.5 * Math.sin(time * 1.8);
        const breath = 0.82 + 0.18 * breathe; // 微弱的透明度呼吸

        // 星体放大 2 倍，中心星星 + 强烈径向光晕 + 十字星芒
        const starR = Math.min(W, H) * 0.052;
        const glowR = starR * (2.5 + 0.5 * breathe);

        const base = ctx.globalAlpha;

        // 1) 柔和白金色光晕（缩小、偏淡，融入背景）
        ctx.globalAlpha = base * breath * 0.85;
        ctx.drawImage(starGlowSprite, tree.cx - glowR, apexY - glowR, glowR * 2, glowR * 2);
        ctx.globalAlpha = base;

        // 1.2) 中心强烈径向渐变光晕：白 → 透明（lighter 叠加，增强星芒中心亮度）
        const radialR = starR * 3;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = base * breath;
        const coreGlow = ctx.createRadialGradient(tree.cx, apexY, 0, tree.cx, apexY, radialR);
        coreGlow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        coreGlow.addColorStop(0.3, 'rgba(255, 244, 210, 0.55)');
        coreGlow.addColorStop(0.65, 'rgba(255, 210, 110, 0.28)');
        coreGlow.addColorStop(1, 'rgba(255, 190, 70, 0)');
        ctx.fillStyle = coreGlow;
        ctx.beginPath();
        ctx.arc(tree.cx, apexY, radialR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.globalAlpha = base;

        // 1.5) 十字星芒：4 条极长极细的渐变射线（右/左/下/上），由粗到细到消失，lighter 叠加发光
        const rayLen = starR * (9 + 2 * breathe);
        const rayHalf = starR * 0.09;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = base * breath;
        const rayDirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];    // 右 / 左 / 下 / 上
        for (let k = 0; k < rayDirs.length; k++) {
            const dx = rayDirs[k][0], dy = rayDirs[k][1];
            const px = -dy, py = dx;                    // 垂直于光芒方向
            const tx = tree.cx + dx * rayLen, ty = apexY + dy * rayLen;
            const rg = ctx.createLinearGradient(tree.cx, apexY, tx, ty);
            rg.addColorStop(0, 'rgba(255, 250, 230, 0.95)');
            rg.addColorStop(0.35, 'rgba(255, 236, 190, 0.4)');
            rg.addColorStop(1, 'rgba(255, 236, 190, 0)');
            ctx.fillStyle = rg;
            ctx.beginPath();
            ctx.moveTo(tree.cx + px * rayHalf, apexY + py * rayHalf);
            ctx.lineTo(tree.cx - px * rayHalf, apexY - py * rayHalf);
            ctx.lineTo(tx, ty);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
        ctx.globalAlpha = base;

        // 2) 五角星实体：中心纯白 → 向外渐变为金黄色（径向渐变），去掉圆核，避免“灯泡”感
        starPath(tree.cx, apexY, starR, starR * 0.5, 0);
        ctx.globalAlpha = base * breath;
        const starGrad = ctx.createRadialGradient(tree.cx, apexY, 0, tree.cx, apexY, starR);
        starGrad.addColorStop(0, '#ffffff');
        starGrad.addColorStop(0.45, '#fff1c4');
        starGrad.addColorStop(1, '#ffc93c');
        ctx.fillStyle = starGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,214,110,0.9)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.globalAlpha = base;
    }

    // ===== 树桩：上窄下宽梯形 + 深棕到半透明渐变 + 柔化融入底部雾气，顶部延伸进树冠消除缝隙 =====
    function drawTrunk(tree) {
        const tr = tree.trunk;
        if (!tr) return;
        const cx = tree.cx;
        const maxHalf = tree.maxHalf;
        const topY = tr.topY - maxHalf * 0.18;   // 顶部向上延伸进树冠内部，彻底消除树冠与树桩之间的缝隙
        const botY = tr.topY + tr.height;
        const halfTop = tr.halfTop;
        const halfBottom = tr.halfBottom;

        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        // 上窄下宽梯形
        ctx.beginPath();
        ctx.moveTo(cx - halfTop, topY);
        ctx.lineTo(cx + halfTop, topY);
        ctx.lineTo(cx + halfBottom, botY);
        ctx.lineTo(cx - halfBottom, botY);
        ctx.closePath();

        // 极暗深褐 → 几乎透明：与黑色背景融为一体，只留极淡的树桩剪影
        const grad = ctx.createLinearGradient(0, topY, 0, botY);
        grad.addColorStop(0, 'rgba(18, 14, 11, 0.72)');
        grad.addColorStop(0.5, 'rgba(13, 10, 8, 0.4)');
        grad.addColorStop(1, 'rgba(8, 6, 5, 0)');
        ctx.fillStyle = grad;

        // 边缘柔和虚化，融入底部雾气
        ctx.shadowBlur = halfBottom * 0.8;
        ctx.shadowColor = 'rgba(6, 5, 4, 0.5)';
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.restore();
    }

    // （已删除实心锥形基底：树冠形状 100% 由静态发光粒子构成，无任何 fill/fillRect 底色）
    // ===== 星尘铺满：lighter 叠加发光，一次 drawImage 贴回树冠表面 =====
    function drawCrownSparkle(tree) {
        if (!tree.sparkle) return;
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(tree.sparkle.canvas, tree.sparkle.x, tree.sparkle.y);
        ctx.globalCompositeOperation = 'source-over';
    }

    // ===== 底部光晕：树最底部的扁平椭圆径向渐变（白/淡金 → 透明），发光云层底座 =====
    function drawCrownBaseGlow(tree) {
        const cx = tree.cx;
        const bottomY = tree.topY + tree.height;
        const R = tree.maxHalf * 1.4;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(cx, bottomY);
        ctx.scale(1, 0.3);            // 垂直压扁成扁平椭圆
        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
        grad.addColorStop(0, 'rgba(255, 252, 240, 0.6)');
        grad.addColorStop(0.4, 'rgba(255, 224, 150, 0.28)');
        grad.addColorStop(1, 'rgba(255, 224, 150, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // ===== 装饰球/铃铛绘制（独立图层，位于树冠与螺旋线之上）=====
    function drawOrnaments(tree, time) {
        const list = tree.ornaments;
        if (!list || list.length === 0) return;
        const base = ctx.globalAlpha;
        for (let i = 0; i < list.length; i++) {
            const o = list[i];
            const tw = 0.72 + 0.28 * Math.sin(time * o.speed + o.phase);
            // 球体主体
            ctx.fillStyle = o.colorCss;
            ctx.globalAlpha = base * 0.92 * tw;
            ctx.beginPath();
            ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
            ctx.fill();
            // 高光（左上小亮点，模拟球/铃铛反光）
            ctx.fillStyle = '#ffffff';
            ctx.globalAlpha = base * 0.7 * tw;
            ctx.beginPath();
            ctx.arc(o.x - o.r * 0.35, o.y - o.r * 0.35, o.r * 0.32, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = base;
    }

    // ===== 倒影 =====
    function drawReflection(tree, time) {
        for (const p of tree.particles) {
            const twinkle = 0.45 + 0.55 * Math.sin(time * p.speed + p.phase);
            if (twinkle <= 0.15) continue;

            const ry = groundY + (groundY - p.baseY) * 0.35;
            if (ry > H) continue;

            const fade = Math.max(0, 1 - (ry - groundY) / (H - groundY));
            const a = 0.12 * twinkle * fade;
            if (a <= 0.01) continue;

            glowDot(p.baseX, ry, p.r * 0.7, p.color, a);
        }
    }

    function drawGroundGlow() {
        // 横向拉长的径向光斑：中间亮、向两边和上下柔和晕开，模拟雪地雾气（不再用线性灯管）
        for (const t of trees) {
            const sprite = t.palette === PALETTES.cream ? poolWarmSprite : poolCoolSprite;
            const rx = Math.min(W, H) * (isMobile ? 0.62 : 0.34);
            const ry = rx * 0.18;
            ctx.drawImage(sprite, t.cx - rx, groundY - ry, rx * 2, ry * 2);
        }
    }

    // ===== 树底雪地光斑：柔和暖色径向渐变，让树根像站在雾气/雪地上 =====
    function drawSnowGlow() {
        for (const t of trees) {
            const rx = Math.min(W, H) * (isMobile ? 0.42 : 0.24);
            ctx.save();
            ctx.translate(t.cx, groundY + 2);
            ctx.scale(1, 0.32);
            ctx.drawImage(snowGlowSprite, -rx, -rx, rx * 2, rx * 2);
            ctx.restore();
        }
    }

    // ===== 前景雾气：树底半透明模糊星尘，增加空间深度 =====
    function drawFog(time) {
        for (const f of groundFog) {
            const a = 0.06 + 0.07 * (0.5 + 0.5 * Math.sin(time * f.speed + f.phase));
            glowDot(f.x, f.y, f.r, f.color, a);
        }
    }

    function drawNebula(time) {
        for (const n of nebulae) {
            const x = n.x + Math.sin(time * n.speed + n.phase) * n.drift;
            const y = n.y + Math.cos(time * n.speed * 0.8 + n.phase) * n.drift * 0.5;
            const r = n.r * (1 + 0.12 * Math.sin(time * 0.2 + n.phase));
            ctx.drawImage(n.sprite, x - r, y - r, r * 2, r * 2);
        }
    }

    function frame(timeMs) {
        // 全局 30fps 限帧：约每 33ms 渲染一次，CPU 运算直接减半
        if (timeMs - lastRun < 33) {
            requestAnimationFrame(frame);
            return;
        }
        lastRun = timeMs;
        const time = timeMs / 1000;
        // 黑色背景不透明，直接覆盖整屏即可，无需先 clearRect
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, W, H);

        // 极光背景（预渲染贴图，缓慢左右漂移模拟扫光）
        if (auroraSprite) {
            ctx.drawImage(auroraSprite, -auroraPad + Math.sin(time * 0.06) * auroraPad * 0.6, 0);
        }

        drawNebula(time);

        const starCount = isMobile ? 8 : 18; // 星星数量减少约 30%
        for (let i = 0; i < starCount; i++) {
            const sx = (i * 97.13) % W;
            const sy = (i * 53.7) % groundY;
            const a = 0.15 + 0.2 * Math.sin(time * 1.2 + i);
            glowDot(sx, sy, 0.7, WHITE, Math.max(a, 0.05));
        }

        for (const t of trees) drawReflection(t, time);
        drawGroundGlow(time);
        drawSnowGlow();

        for (const t of trees) {
            ctx.save();
            if (t.isFar) {
                ctx.globalAlpha = 0.6;
            }
            drawTrunk(t);
            drawCrownBaseGlow(t);
            drawCrownSparkle(t);
            drawOrnaments(t, time);
            drawTopDecor(t, time);
            ctx.restore();
        }

        drawFog(time);

        for (const g of groundSparkle) {
            const a = 0.25 + 0.5 * Math.abs(Math.sin(time * g.speed + g.phase));
            const color = g.warm ? SPARKLE_WARM : SPARKLE_COOL;
            glowDot(g.x, g.y, g.r, color, a * 0.6);
        }

        for (const s of snow) {
            s.y += s.speed;
            s.x += s.drift + Math.sin(time + s.phase) * s.sway;
            if (s.y > H) { s.y = -6; s.x = rand(0, W); }
            if (s.x > W) s.x = 0; else if (s.x < 0) s.x = W;

            const half = s.size / 2;
            ctx.globalAlpha = s.alpha;
            ctx.drawImage(snowSprite, s.x - half, s.y - half, s.size, s.size);
        }
        ctx.globalAlpha = 1;

        requestAnimationFrame(frame);
    }

    window.addEventListener('resize', resize);
    resize();
    requestAnimationFrame(frame);
})();