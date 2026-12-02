/**
 * 工具 10 / ZIP 压缩与解压
 * 依赖 fflate，压缩与解压都在主线程同步完成，因此设总量上限
 */

(function () {
    "use strict";

    const { setMessage, formatBytes } = window.ToolKit;

    function bindZipTool() {
        const drop = document.getElementById("zipDrop");
        const fileInput = document.getElementById("zipFile");
        const list = document.getElementById("zipList");
        const count = document.getElementById("zipCount");
        const hint = document.getElementById("zipDropHint");
        const message = document.querySelector("[data-zip-message]");
        const runButton = document.querySelector('[data-zip-action="run"]');
        const tabs = document.querySelectorAll("[data-zip-tab]");

        if (!drop || !fileInput || !list) return;

        // 单次处理的原始数据上限：fflate 为同步计算，过大容易卡住界面
        const MAX_TOTAL = 200 * 1024 * 1024;
        // 解压侧再设一道闸，防止压缩炸弹把小 ZIP 解成海量数据
        const MAX_INFLATE = 300 * 1024 * 1024;
        const MAX_ENTRIES = 500;

        let mode = "pack";
        let busy = false;
        // 压缩侧存包装对象：重名文件需要改名，File 本身不可修改
        let packFiles = [];
        let archiveFile = null;
        // 解压结果持有 ObjectURL，重置时必须逐个回收
        let unpackItems = [];

        function revokeItems() {
            unpackItems.forEach(function (item) {
                if (item.url) URL.revokeObjectURL(item.url);
            });

            unpackItems = [];
        }

        function appendEmpty(text) {
            const empty = document.createElement("p");
            empty.className = "zip-empty";
            empty.textContent = text;
            list.appendChild(empty);
        }

        // 下载文件名不能带路径分隔符，否则部分浏览器会忽略整个文件名
        function downloadName(name) {
            return name.replace(/[/\\]/g, "_");
        }

        function createItem(name, sizeText, url) {
            const item = document.createElement("div");
            item.className = "zip-item";

            const nameCell = document.createElement("span");
            nameCell.className = "zip-item-name";
            nameCell.textContent = name;
            // 长路径被省略号截断时，悬停仍可看全名
            nameCell.title = name;

            const sizeCell = document.createElement("span");
            sizeCell.className = "zip-item-size";
            sizeCell.textContent = sizeText;

            item.appendChild(nameCell);
            item.appendChild(sizeCell);

            if (url) {
                const link = document.createElement("a");
                link.className = "zip-item-download";
                link.href = url;
                link.download = downloadName(name);
                link.textContent = "下载";
                item.appendChild(link);
            }

            return item;
        }

        function syncRunButton() {
            if (!runButton) return;

            const hasSource = mode === "pack" ? packFiles.length > 0 : !!archiveFile;
            runButton.disabled = busy || !hasSource;
        }

        function renderList() {
            list.innerHTML = "";

            if (mode === "pack") {
                if (packFiles.length === 0) {
                    appendEmpty("尚未选择文件");
                } else {
                    packFiles.forEach(function (item) {
                        list.appendChild(createItem(item.name, formatBytes(item.file.size), null));
                    });
                }

                if (count) count.textContent = packFiles.length + " 个文件";
                syncRunButton();
                return;
            }

            if (unpackItems.length === 0) {
                appendEmpty(
                    busy
                        ? "正在解压…"
                        : archiveFile
                          ? "点击解压后在此列出文件"
                          : "尚未选择 ZIP 文件"
                );
            } else {
                unpackItems.forEach(function (item) {
                    list.appendChild(createItem(item.name, formatBytes(item.size), item.url));
                });
            }

            if (count) count.textContent = unpackItems.length + " 个文件";
            syncRunButton();
        }

        // 重名时在扩展名前插入序号，避免 zipSync 的对象键互相覆盖
        function uniqueName(name, index) {
            const dot = name.lastIndexOf(".");

            if (dot <= 0) return name + " (" + index + ")";

            return name.slice(0, dot) + " (" + index + ")" + name.slice(dot);
        }

        function setMode(next) {
            if (busy || mode === next) return;

            mode = next;

            // 切换模式时清空另一侧的临时数据，避免两种状态互相污染
            packFiles = [];
            archiveFile = null;
            revokeItems();

            tabs.forEach(function (tab) {
                const active = tab.getAttribute("data-zip-tab") === next;

                tab.classList.toggle("is-active", active);
                tab.setAttribute("aria-selected", active ? "true" : "false");
            });

            if (next === "pack") {
                fileInput.removeAttribute("accept");
                fileInput.multiple = true;
                if (runButton) runButton.textContent = "压缩为 ZIP";
                if (hint) hint.textContent = "压缩模式：可多选任意文件，合计不超过 200 MB";
            } else {
                fileInput.setAttribute("accept", ".zip,application/zip");
                fileInput.multiple = false;
                if (runButton) runButton.textContent = "解压 ZIP";
                if (hint) hint.textContent = "解压模式：选择单个 ZIP 文件，解压后逐个下载";
            }

            fileInput.value = "";
            setMessage(message, "", null);
            renderList();
        }

        function handleFiles(fileList) {
            if (busy || !fileList || fileList.length === 0) return;

            if (mode === "pack") {
                const incoming = Array.prototype.slice.call(fileList);

                const currentTotal = packFiles.reduce(function (sum, item) {
                    return sum + item.file.size;
                }, 0);

                const incomingTotal = incoming.reduce(function (sum, file) {
                    return sum + file.size;
                }, 0);

                // 先校验再入列：超限时不把文件加进去，避免留下无法执行的状态
                if (currentTotal + incomingTotal > MAX_TOTAL) {
                    setMessage(message, "合计体积超过 200 MB，请减少文件后再打包", "error");
                    return;
                }

                incoming.forEach(function (file) {
                    let name = file.name;
                    let index = 2;

                    while (
                        packFiles.some(function (item) {
                            return item.name === name;
                        })
                    ) {
                        name = uniqueName(file.name, index);
                        index += 1;
                    }

                    packFiles.push({ name: name, file: file });
                });

                renderList();

                setMessage(
                    message,
                    "已选择 " + packFiles.length + " 个文件 · " + formatBytes(currentTotal + incomingTotal),
                    null
                );
                return;
            }

            const file = fileList[0];

            // 部分来源拖进来的文件没有 MIME，退回按扩展名判断
            const isZip = /\.zip$/i.test(file.name || "") || file.type === "application/zip";

            if (!isZip) {
                setMessage(message, "请选择 .zip 文件", "error");
                return;
            }

            if (file.size > MAX_TOTAL) {
                setMessage(message, "文件超过 200 MB，无法在本页解压", "error");
                return;
            }

            archiveFile = file;
            revokeItems();
            renderList();
            setMessage(message, "已载入 " + file.name + " · " + formatBytes(file.size), null);
        }

        function downloadBlob(blob, filename) {
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = url;
            link.download = filename;

            // Firefox 要求链接在文档内才会响应 click，用完立刻移除
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            // 立刻回收会打断下载，延后一拍再释放
            setTimeout(function () {
                URL.revokeObjectURL(url);
            }, 1000);
        }

        function setBusy(next) {
            busy = next;
            syncRunButton();
        }

        function packArchive() {
            setBusy(true);
            setMessage(message, "正在读取文件…", null);

            Promise.all(
                packFiles.map(function (item) {
                    return item.file.arrayBuffer().then(function (buffer) {
                        return { name: item.name, data: new Uint8Array(buffer) };
                    });
                })
            )
                .then(function (entries) {
                    const payload = {};

                    entries.forEach(function (entry) {
                        payload[entry.name] = entry.data;
                    });

                    let zipped = null;

                    try {
                        // level 6 是速度与压缩率的常用折中
                        zipped = fflate.zipSync(payload, { level: 6 });
                    } catch (error) {
                        zipped = null;
                    }

                    if (!zipped) {
                        setMessage(message, "打包失败，文件可能过大", "error");
                        return;
                    }

                    downloadBlob(new Blob([zipped], { type: "application/zip" }), "archive.zip");

                    setMessage(
                        message,
                        "已打包 " + entries.length + " 个文件 · " + formatBytes(zipped.length),
                        "success"
                    );
                })
                .catch(function () {
                    setMessage(message, "文件读取失败，请重试", "error");
                })
                .then(function () {
                    // 无论成功失败都恢复按钮，避免卡在禁用态
                    setBusy(false);
                });
        }

        function unpackArchive() {
            setBusy(true);
            setMessage(message, "正在解压…", null);
            revokeItems();
            renderList();

            archiveFile
                .arrayBuffer()
                .then(function (buffer) {
                    let entries = null;

                    try {
                        entries = fflate.unzipSync(new Uint8Array(buffer));
                    } catch (error) {
                        entries = null;
                    }

                    if (!entries) {
                        setMessage(message, "解压失败，文件可能已损坏或不是 ZIP", "error");
                        return;
                    }

                    // 目录条目没有内容，过滤掉后只展示真正的文件
                    const fileNames = Object.keys(entries).filter(function (name) {
                        return !name.endsWith("/");
                    });

                    if (fileNames.length === 0) {
                        setMessage(message, "压缩包内没有可解压的文件", "error");
                        return;
                    }

                    if (fileNames.length > MAX_ENTRIES) {
                        setMessage(message, "文件数量超过 " + MAX_ENTRIES + "，请拆分后再解压", "error");
                        return;
                    }

                    let total = 0;

                    for (let index = 0; index < fileNames.length; index += 1) {
                        total += entries[fileNames[index]].length;
                    }

                    if (total > MAX_INFLATE) {
                        setMessage(message, "解压后体积超过上限，已停止处理", "error");
                        return;
                    }

                    fileNames.forEach(function (name) {
                        const bytes = entries[name];

                        unpackItems.push({
                            name: name,
                            size: bytes.length,
                            url: URL.createObjectURL(
                                new Blob([bytes], { type: "application/octet-stream" })
                            )
                        });
                    });

                    setMessage(
                        message,
                        "已解压 " + fileNames.length + " 个文件 · " + formatBytes(total),
                        "success"
                    );
                })
                .catch(function () {
                    setMessage(message, "文件读取失败，请重试", "error");
                })
                .then(function () {
                    setBusy(false);
                    renderList();
                });
        }

        function run() {
            if (busy) return;

            if (typeof fflate === "undefined") {
                setMessage(message, "fflate 库未加载，请检查网络后刷新页面", "error");
                return;
            }

            if (mode === "pack") {
                if (packFiles.length === 0) {
                    setMessage(message, "请先选择需要打包的文件", "error");
                    return;
                }

                packArchive();
                return;
            }

            if (!archiveFile) {
                setMessage(message, "请先选择一个 ZIP 文件", "error");
                return;
            }

            unpackArchive();
        }

        tabs.forEach(function (tab) {
            tab.addEventListener("click", function () {
                setMode(tab.getAttribute("data-zip-tab"));
            });
        });

        fileInput.addEventListener("change", function () {
            handleFiles(fileInput.files);

            // 清空取值，使同一个文件再次选择时仍能触发 change
            fileInput.value = "";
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
                // 指针移到内部子元素同样会触发 dragleave，先判断是否仍在区域内
                if (event.relatedTarget && drop.contains(event.relatedTarget)) return;

                drop.classList.remove("is-drag");
            });
        });

        drop.addEventListener("drop", function (event) {
            event.preventDefault();
            drop.classList.remove("is-drag");

            if (event.dataTransfer && event.dataTransfer.files) {
                handleFiles(event.dataTransfer.files);
            }
        });

        document.querySelectorAll("[data-zip-action]").forEach(function (button) {
            button.addEventListener("click", function () {
                const action = button.getAttribute("data-zip-action");

                if (action === "run") run();

                if (action === "clear") {
                    packFiles = [];
                    archiveFile = null;
                    revokeItems();
                    fileInput.value = "";
                    renderList();
                    setMessage(message, "", null);
                }
            });
        });

        renderList();
    }

    window.ToolKit.register(bindZipTool);
})();
