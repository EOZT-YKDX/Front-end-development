/**
 * 测试页渲染
 * 数据来自 data/persona.json / data/mbti.json / data/cat.json：开场文案 + 情感人设 / MBTI / 小猫三套题库，
 * 渲染后把业务数据挂到 App.testData，供 test.js 的答题逻辑读取
 */

(function () {
    "use strict";

    const App = window.TestApp;
    if (!App) return;

    App.register("test", function renderTest(persona, data) {
        App.renderHead(persona);

        // 答题逻辑在 test.js 中，渲染阶段只把数据放上去
        // data 为拼好的整份配置 { persona, mbti, cat }，test.js 按当前类型读取对应块
        App.testData = data;
    });
})();

/**
 * 开场雷达图骨架：12 维正多边形网格 + 同心多边形 + 辐射线 + 顶点圆点 + 维度小字
 * 纯装饰，不承载数据；顶点坐标由 360 / 12 = 30° 计算生成
 */
(function () {
    "use strict";

    // 开场雷达图维度名：情感人设默认 12 维，切换 MBTI 后更新为 4 轴、小猫更新为 8 种小猫
    let DIMENSIONS = ["重力", "浮力", "电波", "深海", "月光", "地雷", "郁娇", "傲沉", "清醒", "守护", "依赖", "轻浮"];
    const NS = "http://www.w3.org/2000/svg";
    const CX = 120;
    const CY = 120;
    const R_INNER = 26;
    const R_MID = 52;
    const R_OUTER = 78;
    const R_LABEL = 100;

    // 动画令牌：每次重建雷达图自增，用于作废仍在运行的旧动画循环，
    // 避免切类型后旧循环用「新维度数」取随机值，因数组长度不一致产生 NaN
    let radarToken = 0;

    function point(radius, index) {
        const step = DIMENSIONS.length > 1 ? 360 / DIMENSIONS.length : 360;
        const rad = (-90 + index * step) * Math.PI / 180;
        return {
            x: CX + radius * Math.cos(rad),
            y: CY + radius * Math.sin(rad)
        };
    }

    function polygonPoints(radius) {
        const pts = [];
        for (let i = 0; i < DIMENSIONS.length; i++) {
            const p = point(radius, i);
            pts.push(p.x.toFixed(2) + "," + p.y.toFixed(2));
        }
        return pts.join(" ");
    }

    // 生成 12 维随机半径比例（0.2 ~ 1.0）
    function randomRatios() {
        const ratios = [];
        for (let i = 0; i < DIMENSIONS.length; i++) {
            ratios.push(0.2 + Math.random() * 0.8);
        }
        return ratios;
    }

    // 依据半径比例数组生成多边形顶点（比例 * R_OUTER）
    function ratioPoints(ratios) {
        const pts = [];
        for (let i = 0; i < ratios.length; i++) {
            // 防御：比例必须为有限数值，否则会算出 "NaN,NaN" 导致 <polygon> 报错
            const r = Number.isFinite(ratios[i]) ? ratios[i] : 0.2;
            const p = point(R_OUTER * r, i);
            pts.push(p.x.toFixed(2) + "," + p.y.toFixed(2));
        }
        return pts.join(" ");
    }

    // 在指定 svg 内生成同一套装饰雷达图（开场与结果页共用）
    function buildRadar(svg) {
        if (!svg) return;

        // 每次重建都作废旧动画：旧循环若继续用新维度数取随机值，会因数组长度不一致产生 NaN
        radarToken += 1;
        svg.innerHTML = "";

        // 旋转组：同心网格 + 辐射线 + 数据多边形 + 顶点圆点
        const rings = document.createElementNS(NS, "g");
        rings.setAttribute("class", "radar-rings");

        [R_INNER, R_MID, R_OUTER].forEach(function (radius) {
            const poly = document.createElementNS(NS, "polygon");
            poly.setAttribute("points", polygonPoints(radius));
            poly.setAttribute("class", "radar-grid");
            rings.appendChild(poly);
        });

        // 辐射线：先于数据多边形绘制，让数据层覆盖其上
        for (let i = 0; i < DIMENSIONS.length; i++) {
            const p = point(R_OUTER, i);

            const line = document.createElementNS(NS, "line");
            line.setAttribute("x1", CX);
            line.setAttribute("y1", CY);
            line.setAttribute("x2", p.x.toFixed(2));
            line.setAttribute("y2", p.y.toFixed(2));
            line.setAttribute("class", "radar-axis");
            rings.appendChild(line);
        }

        // 数据多边形：承载随机数据，顶点随动画逐帧更新
        const dataPoly = document.createElementNS(NS, "polygon");
        dataPoly.setAttribute("class", "radar-data");
        rings.appendChild(dataPoly);

        // 顶点圆点
        for (let i = 0; i < DIMENSIONS.length; i++) {
            const p = point(R_OUTER, i);

            const dot = document.createElementNS(NS, "circle");
            dot.setAttribute("cx", p.x.toFixed(2));
            dot.setAttribute("cy", p.y.toFixed(2));
            dot.setAttribute("r", "2.2");
            dot.setAttribute("class", "radar-dot");
            dot.style.animationDelay = (i * 0.25).toFixed(2) + "s";
            rings.appendChild(dot);
        }

        // 静态组：维度小字 + 百分比，不随网格旋转
        const labels = document.createElementNS(NS, "g");
        labels.setAttribute("class", "radar-labels");

        const labelValues = [];

        DIMENSIONS.forEach(function (name, i) {
            const p = point(R_LABEL, i);
            const anchor = Math.abs(p.x - CX) < 6 ? "middle" : (p.x < CX ? "end" : "start");

            const text = document.createElementNS(NS, "text");
            text.setAttribute("x", p.x.toFixed(2));
            text.setAttribute("y", p.y.toFixed(2));
            text.setAttribute("text-anchor", anchor);
            text.setAttribute("dominant-baseline", "middle");
            text.setAttribute("class", "radar-label");
            text.textContent = name;
            labels.appendChild(text);

            // 百分比：紧贴维度名称下方，随数据多边形逐帧更新
            const valueText = document.createElementNS(NS, "text");
            valueText.setAttribute("x", p.x.toFixed(2));
            valueText.setAttribute("y", (p.y + 9).toFixed(2));
            valueText.setAttribute("text-anchor", anchor);
            valueText.setAttribute("dominant-baseline", "middle");
            valueText.setAttribute("class", "radar-label-value");
            labels.appendChild(valueText);
            labelValues.push(valueText);
        });

        svg.appendChild(rings);
        svg.appendChild(labels);

        startRadarAnimation(dataPoly, labelValues, radarToken);
    }

    // 把半径比例换算成百分比文案：按总和归一化，四舍五入到整数
    function updateLabelValues(labelValues, ratios) {
        if (!labelValues || !labelValues.length) return;

        let sum = 0;
        for (let i = 0; i < ratios.length; i++) {
            if (Number.isFinite(ratios[i])) sum += ratios[i];
        }
        // 防止除零：总和非法或为 0 时不进入除法，统一显示 0%
        if (!Number.isFinite(sum) || sum <= 0) {
            labelValues.forEach(function (node) {
                node.textContent = "0%";
            });
            return;
        }

        labelValues.forEach(function (node, i) {
            const value = Number.isFinite(ratios[i]) ? ratios[i] : 0;
            node.textContent = Math.round((value / sum) * 100) + "%";
        });
    }

    // 雷达图动画：每 3 秒生成一组随机数据，逐帧插值实现平滑变形
    function startRadarAnimation(dataPoly, labelValues, token) {
        if (!dataPoly) return;

        // 拦截空数据：维度或标签节点缺失时不启动动画，从源头避免生成 NaN 坐标
        if (!DIMENSIONS.length || !labelValues || !labelValues.length) return;

        const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const DURATION = 3000;

        let current = randomRatios();
        dataPoly.setAttribute("points", ratioPoints(current));
        updateLabelValues(labelValues, current);

        // 三次缓入缓出，使变形过程自然
        function easeInOutCubic(t) {
            return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        }

        function morphTo(target, done) {
            const from = current.slice();
            const start = performance.now();

            function frame(now) {
                // 本轮动画已被新雷达图作废：停止逐帧更新，避免新旧维度数不一致产生 NaN
                if (token !== radarToken) return;

                const t = Math.min((now - start) / DURATION, 1);
                const eased = easeInOutCubic(t);
                const between = from.map(function (v, i) {
                    // 防止越界/非法值：target 与 from 长度不一致时退化为原值
                    const next = target[i];
                    if (!Number.isFinite(next)) return v;
                    return v + (next - v) * eased;
                });
                dataPoly.setAttribute("points", ratioPoints(between));
                updateLabelValues(labelValues, between);

                if (t < 1) {
                    window.requestAnimationFrame(frame);
                } else {
                    current = target.slice();
                    if (done) done();
                }
            }

            window.requestAnimationFrame(frame);
        }

        // 尊重系统「减少动态效果」偏好：保留一组静态数据，不再循环变形
        if (reducedMotion) return;

        function loop() {
            if (token !== radarToken) return;
            morphTo(randomRatios(), function () {
                if (token === radarToken) window.setTimeout(loop, 0);
            });
        }
        loop();
    }

    // 仅生成开场雷达图；结果页雷达图由 test.js 按真实结果数据绘制
    function initRadars() {
        document.querySelectorAll(".radar-wrapper .radar").forEach(buildRadar);
    }

    // 测试类型切换时更新维度名并重建开场雷达图（test.js 调用）
    function buildIntroRadar(names) {
        if (!names || !names.length) return;
        DIMENSIONS = names.slice();
        initRadars();
    }

    const App = window.TestApp;
    if (App) App.buildIntroRadar = buildIntroRadar;

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initRadars);
    } else {
        initRadars();
    }
})();