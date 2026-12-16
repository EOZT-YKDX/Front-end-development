/**
 * 心曲盛宴 · 满屏爱心弹窗特效
 * 三阶段流程：爱心绽放 → 满屏暴击 → 优雅关闭
 * 桌面端与移动端自适应，点击「开始吧」启动，「再来一遍」重播
 */

(function () {
    "use strict";

    // ===== 常量与状态 =====
    const tips = ["学业有成", "好好爱自己", "好好吃饭", "保持好心情",
                  "身体健康", "顺顺利利", "别熬夜", "天凉了多穿衣服"];

    // 判断是否移动端（窄屏）
    const isMobile = window.innerWidth < 768;

    // 半透明背景色（rgba），配合暗夜渐变更有质感；text 为对应底色匹配的深色文字
    const colors = [
        { value: 'rgba(255, 192, 203, 0.96)', text: '#831843' },  // pink 浅粉 → 深莓果紫红
        { value: 'rgba(173, 216, 230, 0.96)', text: '#0c4a6e' },  // lightblue 浅蓝 → 深海军蓝
        { value: 'rgba(144, 238, 144, 0.96)', text: '#14532d' },  // lightgreen 浅绿 → 深森林绿
        { value: 'rgba(255, 250, 205, 0.96)', text: '#713f12' },  // lemonchiffon 浅黄 → 深棕金
        { value: 'rgba(255, 105, 180, 0.96)', text: '#1f1a2e' },  // hotpink 其他 → 深紫黑
        { value: 'rgba(135, 206, 235, 0.96)', text: '#0c4a6e' }   // skyblue 浅蓝 → 深海军蓝
    ];

    let activePopups = []; // 存储当前所有弹窗的 DOM 元素

    // 弹窗的动态宽高（移动端缩小，与 CSS 变量保持一致，用于精准计算边界）
    const POPUP_W = isMobile ? 95 : 140;
    const POPUP_H = isMobile ? 36 : 50;

    // 同步 CSS 变量，让卡片实际尺寸与计算逻辑保持一致
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--popup-w', POPUP_W + 'px');
    rootStyle.setProperty('--popup-h', POPUP_H + 'px');
    rootStyle.setProperty('--popup-font-size', (isMobile ? 12 : 14) + 'px');

    /**
     * 生成心形曲线上的 n 个屏幕坐标点
     * 修复了偏移问题，加入了屏幕自适应缩放
     */
    function heartPoints(n, screenW, screenH) {
        const points = [];

        // 根据屏幕大小自动计算缩放比例，保证心形在任何屏幕上都完整且美观
        const scale = Math.min(screenW / 45, screenH / 40);
        const centerX = screenW / 2;
        const centerY = screenH / 2;

        for (let i = 0; i < n; i++) {
            const t = i / n * 2 * Math.PI;
            const x = 16 * Math.pow(Math.sin(t), 3);
            const y = (13 * Math.cos(t) - 5 * Math.cos(2 * t)
                     - 2 * Math.cos(3 * t) - Math.cos(4 * t));

            // 完美的坐标转换：居中 + 缩放 + 屏幕Y轴反转
            // 减去 POPUP_W/2 和 POPUP_H/2 是为了让弹窗的中心点对准心形曲线，而不是左上角对准
            let sx = centerX + (x * scale) - (POPUP_W / 2);
            let sy = centerY - (y * scale) - (POPUP_H / 2);

            // 精准的边界限制，防止弹窗超出屏幕
            sx = Math.max(0, Math.min(sx, screenW - POPUP_W));
            sy = Math.max(0, Math.min(sy, screenH - POPUP_H));

            points.push({ x: Math.floor(sx), y: Math.floor(sy) });
        }
        return points;
    }

    /**
     * 在指定位置创建一个弹窗
     */
    function createPopup(x, y, tip = null) {
        const win = document.createElement('div');
        win.className = 'popup';

        const isHero = !!tip;
        const text = tip || tips[Math.floor(Math.random() * tips.length)];

        win.style.left = `${x}px`;
        win.style.top = `${y}px`;

        // 中心「我喜欢你」卡片走 .popup-hero（CSS 内定义不透明粉彩与最高层级）
        if (isHero) {
            win.classList.add('popup-hero');
        } else {
            const colorItem = colors[Math.floor(Math.random() * colors.length)];
            win.style.backgroundColor = colorItem.value;
            win.style.setProperty('--card-text', colorItem.text);
        }

        win.innerText = text;
        win._x = x;
        win._y = y;

        // 与已有卡片叠加时，把被盖住（层级靠后）的卡片整体轻微降透明，突出前景卡片
        for (const prev of activePopups) {
            if (prev._x !== undefined &&
                x < prev._x + POPUP_W && prev._x < x + POPUP_W &&
                y < prev._y + POPUP_H && prev._y < y + POPUP_H) {
                prev.style.opacity = '0.85';
            }
        }

        document.body.appendChild(win);
        activePopups.push(win);

        // 淡入效果已交由 CSS 的 fadeIn 动画完成，无需 JS setTimeout

        return win;
    }

    /**
     * 主函数，整个程序从这里开始运行
     */
    async function main() {
        const sw = window.innerWidth;
        const sh = window.innerHeight;

        // ---- 阶段一：爱心绽放 ----
        const points = heartPoints(100, sw, sh);
        for (let i = 0; i < points.length; i++) {
            const tip = (i === points.length - 1) ? "我喜欢你" : null;
            createPopup(points[i].x, points[i].y, tip);
            await new Promise(r => setTimeout(r, 30)); // 对应 time.sleep(0.03)
        }

        await new Promise(r => setTimeout(r, 1500)); // 爱心绽放后停留 1.5 秒

        // 关闭爱心弹窗
        activePopups.forEach(win => win.remove());
        activePopups = [];

        // ---- 阶段二：满屏暴击 ----
        // 计算屏幕大概能放下多少个弹窗，限制最大数量防止浏览器卡死
        let count = Math.floor(sw / POPUP_W) * Math.floor(sh / POPUP_H) + 50;
        count = Math.min(count, isMobile ? 120 : 300); // 性能保护上限（移动端降低，防止卡死）

        for (let i = 0; i < count; i++) {
            const x = Math.floor(Math.random() * (sw - POPUP_W));
            const y = Math.floor(Math.random() * (sh - POPUP_H));
            createPopup(x, y);
            await new Promise(r => setTimeout(r, 5)); // 极快速度弹出
        }

        await new Promise(r => setTimeout(r, 10000)); // 生成后停留十秒

        // ---- 阶段三：优雅关闭 ----
        if (activePopups.length > 0) {
            const interval = 1000 / activePopups.length; // 计算关闭每个窗口的延迟时间
            for (const win of activePopups) {
                if (document.body.contains(win)) {
                    win.style.animation = 'none'; // 停止淡入动画，让下方 inline opacity 立即生效
                    win.style.opacity = '0'; // 淡出
                    await new Promise(r => setTimeout(r, interval));
                    win.remove();
                }
            }
            activePopups = [];
        }

        // ---- 结束：显示「再来一遍」按钮 ----
        document.getElementById('replayBtn').classList.add('show');
    }

    // ===== 事件绑定 =====

    // 点击「开始吧」后隐藏开始界面并启动主函数
    document.getElementById('startBtn').addEventListener('click', function () {
        const screen = document.getElementById('startScreen');
        screen.style.opacity = '0';          // 淡出开始界面
        screen.style.pointerEvents = 'none'; // 阻止继续点击
        setTimeout(() => screen.remove(), 300);
        main(); // 启动动画
    });

    // 点击「再来一遍」后隐藏按钮并重新播放
    document.getElementById('replayBtn').addEventListener('click', function () {
        document.getElementById('replayBtn').classList.remove('show');
        main(); // 重新播放
    });
})();