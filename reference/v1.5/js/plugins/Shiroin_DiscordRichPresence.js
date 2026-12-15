/*:
 * @target MZ
 * @plugindesc [v1.0.0] 可选的 Discord 状态显示；仅 NW.js，故障时自动停用。
 * @author Shiroin
 *
 * @help
 * 配置直接修改下方 CONFIG，图片文字组合修改 PRESETS，无插件参数、无插件指令。
 * discord-rpc 放在 js/libs/discord-rpc（自带 node_modules 依赖），和插件一样随补丁更新；
 * 路径按 index.html 所在目录计算，不读取 www 旁边的 node_modules。
 * 缺少该文件夹也可以正常玩游戏，只会在控制台记录停用原因。
 * 安卓 / 普通浏览器在入口直接退出，不加载依赖、不创建线程或监听器。
 *
 * 使用独立 Node Worker 运行 Discord 库。启动、通信或线程故障只停用本功能，
 * 不修改游戏原型、不拦截游戏错误、不等待 Discord 才启动游戏、不自动重连。
 * 老 NW.js 不支持 worker_threads 时也直接停用。
 * 请关闭旧 ODUE_discord 插件，避免旧插件继续报错或重复发送状态。
 * 玩家不显示时先看控制台：有「Discord 已接受状态」说明游戏这边已发送成功，
 * 多半是玩家在 Discord 设置 → 活动隐私里关了「分享我的活动」（Windows 实测）。
 *
 * 事件脚本（可选链保证安卓端也可直接使用）：
 *   globalThis.ShiroinDiscordRichPresence?.applyPreset("asaba");
 *   globalThis.ShiroinDiscordRichPresence?.applyPreset("default");
 *   globalThis.ShiroinDiscordRichPresence?.update("正在探索", "教堂");
 *   globalThis.ShiroinDiscordRichPresence?.setLargeImage("church", "正在教堂探索");
 *   globalThis.ShiroinDiscordRichPresence?.resetLargeImage();
 *   globalThis.ShiroinDiscordRichPresence?.hide();
 *   globalThis.ShiroinDiscordRichPresence?.show();
 *   globalThis.ShiroinDiscordRichPresence?.stop();
 *
 * applyPreset 按 PRESETS 的名称，一次性切换两行文字、大图和大图悬停文字，
 * 不会先发送新图片配旧文字。default 恢复初始文字及 Discord 应用图标。
 * 预设名不存在时仅记录日志并忽略；复制 asaba 条目即可添加自己的剧情预设。
 * update 修改两行文字，第二项省略时清空第二行；不会自动读取变量或地图。
 * setLargeImage 切换已上传到同一 Discord 应用的素材；第二项是悬停文字，
 * 省略时使用 CONFIG 中的默认悬停文字。resetLargeImage 清除自定义大图及其
 * 悬停文字，回到 Discord 应用本身的图标。每次重启初始化也不指定自定义大图。
 * hide 后更新文字或图片只保存最新选择，show 才重新显示。stop 本次运行不再恢复。
 * 连续更新合并为最新状态，最多每 15 秒发送一次；hide 也遵循发送间隔。
 * 状态和开关不写入存档。游玩时间从本次插件启动计算，隐藏期间仍计时。
 */
