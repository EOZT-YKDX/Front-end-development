/**
 * 游戏列表渲染
 * 数据来自 data/games.json：按分类分组的游戏卡片，
 * 每张卡片含编号、名称、描述、状态、标签与游戏入口
 */

(function () {
    "use strict";

    const App = window.GameApp;
    if (!App) return;

    const create = App.create;

    function renderCard(item) {
        const card = create("article", "game-card");
        if (item.id) card.id = "game-" + item.id;
        if (item.id) card.setAttribute("data-game", item.id);

        card.appendChild(create("p", "game-type", item.type || ""));
        card.appendChild(create("h2", "game-name", item.title || ""));
        card.appendChild(create("p", "game-desc", item.desc || ""));

        const meta = create("p", "game-meta");
        meta.appendChild(create("span", "", item.source || ""));

        // 可玩与占位用不同颜色档位，数据里以 ready 区分
        const status = create(
            "span",
            item.ready ? "game-status game-status-ready" : "game-status",
            item.status || ""
        );
        meta.appendChild(status);
        card.appendChild(meta);

        if (Array.isArray(item.stack) && item.stack.length > 0) {
            const stack = create("div", "game-stack");
            item.stack.forEach(function (name) {
                stack.appendChild(create("span", "stack-chip", name));
            });
            card.appendChild(stack);
        }

        // 已就绪的游戏给出面板入口，未就绪的保持占位样式
        if (item.ready && item.href) {
            const more = create("a", "game-more");
            more.href = item.href;
            more.setAttribute("data-game-open", item.id);
            more.appendChild(create("span", "", "开始游戏"));
            more.appendChild(create("span", "game-more-arrow", "→"));
            card.appendChild(more);
        } else {
            const idle = create("span", "game-more game-more-idle");
            idle.appendChild(create("span", "", "敬请期待"));
            idle.appendChild(create("span", "game-more-arrow", "→"));
            card.appendChild(idle);
        }

        return card;
    }

    // 单个分类：标题 + 该分类专属网格
    // 分类计数由卡片数量实时算出，数据里不必重复维护
    function renderCategory(category) {
        const section = create("section", "game-category");
        section.setAttribute("data-category", category.id || "");

        const items = Array.isArray(category.items) ? category.items : [];

        const label = create("h2", "game-category-label");
        label.appendChild(create("span", "", category.label || ""));
        label.appendChild(create("span", "game-category-count", String(items.length)));
        section.appendChild(label);

        const grid = create("div", "game-grid");
        items.forEach(function (item) {
            grid.appendChild(renderCard(item));
        });
        section.appendChild(grid);

        return section;
    }

    App.register("games", function renderGames(games) {
        App.renderHead(games);

        // 侧边栏与卡片列表共用同一份分组数据，抽屉渲染时直接读取
        App.gameCategories = games.categories || [];

        const grid = document.getElementById("gameGrid");
        if (!grid) return;

        grid.innerHTML = "";

        (games.categories || []).forEach(function (category) {
            grid.appendChild(renderCategory(category));
        });
    });
})();