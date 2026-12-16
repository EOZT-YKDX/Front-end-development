/**
 * 圣诞树特效
 * 背景（星云、极光、飘雪）仍用 Canvas 渲染；圣诞树本身改为「图片 + CSS 定位」的 DOM 渲染
 * 全局 30fps 限帧 + DPR 上限 1.5，桌面双树 / 移动单树布局逻辑保持不变
 */

(function () {
    "use strict";

    const canvas = document.getElementById("scene");
    const ctx = canvas.getContext("2d");

    // 雪花独立画布：透明背景，置于树与文字之上，飘雪不被圣诞树遮挡
    const snowCanvas = document.createElement("canvas");
    snowCanvas.className = "snow-layer";
    const snowCtx = snowCanvas.getContext("2d");

    let W = 0, H = 0, DPR = 1;
    let groundY = 0;

    // 圣诞树 / 树顶星 资源地址（图片 + CSS 定位，不再用 Canvas 粒子绘制）
    const TREE_SRC = "https://fileassets.us.ci/file/christmas/tree.webp";
    const TOPPER_SRC = "https://fileassets.us.ci/file/christmas/star.webp";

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

    // 树容器层：承载所有树的 DOM，位于画布之上、文字之下
    const treeLayer = document.createElement("div");
    treeLayer.className = "tree-layer";

    // ===== 预渲染 ❄ 雪花贴图：一次性画好，之后用 drawImage 缩放复用，避免每帧 fillText 的文字栅格化开销 =====
    const snowSprite = (function () {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const sc = c.getContext('2d');
        // 柔和白色光晕打底，让雪花更软、更梦幻，弱化“方正”感（一次性预渲染，无帧循环开销）
        const glow = sc.createRadialGradient(32, 32, 3, 32, 32, 30);
        glow.addColorStop(0, 'rgba(255,255,255,0.30)');
        glow.addColorStop(0.6, 'rgba(255,255,255,0.08)');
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

    // ===== 预渲染粒子光晕贴图：一次性用径向渐变画好柔边光晕圆点，帧循环用 drawImage 复用 =====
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

    // 大范围柔和径向光晕（星云用），alpha 烘焙进贴图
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

    // 光晕贴图缓存：仅背景星 / 地面闪烁 / 雾气使用（树已改为 DOM，无需树粒子贴图）
    let glowSprites = {};
    function buildGlowSprites() {
        const keys = {};
        const add = function (c) { keys[c[0] + ',' + c[1] + ',' + c[2]] = c; };
        add(WHITE);
        add(SPARKLE_WARM);
        add(SPARKLE_COOL);
        add(FOG_COLOR);
        glowSprites = {};
        for (const key in keys) glowSprites[key] = makeGlowSprite(keys[key]);
    }

    function rand(min, max) { return min + Math.random() * (max - min); }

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
        snowCanvas.width = W * DPR;
        snowCanvas.height = H * DPR;
        snowCanvas.style.width = W + "px";
        snowCanvas.style.height = H + "px";
        snowCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
        groundY = H * 0.82;
        buildScene();
    }

    // ===== 单棵树 DOM：输出 .tree-art > .tree-art__tree + .tree-art__topper + 装饰 span =====
    function buildTreeDom(cx, width, isFar) {
        // 宽度由父容器（.tree-slot）控制，.tree-art 用 aspect-ratio:512/800 撑开高度
        const height = width * (800 / 512);
        const left = cx - width / 2;
        const top = groundY - height; // 树底贴地面，顶部随高度自动上移

        const slot = document.createElement("div");
        slot.className = "tree-slot";
        if (isFar) slot.classList.add("tree-slot--far");
        slot.style.left = left + "px";
        slot.style.top = top + "px";
        slot.style.width = width + "px";

        const art = document.createElement("div");
        art.className = "tree-art";

        // 底部光晕：以 .tree-art 为基准，托在树干正下方
        const glow = document.createElement("div");
        glow.className = "tree-art__glow";

        const treeImg = document.createElement("img");
        treeImg.className = "tree-art__tree";
        treeImg.src = TREE_SRC;
        treeImg.alt = "";
        treeImg.width = 512;
        treeImg.height = 800;

        const topperImg = document.createElement("img");
        topperImg.className = "tree-art__topper";
        topperImg.src = TOPPER_SRC;
        topperImg.alt = "";
        topperImg.style.left = "38%";
        topperImg.style.top = "-1.5%";
        topperImg.style.width = "24%";

        art.appendChild(glow);
        art.appendChild(treeImg);
        art.appendChild(topperImg);
        buildOrnamentDom(art);
        slot.appendChild(art);
        return slot;
    }

    // ===== 装饰品配置：每棵树 7 个，按 4 层错落分布（图片 URL + 坐标 + 摇摆参数），避免堆叠 =====
    const ORNAMENTS = [
        // 第 1 层（1 个）：树顶下方
        { src: "https://fileassets.us.ci/file/christmas/red-bauble.webp", left: "40%", top: "20%", duration: "4.6s", phase: "0s", angle: "2.4deg" },
        // 第 2 层（2 个）：左右对称
        { src: "https://fileassets.us.ci/file/christmas/blue-bauble.webp", left: "16%", top: "40%", duration: "4.1s", phase: "1.4s", angle: "2.8deg" },
        { src: "https://fileassets.us.ci/file/christmas/snowman.webp", left: "64%", top: "40%", duration: "5.6s", phase: "0.3s", angle: "1.9deg" },
        // 第 3 层（2 个）：左右错落
        { src: "https://fileassets.us.ci/file/christmas/snowflake.webp", left: "27%", top: "58%", duration: "5.3s", phase: "1.8s", angle: "2.6deg" },
        { src: "https://fileassets.us.ci/file/christmas/santa.webp", left: "53%", top: "58%", duration: "4.8s", phase: "2.1s", angle: "2.5deg" },
        // 第 4 层（2 个）：底部左右对称
        { src: "https://fileassets.us.ci/file/christmas/penguin.webp", left: "27%", top: "76%", duration: "5.1s", phase: "0.7s", angle: "2.9deg" },
        { src: "https://fileassets.us.ci/file/christmas/reindeer.webp", left: "75%", top: "76%", duration: "5.9s", phase: "1.0s", angle: "3.0deg" }
    ];

    // ===== 生成装饰品：<span class="tree-art__ornament"><img></span>，带 tree-breeze 摇摆动画 =====
    function buildOrnamentDom(art) {
        for (const o of ORNAMENTS) {
            const span = document.createElement("span");
            span.className = "tree-art__ornament";
            span.style.left = o.left;
            span.style.top = o.top;
            span.style.setProperty("--breeze-duration", o.duration);
            span.style.setProperty("--breeze-phase", o.phase);
            span.style.setProperty("--breeze-angle", o.angle);

            const img = document.createElement("img");
            img.src = o.src;
            img.alt = "";
            img.draggable = false;

            span.appendChild(img);
            art.appendChild(span);
        }
    }

    // ===== 图片预加载：主树 + 树顶星 + 全部装饰品，去重后统一加载 =====
    function preloadImages() {
        const urls = Array.from(new Set([TREE_SRC, TOPPER_SRC].concat(ORNAMENTS.map(function (o) { return o.src; }))));
        const jobs = urls.map(function (url) {
            return new Promise(function (resolve) {
                const img = new Image();
                img.onload = function () {
                    // onload 后再 decode 确保解码完成；decode 不支持或失败也放行
                    if (img.decode) img.decode().then(resolve, resolve);
                    else resolve();
                };
                img.onerror = function () { resolve(); }; // 单张失败也放行，避免永久卡死
                img.src = url;
            });
        });
        return Promise.all(jobs);
    }

    // ===== 按最新几何信息重建树的 DOM（resize 时调用）=====
    function renderTrees() {
        while (treeLayer.firstChild) treeLayer.removeChild(treeLayer.firstChild);
        for (const t of trees) {
            treeLayer.appendChild(buildTreeDom(t.cx, t.width, t.isFar));
        }
    }

    function buildSnow() {
        snow = [];
        const n = Math.round(W * H / 19000 * (isMobile ? 0.7 : 0.72)); // 进一步降低数量，不抢树的风头
        for (let i = 0; i < n; i++) {
            const near = Math.random() < 0.4;
            snow.push({
                x: rand(0, W), y: rand(0, H),
                near,
                size: near ? rand(25, 35) : rand(10, 18),
                speed: near ? rand(1.1, 2.2) : rand(0.3, 0.9),
                drift: near ? rand(-0.6, 0.6) : rand(-0.25, 0.25),
                sway: near ? rand(0.4, 0.9) : rand(0.15, 0.4),
                alpha: near ? rand(0.36, 0.52) : rand(0.10, 0.22), // 降低透明度，做出景深（模糊）效果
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
                    x: t.cx + rand(-t.width * 0.5, t.width * 0.5),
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
        if (isMobile) {
            // 移动端单树：居中，宽度适当放大但不超过容器 85%，顶部留白避免遮挡祝福语
            const maxWidth = W * 0.85;
            const maxHeight = groundY - H * 0.30; // 树顶止步于祝福语下方
            const width = Math.min(maxWidth, maxHeight * (512 / 800));
            trees = [{ cx: W * 0.5, width: width, isFar: false }];
        } else {
            // PC 双树：保持原左右间距（28% / 72%）与垂直位置（树底贴地面）
            const half = Math.min(W * 0.22, H * 0.24);
            const leftScale = 0.9;
            trees = [
                { cx: W * 0.28, width: half * 2 * leftScale, isFar: true },
                { cx: W * 0.72, width: half * 2, isFar: false }
            ];
        }

        renderTrees();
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
        const d = r * 3;
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, x - d * 0.5, y - d * 0.5, d, d);
        ctx.globalAlpha = 1;
    }

    function drawNebula(time) {
        for (const n of nebulae) {
            const x = n.x + Math.sin(time * n.speed + n.phase) * n.drift;
            const y = n.y + Math.cos(time * n.speed * 0.8 + n.phase) * n.drift * 0.5;
            const r = n.r * (1 + 0.12 * Math.sin(time * 0.2 + n.phase));
            ctx.drawImage(n.sprite, x - r, y - r, r * 2, r * 2);
        }
    }

    // ===== 前景雾气：树底半透明模糊星尘，增加空间深度 =====
    function drawFog(time) {
        for (const f of groundFog) {
            const a = 0.06 + 0.07 * (0.5 + 0.5 * Math.sin(time * f.speed + f.phase));
            glowDot(f.x, f.y, f.r, f.color, a);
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

        drawFog(time);

        for (const g of groundSparkle) {
            const a = 0.25 + 0.5 * Math.abs(Math.sin(time * g.speed + g.phase));
            const color = g.warm ? SPARKLE_WARM : SPARKLE_COOL;
            glowDot(g.x, g.y, g.r, color, a * 0.6);
        }

        // 雪花：绘制在独立透明画布（.snow-layer，z-index 高于树），飘雪显示在圣诞树与装饰物前面
        snowCtx.clearRect(0, 0, W, H);
        for (const s of snow) {
            s.y += s.speed;
            s.x += s.drift + Math.sin(time + s.phase) * s.sway;
            if (s.y > H) { s.y = -6; s.x = rand(0, W); }
            if (s.x > W) s.x = 0; else if (s.x < 0) s.x = W;

            const half = s.size / 2;
            snowCtx.globalAlpha = s.alpha;
            snowCtx.drawImage(snowSprite, s.x - half, s.y - half, s.size, s.size);
        }
        snowCtx.globalAlpha = 1;

        requestAnimationFrame(frame);
    }

    document.body.appendChild(treeLayer);
    document.body.appendChild(snowCanvas);
    window.addEventListener('resize', resize);

    // 先启动图片预加载（图片请求尽早发出），再构建 DOM / 启动背景渲染
    const loading = preloadImages();
    resize();
    requestAnimationFrame(frame);

    // 全部关键图片就绪后，移除 is-loading，遮罩淡出、界面一次性显现
    loading.then(function () {
        document.body.classList.remove('is-loading');
    });
})();