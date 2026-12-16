/**
 * 测试页公共逻辑
 * 提供 DOM 引用、节点创建工具、站点信息渲染与错误兜底
 * 页面模块通过 TestApp.register 登记渲染函数，由 page.js 读取数据后调用
 */

(function () {
    "use strict";

    // 站点公共数据：导航标题与页脚
    const SITE_URL = "./data/site.json";

    // 具体渲染哪一块由 body 上的 data-page 决定
    const page = document.body.dataset.page;

    // 测试页数据按测试类型拆分为多个文件，分别读取后再拼成整份配置
    const PERSONA_URL = "./data/persona.json";
    const MBTI_URL = "./data/mbti.json";
    const CAT_URL = "./data/cat.json";

    const navTitle = document.getElementById("nav-title");
    const pageLabel = document.getElementById("pageLabel");
    const pageTitle = document.getElementById("pageTitle");
    const pageLead = document.getElementById("pageLead");
    const footerMark = document.getElementById("footerMark");
    const footerNote = document.getElementById("footerNote");
    const footerCopy = document.getElementById("footerCopy");
    const footerVersion = document.getElementById("footerVersion");

    // 用 textContent 写入，避免数据里的尖括号被当作标签解析
    function setText(el, value) {
        if (el && typeof value === "string") el.textContent = value;
    }

    function create(tag, className, text) {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (typeof text === "string") el.textContent = text;
        return el;
    }

    function renderHead(section) {
        if (!section) return;

        setText(pageLabel, section.label);
        setText(pageTitle, section.title);
        setText(pageLead, section.lead);
    }

    function renderFooter(footer) {
        if (!footer) return;

        setText(footerMark, footer.mark);
        setText(footerNote, footer.note);
        setText(footerCopy, footer.copy);
        setText(footerVersion, footer.version);
    }

    // 各页面模块登记自己的渲染函数，键名与 body 的 data-page 对应
    const renderers = {};

    function register(name, renderer) {
        if (typeof renderer === "function") renderers[name] = renderer;
    }

    function render(site, personaData, mbtiData, catData) {
        setText(navTitle, site && site.site && site.site.nav_title);
        renderFooter(site && site.footer);

        const renderer = renderers[page];
        if (!renderer) {
            // 页面模块脚本缺失或未登记，同样视为加载失败
            renderError();
            return;
        }

        // 三个测试类型的数据块缺一不可，任一缺失都渲染不出完整内容
        if (!personaData || !mbtiData || !catData) {
            renderError();
            return;
        }

        // 第一参数传给页面模块做首屏渲染，第二参数传拼好的整份配置，
        // 让测试页按当前类型在 persona / mbti / cat 之间切换
        renderer(personaData, { persona: personaData, mbti: mbtiData, cat: catData });
    }

    // 数据加载失败时在正文位置给出提示，避免整页只剩空骨架
    function renderError() {
        const intro = document.getElementById("testIntro");
        const empty = document.getElementById("testEmpty");

        if (intro) intro.setAttribute("hidden", "");

        if (empty) {
            empty.textContent = "内容加载失败，请刷新重试";
            empty.classList.add("active");
        }
    }

    window.TestApp = {
        siteUrl: SITE_URL,
        personaUrl: PERSONA_URL,
        mbtiUrl: MBTI_URL,
        catUrl: CAT_URL,
        page: page,
        setText: setText,
        create: create,
        renderHead: renderHead,
        renderFooter: renderFooter,
        renderError: renderError,
        register: register,
        render: render
    };

    // 下滑隐藏顶栏：超过阈值下滑收起，上滑或贴近页顶时恢复
    function bindScrollHide() {
        const nav = document.querySelector(".site-nav");
        if (!nav) return;

        const threshold = 6;
        let lastY = window.scrollY;
        let ticking = false;

        function setScrollHidden(hidden) {
            nav.classList.toggle("is-scroll-hidden", hidden);
        }

        function update() {
            ticking = false;

            const y = window.scrollY;

            // 离页顶两条顶栏高以内：无论方向都保持显示
            if (y <= nav.offsetHeight * 2) {
                setScrollHidden(false);
                lastY = y;
                return;
            }

            const delta = y - lastY;
            if (delta > threshold) {
                setScrollHidden(true);
                lastY = y;
            } else if (delta < -threshold) {
                setScrollHidden(false);
                lastY = y;
            }
        }

        function onScroll() {
            if (ticking) return;
            ticking = true;
            window.requestAnimationFrame(update);
        }

        window.addEventListener("scroll", onScroll, { passive: true });
    }

    bindScrollHide();

    // 卡片淡入上移已由全站唯一 reveal.js 统一负责（含加载层结束时机）
})();