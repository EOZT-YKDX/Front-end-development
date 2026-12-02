/**
 * 工具 07 / 哈希计算
 * crypto.subtle 仅在安全上下文可用（https 或 localhost）
 */

(function () {
    "use strict";

    const { setMessage, copyText } = window.ToolKit;

    function bindHashTool() {
        const input = document.getElementById("hashInput");
        const algorithm = document.getElementById("hashAlgorithm");
        const output = document.getElementById("hashOutput");
        const message = document.querySelector("[data-hash-message]");

        if (!input || !output || !algorithm) return;

        // 每次计算递增，用于丢弃过期结果，避免快速输入时旧结果覆盖新结果
        let sequence = 0;
        let timer = null;

        function setOutput(text) {
            output.textContent = text;
        }

        // ArrayBuffer 转十六进制：每字节补足两位，保证定长输出
        function toHex(buffer) {
            const bytes = new Uint8Array(buffer);
            let hex = "";

            bytes.forEach(function (byte) {
                hex += byte.toString(16).padStart(2, "0");
            });

            return hex;
        }

        function compute() {
            const text = input.value;

            if (!text) {
                sequence += 1;
                setOutput("等待输入");
                setMessage(message, "", null);
                return;
            }

            if (!window.crypto || !window.crypto.subtle) {
                setOutput("不可用");
                setMessage(message, "当前环境不支持 Web Crypto，请使用 https 访问", "error");
                return;
            }

            sequence += 1;
            const current = sequence;

            // TextEncoder 负责把字符串编码为 UTF-8 字节，中文与 emoji 都能正确摘要
            const data = new TextEncoder().encode(text);

            window.crypto.subtle.digest(algorithm.value, data).then(
                function (buffer) {
                    // 计算是异步的，回来时若已发起新请求就直接丢弃本次结果
                    if (current !== sequence) return;

                    setOutput(toHex(buffer));
                    setMessage(
                        message,
                        algorithm.value + " · " + buffer.byteLength * 8 + " bit",
                        "success"
                    );
                },
                function (error) {
                    if (current !== sequence) return;

                    setOutput("计算失败");
                    setMessage(message, "计算失败：" + error.message, "error");
                }
            );
        }

        // 输入防抖：连续键入时只在停顿后计算一次
        input.addEventListener("input", function () {
            if (timer) clearTimeout(timer);
            timer = setTimeout(compute, 300);
        });

        // 切换算法立即重算，无需再等防抖
        algorithm.addEventListener("change", function () {
            if (timer) clearTimeout(timer);
            compute();
        });

        document.querySelectorAll("[data-hash-action]").forEach(function (button) {
            button.addEventListener("click", function () {
                const action = button.getAttribute("data-hash-action");

                if (action === "copy") {
                    const text = output.textContent;

                    // 占位文案不是摘要，不参与复制
                    if (!text || text === "等待输入" || text === "计算失败") {
                        setMessage(message, "暂无可复制的结果", "error");
                        return;
                    }

                    copyText(text, function (ok) {
                        setMessage(
                            message,
                            ok ? "已复制到剪贴板" : "复制失败，请手动选择",
                            ok ? "success" : "error"
                        );
                    });
                }

                if (action === "clear") {
                    // 作废进行中的计算，避免清空后旧摘要又被写回结果框
                    sequence += 1;

                    input.value = "";
                    setOutput("等待输入");
                    setMessage(message, "", null);
                    input.focus();
                }
            });
        });
    }

    window.ToolKit.register(bindHashTool);
})();
