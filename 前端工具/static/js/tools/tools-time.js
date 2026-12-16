/**
 * 工具 08 / 时间戳转换
 * 自动识别 10 位（秒）与 13 位（毫秒），统一输出 YYYY-MM-DD HH:mm:ss
 */

(function () {
    "use strict";

    const { setMessage } = window.ToolKit;

    // 统一补零：日期与时间各段固定两位，保证等宽对齐
    function pad2(value) {
        return value < 10 ? "0" + value : String(value);
    }

    // 输出格式统一为 YYYY-MM-DD HH:mm:ss
    function formatDateTime(date) {
        return (
            date.getFullYear() +
            "-" +
            pad2(date.getMonth() + 1) +
            "-" +
            pad2(date.getDate()) +
            " " +
            pad2(date.getHours()) +
            ":" +
            pad2(date.getMinutes()) +
            ":" +
            pad2(date.getSeconds())
        );
    }

    function bindTimeTool() {
        const nowBox = document.getElementById("timeNow");
        const nowMeta = document.getElementById("timeNowMeta");
        const stampInput = document.getElementById("timeStampInput");
        const dateInput = document.getElementById("timeDateInput");
        const stampResult = document.getElementById("timeStampResult");
        const dateResult = document.getElementById("timeDateResult");
        const message = document.querySelector("[data-time-message]");

        if (!nowBox || !stampInput || !dateInput) return;

        // 时间戳转日期：按位数判断单位，10 位按秒、13 位按毫秒
        function stampToDate() {
            const raw = stampInput.value.trim();

            if (!raw) {
                stampResult.textContent = "等待输入";
                return;
            }

            // 只接受纯数字，允许负值以兼容 1970 年之前的日期
            if (!/^-?\d+$/.test(raw)) {
                stampResult.textContent = "格式错误：请输入纯数字时间戳";
                setMessage(message, "时间戳只能包含数字", "error");
                return;
            }

            const digits = raw.replace("-", "").length;

            // 位数不足 10 位按秒补算，超过 10 位按毫秒处理，避免误判
            const millis = digits <= 10 ? Number(raw) * 1000 : Number(raw);
            const date = new Date(millis);

            if (isNaN(date.getTime())) {
                stampResult.textContent = "无效时间戳";
                setMessage(message, "时间戳超出可表示范围", "error");
                return;
            }

            // 输出统一为 YYYY-MM-DD HH:mm:ss，单位识别结果放到提示行，避免污染结果本身
            stampResult.textContent = formatDateTime(date);
            setMessage(message, "已按" + (digits <= 10 ? "秒" : "毫秒") + "解析", "success");
        }

        // 日期转时间戳：按本机时区解析，与页面显示的本地时间保持一致
        function dateToStamp() {
            const raw = dateInput.value.trim();

            if (!raw) {
                dateResult.textContent = "等待输入";
                return;
            }

            // 支持 2026-01-01 00:00:00 与 2026/01/01 00:00:00 两种常见写法
            const normalized = raw.replace(/\//g, "-").replace("T", " ");
            const match = normalized.match(
                /^(\d{4})-(\d{1,2})-(\d{1,2})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/
            );

            if (!match) {
                dateResult.textContent = "格式错误：请按 YYYY-MM-DD HH:mm:ss 输入";
                setMessage(message, "日期格式不正确", "error");
                return;
            }

            const hour = Number(match[4] || 0);
            const minute = Number(match[5] || 0);
            const second = Number(match[6] || 0);

            // 时、分、秒越界同样会被 Date 静默进位，先行拦截
            if (hour > 23 || minute > 59 || second > 59) {
                dateResult.textContent = "无效时间：时分秒超出范围";
                setMessage(message, "时间不存在，请检查时分秒", "error");
                return;
            }

            const date = new Date(
                Number(match[1]),
                Number(match[2]) - 1,
                Number(match[3]),
                hour,
                minute,
                second
            );

            // 月份或日期越界时 Date 会向前进位，这里回读校验防止静默出错
            if (
                isNaN(date.getTime()) ||
                date.getMonth() !== Number(match[2]) - 1 ||
                date.getDate() !== Number(match[3])
            ) {
                dateResult.textContent = "无效日期";
                setMessage(message, "日期不存在，请检查月份与天数", "error");
                return;
            }

            dateResult.textContent = "秒：" + Math.floor(date.getTime() / 1000) + "\n毫秒：" + date.getTime();
            setMessage(message, "", null);
        }

        // 当前时间戳：每秒刷新一次，同时展示对应的本地时间
        function tickNow() {
            const now = new Date();

            nowBox.textContent = Math.floor(now.getTime() / 1000);
            if (nowMeta) nowMeta.textContent = formatDateTime(now);
        }

        tickNow();
        setInterval(tickNow, 1000);

        stampInput.addEventListener("input", stampToDate);
        dateInput.addEventListener("input", dateToStamp);

        document.querySelectorAll("[data-time-action]").forEach(function (button) {
            button.addEventListener("click", function () {
                const action = button.getAttribute("data-time-action");

                if (action === "now") {
                    const now = new Date();

                    // 快捷按钮同时填充两个输入框，方便直接拿到可用的对照值
                    stampInput.value = String(now.getTime());
                    dateInput.value = formatDateTime(now);

                    stampToDate();
                    dateToStamp();
                    setMessage(message, "已填入当前时间", "success");
                }

                if (action === "clear") {
                    stampInput.value = "";
                    dateInput.value = "";
                    stampResult.textContent = "等待输入";
                    dateResult.textContent = "等待输入";
                    setMessage(message, "", null);
                    stampInput.focus();
                }
            });
        });
    }

    window.ToolKit.register(bindTimeTool);
})();
