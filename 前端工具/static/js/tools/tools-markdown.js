/**
 * 工具 04 / Markdown 编辑器
 * marked 负责解析，DOMPurify 负责净化，避免预览区执行任意 HTML
 */

(function () {
    "use strict";

    function bindMarkdownTool() {
        const input = document.getElementById("markdownInput");
        const preview = document.getElementById("markdownPreview");

        if (!input || !preview) return;

        function render() {
            const source = input.value;

            // 第三方库可能因网络问题未加载，此时退化为纯文本提示，避免整页报错
            if (typeof marked === "undefined" || typeof DOMPurify === "undefined") {
                preview.textContent = "解析库未加载，请检查网络后刷新页面。";
                return;
            }

            if (!source.trim()) {
                preview.innerHTML = "";
                return;
            }

            const rawHtml = marked.parse(source);

            try {
                // 净化后再写入 DOM，杜绝脚本与危险属性
                preview.innerHTML = DOMPurify.sanitize(rawHtml, {
                    USE_PROFILES: { html: true }
                });
            } catch (error) {
                preview.textContent = "渲染失败：" + error.message;
            }
        }

        input.addEventListener("input", render);

        // 打开面板时若已有内容，立即渲染一次
        if (input.value) render();
    }

    window.ToolKit.register(bindMarkdownTool);
})();
