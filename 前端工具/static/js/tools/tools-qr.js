/**
 * 工具 05 / 二维码生成器
 * 使用 qrcode.js 的 canvas 模式，便于直接导出 PNG
 */

(function () {
    "use strict";

    const { setMessage } = window.ToolKit;

    function bindQrTool() {
        const input = document.getElementById("qrInput");
        const holder = document.getElementById("qrCanvasHolder");
        const message = document.querySelector("[data-qr-message]");

        if (!input || !holder) return;

        let timer = null;

        function clearHolder() {
            holder.innerHTML = "";
        }

        function generate() {
            const text = input.value.trim();

            if (!text) {
                clearHolder();
                holder.textContent = "等待输入内容";
                setMessage(message, "", null);
                return;
            }

            if (typeof QRCode === "undefined") {
                clearHolder();
                holder.textContent = "生成库未加载";
                setMessage(message, "二维码库未加载，请检查网络后刷新页面", "error");
                return;
            }

            clearHolder();

            try {
                new QRCode(holder, {
                    text: text,
                    width: 240,
                    height: 240,
                    // 深色码点用画布色，底色用正文色，兼顾识别率与整体观感
                    colorDark: "#0a0a0b",
                    colorLight: "#f1f1f2",
                    correctLevel: QRCode.CorrectLevel.M
                });

                setMessage(message, "已生成", "success");
            } catch (error) {
                clearHolder();
                holder.textContent = "生成失败";
                setMessage(message, "内容过长，无法生成二维码", "error");
            }
        }

        // 输入防抖：连续键入时只在停顿后生成一次
        input.addEventListener("input", function () {
            if (timer) clearTimeout(timer);

            timer = setTimeout(generate, 300);
        });

        document.querySelectorAll("[data-qr-action]").forEach(function (button) {
            button.addEventListener("click", function () {
                const action = button.getAttribute("data-qr-action");

                if (action === "download") {
                    const canvas = holder.querySelector("canvas");
                    const image = holder.querySelector("img");

                    if (canvas) {
                        const link = document.createElement("a");
                        link.download = "qrcode.png";
                        link.href = canvas.toDataURL("image/png");
                        link.click();

                        setMessage(message, "已导出 PNG", "success");
                        return;
                    }

                    // img 模式（dataURL）直接触发下载，兼容不同版本的 qrcode.js
                    if (image) {
                        const link = document.createElement("a");
                        link.download = "qrcode.png";
                        link.href = image.src;
                        link.click();

                        setMessage(message, "已导出 PNG", "success");
                        return;
                    }

                    setMessage(message, "请先输入内容生成二维码", "error");
                }

                if (action === "clear") {
                    input.value = "";
                    clearHolder();
                    holder.textContent = "等待输入内容";
                    setMessage(message, "", null);
                    input.focus();
                }
            });
        });

        holder.textContent = "等待输入内容";
    }

    window.ToolKit.register(bindQrTool);
})();
