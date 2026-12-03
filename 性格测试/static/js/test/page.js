/**
 * 测试页入口
 * 只负责并行读取站点公共数据与两个测试类型数据，然后交给已登记的页面模块渲染
 * 具体渲染逻辑在 test-common.js 与 test.js 中，按 body 的 data-page 选择
 */

(function () {
    "use strict";

    const App = window.TestApp;
    if (!App) return;

    function loadJson(url) {
        return fetch(url, { cache: "no-store" }).then(function (response) {
            if (!response.ok) throw new Error(url + " HTTP " + response.status);
            return response.json();
        });
    }

    // 站点公共数据与两个测试类型数据并行读取，任一失败只在控制台报错，不影响其余交互
    Promise.all([
        loadJson(App.siteUrl),
        loadJson(App.personaUrl),
        loadJson(App.mbtiUrl)
    ])
        .then(function (results) {
            App.render(results[0], results[1], results[2]);
        })
        .catch(function (error) {
            console.error("加载页面数据失败：", error);
            App.renderError();
        })
        .then(function () {
            // 数据渲染完毕，交互再绑定，避免绑定到稍后会被替换的节点
            if (typeof window.__testPageReady === "function") {
                window.__testPageReady();
            }

            // 无论成功或失败都通知加载层：页面内容已处理完毕
            if (typeof window.__pageLoaderContentReady === "function") {
                window.__pageLoaderContentReady();
            }
        });
})();