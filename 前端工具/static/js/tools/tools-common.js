/**
 * 工具页公共函数
 * 状态提示、复制、字节格式化与 Base64 字节转换，供各工具模块共用
 */

(function () {
    "use strict";

    // 各工具模块登记自己的绑定函数，由 bindAll 统一执行
    const binders = [];

    function register(binder) {
        if (typeof binder === "function") binders.push(binder);
    }

    function bindAll() {
        binders.forEach(function (binder) {
            binder();
        });
    }

    // 状态提示：统一管理颜色语义，避免各工具各写一套
    function setMessage(element, text, type) {
        if (!element) return;

        element.textContent = text || "";
        element.classList.remove("is-error", "is-success");

        if (type === "error") element.classList.add("is-error");
        if (type === "success") element.classList.add("is-success");
    }

    // 复制文本：优先走剪贴板 API，不可用时回退到选中复制
    function copyText(text, onDone) {
        if (!text) {
            if (onDone) onDone(false);
            return;
        }

        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(text).then(
                function () {
                    if (onDone) onDone(true);
                },
                function () {
                    legacyCopy(text, onDone);
                }
            );
            return;
        }

        legacyCopy(text, onDone);
    }

    function legacyCopy(text, onDone) {
        const helper = document.createElement("textarea");
        helper.value = text;

        helper.style.position = "fixed";
        helper.style.top = "-1000px";
        helper.style.opacity = "0";

        document.body.appendChild(helper);
        helper.select();

        let ok = false;

        try {
            ok = document.execCommand("copy");
        } catch (error) {
            ok = false;
        }

        document.body.removeChild(helper);

        if (onDone) onDone(ok);
    }

    // Base64 标准表与 URL 安全表的差异只在最后两个字符
    function base64ToBytes(base64) {
        return Uint8Array.from(atob(base64), function (char) {
            return char.charCodeAt(0);
        });
    }

    // 体积展示：统一换算成 KB / MB，避免长串字节数影响阅读
    function formatBytes(bytes) {
        if (!bytes) return "0 KB";
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";

        return (bytes / (1024 * 1024)).toFixed(2) + " MB";
    }

    window.ToolKit = {
        register: register,
        bindAll: bindAll,
        setMessage: setMessage,
        copyText: copyText,
        base64ToBytes: base64ToBytes,
        formatBytes: formatBytes
    };
})();
