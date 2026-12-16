/**
 * 工具 06 / 图片格式转换与压缩
 * FileReader 读取 -> Image 解码 -> Canvas 重绘 -> toBlob 导出，全程走 ObjectURL
 */

(function () {
    "use strict";

    const { setMessage, formatBytes } = window.ToolKit;

    // 格式标签：从 MIME 取后段并大写，用于预览区文案
    function formatLabel(mime) {
        const subtype = (mime.split("/")[1] || "").toUpperCase();

        // svg+xml 这类复合子类型只取主段，避免显示成 SVG+XML
        return subtype.split("+")[0];
    }

    function bindImageTool() {
        const drop = document.getElementById("imageDrop");
        const fileInput = document.getElementById("imageFile");
        const formatSelect = document.getElementById("imageFormat");
        const qualityRange = document.getElementById("imageQuality");
        const qualityValue = document.getElementById("imageQualityValue");
        const sourceStage = document.getElementById("imageSourceStage");
        const resultStage = document.getElementById("imageResultStage");
        const sourceMeta = document.getElementById("imageSourceMeta");
        const resultMeta = document.getElementById("imageResultMeta");
        const message = document.querySelector("[data-image-message]");
        const downloadButton = document.querySelector('[data-image-action="download"]');
        const resetButton = document.querySelector('[data-image-action="reset"]');

        if (!drop || !fileInput || !formatSelect) return;

        // 单张 20 MB 上限：再大容易在低配设备上解码卡顿
        const MAX_SIZE = 20 * 1024 * 1024;

        // 已加载的原图与导出结果，两者都要在重置时回收
        let sourceImage = null;
        let sourceUrl = null;
        let resultUrl = null;
        let resultBlob = null;
        // 记录导出结果的实际格式：WebP 不受支持时浏览器会回退成 PNG
        let resultType = null;
        // 每次转换递增，用于丢弃过期回调，避免快速切换格式时旧结果覆盖新结果
        let convertToken = 0;
        // 每次读取文件递增，用于丢弃上一张图片的延迟回调
        let loadToken = 0;

        function revoke(url) {
            if (url) URL.revokeObjectURL(url);
        }

        function clearStage(stage, placeholder) {
            if (!stage) return;

            stage.innerHTML = "";

            const empty = document.createElement("span");
            empty.className = "panel-thumb-empty";
            empty.textContent = placeholder;
            stage.appendChild(empty);
        }

        function showStage(stage, url) {
            if (!stage) return;

            stage.innerHTML = "";

            const image = document.createElement("img");
            image.src = url;
            // 预览图不参与懒加载，避免舞台内图片延迟出现
            image.loading = "eager";
            stage.appendChild(image);
        }

        function setDownloadEnabled(enabled) {
            if (downloadButton) downloadButton.disabled = !enabled;
        }

        // 质量滑块只对 JPEG / WebP 生效，PNG 是无损格式
        function syncQualityState() {
            const lossless = formatSelect.value === "image/png";

            if (qualityRange) qualityRange.disabled = lossless;
            if (qualityValue) {
                qualityValue.textContent = lossless ? "无损" : (qualityRange ? qualityRange.value : "");
            }
        }

        function resetResult() {
            revoke(resultUrl);

            // 作废仍在编码中的任务，避免清空后又被旧结果填上
            convertToken += 1;

            resultUrl = null;
            resultBlob = null;
            resultType = null;

            setDownloadEnabled(false);
            clearStage(resultStage, "等待转换");

            if (resultMeta) resultMeta.textContent = "";
        }

        function resetAll() {
            revoke(sourceUrl);
            revoke(resultUrl);

            // 同样作废进行中的编码与读取任务
            convertToken += 1;
            loadToken += 1;

            sourceUrl = null;
            resultUrl = null;
            resultBlob = null;
            resultType = null;
            sourceImage = null;

            fileInput.value = "";

            setDownloadEnabled(false);
            clearStage(sourceStage, "等待上传");
            clearStage(resultStage, "等待转换");

            if (sourceMeta) sourceMeta.textContent = "";
            if (resultMeta) resultMeta.textContent = "";
            setMessage(message, "", null);
        }

        // 导出：把原图绘制到同尺寸画布，再按目标格式编码
        function convert() {
            if (!sourceImage) return;

            const type = formatSelect.value;
            const quality = parseFloat(qualityRange ? qualityRange.value : "0.85");

            // 部分 SVG 未声明宽高，naturalWidth 可能为 0，画布尺寸为 0 时无法导出
            if (!sourceImage.naturalWidth || !sourceImage.naturalHeight) {
                setMessage(message, "图片尺寸异常，无法转换", "error");
                return;
            }

            const canvas = document.createElement("canvas");
            canvas.width = sourceImage.naturalWidth;
            canvas.height = sourceImage.naturalHeight;

            const ctx = canvas.getContext("2d");
            if (!ctx) {
                setMessage(message, "当前浏览器不支持 Canvas，无法转换", "error");
                return;
            }

            // JPEG 没有透明通道，透明像素会按黑色填充，必须先铺白底
            if (type === "image/jpeg") {
                ctx.fillStyle = "#FFFFFF";
                ctx.fillRect(0, 0, canvas.width, canvas.height);
            }

            ctx.drawImage(sourceImage, 0, 0);

            // 快速切换格式或拖动滑块会并发多次编码，只认最后一次的结果
            convertToken += 1;
            const token = convertToken;

            // PNG 忽略质量参数，传 undefined 更符合语义
            canvas.toBlob(
                function (blob) {
                    // 回调晚于新一轮转换时直接丢弃，避免预览被旧结果覆盖
                    if (token !== convertToken) return;

                    if (!blob) {
                        setMessage(message, "导出失败，请更换格式后重试", "error");
                        return;
                    }

                    revoke(resultUrl);

                    // 个别浏览器不支持 WebP 时会静默回退成 PNG，按实际类型提示，避免误导
                    const actualType = blob.type || type;

                    resultBlob = blob;
                    resultUrl = URL.createObjectURL(blob);
                    resultType = actualType;

                    showStage(resultStage, resultUrl);

                    if (resultMeta) {
                        resultMeta.textContent =
                            formatLabel(actualType) +
                            " · " +
                            canvas.width +
                            " × " +
                            canvas.height +
                            " · " +
                            formatBytes(blob.size);
                    }

                    setDownloadEnabled(true);

                    if (actualType !== type) {
                        setMessage(
                            message,
                            "当前浏览器不支持 " + formatLabel(type) + "，已按 " + formatLabel(actualType) + " 导出",
                            "error"
                        );
                        return;
                    }

                    setMessage(message, "转换完成", "success");
                },
                type,
                type === "image/png" ? undefined : quality
            );
        }

        // 读取文件：先校验类型与体积，再解码成 Image 供 Canvas 使用
        function loadFile(file) {
            if (!file) return;

            // 部分来源的拖拽文件不带 MIME，退回按扩展名判断
            const isImage =
                /^image\//.test(file.type) || /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(file.name || "");

            if (!isImage) {
                setMessage(message, "请选择图片文件", "error");
                return;
            }

            if (file.size > MAX_SIZE) {
                setMessage(message, "图片超过 20 MB，请先压缩后再上传", "error");
                return;
            }

            resetResult();

            // 连续上传多张图片时，只认最后一次读取的结果
            loadToken += 1;
            const token = loadToken;

            const reader = new FileReader();

            reader.onerror = function () {
                if (token !== loadToken) return;

                setMessage(message, "文件读取失败，请重试", "error");
            };

            reader.onload = function () {
                // 已有更新的读取任务时，丢弃这次的旧数据
                if (token !== loadToken) return;

                revoke(sourceUrl);
                sourceUrl = reader.result;

                const image = new Image();

                image.onload = function () {
                    if (token !== loadToken) return;

                    sourceImage = image;

                    showStage(sourceStage, sourceUrl);

                    if (sourceMeta) {
                        // file.type 为空时退回归档名后缀，避免元信息首段留白
                        const label =
                            formatLabel(file.type) ||
                            (file.name && file.name.split(".").pop().toUpperCase()) ||
                            "IMAGE";

                        sourceMeta.textContent =
                            label +
                            " · " +
                            image.naturalWidth +
                            " × " +
                            image.naturalHeight +
                            " · " +
                            formatBytes(file.size);
                    }

                    convert();
                };

                image.onerror = function () {
                    if (token !== loadToken) return;

                    sourceImage = null;
                    setMessage(message, "图片解码失败，文件可能已损坏", "error");
                };

                image.src = sourceUrl;
            };

            reader.readAsDataURL(file);
        }

        // 点击整块投放区即触发文件选择；input 由 label 包裹，无需额外绑定
        fileInput.addEventListener("change", function () {
            loadFile(fileInput.files && fileInput.files[0]);
        });

        // 拖拽：dragover 必须阻止默认行为，否则 drop 不会触发
        ["dragenter", "dragover"].forEach(function (name) {
            drop.addEventListener(name, function (event) {
                event.preventDefault();
                drop.classList.add("is-drag");
            });
        });

        ["dragleave", "dragend"].forEach(function (name) {
            drop.addEventListener(name, function (event) {
                // 指针从投放区移到内部子元素时也会触发 dragleave，
                // 判断离开目标是否仍在区域内，避免高亮反复闪烁
                if (event.relatedTarget && drop.contains(event.relatedTarget)) return;

                drop.classList.remove("is-drag");
            });
        });

        drop.addEventListener("drop", function (event) {
            event.preventDefault();
            drop.classList.remove("is-drag");

            const files = event.dataTransfer && event.dataTransfer.files;
            loadFile(files && files[0]);
        });

        formatSelect.addEventListener("change", function () {
            syncQualityState();

            // 换格式后旧结果已失效，重新转换一次保持预览与选择一致
            if (sourceImage) convert();
        });

        if (qualityRange) {
            qualityRange.addEventListener("input", function () {
                if (qualityValue) qualityValue.textContent = qualityRange.value;
            });

            // 拖动过程中不反复编码，松手后再转换，避免连续 toBlob 卡顿
            qualityRange.addEventListener("change", function () {
                if (sourceImage) convert();
            });
        }

        if (downloadButton) {
            downloadButton.addEventListener("click", function () {
                if (!resultUrl || !resultBlob) {
                    setMessage(message, "请先上传图片", "error");
                    return;
                }

                // 扩展名按实际导出格式取，避免回退时文件名与内容不符
                const mime = resultType || formatSelect.value;
                const extension = mime === "image/jpeg" ? "jpg" : mime.split("/")[1];

                const link = document.createElement("a");
                link.href = resultUrl;
                link.download = "converted." + extension;
                link.click();

                setMessage(message, "已开始下载", "success");
            });
        }

        if (resetButton) {
            resetButton.addEventListener("click", resetAll);
        }

        // 离开页面时回收 ObjectURL，避免内存被长期占用
        window.addEventListener("pagehide", function () {
            revoke(sourceUrl);
            revoke(resultUrl);
        });

        clearStage(sourceStage, "等待上传");
        clearStage(resultStage, "等待转换");
        syncQualityState();
        setDownloadEnabled(false);
    }

    window.ToolKit.register(bindImageTool);
})();