(() => {
    "use strict";

    // 第一件事就是排除安卓、浏览器及其他非 NW.js 环境。
    if (typeof process !== "object" || !process.versions || !process.versions.nw ||
        typeof require !== "function") return;

    // ==================== 在这里修改配置 ====================
    const CONFIG = {
        enabled: true,
        applicationId: "1375675820382883900",
        details: "Playing with Imouto!",          // 第一行；最多 128 字符
        state: "",         // 第二行；留空不显示
        largeImageKey: "",                       // 默认不指定大图，使用 Discord 应用图标
        largeImageText: "Playing a game",
        smallImageKey: "",
        smallImageText: "",
        buttons: [                              // 最多两个；不需要按钮时改成 []
            { label: "Download this game!", url: "https://nlch.itch.io/sister" }
        ],
        showPlaytime: true,
        startupTimeoutMs: 15000,
        requestTimeoutMs: 10000,
        updateIntervalMs: 15000
    };

    // 图片与文字组合：事件只需 applyPreset("名称")。新增条目时四个字段都填写。
    // 图片名称对应同一 Discord 应用中已上传的素材；空字符串使用应用默认图标。
    const PRESETS = {
        default: {
            details: CONFIG.details,  // 状态第一行，最多 128 字符
            state: CONFIG.state,     // 状态第二行，最多 128 字符；留空不显示
            largeImageKey: "",
            largeImageText: ""      // 鼠标悬停文字，最多 128 字符
        },
        asaba: {                                
            details: "Feeding ASABA",           
            state: "But ASABA doesn't seem happy",                  
            largeImageKey: "asaba",              
            largeImageText: "Maybe try feeding her some strawberries"      
        },
        wakeupimouto: {                               
            details: "Trying hard to wake up Imouto",          
            state: "",                   
            largeImageKey: "wakeupimouto",             
            largeImageText: "Squish Imouto's cheeks more!"     
        },
        dungeonbattle: {                               
            details: "Fighting hard in the dungeon!",          
            state: "",                   
            largeImageKey: "dungeonbattle",             
            largeImageText: "Onii-chan is feeling good!"     
        },
        askimouto: {                               
            details: "Chatting with Imouto!",          
            state: "",                   
            largeImageKey: "askimouto",             
            largeImageText: "We talked about some naughty stuff…"     
        },
        cook: {                               
            details: "Making dinner for Imouto!",          
            state: "",                   
            largeImageKey: "cook",             
            largeImageText: "Looks delicious!"     
        },
        imoutolecture: {                               
            details: "Getting lectured by Imouto!",          
            state: "",                   
            largeImageKey: "imoutolecture",             
            largeImageText: "No Horny!"     
        }
    };
    // ========================================================

    if (!CONFIG.enabled) return;

    const TAG = "[Shiroin_DiscordRichPresence]";
    let worker = null;
    let stopped = false;
    let startupTimer = null;

    function stop(reason) {
        if (stopped) return;
        stopped = true;
        clearTimeout(startupTimer);
        window.removeEventListener("unload", onUnload);
        console.warn(TAG, "已停用，本次运行不再连接。", reason);
        if (worker) {
            try {
                Promise.resolve(worker.terminate()).catch(error => {
                    console.warn(TAG, "线程清理失败。", error);
                });
            } catch (error) {
                console.warn(TAG, "线程清理失败。", error);
            }
        }
    }

    function onUnload() {
        stop("游戏窗口关闭。");
    }

    function send(message) {
        if (stopped || !worker) return;
        try {
            worker.postMessage(message);
        } catch (error) {
            stop(error);
        }
    }

    // 仅提供事件脚本接口；停用后的调用直接返回，不影响事件后续命令。
    globalThis.ShiroinDiscordRichPresence = Object.freeze({
        applyPreset(name) {
            if (stopped) return;
            if (typeof name !== "string" || !Object.prototype.hasOwnProperty.call(PRESETS, name)) {
                console.warn(TAG, "未找到状态预设，已忽略：", name);
                return;
            }
            send({ type: "preset", preset: PRESETS[name] });
        },
        update(details, state = "") { send({ type: "update", details, state }); },
        setLargeImage(key, text = CONFIG.largeImageText) {
            send({ type: "large-image", key, text });
        },
        resetLargeImage() {
            send({ type: "large-image", key: "", text: "" });
        },
        hide() { send({ type: "hide" }); },
        show() { send({ type: "show" }); },
        stop() { stop("由脚本主动停止。"); }
    });

    try {
        const { Worker } = require("worker_threads");
        const path = require("path");
        // 库放在 index.html 同级的 js/libs/discord-rpc（自带 node_modules），随日常补丁分发。
        // 这里只解析路径，第三方库本身必须在线程内加载，避免初始化故障进入游戏。
        const rpcPath = require.resolve(path.join(path.dirname(process.mainModule.filename), "js", "libs", "discord-rpc"));
        // NW.js 的线程异常不一定通过 Worker.error 返回，在线程内部主动报告。
        // 这些监听只属于后台线程，不拦截主游戏的任何错误。
        const workerSource = `
            const { parentPort } = require("worker_threads");
            const reportFailure = error => parentPort.postMessage({
                type: "failure", reason: String(error && error.message || error)
            });
            process.on("uncaughtException", reportFailure);
            process.on("unhandledRejection", reportFailure);
            try { (${runDiscordWorker.toString()})(); }
            catch (error) { reportFailure(error); }
        `;
        // Discord 要求非零 pid；NW.js 渲染进程自身的 pid 在 Mac / Windows 上都已实测能显示。
        const pid = process.pid;
        worker = new Worker(workerSource, {
            eval: true,
            workerData: { config: CONFIG, rpcPath, pid, startedAt: Date.now() }
        });
        worker.on("error", error => stop(error));
        worker.on("exit", code => stop("后台线程退出，代码：" + code));
        worker.on("message", message => {
            if (stopped) return;
            if (message.type === "ready") {
                clearTimeout(startupTimer);
                console.info(TAG, "Discord 已连接，账号：", message.user || "未知", "，报告进程：", message.pid);
            } else if (message.type === "sent") {
                // Discord 回传的是它实际接受的状态；能看到这条说明发送成功，不显示要查 Discord 端设置。
                if (message.hidden) console.info(TAG, "Discord 已清除状态。");
                else console.info(TAG, "Discord 已接受状态：", message.result);
            } else if (message.type === "failure") {
                stop(message.reason);
            }
        });
        startupTimer = setTimeout(() => stop("初始化或连接超时。"), CONFIG.startupTimeoutMs);
        window.addEventListener("unload", onUnload);
        worker.unref();
    } catch (error) {
        stop(error);
    }

    // 此函数整体作为 Worker 源码运行，不接触 RPG Maker 或窗口对象。
    function runDiscordWorker() {
        "use strict";
        const { parentPort, workerData } = require("worker_threads");
        const { URL } = require("url"); // NW.js 的 Node Worker 不提供全局 URL。
        const { config, rpcPath, pid, startedAt } = workerData;
        const rpc = require(rpcPath);
        const client = new rpc.Client({ transport: "ipc" });
        let ready = false;
        let failed = false;
        let hidden = false;
        let dirty = true;
        let sending = false;
        let lastSentAt = 0;
        let updateTimer = null;
        let requestTimer = null;

        function fail(error) {
            if (failed) return;
            failed = true;
            clearTimeout(updateTimer);
            clearTimeout(requestTimer);
            parentPort.postMessage({ type: "failure", reason: String(error && error.message || error) });
            // 主线程收到通知后 terminate，连同库内部计时器和连接一起释放。
        }

        function text(value, limit) {
            if (typeof value !== "string" || value.length > limit) {
                throw new Error("Discord 文本必须是字符串，且不超过 " + limit + " 字符。");
            }
            return value || undefined;
        }

        function activity() {
            const result = {
                details: text(config.details, 128),
                state: text(config.state, 128)
            };
            if (config.showPlaytime) result.startTimestamp = startedAt;
            if (config.largeImageKey) {
                result.largeImageKey = text(config.largeImageKey, 256);
                result.largeImageText = text(config.largeImageText, 128);
            }
            if (config.smallImageKey) {
                result.smallImageKey = text(config.smallImageKey, 256);
                result.smallImageText = text(config.smallImageText, 128);
            }
            if (config.buttons.length) {
                if (config.buttons.length > 2) throw new Error("Discord 按钮最多两个。");
                result.buttons = config.buttons.map(button => {
                    const label = text(button.label, 32);
                    const url = new URL(button.url);
                    if (!label || !["https:", "http:"].includes(url.protocol)) {
                        throw new Error("Discord 按钮需要名称及 http/https 链接。");
                    }
                    return { label, url: url.href };
                });
            }
            return result;
        }

        async function flush() {
            if (failed || !ready || sending || !dirty || updateTimer) return;
            const delay = config.updateIntervalMs - (Date.now() - lastSentAt);
            if (delay > 0) {
                updateTimer = setTimeout(() => { updateTimer = null; flush(); }, delay);
                return;
            }
            sending = true;
            dirty = false;
            lastSentAt = Date.now();
            requestTimer = setTimeout(() => fail(new Error("Discord 状态发送超时。")), config.requestTimeoutMs);
            try {
                const sentHidden = hidden;
                const result = sentHidden ? await client.clearActivity(pid) : await client.setActivity(activity(), pid);
                if (!failed) parentPort.postMessage({ type: "sent", hidden: sentHidden, result });
            } catch (error) {
                fail(error);
            } finally {
                clearTimeout(requestTimer);
                sending = false;
            }
            if (!failed) flush();
        }

        client.on("error", fail);
        client.on("disconnected", () => fail(new Error("Discord 连接已断开。")));
        parentPort.on("message", message => {
            if (failed) return;
            try {
                if (message.type === "preset") {
                    const preset = message.preset;
                    text(preset.details, 128);
                    text(preset.state, 128);
                    text(preset.largeImageKey, 256);
                    text(preset.largeImageText, 128);
                    config.details = preset.details;
                    config.state = preset.state;
                    config.largeImageKey = preset.largeImageKey;
                    config.largeImageText = preset.largeImageText;
                    if (hidden) return;
                } else if (message.type === "update") {
                    text(message.details, 128);
                    text(message.state, 128);
                    config.details = message.details;
                    config.state = message.state;
                    if (hidden) return;
                } else if (message.type === "large-image") {
                    text(message.key, 256);
                    text(message.text, 128);
                    config.largeImageKey = message.key;
                    config.largeImageText = message.text;
                    if (hidden) return;
                } else if (message.type === "hide") {
                    hidden = true;
                } else if (message.type === "show") {
                    hidden = false;
                } else return;
                dirty = true;
                flush();
            } catch (error) {
                fail(error);
            }
        });

        if (!/^\d{17,20}$/.test(config.applicationId)) throw new Error("Application ID 格式错误。");
        activity(); // 配置错误在连接前发现；异常只会结束此线程。
        client.login({ clientId: config.applicationId }).then(() => {
            if (failed) return;
            ready = true;
            // 记录连上的是哪个账号，排查多开 Discord（正式版/PTB/Canary）或第三方客户端。
            const user = client.user || {};
            parentPort.postMessage({ type: "ready", user: user.username || user.global_name || "", pid });
            flush();
        }).catch(fail);
    }
})();
