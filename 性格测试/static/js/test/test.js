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
    // 未完成进度：与历史记录分开保存，用于「继续上次进度」
    const PROGRESS_KEY = "persona-test-progress";

    // 选项序号
    const KEYS = ["A", "B", "C", "D", "E", "F"];

    // 开场默认文案：未选择题数模式时展示，从当前测试类型的 intro 中读取
    function defaultIntroDesc() {
        const t = activeTest();
        return (t && t.intro && t.intro.desc) || "随机抽取情景题，安全私密。";
    }

    // 开场说明文案：随题数模式（20 / 40 / 60）动态切换，同样来自当前测试类型的 intro
    function introDescForCount(count) {
        const t = activeTest();
        if (t && t.intro && t.intro.descs && t.intro.descs[count]) {
            return t.intro.descs[count];
        }
        return defaultIntroDesc();
    }

    // DOM 引用
    const intro = document.getElementById("testIntro");
    const quiz = document.getElementById("testQuiz");
    const result = document.getElementById("testResult");
    const history = document.getElementById("testHistory");

    const startBtn = document.getElementById("testStart");
    const introHistoryBtn = document.getElementById("testIntroHistory");
    const introKickerEl = document.getElementById("testIntroKicker");
    const introTitleEl = document.getElementById("testIntroTitle");
    const introDescEl = document.getElementById("testIntroDesc");
    const introDescSubEl = document.getElementById("testIntroDescSub");
    const typeSwitchEl = document.getElementById("testTypeSwitch");
    const typeSliderEl = typeSwitchEl ? typeSwitchEl.querySelector(".test-type-slider") : null;
    const introMainEl = intro ? intro.querySelector(".test-intro-main") : null;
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
    const exitBtn = document.getElementById("testExit");
    const resumeBtn = document.getElementById("testResume");

    const resultPersona = document.getElementById("testResultPersona");
    const resultTagline = document.getElementById("testResultTagline");
    const resultValue = document.getElementById("testResultValue");
    const resultDuration = document.getElementById("testResultDuration");
    const resultDesc = document.getElementById("testResultDesc");
    const qualityWarningEl = document.getElementById("testQualityWarning");
    const analysisEl = document.getElementById("testAnalysis");
    const radarEl = document.getElementById("testResultRadar");
    const restartBtn = document.getElementById("testRestart");
    const resultHistoryBtn = document.getElementById("testResultHistory");

    const historyListEl = document.getElementById("testHistoryList");
    const historyClearBtn = document.getElementById("testHistoryClear");
    const historyBackBtn = document.getElementById("testHistoryBack");

    // 运行状态
    let testData = null;
    let activeType = "persona";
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

    // 指定测试类型对应的数据：persona → persona，mbti → mbti
    function testDataFor(type) {
        if (!testData) return null;
        if (type === "mbti") return testData.mbti || null;
        return testData.persona || null;
    }

    // 当前测试类型对应的数据（persona / mbti）
    function activeTest() {
        return testDataFor(activeType);
    }

    function findDimension(id) {
        const t = activeTest();
        const dims = t && t.dimensions ? t.dimensions : [];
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

    // 计分维度：情感人设用 12 个维度，MBTI 用四个轴的两极（8 个字母）
    function scoreDimensionIds() {
        const t = activeTest();
        if (!t) return [];
        if (activeType === "mbti") {
            const ids = [];
            (t.axes || []).forEach(function (a) {
                (a.poles || []).forEach(function (p) { ids.push(p.id); });
            });
            return ids;
        }
        return (t.dimensions || []).map(function (d) { return d.id; });
    }

    // 分层随机抽题：按维度轮转，保证每个维度都至少有一道能为之计分的题，剩余名额随机补齐
    function pickRandomQuestions(pool, count) {
        const questions = (pool || []).slice();
        if (!questions.length) return [];

        const total = Math.min(count, questions.length);
        const dims = scoreDimensionIds();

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

    // MBTI 抽题：按轴轮转、正反题交替，保证各轴与正反题比例大致均衡，
    // 避免随机抽题导致某个轴全抽到正向题、结果被默认同意偏差带偏
    function pickMbtiQuestions(pool, count) {
        const questions = (pool || []).slice();
        if (!questions.length) return [];

        const total = Math.min(count, questions.length);
        const t = activeTest();
        const axisIds = (t && t.axes ? t.axes : []).map(function (a) { return a.id; });

        const forward = {};
        const reverse = {};
        axisIds.forEach(function (id) { forward[id] = []; reverse[id] = []; });

        questions.forEach(function (q) {
            if (q.axis in forward) {
                (q.reverse ? reverse : forward)[q.axis].push(q);
            }
        });
        axisIds.forEach(function (id) {
            forward[id] = shuffle(forward[id]);
            reverse[id] = shuffle(reverse[id]);
        });

        const selected = [];
        const used = {};

        function take(bucket) {
            while (bucket.length && used[bucket[0].id]) bucket.shift();
            if (!bucket.length) return false;
            const q = bucket.shift();
            used[q.id] = true;
            selected.push(q);
            return true;
        }

        // 每轮每个轴各取一题，正反交替起头，尽量保持正反题 1:1
        let round = 0;
        while (selected.length < total) {
            let progressed = false;
            const forwardFirst = round % 2 === 0;
            for (let i = 0; i < axisIds.length && selected.length < total; i++) {
                const id = axisIds[i];
                const a = forwardFirst ? forward[id] : reverse[id];
                const b = forwardFirst ? reverse[id] : forward[id];
                if (take(a)) progressed = true;
                if (selected.length < total && take(b)) progressed = true;
            }
            round += 1;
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
        const t = activeTest();
        const pool = t && t.questions ? t.questions : [];
        if (count) currentCount = count;
        currentQuestions = activeType === "mbti"
            ? pickMbtiQuestions(pool, currentCount)
            : pickRandomQuestions(pool, currentCount);
        answers = {};
        current = 0;
        startedAt = Date.now();
        showScreen("quiz");
        renderQuestion();
    }

    // 读取上次未完成的答题进度，校验结构完整后返回，否则返回 null
    function loadProgress() {
        try {
            const raw = window.localStorage.getItem(PROGRESS_KEY);
            if (!raw) return null;
            const p = JSON.parse(raw);
            if (!p || !p.testType || !Array.isArray(p.currentQuestions) || !p.currentQuestions.length) {
                return null;
            }
            return p;
        } catch (e) {
            return null;
        }
    }

    // 保存当前答题进度：题目集、已答选项、当前题号与题数一起落盘
    function saveProgress() {
        try {
            window.localStorage.setItem(PROGRESS_KEY, JSON.stringify({
                testType: activeType,
                currentQuestions: currentQuestions,
                answers: answers,
                current: current,
                currentCount: currentCount
            }));
        } catch (e) {
            // 存储失败不影响答题流程
        }
    }

    // 清除未完成进度：交卷或重新开始时调用
    function clearProgress() {
        try {
            window.localStorage.removeItem(PROGRESS_KEY);
        } catch (e) {
            // 忽略
        }
    }

    // 同步「继续上次进度」按钮：仅在存在未完成进度、且进度类型与当前展示的测试类型一致时显示
    function updateResumeButton() {
        if (!resumeBtn) return;
        const p = loadProgress();
        if (!p || p.testType !== activeType) {
            resumeBtn.hidden = true;
            return;
        }
        resumeBtn.textContent = "继续上次进度（" + (p.testType === "mbti" ? "MBTI" : "情感人设") + "）";
        resumeBtn.hidden = false;
    }

    // 返回开场：复位开场初始状态，并刷新「继续上次进度」入口
    function backToIntro() {
        if (startActionsEl) startActionsEl.hidden = false;
        if (modesEl) modesEl.hidden = true;
        applyIntroDesc(null);
        showScreen("intro");
        // 回到开场后重新测量文案高度，保证按钮位置稳定
        reserveIntroDescHeight();
        // 同步滑动指示块：从隐藏阶段返回时，尺寸需要重新测量
        syncTypeSlider();
        updateResumeButton();
    }

    // 开场说明文案：悬停 / 聚焦题数模式时切到对应文案，无题数时回到默认文案
    function setIntroDesc(count) {
        if (!introDescEl) return;
        introDescEl.textContent = introDescForCount(count);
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

        const t = activeTest();
        const texts = [defaultIntroDesc()];
        const descs = (t && t.intro && t.intro.descs) || {};
        Object.keys(descs).forEach(function (key) { texts.push(descs[key]); });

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

    // 测试类型切换时的雷达图维度名称：情感人设取 12 维，MBTI 取 4 轴
    function radarNamesForActive() {
        const t = activeTest();
        if (!t) return [];
        if (activeType === "mbti") {
            return (t.axes || []).map(function (a) { return a.name; });
        }
        return (t.dimensions || []).map(function (d) { return d.name; });
    }

    // 重建开场雷达图（交给 page-test.js 的注册方法）
    function rebuildIntroRadar() {
        if (App.buildIntroRadar) App.buildIntroRadar(radarNamesForActive());
    }

    // 同步顶部胶囊切换按钮的选中态
    function syncTypeSwitchUI() {
        if (!typeSwitchEl) return;
        Array.prototype.forEach.call(typeSwitchEl.querySelectorAll(".test-type-btn"), function (btn) {
            const isActive = btn.getAttribute("data-type") === activeType;
            btn.classList.toggle("is-active", isActive);
            btn.setAttribute("aria-selected", isActive ? "true" : "false");
        });
    }

    // 同步滑动指示块：平移到当前选中按钮并伸缩到其实际宽度，形成平滑滑动
    function syncTypeSlider() {
        if (!typeSwitchEl || !typeSliderEl) return;
        // 开场卡片隐藏时（答题 / 结果 / 历史阶段）测不到尺寸，跳过，避免把指示块缩成 0
        if (intro && intro.hidden) return;
        const active = typeSwitchEl.querySelector(".test-type-btn.is-active");
        if (!active) return;
        typeSliderEl.style.width = active.offsetWidth + "px";
        typeSliderEl.style.transform = "translate(" + active.offsetLeft + "px, " + active.offsetTop + "px)";
    }

    // 文案过渡：移除后强制重排再重新挂上动画类，保证每次切换都能重新触发
    function animateIntroText() {
        if (!introMainEl) return;
        introMainEl.classList.remove("is-switching");
        void introMainEl.offsetWidth;
        introMainEl.classList.add("is-switching");
    }

    // 应用当前测试类型的标签 / 标题 / 引言 / 开场文案
    function applyActiveTestMeta() {
        const t = activeTest();
        if (!t) return;

        if (introKickerEl) introKickerEl.textContent = t.label || "";
        if (introTitleEl) introTitleEl.textContent = (t.intro && t.intro.title) || "";
        if (introDescSubEl) introDescSubEl.textContent = (t.intro && t.intro.descSub) || "";
        setIntroDesc(null);

        const pageLabel = document.getElementById("pageLabel");
        const pageTitle = document.getElementById("pageTitle");
        const pageLead = document.getElementById("pageLead");
        if (pageLabel) pageLabel.textContent = t.label || "";
        if (pageTitle) pageTitle.textContent = t.title || "";
        if (pageLead) pageLead.textContent = t.lead || "";
    }

    // 切换测试类型：更新文案、雷达图维度与选中态，并触发滑动指示块与文案过渡
    function switchType(type) {
        if (!testDataFor(type)) return;
        if (activeType === type) return;
        activeType = type;
        applyIntroDesc(null);
        applyActiveTestMeta();
        reserveIntroDescHeight();
        rebuildIntroRadar();
        syncTypeSwitchUI();
        syncTypeSlider();
        animateIntroText();
        // 「继续上次进度」只在进度类型与当前类型一致时显示，切换后需重新判断
        updateResumeButton();
    }

    function currentQuestion() {
        return currentQuestions[current] || null;
    }

    // 题目选项：情感人设每题自带 options；MBTI 新版 5 点量表共用全局 scale
    function optionsForQuestion(q) {
        if (q && q.options && q.options.length) return q.options;
        if (activeType === "mbti") {
            const t = activeTest();
            if (t && t.scale && t.scale.length) return t.scale;
        }
        return [];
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
        optionsForQuestion(q).forEach(function (opt, index) {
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
        // 每次切题都落盘进度，用户中途退出后可从开场「继续上次进度」恢复
        saveProgress();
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
        // 选中即保存，保证「继续上次进度」能恢复最后的选择
        saveProgress();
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
        const t = activeTest();
        const dims = t && t.dimensions ? t.dimensions : [];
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
        const t = activeTest();
        const dims = t && t.dimensions ? t.dimensions : [];
        return dims
            .map(function (d) {
                return { id: d.id, name: d.name, value: map[d.id] || 0 };
            })
            .sort(function (a, b) {
                if (b.value !== a.value) return b.value - a.value;
                return (totals[b.id] || 0) - (totals[a.id] || 0);
            });
    }

    // 作答质量检测：过快、全选同一项、规律作答、过度使用中立选项都会被标记，
    // 仅提示结果可能无效，不阻断交卷
    function assessAnswerQuality(duration) {
        const flags = [];
        const answered = currentQuestions.filter(function (q) { return answers[q.id] != null; });
        const count = answered.length;
        if (!count) return { valid: true, reasons: [] };

        // 1) 过快：平均每题不足 1.5 秒
        if (duration / count < 1500) flags.push("答题过快");

        // 2) 全选同一选项
        const first = answers[answered[0].id];
        const allSame = answered.every(function (q) { return answers[q.id] === first; });
        if (allSame && count >= 5) flags.push("连续选择同一选项");

        // 3) 规律作答：检测长度为 2 或 3 的周期重复
        function isPeriodic(seq, period) {
            for (let i = period; i < seq.length; i++) {
                if (seq[i] !== seq[i % period]) return false;
            }
            return true;
        }
        const seq = answered.map(function (q) { return answers[q.id]; });
        if (seq.length >= 6 && (isPeriodic(seq, 2) || isPeriodic(seq, 3))) {
            flags.push("作答呈现明显规律");
        }

        // 4) 过度使用中立选项（仅 MBTI 5 点量表）
        if (activeType === "mbti") {
            const scale = (activeTest() && activeTest().scale) || [];
            let neutralIdx = -1;
            scale.forEach(function (opt, i) { if (opt.value === 0) neutralIdx = i; });
            if (neutralIdx >= 0) {
                let neutralCount = 0;
                answered.forEach(function (q) { if (answers[q.id] === neutralIdx) neutralCount += 1; });
                if (neutralCount / count > 0.5) flags.push("选择「不确定」过多");
            }
        }

        return { valid: flags.length === 0, reasons: flags };
    }

    // 组装作答质量提示文案，供结果页与历史记录复用
    function qualityWarningText(flags) {
        if (!flags || !flags.length) return "";
        return "提示：检测到" + flags.join("、") + "，结果可能不准确，建议认真作答后重新测试。";
    }

    function finishTest() {
        const questionIds = currentQuestions.map(function (q) {
            return q.id;
        });
        const questionCount = currentQuestions.length;
        const duration = Date.now() - startedAt;

        // 作答质量检测：异常作答给出结果有效性提示，但不阻止交卷
        const quality = assessAnswerQuality(duration);
        const warningText = qualityWarningText(quality.reasons);
        if (qualityWarningEl) {
            qualityWarningEl.textContent = warningText;
            qualityWarningEl.hidden = !warningText;
        }

        if (activeType === "mbti") {
            const mbti = buildMbtiResult(computeMbtiTotals());
            renderMbtiResult(mbti, duration);
            saveMbtiHistory(mbti, questionIds, questionCount, duration, quality.reasons);
        } else {
            const stats = computeTotals();
            const map = normalizeToPercent(stats.totals, stats.maxPossible);
            const sorted = buildSortedScores(map, stats.totals);
            const top = sorted[0];
            renderPersonaResult(top, sorted, map, duration);
            savePersonaHistory(top, map, stats.totals, questionIds, questionCount, duration, quality.reasons);
        }
        // 交卷完成，清除未完成进度，「继续上次进度」随之隐藏
        clearProgress();
        showScreen("result");
    }

    // MBTI 5 点量表：取某题所选选项的加权值（-2/-1/0/1/2），兼容旧题自带 scores 的格式
    function mbtiScaleValue(q, idx) {
        if (q && q.options && q.options[idx] && q.options[idx].scores) {
            const scores = q.options[idx].scores;
            const keys = Object.keys(scores);
            return keys.length ? scores[keys[0]] : 0;
        }
        const t = activeTest();
        const scale = (t && t.scale) || [];
        const opt = scale[idx];
        return (opt && typeof opt.value === "number") ? opt.value : 0;
    }

    // 软压缩映射：强度落在 [-1, 1]，中段近似线性，两端用 tanh 收敛到 ±35%，
    // 最终百分比平滑落在 [15%, 85%]，任何极端选择都不会出现 0% / 100%
    function softPercent(strength) {
        const s = Math.max(-1, Math.min(1, strength));
        const compressed = Math.tanh(s * 1.6) / Math.tanh(1.6);
        return Math.round(50 + compressed * 35);
    }

    // 偏好强度文字描述：用中文定性描述替代生硬的极端百分比
    function strengthLabel(pole, percent) {
        if (percent >= 78) return "明显的 " + pole.name + " 偏好";
        if (percent >= 65) return "偏向 " + pole.name;
        if (percent >= 55) return "略偏 " + pole.name;
        return "较为平衡";
    }

    // MBTI 计分：按轴累加有符号权重，反向题自动翻号，中立选项两端都不加分
    function computeMbtiTotals() {
        const t = activeTest();
        const totals = {};
        const poleMeta = {};
        (t && t.axes ? t.axes : []).forEach(function (ax) {
            (ax.poles || []).forEach(function (p, i) {
                totals[p.id] = 0;
                poleMeta[p.id] = { axis: ax.id, opposite: ax.poles[1 - i].id };
            });
        });

        currentQuestions.forEach(function (q) {
            const idx = answers[q.id];
            if (idx == null) return;

            // 新版：题目带 axis / pole / reverse，选项值来自全局 5 点量表
            if (q.axis && q.pole && poleMeta[q.pole]) {
                const v = mbtiScaleValue(q, idx);
                if (!v) return;
                const meta = poleMeta[q.pole];
                const agreePole = q.reverse ? meta.opposite : q.pole;
                const disagreePole = q.reverse ? q.pole : meta.opposite;
                if (v > 0) totals[agreePole] += v;
                else totals[disagreePole] += (-v);
                return;
            }

            // 兼容旧题：选项直接带 scores，只给一个字母加分
            const opt = q.options && q.options[idx];
            if (!opt || !opt.scores) return;
            Object.keys(opt.scores).forEach(function (poleId) {
                if (poleId in totals) totals[poleId] += opt.scores[poleId];
            });
        });

        return totals;
    }

    // MBTI 结果：逐轴比较两极得分 → 软压缩归一化 → 组合成 16 型代码，
    // 并生成雷达图 / 占比条数据，附带偏好强度描述
    function buildMbtiResult(totals) {
        const t = activeTest();
        const axes = (t && t.axes) || [];

        const poleTotals = {};
        axes.forEach(function (ax) {
            (ax.poles || []).forEach(function (p) {
                poleTotals[p.id] = totals && totals[p.id] ? totals[p.id] : 0;
            });
        });

        // 每个轴的实际已答题数，用于计算最大可得分（每题最多 2 分）
        const axisAnswered = {};
        axes.forEach(function (ax) { axisAnswered[ax.id] = 0; });
        currentQuestions.forEach(function (q) {
            if (q && q.axis && q.axis in axisAnswered && answers[q.id] != null) {
                axisAnswered[q.axis] += 1;
            }
        });

        const axisData = axes.map(function (ax) {
            const p1 = ax.poles[0];
            const p2 = ax.poles[1];
            const v1 = poleTotals[p1.id] || 0;
            const v2 = poleTotals[p2.id] || 0;
            const maxPossible = Math.max(2, axisAnswered[ax.id] * 2);
            const strength = (v1 - v2) / maxPossible;
            const p1pct = softPercent(strength);
            const p2pct = 100 - p1pct;
            const win = v1 >= v2;
            const winner = win ? p1 : p2;
            const winPercent = win ? p1pct : p2pct;
            return {
                axis: ax,
                poles: [
                    { id: p1.id, name: p1.name, total: v1, percent: p1pct, win: win },
                    { id: p2.id, name: p2.name, total: v2, percent: p2pct, win: !win }
                ],
                winner: winner,
                winPercent: winPercent,
                strengthText: strengthLabel(winner, winPercent)
            };
        });

        const code = axisData.map(function (a) {
            return a.winner.id;
        }).join("");

        // 雷达图按 4 个轴展示，数值取获胜一侧的偏好强度（50-85，已软压缩）
        const axisMap = {};
        axisData.forEach(function (a) {
            axisMap[a.axis.id] = a.winPercent;
        });

        const radarDims = axes.map(function (ax, i) {
            return { id: ax.id, name: ax.name, winnerId: axisData[i].winner.id };
        });

        const personalities = (t && t.personalities) || {};
        const personality = personalities[code] || null;

        return {
            code: code,
            personality: personality,
            axisData: axisData,
            axisMap: axisMap,
            radarDims: radarDims,
            poleTotals: poleTotals
        };
    }

    function renderPersonaResult(top, sorted, map, durationMs) {
        const dim = findDimension(top.id);

        resultPersona.textContent = dim ? dim.name : top.name;
        resultTagline.textContent = dim ? dim.tagline : "";
        if (resultValue) {
            resultValue.textContent = top.value + "%";
            resultValue.style.display = "";
        }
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

    function renderMbtiResult(mbti, durationMs) {
        const p = mbti.personality;

        resultPersona.textContent = mbti.code;
        resultTagline.textContent = p ? (p.name + " · " + p.tagline) : "";
        if (resultValue) {
            resultValue.textContent = "";
            resultValue.style.display = "none";
        }
        if (resultDuration) {
            if (typeof durationMs === "number") {
                resultDuration.textContent = formatDuration(durationMs);
            } else if (durationMs === null) {
                resultDuration.textContent = "";
            } else {
                resultDuration.textContent = formatDuration(Date.now() - startedAt);
            }
        }
        resultDesc.textContent = p ? p.desc : "";

        renderMbtiAnalysis(mbti.axisData);
        renderResultRadar(mbti.axisMap, mbti.radarDims);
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
    // dims 可选，MBTI 传入 4 个轴；缺省时回退到当前测试类型的维度列表
    function renderResultRadar(map, dims) {
        const svg = radarEl ? radarEl.querySelector(".radar") : null;
        if (!svg) return;

        const t = activeTest();
        const list = (dims && dims.length) ? dims : ((t && t.dimensions) || []);
        if (!list.length) return;

        const NS = "http://www.w3.org/2000/svg";
        const CX = 120;
        const CY = 120;
        const R_INNER = 26;
        const R_MID = 52;
        const R_OUTER = 78;
        const R_LABEL = 100;
        const step = list.length > 1 ? 360 / list.length : 360;

        function point(radius, index) {
            const rad = (-90 + index * step) * Math.PI / 180;
            return {
                x: CX + radius * Math.cos(rad),
                y: CY + radius * Math.sin(rad)
            };
        }

        function polygonPoints(radius) {
            const pts = [];
            for (let i = 0; i < list.length; i++) {
                const p = point(radius, i);
                pts.push(p.x.toFixed(2) + "," + p.y.toFixed(2));
            }
            return pts.join(" ");
        }

        svg.innerHTML = "";
        svg.setAttribute("aria-label", list.length + " 维占比雷达图");

        // 网格骨架：3 层同心多边形 + 与维度数相同的辐射线（与开场雷达图一致）
        const rings = document.createElementNS(NS, "g");
        rings.setAttribute("class", "radar-rings");

        [R_INNER, R_MID, R_OUTER].forEach(function (radius) {
            const poly = document.createElementNS(NS, "polygon");
            poly.setAttribute("points", polygonPoints(radius));
            poly.setAttribute("class", "radar-grid");
            rings.appendChild(poly);
        });

        for (let i = 0; i < list.length; i++) {
            const p = point(R_OUTER, i);
            const line = document.createElementNS(NS, "line");
            line.setAttribute("x1", CX);
            line.setAttribute("y1", CY);
            line.setAttribute("x2", p.x.toFixed(2));
            line.setAttribute("y2", p.y.toFixed(2));
            line.setAttribute("class", "radar-axis");
            rings.appendChild(line);
        }

        // 数据多边形：MBTI 用双极偏好强度映射半径并做幂柔化，永不铺满外圈；
        // 情感人设按本次最高占比归一化后铺满外圈，形状与开场雷达图一致
        const isMbti = activeType === "mbti";
        const values = list.map(function (d) {
            return (map && map[d.id]) || 0;
        });

        const ratios = [];
        if (isMbti) {
            values.forEach(function (value) {
                // value 为获胜一侧偏好强度（50-85），50 平衡、85 最强；
                // 幂柔化消除尖角，半径始终落在 0.22~0.78，不会触碰到最外圈
                const strength = Math.max(0, Math.min(1, (value - 50) / 35));
                ratios.push(0.22 + 0.56 * Math.pow(strength, 0.9));
            });
        } else {
            const maxValue = Math.max.apply(null, values.concat([1]));
            const MIN_RATIO = 0.2;
            values.forEach(function (value) {
                ratios.push(MIN_RATIO + (1 - MIN_RATIO) * (value / maxValue));
            });
        }

        const dataPoints = [];
        for (let i = 0; i < list.length; i++) {
            const p = point(R_OUTER * ratios[i], i);
            dataPoints.push(p.x.toFixed(2) + "," + p.y.toFixed(2));
        }

        const dataPoly = document.createElementNS(NS, "polygon");
        dataPoly.setAttribute("points", dataPoints.join(" "));
        dataPoly.setAttribute("class", "radar-data");
        rings.appendChild(dataPoly);

        // 顶点圆点：落在数据多边形各顶点上，与开场雷达图的顶点光点一致
        for (let i = 0; i < list.length; i++) {
            const p = point(R_OUTER * ratios[i], i);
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

        list.forEach(function (d, i) {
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
            valueText.textContent = isMbti && d.winnerId ? (d.winnerId + " · " + value + "%") : (value + "%");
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

    // MBTI 维度占比条：四个轴共 8 个字母，获胜一侧点亮强调色
    function renderMbtiAnalysis(axisData) {
        if (!analysisEl) return;

        analysisEl.innerHTML = "";

        const bars = create("div", "test-bars");

        axisData.forEach(function (a) {
            a.poles.forEach(function (pole) {
                const row = create("div", "test-bar");
                if (pole.win) row.classList.add("is-top");

                const name = create("span", "test-bar-name", pole.name + " " + pole.id);
                const track = create("div", "test-bar-track");
                const fill = create("div", "test-bar-fill");
                track.appendChild(fill);
                const value = create("span", "test-bar-value", pole.percent + "%");

                row.appendChild(name);
                row.appendChild(track);
                row.appendChild(value);
                bars.appendChild(row);
            });
        });

        analysisEl.appendChild(bars);

        // 触发进度条从 0 到目标宽度的平滑过渡
        window.requestAnimationFrame(function () {
            const fills = bars.querySelectorAll(".test-bar-fill");
            axisData.forEach(function (a, i) {
                a.poles.forEach(function (pole, j) {
                    const fill = fills[i * 2 + j];
                    if (fill) fill.style.width = pole.percent + "%";
                });
            });
        });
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

    function pushHistoryEntry(entry) {
        let list = loadHistory();
        list.unshift(entry);
        if (list.length > MAX_HISTORY) list = list.slice(0, MAX_HISTORY);

        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
        } catch (e) {
            // 隐私模式等场景下写入失败，静默忽略，不影响本次结果展示
        }
    }

    function savePersonaHistory(top, map, totals, questionIds, questionCount, duration, qualityFlags) {
        const dim = findDimension(top.id);

        pushHistoryEntry({
            id: Date.now(),
            time: Date.now(),
            testType: "persona",
            persona: dim ? dim.name : top.name,
            scores: map,
            totals: totals || {},
            duration: typeof duration === "number" ? duration : 0,
            questionIds: questionIds || [],
            questionCount: questionCount || 0,
            qualityFlags: qualityFlags || [],
            version: 5
        });
    }

    function saveMbtiHistory(mbti, questionIds, questionCount, duration, qualityFlags) {
        pushHistoryEntry({
            id: Date.now(),
            time: Date.now(),
            testType: "mbti",
            code: mbti.code,
            name: mbti.personality ? mbti.personality.name : "",
            scores: mbti.poleTotals || {},
            // 保存已算好的轴数据，历史回看时无需依赖本次抽题即可还原占比与强度
            axisData: mbti.axisData || null,
            duration: typeof duration === "number" ? duration : 0,
            questionIds: questionIds || [],
            questionCount: questionCount || 0,
            qualityFlags: qualityFlags || [],
            version: 5
        });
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
            const type = create("span", "test-history-type", entry.testType === "mbti" ? "MBTI" : "情感人设");

            const personaText = entry.testType === "mbti"
                ? ((entry.code || "????") + " · " + (entry.name || "未知"))
                : (entry.persona || "未知");
            const persona = create("span", "test-history-persona", personaText);

            const time = create("span", "test-history-time", formatTime(entry.time));

            left.appendChild(type);
            left.appendChild(persona);
            // 累计时长：旧记录未存用时则省略，避免显示“用时 0 秒”
            if (typeof entry.duration === "number") {
                left.appendChild(create("span", "test-history-duration", formatDuration(entry.duration)));
            }
            li.appendChild(left);
            li.appendChild(time);

            // 作答质量提示标记：异常作答的历史记录在列表末尾显示警示角标
            const flags = entry.qualityFlags || [];
            if (flags.length) {
                const flag = create("span", "test-history-flag", "⚠");
                flag.title = qualityWarningText(flags);
                li.appendChild(flag);
            }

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

    // 从已存储的轴数据重建结果对象：新记录无需依赖本次抽题即可还原
    function rebuildMbtiResultFromAxisData(axisData, code, poleTotals) {
        const t = activeTest();
        const axes = (t && t.axes) || [];
        const personalities = (t && t.personalities) || {};

        // 以轴 id 索引已存数据，缺失时回退到按原始分推断的稳定结果
        const storedByAxis = {};
        axisData.forEach(function (a) { storedByAxis[a.axis.id] = a; });

        // 重建与 buildMbtiResult 完全一致的完整轴结构（含 poles / strengthText），
        // 否则 renderMbtiAnalysis 依赖的 a.poles 会缺失并抛错
        const rebuilt = axes.map(function (ax) {
            const p1 = ax.poles[0];
            const p2 = ax.poles[1];
            const v1 = (poleTotals && poleTotals[p1.id]) || 0;
            const v2 = (poleTotals && poleTotals[p2.id]) || 0;
            const stored = storedByAxis[ax.id];

            const winnerId = stored && stored.winner ? stored.winner.id : (v1 >= v2 ? p1.id : p2.id);
            const winner = winnerId === p1.id ? p1 : p2;
            const winPercent = stored && typeof stored.winPercent === "number"
                ? stored.winPercent
                : (v1 + v2 > 0 ? Math.round((Math.max(v1, v2) / (v1 + v2)) * 100) : 50);

            const p1pct = winnerId === p1.id ? winPercent : 100 - winPercent;
            const p2pct = 100 - p1pct;
            return {
                axis: ax,
                poles: [
                    { id: p1.id, name: p1.name, total: v1, percent: p1pct, win: winnerId === p1.id },
                    { id: p2.id, name: p2.name, total: v2, percent: p2pct, win: winnerId === p2.id }
                ],
                winner: winner,
                winPercent: winPercent,
                strengthText: strengthLabel(winner, winPercent)
            };
        });

        const axisMap = {};
        rebuilt.forEach(function (a) { axisMap[a.axis.id] = a.winPercent; });
        const radarDims = rebuilt.map(function (a) {
            return { id: a.axis.id, name: a.axis.name, winnerId: a.winner.id };
        });

        return {
            code: code,
            personality: personalities[code] || null,
            axisData: rebuilt,
            axisMap: axisMap,
            radarDims: radarDims,
            poleTotals: poleTotals || {}
        };
    }

    // 旧记录兼容：仅存原始分，用旧的比例算法还原（极值 50%—100%），结构对齐新版
    function buildMbtiResultLegacy(totals) {
        const t = activeTest();
        const axes = (t && t.axes) || [];
        const poleTotals = {};
        axes.forEach(function (ax) {
            ax.poles.forEach(function (p) { poleTotals[p.id] = (totals && totals[p.id]) || 0; });
        });

        const axisData = axes.map(function (ax) {
            const p1 = ax.poles[0];
            const p2 = ax.poles[1];
            const v1 = poleTotals[p1.id] || 0;
            const v2 = poleTotals[p2.id] || 0;
            const sum = v1 + v2;
            const p1pct = sum > 0 ? Math.round((v1 / sum) * 100) : 50;
            const p2pct = 100 - p1pct;
            const win = v1 >= v2;
            const winner = win ? p1 : p2;
            const winPercent = win ? p1pct : p2pct;
            return {
                axis: ax,
                poles: [
                    { id: p1.id, name: p1.name, total: v1, percent: p1pct, win: win },
                    { id: p2.id, name: p2.name, total: v2, percent: p2pct, win: !win }
                ],
                winner: winner,
                winPercent: winPercent,
                strengthText: strengthLabel(winner, winPercent)
            };
        });

        const code = axisData.map(function (a) { return a.winner.id; }).join("");
        const axisMap = {};
        axisData.forEach(function (a) { axisMap[a.axis.id] = a.winPercent; });
        const radarDims = axes.map(function (ax, i) {
            return { id: ax.id, name: ax.name, winnerId: axisData[i].winner.id };
        });
        const personalities = (t && t.personalities) || {};
        return {
            code: code,
            personality: personalities[code] || null,
            axisData: axisData,
            axisMap: axisMap,
            radarDims: radarDims,
            poleTotals: poleTotals
        };
    }

    // 历史详情：从 localStorage 记录重建结果，复用结果页渲染
    function openHistoryDetail(entry) {
        // 旧记录没有存用时，传 null 让结果页留空，不显示“用时 0 秒”
        const duration = entry && typeof entry.duration === "number" ? entry.duration : null;

        // 历史回看：有保存的作答质量提示则展示，否则隐藏可能残留的提示
        if (qualityWarningEl) {
            const text = qualityWarningText(entry && entry.qualityFlags);
            qualityWarningEl.textContent = text;
            qualityWarningEl.hidden = !text;
        }

        if (entry && entry.testType === "mbti") {
            if (activeType !== "mbti") switchType("mbti");
            let mbti;
            if (entry.axisData && entry.axisData.length) {
                mbti = rebuildMbtiResultFromAxisData(entry.axisData, entry.code, entry.scores);
            } else {
                mbti = buildMbtiResultLegacy(entry.scores || {});
            }
            renderMbtiResult(mbti, duration);
            showScreen("result");
            return;
        }

        if (activeType !== "persona") switchType("persona");

        const map = entry && entry.scores ? entry.scores : {};
        const totals = entry && entry.totals ? entry.totals : {};
        const sorted = buildSortedScores(map, totals);
        if (!sorted.length) return;

        const top = sorted[0];
        renderPersonaResult(top, sorted, map, duration);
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
        activeType = "persona";

        // 应用当前测试类型的标签 / 标题 / 引言等首屏文案
        applyActiveTestMeta();

        // 确保开场说明文案处于默认状态（未选择题数时展示通用文案）
        setIntroDesc(null);

        // 预留文案高度，防止切换时按钮上下抖动
        reserveIntroDescHeight();

        // 首屏就位滑动指示块：定位到默认选中的「情感人设」按钮
        syncTypeSlider();

        // 测试类型切换：切换文案、雷达图维度与计分逻辑
        if (typeSwitchEl) {
            typeSwitchEl.addEventListener("click", function (e) {
                const btn = e.target.closest(".test-type-btn");
                if (!btn) return;
                switchType(btn.getAttribute("data-type"));
            });
        }

        // 视口宽度变化会改变换行位置，重新测量预留高度并重排滑动指示块
        let resizeTimer = 0;
        window.addEventListener("resize", function () {
            clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(function () {
                reserveIntroDescHeight();
                syncTypeSlider();
            }, 150);
        });

        // 「开始测试」：隐藏初始按钮组，显示题数模式按钮
        if (startBtn) {
            startBtn.addEventListener("click", function () {
                if (startActionsEl) startActionsEl.hidden = true;
                if (modesEl) modesEl.hidden = false;
            });
        }
        // 「继续上次进度」：恢复未完成答题的题目集、已答选项与当前题号
        if (resumeBtn) {
            resumeBtn.addEventListener("click", function () {
                const p = loadProgress();
                if (!p) return;
                if (activeType !== p.testType) switchType(p.testType);
                currentQuestions = p.currentQuestions || [];
                answers = p.answers || {};
                currentCount = p.currentCount || currentQuestions.length;
                current = Math.max(0, Math.min(p.current || 0, currentQuestions.length - 1));
                // 时长只统计续答这一段的实际答题时间，不含中途离开的间隔
                startedAt = Date.now();
                showScreen("quiz");
                renderQuestion();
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
        // 答题中途退出：进度已持续落盘，直接返回开场，可稍后「继续上次进度」
        if (exitBtn) exitBtn.addEventListener("click", backToIntro);
        // 「回到主页」：复位开场初始状态并返回开场卡片
        if (restartBtn) restartBtn.addEventListener("click", backToIntro);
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

        // 进入页面时同步「继续上次进度」按钮的显隐
        updateResumeButton();
    };
})();