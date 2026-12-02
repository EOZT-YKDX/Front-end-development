/**
 * 工具 03 / JWT 解析
 * 仅解码 Header 与 Payload，不校验签名，所有计算都在本地完成
 */

(function () {
    "use strict";

    const { setMessage, base64ToBytes } = window.ToolKit;

    function bindJwtTool() {
        const input = document.getElementById("jwtInput");
        const headerBox = document.getElementById("jwtHeader");
        const payloadBox = document.getElementById("jwtPayload");
        const message = document.querySelector("[data-jwt-message]");

        if (!input || !headerBox || !payloadBox) return;

        // Base64Url 解码：还原字符表并补齐 padding 后再转 UTF-8
        function decodeSegment(segment) {
            const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
            const padded =
                normalized + "=".repeat((4 - (normalized.length % 4)) % 4);

            const bytes = base64ToBytes(padded);

            return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        }

        function parse() {
            const token = input.value.trim().replace(/\s+/g, "");

            headerBox.textContent = "等待解析";
            payloadBox.textContent = "等待解析";

            if (!token) {
                setMessage(message, "请粘贴 JWT", "error");
                return;
            }

            const segments = token.split(".");

            if (segments.length < 2) {
                setMessage(message, "格式错误：JWT 至少包含两段（Header 与 Payload）", "error");
                return;
            }

            try {
                const headerJson = JSON.parse(decodeSegment(segments[0]));
                const payloadJson = JSON.parse(decodeSegment(segments[1]));

                headerBox.textContent = JSON.stringify(headerJson, null, 2);
                payloadBox.textContent = JSON.stringify(payloadJson, null, 2);

                // 附带过期时间提示，便于快速判断 token 是否可用
                if (payloadJson && typeof payloadJson.exp === "number") {
                    const expired = payloadJson.exp * 1000 < Date.now();

                    setMessage(
                        message,
                        expired ? "解析成功，但该 Token 已过期" : "解析成功",
                        expired ? "error" : "success"
                    );
                    return;
                }

                setMessage(message, "解析成功", "success");
            } catch (error) {
                headerBox.textContent = "等待解析";
                payloadBox.textContent = "等待解析";
                setMessage(message, "解析失败：Header 或 Payload 不是有效的 JSON", "error");
            }
        }

        // 输入即解析，失败时保留上一次的错误提示不会造成闪烁
        input.addEventListener("input", parse);
    }

    window.ToolKit.register(bindJwtTool);
})();
