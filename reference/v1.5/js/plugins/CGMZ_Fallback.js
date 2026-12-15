//=============================================================================
// CGMZ_Fallback.js  —— 自包含精简版（已剥离 CGMZ_Core 依赖）
//-----------------------------------------------------------------------------
// 原 [CGMZ] Fallback 依赖 CGMZ_Core（CGMZ_Utils / CGMZ 命名空间 / 插件参数）。
// 本版只保留它的核心思路（失败时换兜底文件 + retry），剥离全部 CGMZ 依赖，
// 改用本工程 MV 版早已硬编码的兜底资源，并搬回"告知玩家缺失文件"的 alert。
//=============================================================================
/*:
 * @target MZ
 * @plugindesc 图像/音频加载失败时弹窗告知玩家缺失的文件，并用兜底资源继续，不崩溃。（自包含，无需 CGMZ_Core）
 * @author CasperGaming（原作） / 本工程精简适配
 * @help
 * 行为：
 *   - 图像加载失败 → 弹窗提示缺失的文件路径 → 改用兜底图 projectiles/null1 继续；
 *   - 音频加载失败 → 先在后台把原文件重新 读取→解密→解码 一遍（最多 3 次）：
 *       成功 → 直接把解码结果交回去，玩家无感、不弹窗（控制台留一条 warn）；
 *       仍失败 → 弹窗写明失败环节（找不到/损坏/超时/解码失败/播放出错）
 *                → 改用兜底音 se/013myuu_YumeSE_SystemBuzzer02 继续。
 *   图像弹窗按 ConfigManager.language 中/日/英显示；音频弹窗只分中文（简/繁）与英文，
 *   其余语言一律英文。同一文件只提示一次，避免刷屏。
 *   - 文件名含浊点/半浊点（が、パ…）且找不到时，会换另一种 Unicode 写法（NFC↔NFD）
 *     再试一次（图像、音频都适用）；安卓上音频仍找不到时，诊断码会附上 APK 里该文件的情况：
 *     apk:none(条目数) 确实没收录 / apk:NFD 以分解形收录 / apk:ok 收录了但打不开 / apk:? 查不了。
 *
 * 注意：兜底资源本身必须真实存在，否则它加载失败会再次触发 _onError；
 *       本插件已加防护——当失败的就是兜底文件本身时，不再重试（防死循环）。
 */
