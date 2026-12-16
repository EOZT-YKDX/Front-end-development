/**
 * 工具列表渲染
 * 数据来自 data/tools.json：按分类分组的工具卡片，
 * 每张卡片含编号、名称、描述、状态、标签与面板入口
 */

(function () {
    "use strict";

    const App = window.ToolApp;
    if (!App) return;

    const create = App.create;

    function renderCard(item) {
        const card = create("article", "tool-card");
        if (item.id) card.id = "tool-" + item.id;
        if (item.id) card.setAttribute("data-tool", item.id);

        card.appendChild(create("p", "tool-type", item.type || ""));
        card.appendChild(create("h2", "tool-name", item.title || ""));
        card.appendChild(create("p", "tool-desc", item.desc || ""));

        const meta = create("p", "tool-meta");
        meta.appendChild(create("span", "", item.source || ""));

        // 可用与占位用不同颜色档位，数据里以 ready 区分
        const status = create(
            "span",
            item.ready ? "tool-status tool-status-ready" : "tool-status",
            item.status || ""
        );
        meta.appendChild(status);
        card.appendChild(meta);

        if (Array.isArray(item.stack) && item.stack.length > 0) {
            const stack = create("div", "tool-stack");
            item.stack.forEach(function (name) {
                stack.appendChild(create("span", "stack-chip", name));
            });
            card.appendChild(stack);
        }

        // 已就绪的工具给出面板入口，未就绪的保持占位样式
        if (item.ready && item.panel) {
            const more = create("a", "tool-more");
            more.href = "#panel-" + item.panel;
            more.setAttribute("data-tool-open", item.panel);
            more.appendChild(create("span", "", "打开工具"));
            more.appendChild(create("span", "tool-more-arrow", "→"));
            card.appendChild(more);
        } else {
            const idle = create("span", "tool-more tool-more-idle");
            idle.appendChild(create("span", "", "敬请期待"));
            idle.appendChild(create("span", "tool-more-arrow", "→"));
            card.appendChild(idle);
        }

        return card;
    }

    // 单个分类：标题 + 该分类专属网格
    // 分类计数由卡片数量实时算出，数据里不必重复维护
    function renderCategory(category) {
        const section = create("section", "tool-category");
        section.setAttribute("data-category", category.id || "");

        const items = Array.isArray(category.items) ? category.items : [];

        const label = create("h2", "tool-category-label");
        label.appendChild(create("span", "", category.label || ""));
        label.appendChild(create("span", "tool-category-count", String(items.length)));
        section.appendChild(label);

        const grid = create("div", "tool-grid");
        items.forEach(function (item) {
            grid.appendChild(renderCard(item));
        });
        section.appendChild(grid);

        return section;
    }

    App.register("tools", function renderTools(tools) {
        App.renderHead(tools);

        // 侧边栏与卡片列表共用同一份分组数据，抽屉渲染时直接读取，
        // 避免在两处各维护一份工具清单
        App.toolCategories = tools.categories || [];

        const grid = document.getElementById("toolGrid");
        if (!grid) return;

        grid.innerHTML = "";

        (tools.categories || []).forEach(function (category) {
            grid.appendChild(renderCategory(category));
        });
    });
})();