//=============================================================================
// Shiroin_SaveWriteRetry.js
//=============================================================================
/*:
 * @target MZ
 * @plugindesc [v1.2] 本地存档写入失败重试 + 启动配置写入失败兜底
 * @author shiroin
 *
 * @help Shiroin_SaveWriteRetry.js
 *
 * Windows 上的同步盘、杀毒软件或只读属性可能暂时阻止覆盖存档文件。
 * 本插件会对这类可恢复错误进行三次短暂重试；持续失败时根据
 * ConfigManager.language 以简中、日语或英语弹窗提醒玩家（其他语言回退英语）。
 * 其他文件系统错误（如部分磁盘上建 save 文件夹报 EINVAL、磁盘已满 ENOSPC）
 * 重试无用，不重试，直接按写入失败提示并处理。磁盘已满单独提示清理空间
 * （简中、日语、英语，其他语言回退英语）。
 *
 * 提醒频率：玩家在存档界面手动存档失败时每次都弹窗，避免误以为已存上；
 * 自动存档和下面的后台写入每次运行只弹一次，免得每次切换地图都被打断。
 *
 * config、全局存档索引和 Drill 全局配置属于后台写入，失败后会停止继续写入，
 * 但不会中断游戏流程。玩家主动保存游戏时仍会把失败交回存档界面，避免
 * 将未写入的数据误报为保存成功。
 */

