/**
 * 工具 02 / Base64 编解码
 * 全程走 Uint8Array 与 TextEncoder / TextDecoder，避免 atob / btoa 直接处理中文
 */

(function () {
    "use strict";

    const { setMessage, copyText, base64ToBytes } = window.ToolKit;

    function bindBase64Tool() {
        const input = document.getElementById("base64Input");
        const output = document.getElementById("base64Output");
        const message = document.querySelector("[data-base64-message]");

        if (!input || !output) return;

        function encode() {
            const text = input.value;

            if (!text) {
                output.value = "";
                setMessage(message, "请输入需要编码的文本", "error");
                return;
            }

            try {
                const bytes = new TextEncoder().encode(text);

                // 字节已归一为 0-255，此时 btoa 只处理单字节，不会破坏 UTF-8
                let binary = "";
                bytes.forEach(function (byte) {
                    binary += String.fromCharCode(byte);
                });

                output.value = btoa(binary);
                setMessage(message, "编码成功", "success");
            } catch (error) {
                output.value = "";
                setMessage(message, "编码失败：" + error.message, "error");
            }
        }

        function decode() {
            // 去掉空白与换行，兼容从别处粘贴时带上的格式
            const raw = input.value.replace(/\s+/g, "");

            if (!raw) {
                output.value = "";
                setMessage(message, "请输入需要解码的 Base64 文本", "error");
                return;
            }

            try {
                // URL 安全变体同样兼容：先把 - 与 _ 还原成 + 与 /
                const normalized = raw.replace(/-/g, "+").replace(/_/g, "/");
                const padded =
                    normalized + "=".repeat((4 - (normalized.length % 4)) % 4);

                const bytes = base64ToBytes(padded);
                output.value = new TextDecoder("utf-8", { fatal: true }).decode(bytes);

                setMessage(message, "解码成功", "success");
            } catch (error) {
                output.value = "";
                setMessage(message, "解码失败：内容不是有效的 Base64 或 UTF-8", "error");
            }
        }

        document.querySelectorAll("[data-base64-action]").forEach(function (button) {
            button.addEventListener("click", function () {
                const action = button.getAttribute("data-base64-action");

                if (action === "encode") encode();
                if (action === "decode") decode();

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

    window.ToolKit.register(bindBase64Tool);
})();
