/**
 * 工具页交互
 * 搜索面板展开 / 收起、移动端抽屉菜单、工具面板切换与按名称筛选
 * 各工具的具体逻辑在 tools-*.js 中，通过 window.ToolKit.register 登记
 */

(function () {
    "use strict";

    const searchButton = document.getElementById("searchButton");
    const searchPanel = document.getElementById("searchPanel");
    const searchInput = document.getElementById("searchInput");
    const menuButton = document.getElementById("menuButton");
    const toolGrid = document.getElementById("toolGrid");
    const toolEmpty = document.getElementById("toolEmpty");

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

    // 按名称筛选工具卡片
    // 卡片按分类分组渲染，某个分类下全部不匹配时，标题一并隐藏
    function filterTools(keyword) {
        if (!toolGrid) return;

        const query = keyword.trim().toLowerCase();

        let visible = 0;

        // 逐分类处理：先算卡片命中数，再决定整块显隐，
        // 避免出现「标题还在、下面却空了」的中间状态
        toolGrid.querySelectorAll(".tool-category").forEach(function (category) {
            let shown = 0;

            category.querySelectorAll(".tool-card").forEach(function (card) {
                const name = card.querySelector(".tool-name");
                const desc = card.querySelector(".tool-desc");

                const haystack = [
                    name ? name.textContent : "",
                    desc ? desc.textContent : "",
                    card.getAttribute("data-tool") || ""
                ].join(" ").toLowerCase();

                const matched = query === "" || haystack.indexOf(query) !== -1;

                card.style.display = matched ? "" : "none";
                if (matched) shown += 1;
            });

            category.hidden = shown === 0;
            visible += shown;
        });

        if (toolEmpty) {
            toolEmpty.classList.toggle("active", visible === 0);
        }
    }

    if (searchInput) {
        searchInput.addEventListener("input", function () {
            filterTools(searchInput.value);
        });
    }

    // 移动端抽屉：菜单按钮打开工具列表
    let drawerBuilt = false;
    let overlay = null;
    let drawer = null;

    // 侧边栏条目直接复用卡片列表的分组数据，避免两处维护同一份清单
    // 抽屉可能在数据到达前就被打开，因此渲染抽成可重复调用的函数
    // 每次整体替换 .sidebar-nav，抽屉头部保持不动
    function renderSidebarMenu(categories) {
        if (!drawer) return;

        const old = drawer.querySelector(".sidebar-nav");
        if (old) old.remove();

        const list = categories || (window.ToolApp && window.ToolApp.toolCategories) || [];

        const nav = document.createElement("div");
        nav.className = "sidebar-nav";

        // 数据未到达时给出占位，避免抽屉里只剩一个空标题
        if (list.length === 0) {
            const hint = document.createElement("p");
            hint.className = "sidebar-nav-empty";
            hint.textContent = "暂无工具";
            nav.appendChild(hint);
        }

        list.forEach(function (category) {
            nav.appendChild(renderSidebarCategory(category));
        });

        drawer.appendChild(nav);

        // 数据晚到时补一次选中态，面板已打开也能正确高亮
        syncSidebarActive(activeToolName);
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
            const panel = item.panel || item.id;
            if (!panel) return;

            const link = document.createElement("a");
            link.className = "sidebar-menu-link";
            link.href = "#panel-" + panel;
            link.textContent = item.title || "";

            // 用独立属性标记，避免与卡片入口的 [data-tool-open] 重复绑定
            link.setAttribute("data-sidebar-tool", panel);

            link.addEventListener("click", function (event) {
                event.preventDefault();

                // 先收起抽屉，再切换到对应面板，避免遮罩盖住工具
                closeDrawer();
                openToolPanel(panel);
            });

            menu.appendChild(link);
        });

        group.appendChild(menu);

        return group;
    }

    // 选中态：抽屉条目与当前打开的工具面板保持同步
    function syncSidebarActive(name) {
        if (!drawer) return;

        drawer.querySelectorAll(".sidebar-menu-link").forEach(function (link) {
            if (name && link.getAttribute("data-sidebar-tool") === name) {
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

        // 每次打开都按最新数据重绘一次，工具增删后无需额外处理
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
     * 工具面板切换
     * 卡片列表与单个工具在同一页面内互斥显示，避免额外跳转
     * ============================================================ */

    const toolListView = document.getElementById("toolListView");
    const toolPanelView = document.getElementById("toolPanelView");
    const pageHero = document.getElementById("pageHero");
    const toolPanels = document.querySelectorAll(".tool-panel");

    let activeToolName = null;

    // 滚动定位：扣掉固定导航高度，让内容顶部不被遮挡
    // extraGap 用于在导航下方再留一点呼吸空间，定位到卡片时避免紧贴导航栏
    function scrollToView(element, extraGap) {
        if (!element) return;

        // 导航高度来自设计 Token，避免在两处维护同一个数字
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

    function openToolPanel(name) {
        const panel = document.getElementById("panel-" + name);
        if (!panel) return;

        toolPanels.forEach(function (item) {
            item.hidden = true;
        });

        panel.hidden = false;
        activeToolName = name;

        // 侧边栏选中态跟随当前面板，抽屉下次打开即可看到高亮
        syncSidebarActive(name);

        // 进入工具界面后隐藏首屏，让工具内容直接顶到导航下方
        if (pageHero) pageHero.hidden = true;
        if (toolListView) toolListView.classList.add("is-hidden");
        if (toolPanelView) toolPanelView.classList.add("is-open");

        scrollToView(toolPanelView);

        // 面板内的首个输入框自动获得焦点，减少一次点击
        // 只挑可键入的控件：文件框被隐藏，滑块聚焦后也无实际收益
        const firstField = panel.querySelector(
            'textarea, input:not([type="file"]):not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([hidden])'
        );
        if (firstField) firstField.focus({ preventScroll: true });
    }

    // 退出时定位回原卡片：搜索过滤可能隐藏该卡片，此时退回列表顶部
    function findActiveCard(name) {
        if (!name || !toolGrid) return null;

        const card = toolGrid.querySelector('.tool-card[data-tool="' + name + '"]');
        if (!card || card.style.display === "none") return null;

        return card;
    }

    function closeToolPanel() {
        // 先记住当前工具，卡片列表恢复显示后再据此定位
        const name = activeToolName;

        toolPanels.forEach(function (item) {
            item.hidden = true;
        });

        activeToolName = null;

        // 回到列表后清除侧边栏高亮，与页面状态保持一致
        syncSidebarActive(null);

        // 返回工具列表时恢复首屏
        if (pageHero) pageHero.hidden = false;
        if (toolPanelView) toolPanelView.classList.remove("is-open");
        if (toolListView) toolListView.classList.remove("is-hidden");

        // 退出工具后回到刚才打开它的那张卡片，而不是列表顶部
        const card = findActiveCard(name);

        // 卡片上方补一点留白，避免卡片边缘紧贴导航栏；留白取自设计 Token
        const cardGap = card
            ? parseFloat(
                  getComputedStyle(document.documentElement).getPropertyValue("--space-24")
              ) || 24
            : 0;

        scrollToView(card || toolListView, cardGap);
    }

    // 卡片入口：拦截默认锚点跳转，改为就地打开面板
    // 卡片由数据渲染生成，因此在渲染完成后才绑定，见文件末尾的 __toolPageReady
    function bindCardLinks() {
        document.querySelectorAll("[data-tool-open]").forEach(function (link) {
            if (link.dataset.toolBound === "1") return;
            link.dataset.toolBound = "1";

            link.addEventListener("click", function (event) {
                event.preventDefault();

                const name = link.getAttribute("data-tool-open");
                if (name) openToolPanel(name);
            });
        });
    }

    // 返回入口：回到卡片列表
    document.querySelectorAll("[data-tool-close]").forEach(function (link) {
        link.addEventListener("click", function (event) {
            event.preventDefault();
            closeToolPanel();
        });
    });

    document.addEventListener("keydown", function (event) {
        if (event.key !== "Escape") return;
        if (!activeToolName) return;

        closeToolPanel();
    });

    /* ============================================================
     * 绑定所有工具
     * 各工具模块在 tools-*.js 中通过 ToolKit.register 登记，这里统一执行；
     * 卡片入口由数据渲染生成，需等 page.js 渲染完成后再绑定，
     * 因此对外暴露 __toolPageReady
     * ============================================================ */

    window.ToolKit.bindAll();

    // 数据渲染完成后由 page.js 调用：绑定卡片入口并放行加载层
    window.__toolPageReady = function () {
        bindCardLinks();

        // 抽屉可能在数据到达前就被打开过，这里按最新分组数据重绘一次
        renderSidebarMenu();

        // 卡片换成数据渲染的那批后，之前的搜索关键词需要重新生效
        if (searchInput && searchInput.value.trim() !== "") {
            filterTools(searchInput.value);
        }

        if (typeof window.__pageLoaderContentReady === "function") {
            window.__pageLoaderContentReady();
        }
    };
})();