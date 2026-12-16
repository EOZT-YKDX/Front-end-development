/**
 * 工具 09 / 文本差异对比
 * 依赖 diff.js，逐行比对并折叠大段未改动内容
 */

(function () {
    "use strict";

    const { setMessage } = window.ToolKit;

    function bindDiffTool() {
        const oldInput = document.getElementById("diffOldInput");
        const newInput = document.getElementById("diffNewInput");
        const view = document.getElementById("diffView");
        const message = document.querySelector("[data-diff-message]");

        if (!oldInput || !newInput || !view) return;

        // 未改动片段超过该行数就折叠，避免长文档一次渲染出上万个节点
        const FOLD_THRESHOLD = 20;
        // 折叠后保留首尾各若干行，让用户仍能看到上下文
        const FOLD_KEEP = 5;

        function showPlaceholder(text) {
            view.innerHTML = "";

            const empty = document.createElement("p");
            empty.className = "diff-empty";
            empty.textContent = text;
            view.appendChild(empty);
        }

        // 分段值以 \n 结尾，按行拆分后要丢掉末尾那个空串
        function splitLines(value) {
            const lines = value.split("\n");

            if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();

            return lines;
        }

        // 单行：行号 + 符号 + 正文，三列独立节点，便于分别着色
        function createRow(className, sign, number, text) {
            const row = document.createElement("div");
            row.className = "diff-line" + (className ? " " + className : "");

            const numberCell = document.createElement("span");
            numberCell.className = "diff-line-number";
            numberCell.textContent = number;

            const signCell = document.createElement("span");
            signCell.className = "diff-line-sign";
            signCell.textContent = sign;

            const textCell = document.createElement("span");
            textCell.className = "diff-line-text";
            // 用 textContent 而非 innerHTML：文本里的标签不会被当作 HTML 执行
            textCell.textContent = text === "" ? " " : text;

            row.appendChild(numberCell);
            row.appendChild(signCell);
            row.appendChild(textCell);

            return row;
        }

        function render(parts) {
            const fragment = document.createDocumentFragment();

            let oldNo = 0;
            let newNo = 0;
            let added = 0;
            let removed = 0;
            let kept = 0;

            parts.forEach(function (part) {
                const lines = splitLines(part.value);

                if (part.added) {
                    lines.forEach(function (line) {
                        newNo += 1;
                        added += 1;
                        fragment.appendChild(createRow("is-added", "+", String(newNo), line));
                    });
                    return;
                }

                if (part.removed) {
                    lines.forEach(function (line) {
                        oldNo += 1;
                        removed += 1;
                        fragment.appendChild(createRow("is-removed", "-", String(oldNo), line));
                    });
                    return;
                }

                kept += lines.length;

                if (lines.length <= FOLD_THRESHOLD) {
                    lines.forEach(function (line) {
                        oldNo += 1;
                        newNo += 1;
                        fragment.appendChild(createRow("", " ", String(newNo), line));
                    });
                    return;
                }

                // 长段未改动：保留首尾，中间折叠成一行提示，行号同步跳过
                lines.slice(0, FOLD_KEEP).forEach(function (line) {
                    oldNo += 1;
                    newNo += 1;
                    fragment.appendChild(createRow("", " ", String(newNo), line));
                });

                const skipped = lines.length - FOLD_KEEP * 2;

                oldNo += skipped;
                newNo += skipped;

                fragment.appendChild(
                    createRow("is-fold", "…", "", "省略 " + skipped + " 行未改动")
                );

                lines.slice(lines.length - FOLD_KEEP).forEach(function (line) {
                    oldNo += 1;
                    newNo += 1;
                    fragment.appendChild(createRow("", " ", String(newNo), line));
                });
            });

            view.innerHTML = "";
            view.appendChild(fragment);

            return { added: added, removed: removed, kept: kept };
        }

        function compare() {
            if (typeof Diff === "undefined") {
                showPlaceholder("对比库未加载");
                setMessage(message, "diff 库未加载，请检查网络后刷新页面", "error");
                return;
            }

            // 统一换行符，避免 Windows 文本因 \r 被判定成整行差异
            const oldText = oldInput.value.replace(/\r\n/g, "\n");
            const newText = newInput.value.replace(/\r\n/g, "\n");

            if (!oldText && !newText) {
                showPlaceholder("等待对比");
                setMessage(message, "请先填写左右两侧的文本", "error");
                return;
            }

            try {
                const stats = render(Diff.diffLines(oldText, newText));

                if (stats.added === 0 && stats.removed === 0) {
                    setMessage(message, "两段文本完全一致", "success");
                    return;
                }

                setMessage(
                    message,
                    "新增 " + stats.added + " 行 · 删除 " + stats.removed + " 行 · 未变 " + stats.kept + " 行",
                    "success"
                );
            } catch (error) {
                showPlaceholder("对比失败");
                setMessage(message, "文本过长或格式异常，无法对比", "error");
            }
        }

        document.querySelectorAll("[data-diff-action]").forEach(function (button) {
            button.addEventListener("click", function () {
                const action = button.getAttribute("data-diff-action");

                if (action === "compare") {
                    compare();
                }

                if (action === "swap") {
                    const temp = oldInput.value;
                    oldInput.value = newInput.value;
                    newInput.value = temp;

                    // 两侧都为空时交换没有意义，保持占位即可
                    if (oldInput.value || newInput.value) compare();
                }

                if (action === "clear") {
                    oldInput.value = "";
                    newInput.value = "";
                    showPlaceholder("等待对比");
                    setMessage(message, "", null);
                    oldInput.focus();
                }
            });
        });
    }

    window.ToolKit.register(bindDiffTool);
})();