(() => {
    "use strict";

    if (
        typeof StorageManager === "undefined" ||
        typeof StorageManager.fsWriteFile !== "function" ||
        typeof require !== "function"
    ) {
        return;
    }

    const RETRY_DELAYS = [50, 150, 350];
    const RETRYABLE_CODES = {
        EPERM: true,
        EACCES: true,
        EBUSY: true,
        EROFS: true
    };

    const guard = window.ShiroinSaveWriteGuard = window.ShiroinSaveWriteGuard || {};
    guard.notificationShown = !!guard.notificationShown;
    guard.backgroundWriteBlocked = !!guard.backgroundWriteBlocked;
    guard.reportedFailures = guard.reportedFailures || {};

    const isRetryable = error => !!(error && RETRYABLE_CODES[error.code]);
    // 文件系统报的错(带 code+syscall，如 mkdir 的 EINVAL、磁盘满 ENOSPC)都算“写不进去”：
    // 不可重试的不重试，但同样提示玩家并停掉后台写入，不让它崩游戏。程序错误(TypeError 等)照常抛出。
    const isWriteFailure = error => !!(error && typeof error.code === "string" &&
        (RETRYABLE_CODES[error.code] || typeof error.syscall === "string"));

    const makeWritable = filePath => {
        if (!filePath) return;
        try {
            const fs = require("fs");
            if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
                fs.chmodSync(filePath, 0o666);
            }
        } catch (error) {
            // chmod is only a best-effort recovery step; the retry keeps the original error semantics.
        }
    };

    const waitSynchronously = milliseconds => {
        try {
            if (typeof SharedArrayBuffer !== "undefined" && typeof Atomics !== "undefined") {
                const buffer = new SharedArrayBuffer(4);
                Atomics.wait(new Int32Array(buffer), 0, 0, milliseconds);
                return;
            }
        } catch (error) {
            // Some renderer contexts disallow Atomics.wait on the main thread.
        }
        const endTime = Date.now() + milliseconds;
        while (Date.now() < endTime) {
            // MZ's local file writer is synchronous, so keep a short fallback for restricted renderers.
        }
    };

    // 同一次失败可能先后经过内层 fsWriteFile 和外层 saveToLocalFile，打标记避免连弹两次
    const NOTIFIED = typeof Symbol === "function" ? Symbol("shiroinWriteFailureNotified") : "__shiroinWriteFailureNotified";

    // 玩家在存档界面主动存 fileN 槽：每次失败都提醒；自动存档、config、global、Drill 全局存档只提醒一次
    const isManualSave = saveName =>
        typeof Scene_Save === "function" &&
        typeof SceneManager !== "undefined" &&
        SceneManager._scene instanceof Scene_Save &&
        /^file\d+$/.test(String(saveName));

    // 磁盘已满：空间清出来之前什么都存不上，提示清理空间而不是移动文件夹
    const diskFullMessages = (errorCode, filePath) => ({
        0: [
            "磁盘空间不足，存档没有写入",
            "",
            "游戏所在的磁盘已经没有剩余空间，存档和设置都无法写入。",
            "游戏仍可继续运行，但在腾出空间之前，进度和设置都不会被保存。",
            "",
            "请删除不需要的文件，为游戏所在的磁盘腾出空间后再存档。",
            "",
            `错误代码：${errorCode}`,
            `文件：${filePath}`
        ],
        1: [
            "ディスクの空き容量が不足しているため、セーブできませんでした",
            "",
            "ゲームがあるドライブに空き容量がなく、セーブデータや設定を書き込めません。",
            "ゲームは続行できますが、空き容量を確保するまで進行状況と設定は保存されません。",
            "",
            "不要なファイルを削除してドライブの空き容量を確保してから、もう一度セーブしてください。",
            "",
            `エラーコード：${errorCode}`,
            `ファイル：${filePath}`
        ],
        2: [
            "Not enough disk space - the game was not saved",
            "",
            "The drive where the game is installed is full, so save data and settings cannot be",
            "written. You may continue playing, but your progress and settings will not be saved",
            "until space is freed.",
            "",
            "Delete files you no longer need to free up space on that drive, then save again.",
            "",
            `Error: ${errorCode}`,
            `File: ${filePath}`
        ]
    });

    const showWriteFailure = (error, filePath, force = false) => {
        const errorCode = error && error.code ? error.code : "UNKNOWN";
        const diagnosticKey = errorCode + ":" + filePath;
        if (!guard.reportedFailures[diagnosticKey]) {
            guard.reportedFailures[diagnosticKey] = true;
            console.error("[Shiroin_SaveWriteRetry] Save write failed:", filePath, error);
        }
        if (error && typeof error === "object" && error[NOTIFIED]) return;
        if (guard.notificationShown && !force) return;
        guard.notificationShown = true;
        if (error && typeof error === "object") {
            try { error[NOTIFIED] = true; } catch (markError) { /* 冻结对象标不上就算了 */ }
        }
        if (typeof window === "undefined" || typeof window.alert !== "function") return;
        const language = typeof ConfigManager !== "undefined"
            ? Number(ConfigManager.language)
            : 2;
        if (errorCode === "ENOSPC") {
            const diskFull = diskFullMessages(errorCode, filePath);
            window.alert((diskFull[language] || diskFull[2]).join("\n"));
            return;
        }
        const messages = {
            0: [
                "无法创建存档配置文件",
                "",
                "游戏没有当前文件夹的写入权限，因此无法创建存档或保存设置。",
                "游戏仍可继续运行，但本次进度和设置将无法保存。",
                "",
                "请将完整游戏文件夹移动到可写入的位置（例如 D:\\Games），",
                "或在安全软件中允许游戏程序写入文件，然后重新启动游戏。",
                "",
                `错误代码：${errorCode}`,
                `文件：${filePath}`
            ],
            1: [
                "セーブ設定ファイルを作成できませんでした",
                "",
                "ゲームに現在のフォルダーへの書き込み権限がないため、",
                "セーブデータや設定ファイルを作成できません。",
                "ゲームは続行できますが、今回の進行状況と設定は保存されません。",
                "",
                "ゲームフォルダー全体を書き込み可能な場所（例：D:\\Games）へ移動するか、",
                "セキュリティソフトでゲームによるファイル書き込みを許可してから、",
                "ゲームを再起動してください。",
                "",
                `エラーコード：${errorCode}`,
                `ファイル：${filePath}`
            ],
            2: [
                "Unable to create save/configuration files",
                "",
                "The game does not have permission to write to the current folder, so it cannot",
                "create save data or store settings. You may continue playing, but your progress",
                "and settings from this session cannot be saved.",
                "",
                "Move the entire game folder to a writable location (for example, D:\\Games),",
                "or allow the game to write files in your security software, then restart the game.",
                "",
                `Error: ${errorCode}`,
                `File: ${filePath}`
            ]
        };
        window.alert((messages[language] || messages[2]).join("\n"));
    };

    const runWithRetry = (writeAction, filePath, suppressFailure) => {
        for (let attempt = 0; ; attempt++) {
            try {
                const result = writeAction();
                guard.backgroundWriteBlocked = false;
                return result;
            } catch (error) {
                if (!isWriteFailure(error)) throw error;
                if (!isRetryable(error) || attempt >= RETRY_DELAYS.length) {
                    showWriteFailure(error, filePath);
                    guard.backgroundWriteBlocked = true;
                    if (suppressFailure) return false;
                    throw error;
                }
                makeWritable(filePath);
                waitSynchronously(RETRY_DELAYS[attempt]);
            }
        }
    };

    // Retry only the write itself, preserving MZ's original backup/restore transaction.
    const originalFsWriteFile = StorageManager.fsWriteFile;
    StorageManager.fsWriteFile = function(filePath, data) {
        return runWithRetry(
            () => originalFsWriteFile.call(this, filePath, data),
            filePath,
            false
        );
    };

    // The whole local transaction can also fail in mkdir/rename/unlink before fsWriteFile.
    const originalSaveToLocalFile = StorageManager.saveToLocalFile;
    StorageManager.saveToLocalFile = function(saveName, zip) {
        const filePath = this.filePath(saveName);
        const manual = isManualSave(saveName);
        let result;
        try {
            result = originalSaveToLocalFile.call(this, saveName, zip);
        } catch (error) {
            if (isWriteFailure(error)) showWriteFailure(error, filePath, manual);
            throw error;
        }
        return Promise.resolve(result).catch(error => {
            if (isWriteFailure(error)) showWriteFailure(error, filePath, manual);
            throw error;
        });
    };

    // ConfigManager.save does not observe its Promise. Resolve permission failures here so
    // startup/default-language config creation cannot become an unhandled rejection.
    const originalSaveObject = StorageManager.saveObject;
    StorageManager.saveObject = function(saveName, object) {
        if (saveName === "config" && guard.backgroundWriteBlocked) {
            return Promise.resolve(false);
        }

        let result;
        try {
            result = originalSaveObject.call(this, saveName, object);
        } catch (error) {
            if (saveName === "config" && isWriteFailure(error)) {
                guard.backgroundWriteBlocked = true;
                showWriteFailure(error, this.filePath(saveName));
                return Promise.resolve(false);
            }
            throw error;
        }

        if (saveName !== "config") return result;
        return Promise.resolve(result).catch(error => {
            if (!isWriteFailure(error)) throw error;
            guard.backgroundWriteBlocked = true;
            showWriteFailure(error, this.filePath(saveName));
            return false;
        });
    };

    // MZ does not return/observe the global-info Promise. Keep this background failure contained.
    if (typeof DataManager !== "undefined") {
        DataManager.saveGlobalInfo = function() {
            if (guard.backgroundWriteBlocked) return Promise.resolve(false);
            return Promise.resolve(StorageManager.saveObject("global", this._globalInfo))
                .catch(error => {
                    if (!isWriteFailure(error)) throw error;
                    guard.backgroundWriteBlocked = true;
                    showWriteFailure(error, StorageManager.filePath("global"));
                    return false;
                });
        };
    }

    // Drill_CoreOfGlobalSave writes through fs.writeFileSync directly, bypassing MZ's writer.
    if (typeof StorageManager.drill_COGS_saveToLocalFile === "function") {
        const originalDrillSaveToLocalFile = StorageManager.drill_COGS_saveToLocalFile;
        StorageManager.drill_COGS_saveToLocalFile = function(fileSet, jsonString) {
            let fileRoot = "C:/";
            if (fileSet.url_type === "当前游戏根目录") {
                fileRoot = this.drill_COGS_parentDirectoryPath();
            }
            const filePath = fileRoot + fileSet.url_path + fileSet.name + "." + fileSet.suffix;
            if (guard.backgroundWriteBlocked) return false;
            return runWithRetry(
                () => originalDrillSaveToLocalFile.call(this, fileSet, jsonString),
                filePath,
                true
            );
        };
    }
})();
