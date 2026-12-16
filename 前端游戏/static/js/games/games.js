/**
 * 游戏页交互
 * 搜索面板展开 / 收起、移动端抽屉菜单、游戏面板切换与按名称筛选
 * 游戏本体以 iframe 嵌入面板，打开时才真正加载，避免首屏就下载全部游戏
 */

(function () {
    "use strict";

    const searchButton = document.getElementById("searchButton");
    const searchPanel = document.getElementById("searchPanel");
    const searchInput = document.getElementById("searchInput");
    const menuButton = document.getElementById("menuButton");
    const gameGrid = document.getElementById("gameGrid");
    const gameEmpty = document.getElementById("gameEmpty");

    // 搜索面板展开 / 收起
    function openSearch() {
        if (!searchPanel || !searchButton) return;

        searchPanel.classList.add("active");
        searchButton.setAttribute("aria-expanded", "true");

        if (searchInput) searchInput.focus();
    }

    function closeSearch() {
        if (!searchPanel || !searchButton) return;

        searchPanel.classList.remove("active");
        searchButton.setAttribute("aria-expanded", "false");
    }

    function toggleSearch() {
        if (!searchPanel) return;

        if (searchPanel.classList.contains("active")) {
            closeSearch();
        } else {
            openSearch();
        }
    }

    if (searchButton) {
        searchButton.addEventListener("click", function (event) {
            event.stopPropagation();
            toggleSearch();
        });
    }

    // 点击搜索面板外部时收起，保持页面清爽
    document.addEventListener("click", function (event) {
        if (!searchPanel || !searchPanel.classList.contains("active")) return;
        if (searchPanel.contains(event.target)) return;
        if (searchButton && searchButton.contains(event.target)) return;

        closeSearch();
    });

    document.addEventListener("keydown", function (event) {
        if (event.key !== "Escape") return;

        if (searchPanel && searchPanel.classList.contains("active")) {
            closeSearch();
        }

        closeDrawer();
    });

    // 按名称筛选游戏卡片
    // 卡片按分类分组渲染，某个分类下全部不匹配时，标题一并隐藏
    function filterGames(keyword) {
        if (!gameGrid) return;

        const query = keyword.trim().toLowerCase();

        let visible = 0;

        gameGrid.querySelectorAll(".game-category").forEach(function (category) {
            let shown = 0;

            category.querySelectorAll(".game-card").forEach(function (card) {
                const name = card.querySelector(".game-name");
                const desc = card.querySelector(".game-desc");

                const haystack = [
                    name ? name.textContent : "",
                    desc ? desc.textContent : "",
                    card.getAttribute("data-game") || ""
                ].join(" ").toLowerCase();

                const matched = query === "" || haystack.indexOf(query) !== -1;

                card.style.display = matched ? "" : "none";
                if (matched) shown += 1;
            });

            category.hidden = shown === 0;
            visible += shown;
        });

        if (gameEmpty) {
            gameEmpty.classList.toggle("active", visible === 0);
        }
    }

    if (searchInput) {
        searchInput.addEventListener("input", function () {
            filterGames(searchInput.value);
        });
    }

    // 移动端抽屉：菜单按钮打开游戏列表
    let drawerBuilt = false;
    let overlay = null;
    let drawer = null;

    // 每次整体替换 .sidebar-nav，抽屉头部保持不动
    function renderSidebarMenu(categories) {
        if (!drawer) return;

        const old = drawer.querySelector(".sidebar-nav");
        if (old) old.remove();

        const list = categories || (window.GameApp && window.GameApp.gameCategories) || [];

        const nav = document.createElement("div");
        nav.className = "sidebar-nav";

        // 数据未到达时给出占位，避免抽屉里只剩一个空标题
        if (list.length === 0) {
            const hint = document.createElement("p");
            hint.className = "sidebar-nav-empty";
            hint.textContent = "暂无游戏";
            nav.appendChild(hint);
        }

        list.forEach(function (category) {
            nav.appendChild(renderSidebarCategory(category));
        });

        drawer.appendChild(nav);

        // 数据晚到时补一次选中态，面板已打开也能正确高亮
        syncSidebarActive(activeGameName);
    }

    // 单个分类：不可点击的标题 + 组内链接列表
    function renderSidebarCategory(category) {
        const group = document.createElement("section");
        group.className = "sidebar-category";
        group.setAttribute("data-category", category.id || "");

        const label = document.createElement("p");
        label.className = "sidebar-category-label";
        label.textContent = category.label || "";
        group.appendChild(label);

        const menu = document.createElement("div");
        menu.className = "sidebar-menu-list";

        const items = Array.isArray(category.items) ? category.items : [];

        items.forEach(function (item) {
            if (!item.id) return;

            const link = document.createElement("a");
            link.className = "sidebar-menu-link";
            link.href = "#game-" + item.id;
            link.textContent = item.title || "";

            // 用独立属性标记，避免与卡片入口的 [data-game-open] 重复绑定
            link.setAttribute("data-sidebar-game", item.id);

            // 未上线的游戏只在抽屉里保留名称，不做成可点击入口
            if (!item.ready) {
                link.classList.add("is-idle");
                link.addEventListener("click", function (event) {
                    event.preventDefault();
                });
                menu.appendChild(link);
                return;
            }

            link.addEventListener("click", function (event) {
                event.preventDefault();

                // 先收起抽屉，再切换到对应面板，避免遮罩盖住游戏
                closeDrawer();
                openGamePanel(item.id);
            });

            menu.appendChild(link);
        });

        group.appendChild(menu);

        return group;
    }

    // 选中态：抽屉条目与当前打开的游戏面板保持同步
    function syncSidebarActive(name) {
        if (!drawer) return;

        drawer.querySelectorAll(".sidebar-menu-link").forEach(function (link) {
            if (name && link.getAttribute("data-sidebar-game") === name) {
                link.setAttribute("aria-current", "page");
            } else {
                link.removeAttribute("aria-current");
            }
        });
    }

    function buildDrawer() {
        if (drawerBuilt) return;
        drawerBuilt = true;

        overlay = document.createElement("div");
        overlay.className = "mobile-nav-overlay";
        overlay.addEventListener("click", closeDrawer);

        drawer = document.createElement("div");
        drawer.className = "mobile-nav-drawer";

        const header = document.createElement("div");
        header.className = "mobile-nav-header";

        const title = document.createElement("span");
        title.className = "mobile-nav-title";
        title.textContent = "菜单";

        const closeButton = document.createElement("button");
        closeButton.className = "mobile-nav-close";
        closeButton.type = "button";
        closeButton.setAttribute("aria-label", "关闭菜单");
        closeButton.textContent = "X";
        closeButton.addEventListener("click", closeDrawer);

        header.appendChild(title);
        header.appendChild(closeButton);

        drawer.appendChild(header);

        document.body.appendChild(overlay);
        document.body.appendChild(drawer);
    }

    function openDrawer() {
        buildDrawer();

        // 每次打开都按最新数据重绘一次，游戏增删后无需额外处理
        renderSidebarMenu();

        if (overlay) overlay.classList.add("active");
        if (drawer) drawer.classList.add("active");
        if (menuButton) menuButton.setAttribute("aria-expanded", "true");

        document.documentElement.classList.add("is-nav-locked");
    }

    function closeDrawer() {
        if (overlay) overlay.classList.remove("active");
        if (drawer) drawer.classList.remove("active");
        if (menuButton) menuButton.setAttribute("aria-expanded", "false");

        document.documentElement.classList.remove("is-nav-locked");
    }

    if (menuButton) {
        menuButton.addEventListener("click", function (event) {
            event.stopPropagation();

            if (drawer && drawer.classList.contains("active")) {
                closeDrawer();
            } else {
                openDrawer();
            }
        });
    }

    // 页脚本地时间：每秒刷新一次，补零保证等宽对齐
    function startClock() {
        const footerTime = document.getElementById("footerTime");
        if (!footerTime) return;

        function pad(value) {
            return value < 10 ? "0" + value : String(value);
        }

        function tick() {
            const now = new Date();
            footerTime.textContent =
                pad(now.getHours()) + ":" + pad(now.getMinutes()) + ":" + pad(now.getSeconds());
        }

        tick();
        setInterval(tick, 1000);
    }

    startClock();

    /* ============================================================
     * 游戏面板切换
     * 列表与单个游戏在同一页面内互斥显示，避免额外跳转
     * ============================================================ */

    const gameListView = document.getElementById("gameListView");
    const gamePanelView = document.getElementById("gamePanelView");
    const pageHero = document.getElementById("pageHero");
    const gamePanels = document.querySelectorAll(".game-panel");

    let activeGameName = null;

    // 就绪兜底：子页面若因异常始终没上报 game-ready，也不能让提示永久遮挡画布
    const READY_FALLBACK_MS = 15000;
    const readyTimers = new WeakMap();

    function clearReadyFallback(frame) {
        const timer = readyTimers.get(frame);
        if (!timer) return;
        clearTimeout(timer);
        readyTimers.delete(frame);
    }

    function armReadyFallback(frame, loading) {
        clearReadyFallback(frame);
        readyTimers.set(
            frame,
            setTimeout(function () {
                readyTimers.delete(frame);
                loading.hidden = true;
            }, READY_FALLBACK_MS)
        );
    }

    // 载入提示：iframe 开始加载时盖住画布，等子页面真正可交互后再收起
    function bindFrameLoading(panel) {
        const frame = panel.querySelector("iframe[data-src]");
        const loading = panel.querySelector("[data-game-loading]");
        if (!frame || !loading) return;

        // 每次重开都会调用本函数，标记避免重复绑定监听
        if (frame.dataset.loadingBound === "1") return;
        frame.dataset.loadingBound = "1";

        frame.addEventListener("load", function () {
            // 初始空文档与中途被打断的载入都会触发 load，需与目标地址比对后才收起
            if (frame.getAttribute("src") !== frame.dataset.loadingFor) return;

            // 同步初始化的游戏可能在 load 之前就已上报 game-ready 并撤掉提示，
            // 此时不必再挂兜底定时器
            if (loading.hidden) return;

            // load 只代表文档解析完毕，此时游戏往往还在异步加载图片或物理引擎，
            // 收起时机交给子页面主动上报的 game-ready 信号
            armReadyFallback(frame, loading);
        });
    }

    // 加载进度：只接受子页面报来的真实进度，不自己估算
    function setProgress(loading, value) {
        const bar = loading ? loading.querySelector("[data-game-progress]") : null;
        if (!bar) return;

        const raw = Number(value);
        const v = Math.min(100, Math.max(0, Number.isFinite(raw) ? raw : 0));

        // 只改记录值，位移与过渡交给样式，连续上报时过渡会从当前所在位置接着挪
        bar.style.setProperty("--pg-value", String(v));
        bar.setAttribute("aria-valuenow", String(Math.round(v)));
    }

    // 重开前瞬时归零：否则上一局满格的填充会倒着退回去，看着像加载又重来一遍
    function resetProgress(loading) {
        const bar = loading ? loading.querySelector("[data-game-progress]") : null;
        if (!bar) return;

        // 先归零时长再落值，并立刻读一次布局让这次「归零」当场生效，
        // 之后再把时长还回去；少了这次强制回流，浏览器会把两步合并成一次 600ms 的倒退
        bar.style.setProperty("--pg-duration", "0ms");
        setProgress(loading, 0);
        void bar.offsetWidth;
        bar.style.removeProperty("--pg-duration");
    }

    // 读元素当前过渡的完整时长（含延迟），用于「等它走完再继续」；
    // 无过渡（减少动态、或未声明过渡）返回 0，直接跳到下一步
    function transitionMs(el) {
        if (!el) return 0;

        const cs = getComputedStyle(el);
        if (cs.transitionProperty === "none") return 0;

        const durations = String(cs.transitionDuration).split(",");
        const delays = String(cs.transitionDelay).split(",");

        let max = 0;
        durations.forEach(function (d, i) {
            const dur = (parseFloat(d) || 0) * 1000;
            const delay = (parseFloat(delays[i] || delays[0]) || 0) * 1000;
            max = Math.max(max, dur + delay);
        });
        return max;
    }

    // 记录每块提示层正在排队的淡入定时器，重开时能及时清掉
    const revealTimers = new WeakMap();

    function clearRevealTimers(loading) {
        const timers = revealTimers.get(loading);
        if (!timers) return;
        if (timers.settle) clearTimeout(timers.settle);
        if (timers.fade) clearTimeout(timers.fade);
        revealTimers.delete(loading);
    }

    // 就绪后：先让进度条走满到 100（这是真实完成，不是估算），等这条位移过渡
    // 播完，再淡出盖着的提示层，露出底下已经就绪的游戏 —— 即游戏的淡入
    function revealGame(loading) {
        if (!loading) return;

        // 已在淡出或已经隐藏，不再重复排队
        if (loading.classList.contains("is-done")) return;
        loading.classList.add("is-done");
        clearRevealTimers(loading);

        const fill = loading.querySelector(".game-frame-progress-fill");
        const settle = transitionMs(fill);

        const timers = {};
        timers.settle = window.setTimeout(function () {
            if (loading.hidden) return;

            loading.classList.add("is-revealing");
            const fade = transitionMs(loading);

            timers.fade = window.setTimeout(function () {
                loading.classList.remove("is-revealing");
                loading.hidden = true;
                revealTimers.delete(loading);
            }, fade + 16);
        }, settle);

        revealTimers.set(loading, timers);
    }

    // 子页面在「首帧已绘制、输入已绑定」时上报 game-ready，此时才撤掉提示
    window.addEventListener("message", function (event) {
        if (!event.data) return;

        const type = event.data.type;
        if (type !== "game-ready" && type !== "game-progress") return;

        // 只认当前页面里的游戏 iframe，忽略其他来源的同名消息
        let matched = null;
        gamePanels.forEach(function (panel) {
            const frame = panel.querySelector("iframe[data-src]");
            if (frame && frame.contentWindow === event.source) matched = frame;
        });
        if (!matched) return;

        const panel = matched.closest(".game-panel");
        const loading = panel ? panel.querySelector("[data-game-loading]") : null;

        if (type === "game-progress") {
            setProgress(loading, event.data.value);
            return;
        }

        clearReadyFallback(matched);

        // 收到就绪就代表加载确实走完了，此刻补到 100 是真进度而不是估算；
        // 先让进度条走到 100，等它播完再淡出提示层露出游戏
        setProgress(loading, 100);
        revealGame(loading);
    });

    function showFrameLoading(panel) {
        const frame = panel.querySelector("iframe[data-src]");
        const loading = panel.querySelector("[data-game-loading]");
        if (!frame || !loading) return;

        // 记录本次要等待的目标地址，供 load 事件校验
        frame.dataset.loadingFor = frame.getAttribute("data-src");
        clearReadyFallback(frame);

        // 清掉上一轮的淡出标记与排队中的淡入定时器，再露出来归零：
        // 同一轮任务内完成，中间不会有一帧把上一局的满格进度或半透明状态画出来
        clearRevealTimers(loading);
        loading.classList.remove("is-revealing", "is-done");
        loading.hidden = false;
        resetProgress(loading);
    }

    // 滚动定位：扣掉固定导航高度，让内容顶部不被遮挡
    function scrollToView(element, extraGap) {
        if (!element) return;

        const navHeight = parseFloat(
            getComputedStyle(document.documentElement).getPropertyValue("--nav-height")
        ) || 68;

        const top =
            element.getBoundingClientRect().top + window.scrollY - navHeight - (extraGap || 0);

        window.scrollTo({
            top: top < 0 ? 0 : top,
            behavior: "smooth"
        });
    }

    // 触屏检测：先看指针类型，明确是精确指针（鼠标 / 触控板）就直接判为桌面端，
    // 只有浏览器不支持指针查询时才退回视口宽度。
    // 不能只看宽度：桌面端窗口拉窄、或游戏面板里的 iframe 只有几百像素宽，
    // 这些情况仍然是桌面设备，键盘提示要照常显示。
    // 判定口径与各游戏内 config.js 的 isTouchDevice 保持一致
    function isTouchDevice() {
        if (typeof window.matchMedia === "function") {
            if (window.matchMedia("(pointer: coarse)").matches) return true;
            if (window.matchMedia("(pointer: fine)").matches) return false;
        }

        return window.innerWidth <= 820;
    }

    // 平台判定：只靠指针类型还不够。平板接上触控板或鼠标后指针会变成
    // 精确指针，但浏览器依然只开放媒体全屏通道，照样会带出系统呈现层。
    // 这里再补一层平台判断，让这类设备也走伪全屏
    function isMobilePlatform() {
        const uaData = navigator.userAgentData;
        if (uaData && typeof uaData.mobile === "boolean") return uaData.mobile;

        // iPadOS 13 起默认伪装成 Mac，靠触点数量把它认出来
        if (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) {
            return true;
        }

        return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
    }

    // 按当前设备同步提示：换文案 + 隐藏只在桌面端成立的键盘提示
    function syncGameHints() {
        const touch = isTouchDevice();

        document.querySelectorAll("[data-hint-mobile]").forEach(function (hint) {
            if (!hint.dataset.hintDesktop) {
                hint.dataset.hintDesktop = hint.textContent;
            }

            hint.textContent = touch
                ? hint.getAttribute("data-hint-mobile")
                : hint.dataset.hintDesktop;
        });

        // 触屏没有空格键，标记了 data-hint-hide-mobile 的提示整条不展示
        document.querySelectorAll("[data-hint-hide-mobile]").forEach(function (hint) {
            hint.hidden = touch;
        });
    }

    // 移动端伪全屏：只把舞台铺满视口，不请求浏览器全屏。
    // 移动端浏览器的元素全屏普遍被降级到媒体播放器通道，
    // 会带出方向锁定、退出按钮这类系统呈现层，压在游戏画面上
    let pseudoFullscreenStage = null;
    let pseudoFullscreenExit = null;
    let pseudoFullscreenHistory = false;
    let pseudoFullscreenIgnorePop = false;

    // 退出入口：移动端没有 Esc 键，必须留一个可点的出口
    function ensurePseudoFullscreenExit() {
        if (pseudoFullscreenExit) return pseudoFullscreenExit;

        const button = document.createElement("button");
        button.type = "button";
        button.className = "stage-fullscreen-exit";
        button.textContent = "退出全屏";
        button.hidden = true;

        button.addEventListener("click", function () {
            exitPseudoFullscreen();
        });

        document.body.appendChild(button);
        pseudoFullscreenExit = button;

        return button;
    }

    function enterPseudoFullscreen(stage) {
        if (!stage) return;

        // 同一时间只允许一个舞台铺满视口
        if (pseudoFullscreenStage && pseudoFullscreenStage !== stage) {
            pseudoFullscreenStage.classList.remove("is-pseudo-fullscreen");
        }

        pseudoFullscreenStage = stage;
        stage.classList.add("is-pseudo-fullscreen");
        document.documentElement.classList.add("is-stage-fullscreen");

        // 供 iframe 内的游戏判断自己是否已经铺满视口
        window.__gameStageFullscreen = true;

        ensurePseudoFullscreenExit().hidden = false;

        // 压一条历史记录，让手机返回键等价于“退出全屏”而不是离开页面。
        // 若上一次退记录还在路上，这次就不再压：那次遍历会把这层弹掉，
        // 此时再压会让历史栈错位，退出时可能一路退到上一页
        if (
            !pseudoFullscreenHistory &&
            !pseudoFullscreenIgnorePop &&
            typeof window.history.pushState === "function"
        ) {
            // 部分内置浏览器在 file:// 下会直接抛 SecurityError，
            // 历史记录只是锦上添花，失败时全屏照常可用
            try {
                window.history.pushState({ stageFullscreen: true }, "");
                pseudoFullscreenHistory = true;
            } catch (error) {
                pseudoFullscreenHistory = false;
            }
        }
    }

    function exitPseudoFullscreen(fromPopstate) {
        if (!pseudoFullscreenStage) return;

        pseudoFullscreenStage.classList.remove("is-pseudo-fullscreen");
        pseudoFullscreenStage = null;

        document.documentElement.classList.remove("is-stage-fullscreen");
        window.__gameStageFullscreen = false;

        if (pseudoFullscreenExit) pseudoFullscreenExit.hidden = true;

        // 主动退出时收回自己压入的那条历史记录；
        // 由返回键触发时记录已经被系统弹掉，无需再退。
        // 自己退记录会再触发一次 popstate，用标记把它吃掉
        if (!fromPopstate && pseudoFullscreenHistory) {
            pseudoFullscreenIgnorePop = true;
            window.history.back();
        }

        pseudoFullscreenHistory = false;
    }

    function openGamePanel(name) {
        const panel = document.getElementById("panel-" + name);
        if (!panel) return;

        // 从侧边栏直接换游戏时，先收起上一个舞台的伪全屏
        exitPseudoFullscreen();

        gamePanels.forEach(function (item) {
            item.hidden = true;
        });

        panel.hidden = false;
        activeGameName = name;

        syncGameHints();

        // 侧边栏选中态跟随当前面板，抽屉下次打开即可看到高亮
        syncSidebarActive(name);

        // 进入游戏后隐藏首屏，让内容直接顶到导航下方
        if (pageHero) pageHero.hidden = true;
        if (gameListView) gameListView.classList.add("is-hidden");
        if (gamePanelView) gamePanelView.classList.add("is-open");

        // iframe 在打开时才赋 src：首屏不预加载游戏资源
        const frame = panel.querySelector("iframe[data-src]");
        if (frame) bindFrameLoading(panel);

        if (frame && !frame.getAttribute("src")) {
            showFrameLoading(panel);
            frame.src = frame.getAttribute("data-src");
        }

        scrollToView(gamePanelView);
    }

    // 退出时定位回原卡片：搜索过滤可能隐藏该卡片，此时退回列表顶部
    function findActiveCard(name) {
        if (!name || !gameGrid) return null;

        const card = gameGrid.querySelector('.game-card[data-game="' + name + '"]');
        if (!card || card.style.display === "none") return null;

        return card;
    }

    function closeGamePanel() {
        const name = activeGameName;

        // 退出面板时一并收起伪全屏，避免舞台固定定位残留
        exitPseudoFullscreen();

        gamePanels.forEach(function (item) {
            item.hidden = true;
        });

        activeGameName = null;

        syncSidebarActive(null);

        if (pageHero) pageHero.hidden = false;
        if (gamePanelView) gamePanelView.classList.remove("is-open");
        if (gameListView) gameListView.classList.remove("is-hidden");

        const card = findActiveCard(name);

        const cardGap = card
            ? parseFloat(
                  getComputedStyle(document.documentElement).getPropertyValue("--space-24")
              ) || 24
            : 0;

        scrollToView(card || gameListView, cardGap);
    }

    // 卡片入口：拦截默认锚点跳转，改为就地打开面板
    // 卡片由数据渲染生成，因此在渲染完成后才绑定，见文件末尾的 __gamePageReady
    function bindCardLinks() {
        document.querySelectorAll("[data-game-open]").forEach(function (link) {
            if (link.dataset.gameBound === "1") return;
            link.dataset.gameBound = "1";

            link.addEventListener("click", function (event) {
                event.preventDefault();

                const name = link.getAttribute("data-game-open");
                if (name) openGamePanel(name);
            });
        });
    }

    // 返回入口：回到卡片列表
    document.querySelectorAll("[data-game-close]").forEach(function (link) {
        link.addEventListener("click", function (event) {
            event.preventDefault();
            closeGamePanel();
        });
    });

    // 重开：重新载入 iframe，等价于刷新游戏而不离开页面
    document.querySelectorAll("[data-game-action]").forEach(function (button) {
        button.addEventListener("click", function () {
            const action = button.getAttribute("data-game-action");
            if (!activeGameName) return;

            const panel = document.getElementById("panel-" + activeGameName);
            if (!panel) return;

            const message = panel.querySelector("[data-game-message]");

            if (action === "restart") {
                const frame = panel.querySelector("iframe[data-src]");
                if (!frame) return;

                const src = frame.getAttribute("data-src");
                if (src) {
                    bindFrameLoading(panel);
                    showFrameLoading(panel);
                    frame.src = src;
                }

                if (message) message.textContent = "已重新开始本局";
            }

            if (action === "fullscreen") {
                const stage = panel.querySelector(".game-frame-stage");
                if (!stage) return;

                // 触屏设备与移动平台都走伪全屏：真正的元素全屏在移动端浏览器里
                // 多半被降级成媒体播放器全屏，会带出系统呈现层
                if (isTouchDevice() || isMobilePlatform()) {
                    if (pseudoFullscreenStage === stage) {
                        exitPseudoFullscreen();
                    } else {
                        enterPseudoFullscreen(stage);
                    }

                    return;
                }

                if (stage.requestFullscreen) {
                    stage.requestFullscreen().catch(function () {
                        if (message) {
                            message.textContent = "当前浏览器不支持全屏";
                            message.classList.add("is-error");
                        }
                    });
                } else if (message) {
                    message.textContent = "当前浏览器不支持全屏";
                    message.classList.add("is-error");
                }
            }
        });
    });

    document.addEventListener("keydown", function (event) {
        if (event.key !== "Escape") return;

        // 伪全屏时先退出全屏，再按一次才回到卡片列表
        if (pseudoFullscreenStage) {
            exitPseudoFullscreen();
            return;
        }

        if (!activeGameName) return;

        closeGamePanel();
    });

    // 手机返回键：全屏记录被弹掉时，先退出伪全屏而不是直接离开页面
    window.addEventListener("popstate", function () {
        // 自己退记录引发的那一次不再处理
        if (pseudoFullscreenIgnorePop) {
            pseudoFullscreenIgnorePop = false;

            // 退记录的空档里用户又进了全屏，补回一条记录，
            // 否则这一次返回键会直接把页面带走
            if (
                pseudoFullscreenStage &&
                !pseudoFullscreenHistory &&
                typeof window.history.pushState === "function"
            ) {
                try {
                    window.history.pushState({ stageFullscreen: true }, "");
                    pseudoFullscreenHistory = true;
                } catch (error) {
                    pseudoFullscreenHistory = false;
                }
            }

            return;
        }

        if (!pseudoFullscreenStage) return;

        exitPseudoFullscreen(true);
    });

    // 屏幕旋转或窗口缩放后重新判定设备类型，提示文本随之切换
    window.addEventListener("resize", syncGameHints);
    window.addEventListener("orientationchange", syncGameHints);

    syncGameHints();

    /* ============================================================
     * 数据渲染完成后由 page.js 调用：
     * 绑定卡片入口、重绘抽屉、让搜索关键词重新生效
     * ============================================================ */

    window.__gamePageReady = function () {
        bindCardLinks();

        renderSidebarMenu();

        if (searchInput && searchInput.value.trim() !== "") {
            filterGames(searchInput.value);
        }

        if (typeof window.__pageLoaderContentReady === "function") {
            window.__pageLoaderContentReady();
        }
    };
})();