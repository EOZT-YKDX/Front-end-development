/**
 * 情感人设百分比测试
 * 纯前端本地计算：答题 → 十二维计分 → 最大余数法归整百分比 → 结果与历史
 * 全程无网络请求，历史仅保存在 localStorage，最多保留 10 条
 */

(function () {
    "use strict";

    const App = window.TestApp;
    if (!App) return;

    const create = App.create;

    // 本地存储配置
    const STORAGE_KEY = "persona-test-history";
    const MAX_HISTORY = 10;

    // 选项序号
    const KEYS = ["A", "B", "C", "D", "E", "F"];

    // 开场默认文案：未选择题数模式时展示，不绑定具体题量
    const DEFAULT_INTRO_DESC = "随机抽取情景题，安全私密。";

    // 开场说明文案：随题数模式（20 / 40 / 60）动态切换
    const INTRO_DESCS = {
        20: "随机抽取 20 道情景题，安全私密。",
        40: "随机抽取 40 道情景题，安全私密。",
        60: "随机抽取 60 道情景题，安全私密。"
    };

    // DOM 引用
    const intro = document.getElementById("testIntro");
    const quiz = document.getElementById("testQuiz");
    const result = document.getElementById("testResult");
    const history = document.getElementById("testHistory");

    const startBtn = document.getElementById("testStart");
    const introHistoryBtn = document.getElementById("testIntroHistory");
    const introDescEl = document.getElementById("testIntroDesc");
    const startActionsEl = document.getElementById("testStartActions");
    const modesEl = document.getElementById("testModes");
    const modesBackBtn = document.getElementById("testModesBack");
    const modeButtons = modesEl ? modesEl.querySelectorAll("[data-count]") : [];

    const progressFill = document.getElementById("testProgressFill");
    const progressText = document.getElementById("testProgressText");
    const questionNum = document.getElementById("testQuestionNum");
    const questionText = document.getElementById("testQuestionText");
    const optionsEl = document.getElementById("testOptions");
    const prevBtn = document.getElementById("testPrev");
    const nextBtn = document.getElementById("testNext");

    const resultPersona = document.getElementById("testResultPersona");
    const resultTagline = document.getElementById("testResultTagline");
    const resultValue = document.getElementById("testResultValue");
    const resultDuration = document.getElementById("testResultDuration");
    const resultDesc = document.getElementById("testResultDesc");
    const analysisEl = document.getElementById("testAnalysis");
    const radarEl = document.getElementById("testResultRadar");
    const restartBtn = document.getElementById("testRestart");
    const resultHistoryBtn = document.getElementById("testResultHistory");

    const historyListEl = document.getElementById("testHistoryList");
    const historyClearBtn = document.getElementById("testHistoryClear");
    const historyBackBtn = document.getElementById("testHistoryBack");

    // 运行状态
    let testData = null;
    let answers = {};
    let current = 0;
    let historyFrom = "intro";
    let currentQuestions = [];
    let currentCount = 20;
    let startedAt = 0;

    /* ============================================================
     * 工具函数
     * ============================================================ */

    function pad(value) {
        return value < 10 ? "0" + value : String(value);
    }

    function findDimension(id) {
        const dims = testData && testData.dimensions ? testData.dimensions : [];
        for (let i = 0; i < dims.length; i++) {
            if (dims[i].id === id) return dims[i];
        }
        return null;
    }

    // 阶段切换：四个卡片互斥显示，切屏后回到正文顶部
    function showScreen(screen) {
        intro.hidden = screen !== "intro";
        quiz.hidden = screen !== "quiz";
        result.hidden = screen !== "result";
        history.hidden = screen !== "history";

        const view = document.getElementById("testView");
        if (!view) return;

        const navHeight = parseFloat(
            getComputedStyle(document.documentElement).getPropertyValue("--nav-height")
        ) || 68;

        const top = view.getBoundingClientRect().top + window.scrollY - navHeight - 24;
        window.scrollTo({ top: top < 0 ? 0 : top, behavior: "smooth" });
    }

    /* ============================================================
     * 答题流程
     * ============================================================ */

    // Fisher-Yates 洗牌：不改动原数组
    function shuffle(arr) {
        const copy = (arr || []).slice();
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = copy[i];
            copy[i] = copy[j];
            copy[j] = tmp;
        }
        return copy;
    }

    // 分层随机抽题：按维度轮转，保证每个维度都至少有一道能为之计分的题，剩余名额随机补齐
    function pickRandomQuestions(pool, count) {
        const questions = (pool || []).slice();
        if (!questions.length) return [];

        const total = Math.min(count, questions.length);
        const dims = (testData && testData.dimensions ? testData.dimensions : [])
            .map(function (d) { return d.id; });

        const pools = {};
        dims.forEach(function (d) { pools[d] = []; });
        questions.forEach(function (q) {
            const covered = {};
            (q.options || []).forEach(function (opt) {
                Object.keys(opt.scores || {}).forEach(function (d) {
                    if (pools[d] && !covered[d]) {
                        pools[d].push(q);
                        covered[d] = true;
                    }
                });
            });
        });
        dims.forEach(function (d) { pools[d] = shuffle(pools[d]); });

        const selected = [];
        const used = {};
        const ptr = {};
        dims.forEach(function (d) { ptr[d] = 0; });

        function takeFrom(d) {
            const list = pools[d] || [];
            while (ptr[d] < list.length && used[list[ptr[d]].id]) {
                ptr[d] += 1;
            }
            if (ptr[d] >= list.length) return false;

            const q = list[ptr[d]];
            ptr[d] += 1;
            used[q.id] = true;
            selected.push(q);
            return true;
        }

        while (selected.length < total) {
            let progressed = false;
            shuffle(dims).forEach(function (d) {
                if (selected.length < total && takeFrom(d)) progressed = true;
            });
            if (!progressed) break;
        }

        if (selected.length < total) {
            const rest = shuffle(questions.filter(function (q) { return !used[q.id]; }));
            for (let i = 0; i < rest.length && selected.length < total; i++) {
                selected.push(rest[i]);
            }
        }

        return shuffle(selected);
    }

    // 开始测试：count 为选中的题数，缺省时沿用上次的选择（默认 20）
    function startTest(count) {
        const pool = testData && testData.questions ? testData.questions : [];
        if (count) currentCount = count;
        currentQuestions = pickRandomQuestions(pool, currentCount);
        answers = {};
        current = 0;
        startedAt = Date.now();
        showScreen("quiz");
        renderQuestion();
    }

    // 开场说明文案：悬停 / 聚焦题数模式时切到对应文案，无题数时回到默认文案
    function setIntroDesc(count) {
        if (!introDescEl) return;
        introDescEl.textContent = INTRO_DESCS[count] || DEFAULT_INTRO_DESC;
    }

    // 文案切换延迟：略大于快速划过的时长，避免鼠标扫过按钮时文字反复跳变
    const INTRO_DESC_DELAY = 200;
    let introDescTimer = 0;

    // 延迟切换文案：新任务会取消上一次待执行任务，只在停留足够久后才真正替换
    function scheduleIntroDesc(count, delay) {
        if (introDescTimer) {
            clearTimeout(introDescTimer);
            introDescTimer = 0;
        }
        introDescTimer = window.setTimeout(function () {
            introDescTimer = 0;
            setIntroDesc(count);
        }, delay);
    }

    // 立即切换文案：点击开始、返回等确定性操作使用，同时清掉待执行的延迟任务
    function applyIntroDesc(count) {
        if (introDescTimer) {
            clearTimeout(introDescTimer);
            introDescTimer = 0;
        }
        setIntroDesc(count);
    }

    // 预留文案高度：实测所有文案中的最高值并写入 min-height，
    // 避免行数变化（1 行 ↔ 2 行）时把下方按钮顶得上下跳动
    function reserveIntroDescHeight() {
        if (!introDescEl) return;

        // 开场卡片被隐藏时（答题 / 结果 / 历史阶段）测不到高度，直接跳过
        if (intro.hidden) return;

        const texts = [DEFAULT_INTRO_DESC].concat(
            Object.keys(INTRO_DESCS).map(function (key) { return INTRO_DESCS[key]; })
        );
        const currentText = introDescEl.textContent;
        let maxHeight = 0;

        // 先清空内联最小高度，保证测到的是文案自身的自然高度
        introDescEl.style.minHeight = "0";
        texts.forEach(function (text) {
            introDescEl.textContent = text;
            maxHeight = Math.max(maxHeight, introDescEl.offsetHeight);
        });

        introDescEl.textContent = currentText;
        // 测量异常（如卡片尚未渲染）时不写入，避免把高度锁成 0
        if (maxHeight > 0) introDescEl.style.minHeight = maxHeight + "px";
    }

    function currentQuestion() {
        return currentQuestions[current] || null;
    }

    function renderQuestion() {
        const q = currentQuestion();
        if (!q) return;

        const total = currentQuestions.length;

        // 进度：按当前题号计算，最后一题时铺满
        progressFill.style.width = Math.round(((current + 1) / total) * 100) + "%";
        progressText.textContent = (current + 1) + " / " + total;

        questionNum.textContent = "Q" + pad(current + 1);
        questionText.textContent = q.text;

        // 渲染选项，避免把数据里的尖括号当作标签解析
        optionsEl.innerHTML = "";
        (q.options || []).forEach(function (opt, index) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "test-option";

            const key = create("span", "test-option-key", KEYS[index] || String(index + 1));
            key.setAttribute("aria-hidden", "true");

            const label = create("span", "test-option-label", opt.text);

            btn.appendChild(key);
            btn.appendChild(label);
            btn.addEventListener("click", function () {
                selectOption(index);
            });

            optionsEl.appendChild(btn);
        });

        syncOptions();
    }

    // 同步选中态与下一题按钮可用态，不重建节点，保留键盘焦点
    function syncOptions() {
        const q = currentQuestion();
        if (!q) return;

        const buttons = optionsEl.querySelectorAll(".test-option");
        buttons.forEach(function (btn, index) {
            const selected = answers[q.id] === index;
            btn.classList.toggle("is-selected", selected);
            btn.setAttribute("aria-pressed", selected ? "true" : "false");
        });

        nextBtn.disabled = answers[q.id] == null;
    }

    function selectOption(index) {
        const q = currentQuestion();
        if (!q) return;

        answers[q.id] = index;
        syncOptions();
    }

    function goPrev() {
        if (current > 0) {
            current -= 1;
            renderQuestion();
        }
    }

    function goNext() {
        const q = currentQuestion();
        if (!q || answers[q.id] == null) return;

        if (current < currentQuestions.length - 1) {
            current += 1;
            renderQuestion();
        } else {
            finishTest();
        }
    }

    /* ============================================================
     * 计分：十二维原始分累加 → 按最大可得分归一化 → 最大余数法归整为 100%
     * ============================================================ */

    // 计算原始分，同时统计本次抽题中每个维度的最大可得分（用于可比归一化）
    function computeTotals() {
        const dims = testData && testData.dimensions ? testData.dimensions : [];
        const totals = {};
        const maxPossible = {};
        dims.forEach(function (d) {
            totals[d.id] = 0;
            maxPossible[d.id] = 0;
        });

        currentQuestions.forEach(function (q) {
            const qMax = {};
            (q.options || []).forEach(function (opt) {
                Object.keys(opt.scores || {}).forEach(function (dimId) {
                    const v = opt.scores[dimId];
                    if (dimId in maxPossible && (!(dimId in qMax) || v > qMax[dimId])) {
                        qMax[dimId] = v;
                    }
                });
            });
            Object.keys(qMax).forEach(function (dimId) {
                maxPossible[dimId] += qMax[dimId];
            });

            const idx = answers[q.id];
            if (idx == null) return;

            const opt = q.options && q.options[idx];
            if (!opt || !opt.scores) return;

            Object.keys(opt.scores).forEach(function (dimId) {
                if (dimId in totals) totals[dimId] += opt.scores[dimId];
            });
        });

        return { totals: totals, maxPossible: maxPossible };
    }

    // 归一化：得分率 = 原始分 / 最大可得分，消除维度覆盖不均；再按最大余数法归整为 100%
    function normalizeToPercent(totals, maxPossible) {
        const ids = Object.keys(totals);

        const rates = {};
        let rateSum = 0;
        ids.forEach(function (id) {
            const mp = maxPossible && maxPossible[id] ? maxPossible[id] : 0;
            rates[id] = mp > 0 ? (totals[id] || 0) / mp : 0;
            rateSum += rates[id];
        });

        if (rateSum <= 0) {
            const equal = Math.floor(100 / ids.length);
            const remain = 100 - equal * ids.length;
            const map = {};
            ids.forEach(function (id, i) {
                map[id] = equal + (i < remain ? 1 : 0);
            });
            return map;
        }

        const entries = ids.map(function (id) {
            const exact = (rates[id] / rateSum) * 100;
            return {
                id: id,
                exact: exact,
                floor: Math.floor(exact),
                frac: exact - Math.floor(exact)
            };
        });

        let allocated = entries.reduce(function (acc, e) {
            return acc + e.floor;
        }, 0);

        const remain = 100 - allocated;

        const order = entries.slice().sort(function (a, b) {
            if (b.frac !== a.frac) return b.frac - a.frac;
            return b.exact - a.exact;
        });

        for (let i = 0; i < remain; i++) {
            order[i % order.length].floor += 1;
        }

        const map = {};
        entries.forEach(function (e) {
            map[e.id] = e.floor;
        });
        return map;
    }

    // 按百分比降序整理，平分时以原始分决出先后，保证结果稳定
    function buildSortedScores(map, totals) {
        const dims = testData && testData.dimensions ? testData.dimensions : [];
        return dims
            .map(function (d) {
                return { id: d.id, name: d.name, value: map[d.id] || 0 };
            })
            .sort(function (a, b) {
                if (b.value !== a.value) return b.value - a.value;
                return (totals[b.id] || 0) - (totals[a.id] || 0);
            });
    }

    function finishTest() {
        const stats = computeTotals();
        const map = normalizeToPercent(stats.totals, stats.maxPossible);
        const sorted = buildSortedScores(map, stats.totals);
        const top = sorted[0];

        const questionIds = currentQuestions.map(function (q) {
            return q.id;
        });
        const duration = Date.now() - startedAt;

        renderResult(top, sorted, map, duration);
        saveHistory(top, map, stats.totals, questionIds, currentQuestions.length, duration);
        showScreen("result");
    }

    function renderResult(top, sorted, map, durationMs) {
        const dim = findDimension(top.id);

        resultPersona.textContent = dim ? dim.name : top.name;
        resultTagline.textContent = dim ? dim.tagline : "";
        if (resultValue) resultValue.textContent = top.value + "%";
        if (resultDuration) {
            if (typeof durationMs === "number") {
                resultDuration.textContent = formatDuration(durationMs);
            } else if (durationMs === null) {
                resultDuration.textContent = "";
            } else {
                resultDuration.textContent = formatDuration(Date.now() - startedAt);
            }
        }
        resultDesc.textContent = dim ? dim.desc : "";

        renderAnalysis(sorted);
        renderResultRadar(map);
    }

    // 用时文案：不足 1 分钟按秒显示，超过 1 分钟按「分 + 秒」显示
    function formatDuration(ms) {
        const totalSeconds = Math.max(0, Math.round((ms || 0) / 1000));
        if (totalSeconds < 60) return "用时 " + totalSeconds + " 秒";

        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        return "用时 " + minutes + " 分 " + seconds + " 秒";
    }

    // 结果雷达图：与开场雷达图样式完全一致，仅数据多边形按真实占比绘制
    function renderResultRadar(map) {
        const svg = radarEl ? radarEl.querySelector(".radar") : null;
        if (!svg) return;

        const dims = testData && testData.dimensions ? testData.dimensions : [];
        const NS = "http://www.w3.org/2000/svg";
        const CX = 120;
        const CY = 120;
        const R_INNER = 26;
        const R_MID = 52;
        const R_OUTER = 78;
        const R_LABEL = 100;

        function point(radius, index) {
            const rad = (-90 + index * 30) * Math.PI / 180;
            return {
                x: CX + radius * Math.cos(rad),
                y: CY + radius * Math.sin(rad)
            };
        }

        function polygonPoints(radius) {
            const pts = [];
            for (let i = 0; i < dims.length; i++) {
                const p = point(radius, i);
                pts.push(p.x.toFixed(2) + "," + p.y.toFixed(2));
            }
            return pts.join(" ");
        }

        svg.innerHTML = "";

        // 网格骨架：3 层同心多边形 + 12 条辐射线（与开场雷达图一致）
        const rings = document.createElementNS(NS, "g");
        rings.setAttribute("class", "radar-rings");

        [R_INNER, R_MID, R_OUTER].forEach(function (radius) {
            const poly = document.createElementNS(NS, "polygon");
            poly.setAttribute("points", polygonPoints(radius));
            poly.setAttribute("class", "radar-grid");
            rings.appendChild(poly);
        });

        for (let i = 0; i < dims.length; i++) {
            const p = point(R_OUTER, i);
            const line = document.createElementNS(NS, "line");
            line.setAttribute("x1", CX);
            line.setAttribute("y1", CY);
            line.setAttribute("x2", p.x.toFixed(2));
            line.setAttribute("y2", p.y.toFixed(2));
            line.setAttribute("class", "radar-axis");
            rings.appendChild(line);
        }

        // 数据多边形：按本次最高占比归一化后铺满外圈，形状与开场雷达图一致，便于直观对比
        const values = dims.map(function (d) {
            return (map && map[d.id]) || 0;
        });
        const maxValue = Math.max.apply(null, values.concat([1]));
        const MIN_RATIO = 0.2;

        const dataPoints = [];
        for (let i = 0; i < dims.length; i++) {
            const ratio = MIN_RATIO + (1 - MIN_RATIO) * (values[i] / maxValue);
            const p = point(R_OUTER * ratio, i);
            dataPoints.push(p.x.toFixed(2) + "," + p.y.toFixed(2));
        }

        const dataPoly = document.createElementNS(NS, "polygon");
        dataPoly.setAttribute("points", dataPoints.join(" "));
        dataPoly.setAttribute("class", "radar-data");
        rings.appendChild(dataPoly);

        // 顶点圆点：落在数据多边形各顶点上，与开场雷达图的顶点光点一致
        for (let i = 0; i < dims.length; i++) {
            const ratio = MIN_RATIO + (1 - MIN_RATIO) * (values[i] / maxValue);
            const p = point(R_OUTER * ratio, i);
            const dot = document.createElementNS(NS, "circle");
            dot.setAttribute("cx", p.x.toFixed(2));
            dot.setAttribute("cy", p.y.toFixed(2));
            dot.setAttribute("r", "2.2");
            dot.setAttribute("class", "radar-dot");
            dot.style.animationDelay = (i * 0.25).toFixed(2) + "s";
            rings.appendChild(dot);
        }
        svg.appendChild(rings);

        // 维度标签：名称下方追加百分比，让每个维度都能读到具体占比
        const labels = document.createElementNS(NS, "g");
        labels.setAttribute("class", "radar-labels");

        dims.forEach(function (d, i) {
            const p = point(R_LABEL, i);
            const anchor = Math.abs(p.x - CX) < 6 ? "middle" : (p.x < CX ? "end" : "start");
            const value = (map && map[d.id]) || 0;

            const text = document.createElementNS(NS, "text");
            text.setAttribute("x", p.x.toFixed(2));
            text.setAttribute("y", p.y.toFixed(2));
            text.setAttribute("text-anchor", anchor);
            text.setAttribute("dominant-baseline", "middle");
            text.setAttribute("class", "radar-label");
            text.textContent = d.name;
            labels.appendChild(text);

            const valueText = document.createElementNS(NS, "text");
            valueText.setAttribute("x", p.x.toFixed(2));
            valueText.setAttribute("y", (p.y + 9).toFixed(2));
            valueText.setAttribute("text-anchor", anchor);
            valueText.setAttribute("dominant-baseline", "middle");
            valueText.setAttribute("class", "radar-label-value");
            valueText.textContent = value + "%";
            labels.appendChild(valueText);
        });
        svg.appendChild(labels);
    }

    // 内容分析：次要维度折叠面板，默认收起 desc，点击展开
    function renderAnalysis(sorted) {
        if (!analysisEl) return;

        analysisEl.innerHTML = "";

        const title = create("p", "test-analysis-title", "secondary / 次要维度");
        analysisEl.appendChild(title);

        for (let i = 1; i <= 3 && i < sorted.length; i++) {
            const item = sorted[i];
            const dim = findDimension(item.id);
            if (!dim) continue;

            const bodyId = "test-analysis-body-" + i;

            const card = create("div", "test-analysis-item");

            // 折叠开关：始终展示名称、百分比与 Tagline
            const toggle = create("button", "test-analysis-toggle");
            toggle.type = "button";
            toggle.setAttribute("aria-expanded", "false");
            toggle.setAttribute("aria-controls", bodyId);

            const head = create("span", "test-analysis-head");
            head.appendChild(create("span", "test-analysis-name", dim.name));
            head.appendChild(create("span", "test-analysis-value", item.value + "%"));
            head.appendChild(create("span", "test-analysis-chevron"));
            toggle.appendChild(head);
            toggle.appendChild(create("span", "test-analysis-tagline", dim.tagline));
            card.appendChild(toggle);

            // 折叠内容：desc 长段落，随 is-open 平滑展开
            const collapse = create("div", "test-analysis-collapse");
            collapse.setAttribute("id", bodyId);
            collapse.setAttribute("aria-hidden", "true");
            const inner = create("div", "test-analysis-collapse-inner");
            inner.appendChild(create("p", "test-analysis-desc", dim.desc));
            collapse.appendChild(inner);
            card.appendChild(collapse);

            analysisEl.appendChild(card);
        }
    }

    // 折叠面板开关：切换 is-open 并同步无障碍属性
    function toggleAccordion(card) {
        if (!card) return;

        const toggle = card.querySelector(".test-analysis-toggle");
        const collapse = card.querySelector(".test-analysis-collapse");
        if (!toggle || !collapse) return;

        const isOpen = card.classList.toggle("is-open");
        toggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
        collapse.setAttribute("aria-hidden", isOpen ? "false" : "true");
    }

    /* ============================================================
     * 本地历史记录
     * ============================================================ */

    function loadHistory() {
        try {
            const raw = window.localStorage.getItem(STORAGE_KEY);
            if (!raw) return [];
            const list = JSON.parse(raw);
            return Array.isArray(list) ? list : [];
        } catch (e) {
            return [];
        }
    }

    function saveHistory(top, map, totals, questionIds, questionCount, duration) {
        const dim = findDimension(top.id);

        const entry = {
            id: Date.now(),
            time: Date.now(),
            persona: dim ? dim.name : top.name,
            scores: map,
            totals: totals || {},
            duration: typeof duration === "number" ? duration : 0,
            questionIds: questionIds || [],
            questionCount: questionCount || 0,
            version: 3
        };

        let list = loadHistory();
        list.unshift(entry);
        if (list.length > MAX_HISTORY) list = list.slice(0, MAX_HISTORY);

        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
        } catch (e) {
            // 隐私模式等场景下写入失败，静默忽略，不影响本次结果展示
        }
    }

    function formatTime(timestamp) {
        const d = new Date(timestamp);
        return (
            d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
            " " + pad(d.getHours()) + ":" + pad(d.getMinutes())
        );
    }

    function renderHistory() {
        const list = loadHistory();
        historyListEl.innerHTML = "";

        if (list.length === 0) {
            historyListEl.appendChild(create("li", "test-history-empty", "还没有测试记录"));
            return;
        }

        list.forEach(function (entry) {
            const li = create("li", "test-history-item");

            const left = create("div", "test-history-left");
            const persona = create("span", "test-history-persona", entry.persona || "未知");

            // 旧记录缺少题目集字段时显示“旧版结果”，不报错
            let metaText = "旧版结果";
            if (entry.questionIds && entry.questionCount) {
                metaText = "本次抽到 " + entry.questionCount + " 题";
            }
            const meta = create("span", "test-history-meta", metaText);

            const time = create("span", "test-history-time", formatTime(entry.time));

            left.appendChild(persona);
            left.appendChild(meta);
            li.appendChild(left);
            li.appendChild(time);

            // 整条记录可点击：点击 / 键盘回车与空格都打开该条完整结果
            li.setAttribute("role", "button");
            li.setAttribute("tabindex", "0");
            li.addEventListener("click", function () { openHistoryDetail(entry); });
            li.addEventListener("keydown", function (e) {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openHistoryDetail(entry);
                }
            });

            historyListEl.appendChild(li);
        });
    }

    function clearHistory() {
        try {
            window.localStorage.removeItem(STORAGE_KEY);
        } catch (e) {
            // 忽略写入失败
        }
        renderHistory();
    }

    function openHistory(from) {
        historyFrom = from || "intro";
        renderHistory();
        showScreen("history");
    }

    function backFromHistory() {
        showScreen(historyFrom === "result" ? "result" : "intro");
    }

    // 历史详情：从 localStorage 记录重建 sorted / map，复用结果页渲染
    function openHistoryDetail(entry) {
        const map = entry && entry.scores ? entry.scores : {};
        const totals = entry && entry.totals ? entry.totals : {};
        const sorted = buildSortedScores(map, totals);
        if (!sorted.length) return;

        const top = sorted[0];

        // 旧记录没有存用时，传 null 让结果页留空，不显示“用时 0 秒”
        const duration = entry && typeof entry.duration === "number" ? entry.duration : null;

        renderResult(top, sorted, map, duration);
        showScreen("result");
    }

    /* ============================================================
     * 页脚本地时间
     * ============================================================ */

    function startClock() {
        const footerTime = document.getElementById("footerTime");
        if (!footerTime) return;

        function tick() {
            const now = new Date();
            footerTime.textContent =
                pad(now.getHours()) + ":" + pad(now.getMinutes()) + ":" + pad(now.getSeconds());
        }

        tick();
        window.setInterval(tick, 1000);
    }

    startClock();

    /* ============================================================
     * 交互绑定：数据渲染完成后由 page.js 调用
     * 测试数据由 page-test.js 渲染时挂在 App.testData 上
     * ============================================================ */

    window.__testPageReady = function () {
        testData = App.testData || null;

        // 确保开场说明文案处于默认状态（未选择题数时展示通用文案）
        setIntroDesc(null);

        // 预留文案高度，防止切换时按钮上下抖动
        reserveIntroDescHeight();

        // 视口宽度变化会改变换行位置，重新测量预留高度
        let resizeTimer = 0;
        window.addEventListener("resize", function () {
            clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(reserveIntroDescHeight, 150);
        });

        // 「开始测试」：隐藏初始按钮组，显示题数模式按钮
        if (startBtn) {
            startBtn.addEventListener("click", function () {
                if (startActionsEl) startActionsEl.hidden = true;
                if (modesEl) modesEl.hidden = false;
            });
        }
        if (introHistoryBtn) introHistoryBtn.addEventListener("click", function () { openHistory("intro"); });

        // 题数模式「返回」：收起模式选择，回到开场初始按钮组
        if (modesBackBtn) {
            modesBackBtn.addEventListener("click", function () {
                if (modesEl) modesEl.hidden = true;
                if (startActionsEl) startActionsEl.hidden = false;
                applyIntroDesc(null);
            });
        }

        // 题数模式按钮：悬停 / 聚焦切换说明文案，点击后按对应题数开始
        Array.prototype.forEach.call(modeButtons, function (btn) {
            const count = parseInt(btn.getAttribute("data-count"), 10);

            btn.addEventListener("click", function () {
                applyIntroDesc(count);
                startTest(count);
            });
            // 悬停与移出都走延迟，鼠标快速划过多按钮时只在最后一处生效
            btn.addEventListener("mouseenter", function () { scheduleIntroDesc(count, INTRO_DESC_DELAY); });
            btn.addEventListener("mouseleave", function () { scheduleIntroDesc(null, INTRO_DESC_DELAY); });
            btn.addEventListener("focus", function () { scheduleIntroDesc(count, INTRO_DESC_DELAY); });
            btn.addEventListener("blur", function () { scheduleIntroDesc(null, INTRO_DESC_DELAY); });
        });

        if (prevBtn) prevBtn.addEventListener("click", goPrev);
        if (nextBtn) nextBtn.addEventListener("click", goNext);
        // 「回到主页」：复位开场初始状态并返回开场卡片
        if (restartBtn) restartBtn.addEventListener("click", function () {
            if (startActionsEl) startActionsEl.hidden = false;
            if (modesEl) modesEl.hidden = true;
            showScreen("intro");
            // 回到开场后重新测量文案高度，保证按钮位置稳定
            reserveIntroDescHeight();
        });
        if (resultHistoryBtn) resultHistoryBtn.addEventListener("click", function () { openHistory("result"); });
        if (historyClearBtn) historyClearBtn.addEventListener("click", clearHistory);
        if (historyBackBtn) historyBackBtn.addEventListener("click", backFromHistory);

        // 折叠面板：事件委托到 analysis 容器，点击开关切换展开 / 收起
        if (analysisEl) {
            analysisEl.addEventListener("click", function (e) {
                const toggle = e.target.closest(".test-analysis-toggle");
                if (!toggle) return;
                toggleAccordion(toggle.closest(".test-analysis-item"));
            });
        }
    };
})();