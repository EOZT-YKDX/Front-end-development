/**
 * 工具 01 / JSON 格式化
 * 格式化、压缩、复制与清空，全程本地解析
 */

(function () {
    "use strict";

    const { setMessage, copyText } = window.ToolKit;

    function bindJsonTool() {
        const input = document.getElementById("jsonInput");
        const output = document.getElementById("jsonOutput");
        const message = document.querySelector("[data-json-message]");

        if (!input || !output) return;

        // 解析并按缩进输出；缩进为 0 时得到压缩结果
        function transform(indent) {
            const raw = input.value.trim();

            if (!raw) {
                output.value = "";
                setMessage(message, "请输入 JSON 文本", "error");
                return;
            }

            try {
                const parsed = JSON.parse(raw);
                output.value = JSON.stringify(parsed, null, indent);
                setMessage(
                    message,
                    indent === 0 ? "已压缩" : "格式化成功",
                    "success"
                );
            } catch (error) {
                output.value = "";
                setMessage(message, "解析失败：" + error.message, "error");
            }
        }

        document.querySelectorAll("[data-json-action]").forEach(function (button) {
            button.addEventListener("click", function () {
                const action = button.getAttribute("data-json-action");

                if (action === "format") transform(2);
                if (action === "minify") transform(0);

                if (action === "copy") {
                    copyText(output.value, function (ok) {
                        setMessage(
                            message,
                            ok ? "已复制到剪贴板" : "复制失败，请手动选择",
                            ok ? "success" : "error"
                        );
                    });
                }

                if (action === "clear") {
                    input.value = "";
                    output.value = "";
                    setMessage(message, "", null);
                    input.focus();
                }
            });
        });
    }

    window.ToolKit.register(bindJsonTool);
})();