(() => {
	"use strict";

	// ---- 兜底资源（沿用 MV 硬编码，路径不含扩展名）----
	const DEFAULT_IMAGE = 'projectiles/null1';                 // → img/projectiles/null1.png
	const DEFAULT_AUDIO = 'se/013myuu_YumeSE_SystemBuzzer02';  // → audio/se/...（扩展名由引擎决定）

	// ---- 已提示过的 url 去重，避免同一缺失文件反复弹窗 ----
	const alertedUrls = new Set();

	// ---- 同一文件只提示一次：首次返回解码后的显示路径，之后返回 null ----
	const claimAlert = (url) => {
		let shown;
		try { shown = decodeURIComponent(url); } catch (e) { shown = String(url); }
		if (alertedUrls.has(shown)) { return null; }
		alertedUrls.add(shown);
		return shown;
	};

	// ---- 把 url 换成另一种 Unicode 规范化写法（NFC↔NFD）----
	// macOS 上带浊点的日文名可能以分解形（か+゛）存在，而安卓按字节精确查找，两种写法互不认识。
	// 不含可分解字符时两种写法相同，返回 null。
	const altNormalizedUrl = (url) => {
		let path;
		try { path = decodeURIComponent(url); } catch (e) { return null; }
		const nfc = path.normalize("NFC");
		const alt = path === nfc ? path.normalize("NFD") : nfc;
		if (alt === path) { return null; }
		return alt.split("/").map(encodeURIComponent).join("/");
	};

	// ---- 弹窗：让玩家知道缺了哪个文件 ----
	const showLoadAlert = (url) => {
		const shown = claimAlert(url);
		if (!shown) { return; }
		const isMobile = Utils.isMobileDevice();
		let text;
		switch (ConfigManager.language) {
			case 0: // 中文
			case 12:
				if (isMobile) { // 安卓 APK 版本
					text = [
						`无法读取文件：${shown}。`,
						"该文件可能缺失或损坏，也可能是 APK 安装包不完整或安装异常导致的。",
						"请重新下载完整的游戏 APK 安装包，并重新安装。",
						"（关闭该弹窗后仍可继续游戏）"
					];
				} else { // 桌面压缩包版本
					text = [
						`无法读取文件：${shown}。`,
						"该文件可能缺失、损坏，或因解压异常而无法正常读取。",
						"请重新下载游戏，并使用 7-Zip、Bandizip 等主流解压软件重新解压。",
						"（关闭该弹窗后仍可继续游戏）"
					];
				}
				break;
			case 1: // 日文
				if (isMobile) { // 安卓 APK 版本
					text = [
						`ファイルを読み込めません：${shown}`,
						"ファイルの欠落・破損、APK ファイルのダウンロード未完了、またはインストール時の不具合が原因の可能性があります。",
						"ゲームの APK ファイルを再度ダウンロードし、ダウンロード完了後に再インストールしてください。",
						"（このウィンドウを閉じると、ゲームを続けられます）"
					];
				} else { // 桌面压缩包版本
					text = [
						`ファイルを読み込めません：${shown}`,
						"ファイルが欠落・破損しているか、解凍時の不具合により正常に読み込めない可能性があります。",
						"ゲームを再度ダウンロードし、7-Zip や Bandizip などの解凍ソフトで解凍し直してください。",
						"（このウィンドウを閉じると、ゲームを続けられます）"
					];
				}
				break;
			default: // 英文（其他语言默认使用）
				if (isMobile) { // 安卓 APK 版本
					text = [
						`Failed to load file: ${shown}.`,
						"The file may be missing or corrupted, or the APK may be incomplete or incorrectly installed.",
						"Please download the complete game APK again and reinstall it.",
						"(You can continue the game after closing this window.)"
					];
				} else { // 桌面压缩包版本
					text = [
						`Failed to load file: ${shown}.`,
						"The file may be missing, corrupted, or unreadable due to an extraction error.",
						"Please download the game again and extract it using a widely used archive utility such as 7-Zip or Bandizip.",
						"(You can continue the game after closing this window.)"
					];
				}
				break;
		}
		alert(text.join("\n"), { align: 'left' });
	};

	// ---- 音频弹窗：写明失败环节（中文含繁中走中文，其余语言一律英文）----
	// stage：missing 找不到/打不开 | corrupt 内容不完整或解密失败 | timeout 读取超时
	//        decode 解码失败 | play 读取解码都成功，但交给引擎播放时出错
	// 末行的 [audio:…] 是不分语言的诊断码，玩家截图反馈时一眼可读。
	const showAudioLoadAlert = (url, info) => {
		const shown = claimAlert(url);
		if (!shown) { return; }
		const isMobile = Utils.isMobileDevice();
		const isChinese = ConfigManager.language === 0 || ConfigManager.language === 12;
		let reasons, title, footer;
		if (isChinese) {
			const reinstall = isMobile
				? "可能是 APK 安装包不完整或安装异常，请重新下载完整的游戏 APK 安装包，并重新安装。"
				: "可能是解压不完整，请重新下载游戏，并使用 7-Zip、Bandizip 等主流解压软件重新解压。";
			const report = "如果反复出现，请截图此窗口反馈给作者。";
			title = info.stage === "play" ? `音频播放出错：${shown}` : `无法读取音频文件：${shown}`;
			reasons = {
				missing: ["原因：找不到或无法打开该文件。", reinstall],
				corrupt: ["原因：文件内容不完整或已损坏。", reinstall],
				timeout: ["原因：读取超时，设备可能正忙。", "请重启游戏后再试。" + report],
				decode:  ["原因：音频解码失败，常见于设备内存不足。", "请关闭后台其他应用并重启游戏。" + report],
				play:    ["原因：文件已正常读取，但播放时出错（并非文件缺失）。", "请截图此窗口反馈给作者。"]
			};
			footer = "（关闭该弹窗后仍可继续游戏）";
		} else {
			const reinstall = isMobile
				? "The APK may be incomplete or incorrectly installed. Please download the complete game APK again and reinstall it."
				: "The game may not have been fully extracted. Please download it again and extract it using a widely used archive utility such as 7-Zip or Bandizip.";
			const report = "If this keeps happening, please send a screenshot of this window to the developer.";
			title = info.stage === "play" ? `Audio playback error: ${shown}` : `Failed to load audio file: ${shown}`;
			reasons = {
				missing: ["Reason: the file could not be found or opened.", reinstall],
				corrupt: ["Reason: the file is incomplete or corrupted.", reinstall],
				timeout: ["Reason: reading the file timed out; the device may be busy.", "Please restart the game. " + report],
				decode:  ["Reason: the audio could not be decoded, which usually happens when the device is low on memory.", "Please close other background apps and restart the game. " + report],
				play:    ["Reason: the file was read correctly, but an error occurred during playback (the file is not missing).", "Please send a screenshot of this window to the developer."]
			};
			footer = "(You can continue the game after closing this window.)";
		}
		const text = [
			title,
			...(reasons[info.stage] || reasons.decode),
			footer,
			`[audio:${info.stage} ${info.detail} ×${info.attempts}]`
		];
		alert(text.join("\n"), { align: 'left' });
	};

	//=========================================================================
	// Bitmap：图像加载失败 → 提示 + 兜底图 + retry
	//=========================================================================
	// 兜底图的 folder / filename（拆分逻辑同 CGMZ_Utils.getImageData）
	const _imgParts = DEFAULT_IMAGE.split("/");
	const _imgFile = _imgParts.pop();
	const _imgFolder = "img/" + (_imgParts.length ? _imgParts.join("/") + "/" : "");
	const _fallbackImageUrl = _imgFolder + Utils.encodeURI(_imgFile) + ".png";

	const _CGMZF_Bitmap_onError = Bitmap.prototype._onError;
	Bitmap.prototype._onError = function() {
		// 失败的就是兜底图本身 → 不再重试，走原版（防死循环）
		if (this._url === _fallbackImageUrl) {
			_CGMZF_Bitmap_onError.call(this);
			return;
		}
		// 先换另一种 Unicode 写法重试一次（只试一次）
		if (!this._cgmzOrigUrl) {
			this._cgmzOrigUrl = this._url;
			const alt = altNormalizedUrl(this._url);
			if (alt) {
				this._url = alt;
				this.retry();
				return;
			}
		}
		showLoadAlert(this._cgmzOrigUrl);
		ImageManager.loadBitmap(_imgFolder, _imgFile);   // 预热兜底图进缓存
		this._url = _fallbackImageUrl;
		this.retry();
	};

	//=========================================================================
	// WebAudio：音频加载失败 → 静默重试原文件 → 仍失败才提示 + 兜底音
	//=========================================================================
	// 引擎的 _onError 不只在"文件不存在"时触发：读取中断、解密异常、
	// decodeAudioData 失败（安卓低内存时常见），以及解码后交给引擎时抛出的
	// 异常，都会走到这里。所以先用独立请求把原文件 读取→解密→解码 重走一遍：
	// 成功就把解码结果直接交回这个 WebAudio（玩家无感）；连续失败才弹窗，
	// 并写明是哪一步失败的。
	const RETRY_DELAYS = [0, 500, 1500];   // 每次探测前的等待（ms），共 3 次
	const PROBE_TIMEOUT = 15000;            // 单次读取超时（ms），防止请求卡住永不返回
	const MAX_RECOVERIES = 3;               // 同一个 WebAudio 最多走几轮恢复，防死循环
	const probing = new Map();              // 同一文件同时失败的多个实例共用一次探测

	const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

	// 用 XHR：同时兼容 PC 的 file:// 和安卓的 https://localhost（fetch 读不了 file://）
	const loadArrayBuffer = (url) => new Promise(resolve => {
		const xhr = new XMLHttpRequest();
		xhr.open("GET", url);
		xhr.responseType = "arraybuffer";
		xhr.timeout = PROBE_TIMEOUT;
		xhr.onload = () => {
			if (xhr.status >= 400) {
				// 404 之类重试也没用，final 让重试循环直接结束
				resolve({ stage: "missing", detail: "HTTP" + xhr.status, final: true });
			} else {
				resolve({ data: xhr.response });
			}
		};
		xhr.onerror = () => resolve({ stage: "missing", detail: "open" });
		xhr.ontimeout = () => resolve({ stage: "timeout", detail: PROBE_TIMEOUT + "ms" });
		xhr.send();
	});

	// 读取 → 解密 → 解码；成功返回 { plain, buffer }，失败返回 { stage, detail }
	const probeAudio = async (realUrl, useDecoder) => {
		const res = await loadArrayBuffer(realUrl);
		if (res.stage) { return res; }
		if (!res.data || res.data.byteLength === 0) {
			return { stage: "corrupt", detail: "empty" };
		}
		let plain;
		try {
			plain = Utils.hasEncryptedAudio() ? Utils.decryptArrayBuffer(res.data) : res.data;
		} catch (e) {
			return { stage: "corrupt", detail: "decrypt" };
		}
		if (useDecoder) { return { plain }; }   // 没有原生 ogg 的环境：解码交回引擎的 VorbisDecoder
		try {
			// decodeAudioData 会 detach 传入的 buffer，而 plain 还要读循环标记，所以传副本
			const buffer = await WebAudio._context.decodeAudioData(plain.slice());
			return { plain, buffer };
		} catch (e) {
			return { stage: "decode", detail: (e && e.name) || "error" };
		}
	};

	const probeShared = (realUrl, useDecoder) => {
		let p = probing.get(realUrl);
		if (!p) {
			p = probeAudio(realUrl, useDecoder).finally(() => probing.delete(realUrl));
			probing.set(realUrl, p);
		}
		return p;
	};

	// 清掉上一轮流式读取残留的分块，避免 retry 时新旧数据拼在一起
	const resetFetchState = (audio) => {
		audio._data = null;
		audio._fetchedData = [];
		audio._fetchedSize = 0;
	};

	const fallbackTo = (audio, fallbackAudioUrl) => {
		resetFetchState(audio);
		audio._url = fallbackAudioUrl;
		audio.retry();
	};

	// 安卓上直接问 APK 里有没有收录这个文件，结果附进诊断码：
	// ok=收录了却打不开 / NFD、NFC=以另一种 Unicode 写法收录 / none(该目录条目数)=确实没有 / ?=查不了
	const inspectApkAsset = (realUrl) => {
		let path;
		try { path = decodeURIComponent(realUrl); } catch (e) { return Promise.resolve("apk:?"); }
		const cut = path.lastIndexOf("/");
		const dir = path.slice(0, cut);
		const name = path.slice(cut + 1);
		const classify = (has, count) => {
			if (has(name)) { return "apk:ok"; }
			if (has(name.normalize("NFD"))) { return "apk:NFD"; }
			if (has(name.normalize("NFC"))) { return "apk:NFC"; }
			return `apk:none(${count()})`;
		};
		// ① 原生接口 AndroidSave.checkOrListStorage（安卓壳 Provider.java）：同步直查 AssetManager
		const native = window.AndroidSave;
		if (native && typeof native.checkOrListStorage === "function") {
			try {
				const has = (n) => native.checkOrListStorage("asset", dir + "/" + n) === "true";
				const count = () => {
					try { return JSON.parse(native.checkOrListStorage("asset", dir)).length; } catch (e) { return "?"; }
				};
				return Promise.resolve(classify(has, count));
			} catch (e) {
				// 落到下面的 cordova-plugin-file
			}
		}
		// ② cordova-plugin-file 列资源目录
		const fileApi = window.cordova && cordova.file;
		if (!fileApi || !fileApi.applicationDirectory || !window.resolveLocalFileSystemURL) {
			return Promise.resolve("");
		}
		return new Promise(resolve => {
			const timer = setTimeout(() => resolve("apk:?"), 3000);
			const fail = () => { clearTimeout(timer); resolve("apk:?"); };
			window.resolveLocalFileSystemURL(fileApi.applicationDirectory + "www/" + dir + "/", dirEntry => {
				dirEntry.createReader().readEntries(entries => {
					clearTimeout(timer);
					const names = new Set(entries.map(e => e.name));
					resolve(classify(n => names.has(n), () => names.size));
				}, fail);
			}, fail);
		});
	};

	// 本次运行中已确认"要换写法才找得到"的音频，下次直接走另一种写法，省掉必然失败的那次探测
	const altHits = new Map();

	const recoverAudio = async (audio, fallbackAudioUrl) => {
		const url = audio._url;
		const realUrl = audio._realUrl();
		const useDecoder = audio._shouldUseDecoder();
		let result = null;
		let attempts = 0;
		let foundUrl = url;
		let altTried = false;
		// 换另一种 Unicode 写法试一次；成功则改写 result/foundUrl
		const tryAlt = async () => {
			altTried = true;
			const altUrl = altNormalizedUrl(url);
			if (!altUrl) { return false; }
			const altResult = await probeShared(WebAudio.prototype._realUrl.call({ _url: altUrl }), useDecoder);
			if (altResult.stage) { return false; }
			result = altResult;
			foundUrl = altUrl;
			altHits.set(url, altUrl);
			return true;
		};
		if (altHits.has(url)) {
			attempts++;
			await tryAlt();
		}
		if (foundUrl === url) {
			for (const delay of RETRY_DELAYS) {
				if (delay > 0) { await wait(delay); }
				attempts++;
				result = await probeShared(realUrl, useDecoder);
				if (!result.stage) { break; }
				// 找不到就立刻换写法试，不必等后面的延时重试（旧包可能以分解形收录）
				if (result.stage === "missing" && !altTried && await tryAlt()) { break; }
				if (result.final) { break; }
			}
		}
		if (result.stage === "missing") {
			// probeShared 的结果可能被多个实例共用，不能原地改
			const apk = await inspectApkAsset(realUrl);
			if (apk) { result = { stage: result.stage, detail: `${result.detail} ${apk}` }; }
		}
		audio._cgmzRecovering = false;
		if (audio._url !== url) { return; }   // 期间已被换成别的文件
		if (result.stage) {
			showAudioLoadAlert(url, { stage: result.stage, detail: result.detail, attempts });
			fallbackTo(audio, fallbackAudioUrl);
			return;
		}
		const via = foundUrl !== url ? `（按另一种 Unicode 写法找到：${decodeURIComponent(foundUrl)}）` : "";
		console.warn(`[CGMZ_Fallback] 音频加载出错，第 ${attempts} 次重试已自动恢复：${decodeURIComponent(url)}${via}`);
		if (useDecoder) {
			resetFetchState(audio);
			audio._url = foundUrl;
			audio.retry();
			return;
		}
		try {
			// 等同引擎 _updateBuffer 解码成功后的收尾：读循环标记 → 交付解码结果
			// （已在播放的会按播放进度续上；期间被 stop/destroy 的则因没有监听而保持静音）
			audio._readLoopComments(result.plain);
			audio._isLoaded = true;
			audio._onDecode(result.buffer);
		} catch (e) {
			console.error(e);
			const detail = String((e && (e.message || e.name)) || e).slice(0, 80);
			showAudioLoadAlert(url, { stage: "play", detail, attempts });
		}
	};

	const _CGMZF_WebAudio_onError = WebAudio.prototype._onError;
	WebAudio.prototype._onError = function() {
		// 兜底音 URL 延迟构造，确保 AudioManager 就绪、扩展名正确（.ogg / .m4a）
		const aParts = DEFAULT_AUDIO.split("/");
		const aFile = aParts.pop();
		const aSub = aParts.length ? aParts.join("/") + "/" : "";
		const fallbackAudioUrl = AudioManager._path + aSub + Utils.encodeURI(aFile) + AudioManager.audioFileExt();
		// 失败的就是兜底音本身 → 不再重试（防死循环）
		if (this._url === fallbackAudioUrl) {
			_CGMZF_WebAudio_onError.call(this);
			return;
		}
		// 同一轮里引擎可能连报多次（流式读取与解码各报一次），只处理第一次
		if (this._cgmzRecovering) { return; }
		this._cgmzRecoveries = (this._cgmzRecoveries || 0) + 1;
		if (this._cgmzRecoveries > MAX_RECOVERIES) {
			// 独立探测每次都成功、引擎这边却反复失败（如 VorbisDecoder 解不开）→ 不再兜圈
			showAudioLoadAlert(this._url, { stage: "decode", detail: "repeat", attempts: MAX_RECOVERIES });
			fallbackTo(this, fallbackAudioUrl);
			return;
		}
		this._cgmzRecovering = true;
		// 同引擎原版：先停掉已在播的半截（流式加载时可能边下边播）；不设 _isError，免得触发重试画面
		if (this._sourceNodes.length > 0) {
			this._stopSourceNode();
		}
		recoverAudio(this, fallbackAudioUrl);
	};

})();
