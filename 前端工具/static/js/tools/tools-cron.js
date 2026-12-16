/**
 * 工具 11 / Cron 表达式解析
 * 依赖 cronstrue，把表达式翻译成中文描述
 */

(function () {
    "use strict";

    const { setMessage } = window.ToolKit;

    function bindCronTool() {
        const input = document.getElementById("cronInput");
        const output = document.getElementById("cronOutput");
        const message = document.querySelector("[data-cron-message]");

        if (!input || !output) return;

        function showPlaceholder(text) {
            output.textContent = text;
        }

        function parse() {
            const raw = input.value.trim();

            if (!raw) {
                showPlaceholder("等待解析");
                setMessage(message, "请输入 Cron 表达式", "error");
                return;
            }

            if (typeof cronstrue === "undefined") {
                showPlaceholder("解析库未加载");
                setMessage(message, "cronstrue 库未加载，请检查网络后刷新页面", "error");
                return;
            }

            // 压缩多余空白，允许直接粘贴带缩进或换行的表达式
            const expression = raw.replace(/\s+/g, " ");
            const fields = expression.split(" ");

            // 标准 Cron 为 5 段，部分实现支持 6 段（首位为秒）
            if (fields.length !== 5 && fields.length !== 6) {
                showPlaceholder("无法解析");
                setMessage(
                    message,
                    "字段数量应为 5 或 6 段，当前为 " + fields.length + " 段",
                    "error"
                );
                return;
            }

            try {
                const text = cronstrue.toString(expression, {
                    locale: "zh_CN",
                    use24HourTimeFormat: true
                });

                showPlaceholder(text);
                setMessage(
                    message,
                    fields.length === 5 ? "5 段式 · 分 时 日 月 周" : "6 段式 · 秒 分 时 日 月 周",
                    "success"
                );
            } catch (error) {
                showPlaceholder("无法解析");
                setMessage(message, "表达式无法解析，请检查各字段的取值范围", "error");
            }
        }

        document.querySelectorAll("[data-cron-action]").forEach(function (button) {
            button.addEventListener("click", function () {
                const action = button.getAttribute("data-cron-action");

                if (action === "parse") parse();

                if (action === "clear") {
                    input.value = "";
                    showPlaceholder("等待解析");
                    setMessage(message, "", null);
                    input.focus();
                }
            });
        });

        document.querySelectorAll("[data-cron-sample]").forEach(function (button) {
            button.addEventListener("click", function () {
                input.value = button.getAttribute("data-cron-sample");
                parse();
            });
        });

        // 回车即解析，省去一次点击
        input.addEventListener("keydown", function (event) {
            if (event.key !== "Enter") return;

            event.preventDefault();
            parse();
        });
    }

    window.ToolKit.register(bindCronTool);
})();
