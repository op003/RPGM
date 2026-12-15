//=============================================================================
// Drill_SceneEmpty.js
//=============================================================================

/*:
 * @plugindesc [v1.0]        面板 - 全自定义空面板
 * @author Drill_up
 * 
 * 
 * @help  
 * =============================================================================
 * +++ Drill_SceneEmpty +++
 * 作者：Drill_up
 * 如果你有兴趣，也可以来看看更多我写的drill插件哦ヽ(*。>Д<)o゜
 * https://rpg.blue/thread-409713-1-1.html
 * =============================================================================
 * 一个没有任何内容的空界面。
 * 
 * -----------------------------------------------------------------------------
 * ----插件扩展
 * 该插件可以单独使用。
 * 
 * -----------------------------------------------------------------------------
 * ----设定注意事项
 * 1.插件的作用域：菜单界面。
 * 2.自定义空面板属于菜单面板，可以被菜单背景、菜单魔法圈等插件作用到。
 *   该面板关键字为：Scene_Drill_SEm
 *   更多关键字内容，见 "17.主菜单 > 菜单关键字.docx"。
 * 结构：
 *   (1.插件没有包含任何窗口、贴图。
 *      但是该插件可以被多层背景等插件装饰。
 * 设计：
 *   (1.该插件没有任何窗口、贴图，但是可以被多层背景、多层魔法圈
 *      等插件装饰。还可以作为单纯播放一个菜单GIF的界面。
 *      你也可以用来制作 地图界面中 解谜小游戏 的单纯暂停界面。
 *
 * -----------------------------------------------------------------------------
 * ----激活条件
 * 打开全自定义空面板，使用下面的插件指令：
 * （冒号两边都有一个空格）
 *
 * 插件指令：>空面板 : 打开面板
 *
 * -----------------------------------------------------------------------------
 * ----插件性能
 * 测试仪器：   4G 内存，Intel Core i5-2520M CPU 2.5GHz 处理器
 *              Intel(R) HD Graphics 3000 集显 的垃圾笔记本
 *              (笔记本的3dmark综合分：571，鲁大师综合分：48456)
 * 总时段：     20000.00ms左右
 * 对照表：     0.00ms  - 40.00ms （几乎无消耗）
 *              40.00ms - 80.00ms （低消耗）
 *              80.00ms - 120.00ms（中消耗）
 *              120.00ms以上      （高消耗）
 * 工作类型：   持续执行
 * 时间复杂度： o(n^2)*o(场景元素) 每帧
 * 测试方法：   直接进入该信息面板进行测试。
 * 测试结果：   在菜单界面中，基本元素消耗为：【5ms以下】
 * 
 * 1.插件只在自己作用域下工作消耗性能，在其它作用域下是不工作的。
 *   测试结果并不是精确值，范围在给定值的10ms范围内波动。
 *   更多性能介绍，去看看 "0.性能测试报告 > 关于插件性能.docx"。
 * 2.该插件为一个界面，在该插件的界面中，地图界面、战斗界面处于完全
 *   暂停状态，所以该界面占用的图形资源、计算资源充足，消耗也低。
 * 3.该界面中的元素数量有限，消耗也上不去。暂无与消耗相关的线性关系量。
 *   （地图的线性关系量：事件，因为50/100/200事件对于消耗影响较大。）
 * 
 * -----------------------------------------------------------------------------
 * ----更新日志
 * [v1.0]
 * 完成插件ヽ(*。>Д<)o゜
 * 
 *
 * @param ----杂项----
 * @default 
 *
 * @param 是否添加到主菜单
 * @parent ----杂项----
 * @type boolean
 * @on 添加
 * @off 不添加
 * @desc true - 添加，false - 不添加
 * @default false
 *
 * @param 主菜单显示名
 * @parent 是否添加到主菜单
 * @desc 主菜单显示的选项名。
 * @default 空面板
 *
 * @param 是否在标题窗口中显示
 * @parent ----杂项----
 * @type boolean
 * @on 显示
 * @off 不显示
 * @desc true-显示,false-不显示。注意数据存储的位置，如果是正常存储，标题将打开上一存档的数据。没有存档则会报错。
 * @default false
 *
 * @param 标题窗口显示名
 * @parent 是否在标题窗口中显示
 * @desc 标题窗口显示的名称。
 * @default 空面板
 *
 * 
 * 
 */
 
//<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
//		插件简称		SEm（Scene_Empty）
//		临时全局变量	DrillUp.g_SEm_xxx
//		临时局部变量	无
//		存储数据变量	无
//		全局存储变量	无
//		覆盖重写方法	无
//
//<<<<<<<<性能记录<<<<<<<<
//
//		★工作类型		持续执行
//		★时间复杂度		o(n) 每帧
//		★性能测试因素	直接进入信息面板进行测试。
//		★性能测试消耗	1.21ms
//		★最坏情况		无
//		★备注			无
//		
//		★优化记录		暂无
//
//<<<<<<<<插件记录<<<<<<<<
//
//		★功能结构树：
//			->☆提示信息
//			->☆静态数据
//			->☆插件指令
//			
//			->☆主菜单选项
//			->☆标题选项
//			
//			->空面板【Scene_Drill_SEm】
//				->☆原型链规范（Scene_Drill_SEm）
//
//
//		★家谱：
//			无
//		
//		★脚本文档：
//			无
//		
//		★插件私有类：
//			* 空面板【Scene_Drill_SEm】
//		
//		★必要注意事项：
//			暂无
//
//		★其它说明细节：
//			1.本来想只演示装饰插件的那些效果，但是想想，这个插件存在的意义也不是没有，于是就写了。
//
//		★存在的问题：
//			暂无
//

//=============================================================================
// ** ☆提示信息
//=============================================================================
	//==============================
	// * 提示信息 - 参数
	//==============================
	var DrillUp = DrillUp || {}; 
	DrillUp.g_SEm_PluginTip_curName = "Drill_SceneEmpty.js 面板-全自定义空面板";
	DrillUp.g_SEm_PluginTip_baseList = [];
	
	
//=============================================================================
// ** ☆静态数据
//=============================================================================
	var Imported = Imported || {};
	Imported.Drill_SceneEmpty = true;
	var DrillUp = DrillUp || {}; 
	DrillUp.parameters = PluginManager.parameters('Drill_SceneEmpty');
	
	
	/*-----------------杂项------------------*/
	DrillUp.g_SEm_add_to_menu = String(DrillUp.parameters['是否添加到主菜单'] || "true") === "true";	
    DrillUp.g_SEm_menu_name = String(DrillUp.parameters['主菜单显示名'] || "");
	DrillUp.g_SEm_add_to_title = String(DrillUp.parameters['是否在标题窗口中显示'] || "false") === "true";	
    DrillUp.g_SEm_title_name = String(DrillUp.parameters['标题窗口显示名'] || "");


//=============================================================================
// ** ☆插件指令
//=============================================================================
//==============================
// * 插件指令 - 指令绑定
//==============================
var _drill_SEm_pluginCommand = Game_Interpreter.prototype.pluginCommand;
Game_Interpreter.prototype.pluginCommand = function( command, args ){
	_drill_SEm_pluginCommand.call(this, command, args);
	this.drill_SEm_pluginCommand( command, args );
}
//==============================
// * 插件指令 - 指令执行
//==============================
Game_Interpreter.prototype.drill_SEm_pluginCommand = function( command, args ){
	if( command === ">空面板" ){
		
		if(args.length == 2){
			var type = String(args[1]);
			if( type == "打开面板" ){			//打开菜单
				SceneManager.push(Scene_Drill_SEm);
			}
		}
	}
};


//=============================================================================
// ** ☆主菜单选项
//
//			说明：	> 此模块专门关联主菜单选项，选项进入后跳转到 空面板 界面。
//					（插件完整的功能目录去看看：功能结构树）
//=============================================================================
var _drill_SEm_createCommandWindow = Scene_Menu.prototype.createCommandWindow;
Scene_Menu.prototype.createCommandWindow = function() {
	_drill_SEm_createCommandWindow.call(this);
    this._commandWindow.setHandler('Drill_SEm',   this.drill_SEm_menuCommand.bind(this));
};
Scene_Menu.prototype.drill_SEm_menuCommand = function() {
    SceneManager.push(Scene_Drill_SEm);
};
var _drill_SEm_addOriginalCommands = Window_MenuCommand.prototype.addOriginalCommands;
Window_MenuCommand.prototype.addOriginalCommands = function() {
	_drill_SEm_addOriginalCommands.call(this);
	if( DrillUp.g_SEm_add_to_menu ){
		this.addCommand(DrillUp.g_SEm_menu_name, 'Drill_SEm', this.areMainCommandsEnabled());
	}
};


//=============================================================================
// ** ☆标题选项
//
//			说明：	> 此模块专门关联标题选项，选项进入后跳转到 空面板 界面。
//					（插件完整的功能目录去看看：功能结构树）
//=============================================================================	
var _drill_SEm_title_createCommandWindow = Scene_Title.prototype.createCommandWindow;
Scene_Title.prototype.createCommandWindow = function() {
    _drill_SEm_title_createCommandWindow.call(this);
	this._commandWindow.setHandler('Drill_SEm',  this.drill_SEm_titleCommand.bind(this));
};
Scene_Title.prototype.drill_SEm_titleCommand = function() {
    this._commandWindow.close();
    SceneManager.push(Scene_Drill_SEm);
};
var _drill_SEm_title_makeCommandList = Window_TitleCommand.prototype.makeCommandList;
Window_TitleCommand.prototype.makeCommandList = function() {
    _drill_SEm_title_makeCommandList.call(this);
	if( DrillUp.g_SEm_add_to_title ){
		this.addCommand( DrillUp.g_SEm_title_name ,'Drill_SEm');
	}
};	


//=============================================================================
// ** 空面板【Scene_Drill_SEm】
// **
// **		作用域：	菜单界面
// **		主功能：	提供一个空白的面板。
// **		子功能：
// **					->界面重要函数
// **						> 初始化（initialize）
// **						> 创建（create）
// **						> 帧刷新（update）
// **						x> 开始运行（start）
// **						x> 结束运行（stop）
// **						x> 忙碌状态（isBusy）
// **						x> 析构函数（terminate）
// **						x> 判断加载完成（isReady）
// **						x> 判断是否激活/启动（isActive）
// **						x> 当前角色切换时（onActorChange）
// **						x> 创建 - 菜单背景（createBackground）
// **						x> 创建 - 帮助窗口（createHelpWindow）
// **					
// **		界面成员：
// **					无
// **				
// **		说明：	> 暂无。
//=============================================================================
//==============================
// * 空面板 - 定义
//==============================
function Scene_Drill_SEm() {
    this.initialize.apply(this, arguments);
}
Scene_Drill_SEm.prototype = Object.create(Scene_MenuBase.prototype);
Scene_Drill_SEm.prototype.constructor = Scene_Drill_SEm;
//==============================
// * 空面板 - 初始化（继承）
//==============================
Scene_Drill_SEm.prototype.initialize = function() {
    Scene_MenuBase.prototype.initialize.call(this);
};
//==============================
// * 空面板 - 创建（继承）
//==============================
Scene_Drill_SEm.prototype.create = function() {
    Scene_MenuBase.prototype.create.call(this);
};
//==============================
// * 空面板 - 帧刷新（继承）
//==============================
Scene_Drill_SEm.prototype.update = function() { 
	Scene_MenuBase.prototype.update.call(this);	
	
	this.drill_updateQuit();			//退出
};
//==============================
// * 空面板 - 退出
//==============================
Scene_Drill_SEm.prototype.drill_updateQuit = function() {
	
	// > 按键退出
	if( TouchInput.isCancelled() || Input.isTriggered("cancel") ) {
		SoundManager.playCursor();
		ConfigManager.setCustomParam('Language', ConfigManager.language);
		SceneManager.pop();
	};
	
};


//=============================================================================
// ** ☆原型链规范（Scene_Drill_SEm）
//
//			说明：	> 此处专门补上缺失的原型链，未缺失的则注释掉。
//					（插件完整的功能目录去看看：功能结构树）
//=============================================================================
//==============================
// * 空面板（场景基类） - 初始化
//==============================
//Scene_Drill_SEm.prototype.initialize = function() {
//    Scene_MenuBase.prototype.initialize.call(this);
//};
//==============================
// * 空面板（场景基类） - 创建
//==============================
//Scene_Drill_SEm.prototype.create = function() {
//    Scene_MenuBase.prototype.create.call(this);
//};
//==============================
// * 空面板（场景基类） - 帧刷新
//==============================
//Scene_Drill_SEm.prototype.update = function() {
//    Scene_MenuBase.prototype.update.call(this);
//};
//==============================
// * 空面板（场景基类） - 开始运行
//==============================
Scene_Drill_SEm.prototype.start = function() {
    Scene_MenuBase.prototype.start.call(this);
};
//==============================
// * 空面板（场景基类） - 结束运行
//==============================
Scene_Drill_SEm.prototype.stop = function() {
    Scene_MenuBase.prototype.stop.call(this);
};
//==============================
// * 空面板（场景基类） - 忙碌状态
//==============================
Scene_Drill_SEm.prototype.isBusy = function() {
	return Scene_MenuBase.prototype.isBusy.call(this);
};
//==============================
// * 空面板（场景基类） - 析构函数
//==============================
Scene_Drill_SEm.prototype.terminate = function() {
    Scene_MenuBase.prototype.terminate.call(this);
};
//==============================
// * 空面板（场景基类） - 判断加载完成
//==============================
Scene_Drill_SEm.prototype.isReady = function() {
	return Scene_MenuBase.prototype.isReady.call(this);
};
//==============================
// * 空面板（场景基类） - 判断是否激活/启动
//==============================
Scene_Drill_SEm.prototype.isActive = function() {
	return Scene_MenuBase.prototype.isActive.call(this);
};

//==============================
// * 空面板（菜单界面基类） - 当前角色切换时
//==============================
Scene_Drill_SEm.prototype.onActorChange = function() {
	Scene_MenuBase.prototype.onActorChange.call(this);
};
//==============================
// * 空面板（菜单界面基类） - 创建 - 菜单背景
//==============================
Scene_Drill_SEm.prototype.createBackground = function() {
	Scene_MenuBase.prototype.createBackground.call(this);
};
//==============================
// * 空面板（菜单界面基类） - 创建 - 帮助窗口
//==============================
Scene_Drill_SEm.prototype.createHelpWindow = function() {
	Scene_MenuBase.prototype.createHelpWindow.call(this);
};





//=============================================================================
// 多语言选择界面（Scene_Drill_SEm）
//   布局沿用 StandaloneUpdateLog.js：左侧是按「官方语言 / 粉丝翻译」分组、可滚动的目录，右侧是详情。
//   打开时定位到当前语言。选中官方语言时详情固定显示「游戏语言系统说明」（官方语言之间平等，不谈完成度）；
//   选中粉丝翻译时显示翻译完成度（总计 + 各 json 文件）、志愿者名单、译者留言和 GitHub 入口。
//   点「使用此语言」后切换并关闭界面（与旧界面一致）。
//   完成度：与翻译报告网页（翻译库 tools/translation-report-lib.mjs）同一规则，以英文文本为基准逐条统计，
//     缺失条数和报告网页对得上。文件清单读 data/Configuration.json 的 translationFiles（测试运行时由本文件
//     末尾的工具写入）。结果按游戏版本 + 补丁修订号 + 翻译包哈希缓存进 localStorage，有更新就重新统计；
//     测试模式不缓存。
//   志愿者：先读该语言 systemFeatureText 的 translationCredits；没有时用 Configuration.json 的
//     translationContributors（GitHub 提交者，测试运行时由本文件末尾的工具查询写入，随游戏本体/补丁下发）。
//   译者留言：该语言 systemFeatureText 的 translationNotes；法/西/葡/泰沿用旧界面写死的说明。
//   界面文字读 mapCommonEventDialogue.languageScene（官方四语言维护），缺失时用英文。
//=============================================================================
(() => {
  'use strict';
  if (typeof Scene_Drill_SEm !== 'function') return;

  const L = Object.freeze({
    width: 1920, height: 1080,
    panel: { x: 60, y: 74, width: 1800, height: 940 },
    icon: { x: 100, y: 114 },
    list: { x: 100, y: 240, width: 428, height: 706 },
    divider: { x: 558, y: 142, length: 790 },   // 目录与详情之间的竖线
    rule: { y: 211 },                           // 标题下的横线
    header: { x: 610, y: 110, width: 1208, height: 168 },
    body: { x: 618, y: 278, width: 1148, height: 628 },
    groupHeight: 60, rowHeight: 88
  });
  // 粉丝翻译用青色，官方语言用金色（与 StandaloneUpdateLog 公告栏目的金色相同）
  const COLOR = { text: '#e8e6df', muted: '#afa98f', cyan: '#40d7ff', gold: '#fed83f' };
  const ACCENT = { official: COLOR.gold, fan: COLOR.cyan };
  const HIGHLIGHT = { official: 'rgba(254,216,63,0.09)', fan: 'rgba(64,215,255,0.09)' };
  const GITHUB_URL = 'https://github.com/shiroin000/USUIMO_translation_source';
  const STATS_CACHE = 'languageSceneStatsV1';
  const TRANSLATION_HASH_KEY = 'usuimo_translation_hash'; // 同 shiroin_autoUpdateSystem.js 的 USUIMO_TRANSLATION_HASH

  // id = ConfigManager.language；font = 游戏切到该语言时用的字体（与 _applyLocalizedFontFace 一致）
  const LANGUAGES = [
    { id: 0,  code: 'CN',   group: 'official', name: '简体中文',             font: 'Chiron GoRound TC' },
    { id: 12, code: 'TW',   group: 'official', name: '繁體中文',             font: 'Chiron GoRound TC' },
    { id: 1,  code: 'JP',   group: 'official', name: '日本語',               font: 'Huninn' },
    { id: 2,  code: 'EN',   group: 'official', name: 'English',              font: 'Huninn' },
    { id: 3,  code: 'RU',   group: 'fan',      name: 'Русский',              font: 'Huninn' },
    { id: 4,  code: 'FR',   group: 'fan',      name: 'Français',             font: 'Huninn' },
    { id: 5,  code: 'VN',   group: 'fan',      name: 'Tiếng Việt',           font: 'Mali' },
    { id: 6,  code: 'ES',   group: 'fan',      name: 'Español',              font: 'Huninn' },
    { id: 7,  code: 'PTBR', group: 'fan',      name: 'Português Brasileiro', font: 'Huninn' },
    { id: 8,  code: 'KR',   group: 'fan',      name: '한국어',                font: 'NanumGothic' },
    { id: 9,  code: 'ID',   group: 'fan',      name: 'Bahasa Indonesia',     font: 'Huninn' },
    { id: 10, code: 'TH',   group: 'fan',      name: 'ภาษาไทย',              font: 'Huninn' },
    { id: 11, code: 'UA',   group: 'fan',      name: 'Українська',           font: 'Chiron GoRound TC' }
  ];
  const GROUPS = ['official', 'fan'];

  // 这四种语言的 systemFeatureText 没有 translationNotes，沿用旧界面写死的说明
  const LEGACY_NOTES = {
    4: ["La version française est encore en cours de traduction et de remplissage du texte. ",
        "Il se peut donc que des textes manquent ou que des erreurs surviennent pendant le jeu.",
        "Merci de patienter jusqu’aux prochaines mises à jour !"],
    6: ["La traducción a Español aun no está completa, ",
        "por tanto es posible que algunas secciones del juego no se encuentren apropiadamente traducidas o incluso ocurran ciertos errores durante algunos eventos.",
        "Arreglaremos estos problemas en nuevas actualizaciones. Muchas gracias por el apoyo!"],
    7: ["A versão em português do Brasil ainda está em processo de tradução e inserção de textos.",
        "Durante o jogo, podem ocorrer erros ou trechos de texto ausentes.",
        "Agradecemos pela sua paciência enquanto trabalhamos nas próximas atualizações para melhorar a experiência!",
        "Agradecimento aos tradutores:", "GitHub(@ahwelp)", "Inex", "Eru", "Hyphot", "carlos__abreu"],
    10: ["เนื่องจากทีมพัฒนาไม่เข้าใจภาษาไทย",
         "เวอร์ชันแปลนี้สร้างขึ้นโดยใช้ Google Translate ทั้งหมด",
         "อาจมีข้อผิดพลาดในการสะกดหรือความหมายที่ไม่ถูกต้องอยู่หลายจุด",
         "เรายินดีต้อนรับอาสาสมัครที่ต้องการช่วยปรับปรุงให้ดียิ่งขึ้น —",
         "หากคุณสนใจ โปรดติดต่อเราทาง Discord!"]
  };

  // 英文兜底；官方四语言在 MapCommonEventDialogueXX.json 的 languageScene 里维护
  const TEXT = {
    OfficialLanguages: 'Official Languages',
    FanTranslations: 'Fan Translations',
    UseLanguage: 'Use this language',
    InUse: 'In use',
    ContributeOnGitHub: 'Contribute on GitHub',
    NoLanguageFound: 'Can’t find your language?',
    // 单独一段写 {fanLanguages} 时，按各语言自己的字体排成三列名单；写在句子里则换成用 · 连接的名字
    LanguageSystemGuide: [
      'The game currently supports four official languages: 简体中文, 繁體中文, 日本語 and English.',
      'On top of that, passionate players from all over the world have brought even more languages to the game.',
      'A heartfelt thank you to every volunteer for their generous contributions!',
      'The following player translations are currently available:',
      '{fanLanguages}'
    ].join('\n'),
    TranslationProgress: 'Translation progress',
    EntryCount: '{done} / {total} entries',
    Calculating: 'Calculating…',
    NoStatistics: 'No statistics available',
    Volunteers: 'Volunteer translators',
    NoVolunteers: 'Not recorded yet.',
    TranslatorNotes: 'Notes from the translators',
    ProgressByFile: 'Progress by file',
    ReadControls: 'Choose a language on the left · Drag / scroll to read'
  };

  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const contains = (r, p) => !!r && !!p && p.x >= r.x && p.y >= r.y && p.x < r.x + r.width && p.y < r.y + r.height;
  const isPlainObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const isText = v => typeof v === 'string' || (Array.isArray(v) && v.every(item => typeof item === 'string'));
  const hasText = v => typeof v === 'string' ? v.trim().length > 0 : isText(v) && v.some(item => item.trim().length > 0);

  // 与翻译报告的 coverage 一致：对象逐键展开；字符串或纯字符串数组算一条，只统计英文有内容的条目；
  // 译文是非空的字符串/字符串数组才算已翻译（类型不符的 conflict 也算未翻译）
  function countUnits(source, target, out) {
    if (isPlainObject(source)) {
      for (const key of Object.keys(source)) {
        const child = target !== null && typeof target === 'object' &&
          Object.prototype.hasOwnProperty.call(target, key) ? target[key] : undefined;
        countUnits(source[key], child, out);
      }
      return out;
    }
    if (!hasText(source)) return out;
    out.total++;
    if (isText(target) && hasText(target)) out.done++;
    return out;
  }
  // 与翻译报告的 mapSourcePathToTarget 一致：只替换文件名末尾（数字编号前）的语言代码
  function targetFileName(sourceName, code) {
    return code === 'EN' ? sourceName : sourceName.replace(/EN(?=\d*\.json$)/i, code);
  }
  function translationFiles() {
    const list = window.systemConfiguration?.translationFiles;
    return Array.isArray(list) ? list.filter(name => typeof name === 'string' && /EN\d*\.json$/i.test(name)) : [];
  }
  function textValue(value) {
    if (typeof value === 'string') return value.trim();
    if (Array.isArray(value)) return value.filter(line => typeof line === 'string').join('\n').trim();
    return '';
  }
  function nameList(value) {
    const list = Array.isArray(value) ? value : typeof value === 'string' ? [value] : [];
    return list.filter(name => typeof name === 'string').map(name => name.trim()).filter(Boolean);
  }
  function percentText(done, total) {
    if (!total) return '—';
    if (done >= total) return '100%';
    return (Math.floor(done / total * 1000) / 10).toFixed(1) + '%'; // 只舍不入：没翻完不显示 100%
  }
  const fill = (template, vars) => String(template).replace(/\{(\w+)\}/g, (all, key) => key in vars ? vars[key] : all);
  // 从某种语言的 MapCommonEventDialogue 取界面词条，缺的键（或整个文件读不到）用英文
  function labelsFrom(table) {
    const source = table?.languageScene;
    const out = { ...TEXT };
    if (!isPlainObject(source)) return out;
    for (const key of Object.keys(TEXT)) {
      const value = textValue(source[key]);
      if (value) out[key] = value;
    }
    return out;
  }
  const labels = () => labelsFrom(window.mapCommonEventDialogue);
  // PC（NW.js）上先查文件在不在：小语种缺文件是常态（如 ES 没有 GameTermsTextES.json），
  // 直接请求会让浏览器在控制台逐个打印 404。手机 / 网页版查不了，返回 null 照常请求。
  function localFileExists(path) {
    if (!Utils.isNwjs() || typeof require !== 'function') return null;
    try {
      const fs = require('fs'), nodePath = require('path');
      return fs.existsSync(nodePath.join(nodePath.dirname(process.mainModule.filename), path));
    } catch (_) { return null; }
  }
  // 走与 extraJsonLoad 相同的读取路径，翻译包更新过的文件也能读到；读不到 / 解析失败返回 undefined
  function loadJson(path) {
    return new Promise(resolve => {
      if (typeof httpRequest !== 'function' || localFileExists(path) === false) return resolve(undefined);
      const base = typeof universalUrl === 'string' ? universalUrl : '';
      httpRequest(base + path, { responseType: 'text', reTry: 0 }).then(data => {
        try { resolve(typeof data === 'string' ? JSON.parse(data) : data); } catch (_) { resolve(undefined); }
      }).catch(() => resolve(undefined));
    });
  }
  // 官方语言的介绍页用该语言自己的词条（母语者挑语言时看得懂），与 reloadLanguage 读同一个文件
  function officialTextPath(code) {
    return `data/${code}/MapCommonEventDialogue${code}.json`;
  }
  function isCurrent(row) {
    const id = Number(ConfigManager.language);
    return row.id === 0 ? id === 0 && !ConfigManager.needsTC : id === row.id;
  }
  function currentRow() {
    // 简体中文 + 繁体转换（needsTC）时没有完全对应的条目，定位到繁體中文
    return LANGUAGES.find(isCurrent) ||
      LANGUAGES.find(row => row.id === (Number(ConfigManager.language) === 0 ? 12 : 2));
  }
  function fontFace(font) {
    const main = $gameSystem?.mainFontFace?.() || 'sans-serif';
    return font ? `"${font}", ${main}` : main;
  }
  function openLink(url) {
    if (DataManager.isSteamBuild?.()) return;   // Steam 版不打开外部网页
    if (Utils.isMobileDevice()) cordova.InAppBrowser.open(url, '_system');
    else if (typeof require === 'function') require('nw.gui').Shell.openExternal(url);
    else window.open(url, '_blank');
  }

  function statsCacheKey() {
    let hash = '';
    try { hash = localStorage.getItem(TRANSLATION_HASH_KEY) || ''; } catch (_) {}
    return [window.$dataSystem?.gameVersion, window.$dataSystem?.gameRevision, hash, translationFiles().join('|')].join('#');
  }
  function readStatsCache() {
    if (Utils.isOptionValid('test')) return new Map();
    try {
      const saved = JSON.parse(localStorage.getItem(STATS_CACHE));
      if (saved?.key === statsCacheKey() && isPlainObject(saved.stats)) return new Map(Object.entries(saved.stats));
    } catch (_) {}
    return new Map();
  }
  function writeStatsCache(stats) {
    if (Utils.isOptionValid('test')) return;
    try { localStorage.setItem(STATS_CACHE, JSON.stringify({ key: statsCacheKey(), stats: Object.fromEntries(stats) })); }
    catch (_) {} // 存不下也不影响本次显示
  }

  function wrapText(bitmap, text, width) {
    const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'word' }) : null;
    const lines = [];
    for (const paragraph of String(text).replace(/\r\n?/g, '\n').split('\n')) {
      const raw = segmenter ? Array.from(segmenter.segment(paragraph), part => part.segment)
        : paragraph.match(/\s+|[\p{Script=Latin}\p{Script=Cyrillic}\p{N}\p{M}]+(?:['’\-][\p{L}\p{M}\p{N}]+)*|[^\s]\p{M}*/gu) || [];
      // 标点粘到前一个词上，换行时不会出现行首的「,」「。」「、」
      const tokens = [];
      for (const token of raw) {
        if (tokens.length && /^[\p{Pe}\p{Pf}\p{Po}]+$/u.test(token) && !/^\s+$/.test(tokens[tokens.length - 1])) tokens[tokens.length - 1] += token;
        else tokens.push(token);
      }
      let line = '', space = '';
      for (const token of tokens) {
        if (/^\s+$/.test(token)) { space = line ? ' ' : ''; continue; }
        if (line && bitmap.measureTextWidth(line + space + token) > width) { lines.push(line); line = ''; space = ''; }
        if (bitmap.measureTextWidth(token) > width) {
          for (const char of token.match(/\P{M}\p{M}*|\p{M}+/gu) || []) {
            if (line && bitmap.measureTextWidth(line + char) > width) { lines.push(line); line = ''; }
            line += char;
          }
        } else line += space + token;
        space = '';
      }
      lines.push(line);
    }
    return lines;
  }
  function drawDivider(bitmap, x, y, length, vertical = false) {
    // 与 StandaloneUpdateLog 相同：两端透明、中间白
    const clear = 'rgba(255,255,255,0)', white = 'rgba(255,255,255,0.55)';
    const width = vertical ? 2 : length / 2, height = vertical ? length / 2 : 2;
    bitmap.gradientFillRect(x, y, width, height, clear, white, vertical);
    bitmap.gradientFillRect(x + (vertical ? 0 : width), y + (vertical ? height : 0), width, height, white, clear, vertical);
  }
  // 与 StandaloneUpdateLog 的 ReaderBitmap 相同：小块文字画布走 CPU，避免重绘时丢字形
  class ReaderBitmap extends Bitmap {
    _createCanvas(width, height) {
      this._canvas = document.createElement('canvas');
      this._canvas.width = width; this._canvas.height = height;
      this._context = this._canvas.getContext('2d', { willReadFrequently: true });
      this._createBaseTexture(this._canvas);
    }
  }
  class LanguagePanel {
    constructor(scene) {
      this.scene = scene;
      this.bitmaps = [];
      this.closing = false;
      this.locked = false;
      this.text = labels();
      this.languageTable = window.mapCommonEventDialogue;
      this.collapsed = new Set();
      this.listScroll = 0; this.bodyScroll = 0; this.bodyMax = 0; this.lines = [];
      this.stats = readStatsCache();
      this.sources = new Map();
      this.pageTexts = new Map();
      this.selected = currentRow();
      this.gesture = null; this.mouse = null; this.lastArrowTime = null;
      // MZ 的 TouchInput 不记录滚轮发生的位置（沿用上一次点击/悬停的坐标），这里自己记
      this.wheelPoint = null;
      this.onWheel = event => {
        this.wheelPoint = this.localPoint(Graphics.pageToCanvasX(event.pageX), Graphics.pageToCanvasY(event.pageY));
      };
      window.addEventListener('wheel', this.onWheel, { passive: true });

      const shade = this.bitmap(Graphics.width, Graphics.height); shade.fillAll('rgba(0,0,0,0.4)');
      scene.addChild(this.shade = new Sprite(shade));
      this.root = new Sprite();
      const scale = Math.min(Graphics.width / L.width, Graphics.height / L.height);
      this.root.scale.set(scale);
      this.root.move((Graphics.width - L.width * scale) / 2, (Graphics.height - L.height * scale) / 2);
      scene.addChild(this.root);
      this.createFrame();
      // 左上角徽章，同 StandaloneUpdateLog 的 changelogScene.png 用法
      this.add(ImageManager.loadBitmap('img/system/', 'languageScene'), L.icon.x, L.icon.y);
      const vertical = this.bitmap(2, L.divider.length); drawDivider(vertical, 0, 0, L.divider.length, true);
      this.add(vertical, L.divider.x, L.divider.y);
      const horizontal = this.bitmap(L.body.width, 2); drawDivider(horizontal, 0, 0, L.body.width); this.add(horizontal, L.body.x, L.rule.y);
      this.listSprite = this.add(this.bitmap(L.list.width, L.list.height), L.list.x, L.list.y);
      this.headerSprite = this.add(this.bitmap(L.header.width, L.header.height), L.header.x, L.header.y);
      this.bodySprite = this.add(this.bitmap(L.body.width, L.body.height), L.body.x, L.body.y);
      this.footerSprite = this.add(this.bitmap(1680, 44), 120, 958);
      this.createArrows();

      this.buildItems();
      this.scrollToSelected(true);
      this.drawAll();
      this.loadFonts();
      this.loadPageTexts();
      this.computeAll();
    }
    bitmap(width, height) {
      const b = new ReaderBitmap(width, height);
      b.fontFace = fontFace(); b.fontSize = 24; b.outlineWidth = 0; b.smooth = true;
      this.bitmaps.push(b);
      return b;
    }
    add(bitmap, x, y, parent = this.root) {
      const sprite = new Sprite(bitmap); sprite.move(x, y); parent.addChild(sprite); return sprite;
    }
    createFrame() {
      const p = L.panel, frame = this.add(null, p.x, p.y); frame.opacity = 200;
      const xs = [0, 49, p.width - 50], ys = [0, 48, p.height - 49];
      const widths = [49, p.width - 99, 50], heights = [48, p.height - 97, 49];
      for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
        const source = ImageManager.loadBitmap('img/system/Saikey_HoverWindow/', 'nine/' + row + col);
        const part = this.add(source, xs[col], ys[row], frame); part.roundPixels = false;
        source.addLoadListener(() => {
          if (!part._destroyed) part.scale.set(widths[col] / source.width, heights[row] / source.height);
        });
      }
    }
    createArrows() {
      const b = this.bitmap(192, 192), c = b.context;
      c.save(); c.scale(3, 3); c.strokeStyle = '#ffffff'; c.lineWidth = 5;
      c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
      c.moveTo(24, 12); c.lineTo(44, 32); c.lineTo(24, 52); c.stroke(); c.restore(); b.baseTexture.update();
      this.arrows = [-1, 1].map(direction => {
        const arrow = { direction, x: L.body.x + L.body.width / 2, y: direction < 0 ? 242 : 942 };
        arrow.sprite = this.add(b, arrow.x, arrow.y); arrow.sprite.anchor.set(0.5);
        arrow.sprite.scale.set(1 / 3); arrow.sprite.rotation = direction * Math.PI / 2;
        arrow.sprite.alpha = 0.6; arrow.sprite.visible = false;
        return arrow;
      });
    }
    write(b, text, x, y, width, size, color = COLOR.text, align = 'left', font = null) {
      b.fontFace = fontFace(font); b.fontSize = size; b.textColor = color;
      b.drawText(text, x, y, width, size + 12, align);
    }

    //------------------------------------------------------------------ 数据
    async loadFonts() {
      const faces = [...new Set(LANGUAGES.map(row => row.font))];
      if (typeof _loadRegisteredFont === 'function') {
        await Promise.all(faces.map(face => Promise.resolve(_loadRegisteredFont(face)).catch(() => false)));
      }
      if (!this.closing) this.drawAll(false);
    }
    // 四种官方语言的词条一打开就全部读好（每个文件约 40KB），切到哪种都直接显示
    async loadPageTexts() {
      await Promise.all(LANGUAGES.filter(row => row.group === 'official').map(async row => {
        const text = labelsFrom(await loadJson(officialTextPath(row.code)));
        if (this.closing) return;
        this.pageTexts.set(row.code, text);
        if (row === this.selected) { this.drawHeader(); this.rebuildBody(false); this.drawFooter(); }
      }));
    }
    // 右侧介绍页（标题区、正文、页脚）的文字：官方语言用该语言自己的词条，粉丝翻译跟当前界面语言；左侧目录始终跟当前界面语言
    pageText(row) {
      if (row.group !== 'official') return this.text;
      if (this.pageTexts.has(row.code)) return this.pageTexts.get(row.code);
      // 还没读完：正在用的语言先用已载入的词条；其他语言说明先空着，按钮暂用当前语言
      return isCurrent(row) ? this.text : { ...this.text, LanguageSystemGuide: '' };
    }
    pageFont(row) {
      return row.group === 'official' ? row.font : null;
    }
    sourceJson(name) {
      if (!this.sources.has(name)) this.sources.set(name, loadJson('data/EN/' + name));
      return this.sources.get(name);
    }
    async computeLanguage(code) {
      const result = { done: 0, total: 0, files: [], credits: [], notes: '' };
      for (const name of translationFiles()) {
        const source = await this.sourceJson(name);
        if (this.closing) return null;
        if (source === undefined) continue;
        const target = code === 'EN' ? source : await loadJson(`data/${code}/${targetFileName(name, code)}`);
        if (this.closing) return null;
        if (/^systemFeatureText_EN\.json$/i.test(name) && isPlainObject(target)) {
          result.credits = nameList(target.translationCredits);
          result.notes = textValue(target.translationNotes);
        }
        const count = countUnits(source, target, { done: 0, total: 0 });
        if (!count.total) continue;
        result.files.push({ name, done: count.done, total: count.total });
        result.done += count.done; result.total += count.total;
      }
      return result;
    }
    // 只统计粉丝翻译（官方语言之间是平等的，不谈完成度）：先算正在看的，再按目录顺序补齐；一次只算一种，界面关掉就停
    async computeAll() {
      if (!translationFiles().length) return;
      while (!this.closing) {
        const row = [this.selected, ...LANGUAGES].find(item => item.group === 'fan' && !this.stats.has(item.code));
        if (!row) break;
        const result = await this.computeLanguage(row.code);
        if (this.closing || !result) return;
        this.stats.set(row.code, result);
        writeStatsCache(this.stats);
        this.drawList();
        if (row === this.selected) this.rebuildBody(false);
      }
      this.sources.clear();
    }
    volunteers(row, stats) {
      if (stats?.credits?.length) return stats.credits;
      return nameList(window.systemConfiguration?.translationContributors?.[row.code]);
    }

    //------------------------------------------------------------------ 目录
    buildItems() {
      this.items = [];
      let y = 0;
      for (const group of GROUPS) {
        this.items.push({ type: 'group', group, y, height: L.groupHeight });
        y += L.groupHeight;
        if (this.collapsed.has(group)) continue;
        for (const row of LANGUAGES.filter(item => item.group === group)) {
          this.items.push({ type: 'language', row, y, height: L.rowHeight });
          y += L.rowHeight;
        }
      }
      this.listHeight = y;
    }
    listMax() { return Math.max(0, this.listHeight - L.list.height); }
    scrollToSelected(center = false) {
      const item = this.items.find(entry => entry.row === this.selected);
      if (!item) return;
      if (center) this.listScroll = item.y + item.height / 2 - L.list.height / 2;
      else this.listScroll = Math.min(item.y, Math.max(this.listScroll, item.y + item.height - L.list.height));
      this.listScroll = clamp(this.listScroll, 0, this.listMax());
    }
    drawList() {
      const b = this.listSprite.bitmap, t = this.text; b.clear();
      this.listScroll = clamp(this.listScroll, 0, this.listMax());
      for (const item of this.items) {
        const y = item.y - this.listScroll;
        if (y + item.height <= 0 || y >= L.list.height) continue;
        if (item.type === 'group') {
          const active = this.selected.group === item.group, open = !this.collapsed.has(item.group);
          // 分组标题始终用本组强调色（官方金色、粉丝翻译青色）；左侧竖条仍只标出当前所在的分组
          const color = ACCENT[item.group];
          if (active) b.fillRect(0, y + 13, 3, 40, ACCENT[item.group]);
          this.write(b, open ? '▾' : '▸', 12, y + 14, 22, 22, color);
          this.write(b, item.group === 'official' ? t.OfficialLanguages : t.FanTranslations, 42, y + 10, L.list.width - 66, 26, color);
          continue;
        }
        const row = item.row, selected = row === this.selected, accent = ACCENT[row.group];
        if (selected) {
          b.fillRect(0, y, b.width - 12, L.rowHeight - 4, HIGHLIGHT[row.group]);
          b.fillRect(0, y + 8, 3, L.rowHeight - 20, accent);
        }
        this.write(b, row.name, 18, y + 6, b.width - 42, 28, selected ? accent : COLOR.text, 'left', row.font);
        const stats = this.stats.get(row.code);
        const sub = row.group !== 'fan' ? '' : stats ? percentText(stats.done, stats.total) :
          translationFiles().length ? '…' : '';
        this.write(b, sub, 18, y + 45, b.width - 42, 18, COLOR.muted);
        if (isCurrent(row)) {
          b.fontFace = fontFace(); b.fontSize = 18;
          const x = 18 + (sub ? b.measureTextWidth(sub) : 0);
          this.write(b, (sub ? '  ·  ' : '') + t.InUse, x, y + 45, b.width - 42 - x, 18, accent);
        }
      }
      const max = this.listMax();
      if (max) {
        const h = L.list.height * L.list.height / (max + L.list.height);
        b.fillRect(b.width - 3, 0, 2, L.list.height, 'rgba(255,255,255,0.15)');
        b.fillRect(b.width - 3, (L.list.height - h) * this.listScroll / max, 2, h, ACCENT[this.selected.group]);
      }
    }

    //------------------------------------------------------------------ 详情
    drawHeader() {
      const b = this.headerSprite.bitmap, row = this.selected, t = this.pageText(row), font = this.pageFont(row); b.clear();
      this.write(b, row.group === 'official' ? t.OfficialLanguages : t.FanTranslations, 8, 0, 1000, 20, COLOR.muted, 'left', font);
      this.write(b, row.name, 8, 32, 1000, 44, COLOR.text, 'left', row.font);
      // 「使用此语言」：下划线文字链接，放大字号更显眼
      const y = 120, size = 32, current = isCurrent(row);
      const use = current ? t.InUse : t.UseLanguage;
      this.write(b, use, 8, y, 700, size, current ? COLOR.muted : ACCENT[row.group], 'left', font);
      b.fontFace = fontFace(font); b.fontSize = size;
      const useWidth = Math.min(700, b.measureTextWidth(use));
      this.useButton = null;
      if (!current) {
        b.fillRect(8, y + size + 10, useWidth, 1, ACCENT[row.group]);
        this.useButton = { x: L.header.x, y: L.header.y + y - 6, width: useWidth + 16, height: size + 22 };
      }
      // GitHub 入口在标题行右侧、横线正上方；只给粉丝翻译显示，官方语言不需要
      this.githubButton = null;
      if (row.group !== 'fan') return;
      const github = t.ContributeOnGitHub, right = L.header.width - 40, gy = 52;
      this.write(b, github, right - 600, gy, 600, 24, COLOR.cyan, 'right');
      b.fontFace = fontFace(); b.fontSize = 24;
      const githubWidth = Math.min(600, b.measureTextWidth(github));
      b.fillRect(right - githubWidth, gy + 34, githubWidth, 1, COLOR.cyan);
      this.githubButton = { x: L.header.x + right - githubWidth - 8, y: L.header.y + gy - 6, width: githubWidth + 16, height: 46 };
    }
    rebuildBody(resetScroll = true) {
      const b = this.bodySprite.bitmap, t = this.text, row = this.selected;
      const stats = row.group === 'fan' ? this.stats.get(row.code) : null, width = b.width - 24;
      const lines = [];
      let y = 0;
      const append = (text, size, color, height, font = null) => {
        b.fontFace = fontFace(font); b.fontSize = size;
        for (const line of wrapText(b, text, width)) { lines.push({ kind: 'text', text: line, y, size, color, height, font }); y += height; }
      };
      const rule = () => { y += 22; lines.push({ kind: 'rule', y, height: 1 }); y += 28; };
      const heading = text => append(text, 26, COLOR.text, 46);

      y = 16; // 「使用此语言」字号较大，正文稍微下移
      if (row.group === 'official') {
        // 官方语言之间是平等的，不显示完成度：固定显示游戏语言系统说明（用所选语言自己的文字和字体）
        const fans = LANGUAGES.filter(item => item.group === 'fan');
        for (const paragraph of this.pageText(row).LanguageSystemGuide.split('\n')) {
          if (!paragraph.trim()) continue;
          if (paragraph.trim() === '{fanLanguages}') {
            // 粉丝翻译名单：三列下划线按钮，每个名字用该语言自己的字体，点了跳到该语言的页面
            const columns = 3, cell = Math.floor(width / columns), rowHeight = 46;
            fans.forEach((item, i) => {
              b.fontFace = fontFace(item.font); b.fontSize = 26;
              lines.push({ kind: 'text', text: item.name, x: (i % columns) * cell + 24, width: cell - 40,
                w: Math.min(cell - 40, b.measureTextWidth(item.name)), link: item.id,
                y: y + Math.floor(i / columns) * rowHeight, size: 26, color: COLOR.cyan, height: rowHeight, font: item.font });
            });
            y += Math.ceil(fans.length / columns) * rowHeight + 14;
          } else {
            append(fill(paragraph, { fanLanguages: fans.map(item => item.name).join(' · ') }), 24, COLOR.text, 40, row.font);
            y += 14;
          }
        }
      } else {
        append(t.TranslationProgress, 20, COLOR.muted, 34);
        if (stats) {
          lines.push({ kind: 'progress', y, height: 84, done: stats.done, total: stats.total }); y += 84;
        } else append(translationFiles().length ? t.Calculating : t.NoStatistics, 26, COLOR.text, 42);

        rule(); heading(t.Volunteers);
        const names = this.volunteers(row, stats);
        if (names.length) append(names.join('  ·  '), 24, COLOR.text, 38, row.font);
        else append(stats ? t.NoVolunteers : t.Calculating, 22, COLOR.muted, 36);

        const notes = stats?.notes || (stats ? textValue(LEGACY_NOTES[row.id]) : '');
        if (notes) { rule(); heading(t.TranslatorNotes); append(notes, 24, COLOR.text, 38, row.font); }

        if (stats?.files?.length) {
          // 直接用该语言的 json 原名，方便志愿者对照找文件
          rule(); heading(t.ProgressByFile); y += 6;
          const files = stats.files.map(file => ({ ...file, label: targetFileName(file.name, row.code) }))
            .sort((a, c) => a.label.localeCompare(c.label, 'en', { sensitivity: 'base' }));
          for (const file of files) {
            lines.push({ kind: 'file', y, height: 58, label: file.label, done: file.done, total: file.total });
            y += 58;
          }
        }
      }
      this.lines = lines;
      this.bodyMax = Math.max(0, y + 8 - b.height);
      this.bodyScroll = resetScroll ? 0 : clamp(this.bodyScroll, 0, this.bodyMax);
      this.drawBody();
    }
    drawBar(b, x, y, width, height, ratio) {
      b.fillRect(x, y, width, height, 'rgba(255,255,255,0.12)');
      if (ratio > 0) b.fillRect(x, y, Math.max(2, Math.round(width * ratio)), height, COLOR.cyan);
    }
    drawBody() {
      const b = this.bodySprite.bitmap, t = this.text, width = b.width - 24; b.clear();
      for (const line of this.lines) {
        const y = line.y - this.bodyScroll;
        if (y + line.height <= 0 || y >= b.height) continue;
        if (line.kind === 'rule') drawDivider(b, 0, y, width);
        else if (line.kind === 'text') {
          this.write(b, line.text, line.x || 0, y, line.width || width, line.size, line.color, 'left', line.font);
          if (line.link != null) b.fillRect(line.x || 0, y + line.size + 8, line.w, 1, line.color);
        }
        else if (line.kind === 'progress') {
          const percent = percentText(line.done, line.total);
          this.write(b, percent, 0, y, width, 44, COLOR.cyan);
          b.fontFace = fontFace(); b.fontSize = 44;
          const x = b.measureTextWidth(percent) + 20;
          this.write(b, fill(t.EntryCount, { done: line.done, total: line.total }), x, y + 18, width - x, 22, COLOR.muted);
          this.drawBar(b, 0, y + 66, width, 6, line.total ? line.done / line.total : 0);
        } else if (line.kind === 'file') {
          this.write(b, line.label, 0, y, width - 360, 22, COLOR.text);
          const count = percentText(line.done, line.total) + '    ' + fill(t.EntryCount, { done: line.done, total: line.total });
          this.write(b, count, width - 360, y + 2, 360, 20, COLOR.muted, 'right');
          this.drawBar(b, 0, y + 40, width, 4, line.total ? line.done / line.total : 0);
        }
      }
      if (this.bodyMax) {
        const h = Math.max(24, b.height * b.height / (this.bodyMax + b.height));
        b.fillRect(b.width - 3, 0, 2, b.height, 'rgba(255,255,255,0.1)');
        b.fillRect(b.width - 3, (b.height - h) * this.bodyScroll / this.bodyMax, 2, h, 'rgba(255,255,255,0.45)');
      }
    }
    drawFooter() {
      const b = this.footerSprite.bitmap, row = this.selected, t = this.pageText(row), font = this.pageFont(row); b.clear();
      this.write(b, t.ReadControls, 0, 6, b.width, 18, '#aaa99f', 'center', font);
      // 右下角「没有找到你的语言？」→ GitHub 翻译库；只在官方语言的介绍页显示，右边缘与标题区对齐
      this.missingButton = null;
      if (row.group !== 'official') return;
      const label = t.NoLanguageFound, right = L.header.x + L.header.width - 40 - this.footerSprite.x;
      this.write(b, label, right - 600, 0, 600, 22, COLOR.cyan, 'right', font);
      b.fontFace = fontFace(font); b.fontSize = 22;
      const width = Math.min(600, b.measureTextWidth(label));
      b.fillRect(right - width, 32, width, 1, COLOR.cyan);
      this.missingButton = { x: this.footerSprite.x + right - width - 8, y: this.footerSprite.y - 4, width: width + 16, height: 46 };
    }
    drawAll(resetScroll = true) {
      this.drawList(); this.drawHeader(); this.rebuildBody(resetScroll); this.drawFooter();
    }

    //------------------------------------------------------------------ 操作
    select(row) {
      if (!row || row === this.selected) return;
      this.selected = row; SoundManager.playCursor();
      if (this.collapsed.delete(row.group)) this.buildItems();
      this.scrollToSelected();
      this.drawList(); this.drawHeader(); this.rebuildBody(); this.drawFooter();
    }
    move(direction) {
      const rows = this.items.filter(item => item.type === 'language').map(item => item.row);
      const index = rows.indexOf(this.selected);
      this.select(rows[clamp((index < 0 ? 0 : index) + direction, 0, rows.length - 1)]);
    }
    toggleGroup(group) {
      if (!this.collapsed.delete(group)) this.collapsed.add(group);
      SoundManager.playCursor();
      this.buildItems(); this.drawList();
    }
    // 切换后冻结输入（含返回按钮），等语言文件重新加载完且至少 1 秒；之后留在本界面，由玩家自己退出
    async apply(row) {
      if (this.locked || isCurrent(row)) { if (!this.locked) SoundManager.playBuzzer(); return; }
      SoundManager.playOk();
      ConfigManager.language = row.id;
      if (row.id === 0) ConfigManager.needsTC = false;
      ConfigManager.setCustomParam('Language', ConfigManager.language);
      this.locked = true; this.gesture = null;
      this.drawList(); this.drawHeader(); // 「使用中」立刻移到新语言上
      const minimum = new Promise(resolve => setTimeout(resolve, 1000));
      try { await Promise.all([DataManager.reloadLanguage(true), minimum]); }
      catch (e) { console.warn('[LanguageScene] 语言文件重新加载失败:', e); await minimum; }
      if (this.closing) return;
      this.locked = false;
      Input.clear(); TouchInput.clear();
      // 界面文字、字体换成新语言
      this.languageTable = window.mapCommonEventDialogue; this.text = labels();
      this.drawAll(false);
    }
    close() {
      if (this.locked || this.closing) return;
      SoundManager.playCancel();
      ConfigManager.setCustomParam('Language', ConfigManager.language);
      SceneManager.pop();
    }
    scroll(target, delta) {
      const list = target === 'list', key = list ? 'listScroll' : 'bodyScroll';
      const next = clamp(this[key] + delta, 0, list ? this.listMax() : this.bodyMax);
      if (next === this[key]) return;
      this[key] = next;
      if (list) this.drawList(); else this.drawBody();
    }
    arrowAt(point) {
      return point && this.arrows.find(a => (a.direction < 0 ? this.bodyScroll > 0.5 : this.bodyScroll < this.bodyMax - 0.5) &&
        Math.abs(point.x - a.x) <= 32 && Math.abs(point.y - a.y) <= 32);
    }
    hit(point) {
      if (!point) return '';
      if (contains(this.useButton, point)) return 'use';
      if (contains(this.githubButton, point) || contains(this.missingButton, point)) return 'github';
      const arrow = this.arrowAt(point); if (arrow) return arrow.direction < 0 ? 'up' : 'down';
      if (contains(L.body, point)) {
        // 正文里的语言按钮（会随正文滚动）
        const x = point.x - L.body.x, y = point.y - L.body.y + this.bodyScroll;
        const link = this.lines.find(line => line.link != null && x >= line.x - 8 && x < line.x + line.w + 8 &&
          y >= line.y && y < line.y + line.height);
        return link ? 'goto:' + link.link : 'body';
      }
      if (contains(L.list, point)) {
        const y = point.y - L.list.y + this.listScroll;
        const item = this.items.find(entry => y >= entry.y && y < entry.y + entry.height);
        if (!item) return 'list';
        return item.type === 'group' ? 'group:' + item.group : 'language:' + item.row.id;
      }
      return '';
    }
    activate(hit) {
      if (hit === 'use') this.apply(this.selected);
      else if (hit === 'github') { SoundManager.playOk(); try { openLink(GITHUB_URL); } catch (e) { console.error(e); SoundManager.playBuzzer(); } }
      else if (hit.startsWith('group:')) this.toggleGroup(hit.slice(6));
      else if (hit.startsWith('language:')) this.select(LANGUAGES.find(row => row.id === Number(hit.slice(9))));
      else if (hit.startsWith('goto:')) this.select(LANGUAGES.find(row => row.id === Number(hit.slice(5))));
    }
    localPoint(x, y) {
      return { x: (x - this.root.x) / this.root.scale.x, y: (y - this.root.y) / this.root.scale.y };
    }
    updatePointer() {
      const p = this.localPoint(TouchInput.x, TouchInput.y);
      this.mouse = p;
      const wheelAt = this.wheelPoint || p;
      this.wheelPoint = null;
      if (TouchInput.wheelY) {
        const hit = this.hit(wheelAt);
        if (hit === 'list' || hit.startsWith('group:') || hit.startsWith('language:')) this.scroll('list', TouchInput.wheelY);
        else if (hit === 'body' || hit.startsWith('goto:') || hit === 'up' || hit === 'down') this.scroll('body', TouchInput.wheelY);
      }
      if (TouchInput.isTriggered()) this.gesture = { start: p, last: p, hit: this.hit(p), dragged: false };
      const g = this.gesture;
      if (!g) return;
      if (TouchInput.isPressed()) {
        if (Math.hypot(p.x - g.start.x, p.y - g.start.y) >= 8) g.dragged = true;
        if (g.dragged) {
          if (g.hit === 'body' || g.hit.startsWith('goto:')) this.scroll('body', g.last.y - p.y);
          else if (g.hit === 'list' || g.hit.startsWith('group:') || g.hit.startsWith('language:')) this.scroll('list', g.last.y - p.y);
        }
        g.last = p;
      }
      if (TouchInput.isReleased() || !TouchInput.isPressed()) {
        this.gesture = null;
        if (!g.dragged && g.hit && this.hit(p) === g.hit) this.activate(g.hit);
      }
    }
    updateArrows() {
      const now = performance.now(), elapsed = this.lastArrowTime == null ? 0 : Math.min(50, now - this.lastArrowTime);
      this.lastArrowTime = now;
      const g = this.gesture;
      // 触屏没有悬停：只在按住箭头时滚动，松手后最后一次触点不能继续当作悬停
      const hovered = !g ? (Utils.isMobileDevice() ? null : this.arrowAt(this.mouse)) :
        !g.dragged && ['up', 'down'].includes(g.hit) ? this.arrowAt(this.mouse) : null;
      if (hovered) this.scroll('body', hovered.direction * 420 * elapsed / 1000);
      for (const a of this.arrows) {
        a.sprite.visible = a.direction < 0 ? this.bodyScroll > 0.5 : this.bodyScroll < this.bodyMax - 0.5;
        a.sprite.y = a.y + a.direction * Math.sin(now * Math.PI * 2 / 1400) * 6;
        a.sprite.scale.set((a === hovered ? 1.22 : 1) / 3);
      }
    }
    update() {
      if (this.closing) return;
      if (window.mapCommonEventDialogue !== this.languageTable) {
        this.languageTable = window.mapCommonEventDialogue; this.text = labels(); this.drawAll(false);
      }
      if (this.locked) return;
      if (Input.isTriggered('cancel') || TouchInput.isCancelled()) { this.close(); return; }
      if (Input.isTriggered('ok')) this.apply(this.selected);
      if (Input.isRepeated('down')) this.move(1);
      if (Input.isRepeated('up')) this.move(-1);
      if (Input.isRepeated('pagedown')) this.scroll('body', L.body.height - 84);
      if (Input.isRepeated('pageup')) this.scroll('body', -L.body.height + 84);
      if (!this.locked) this.updatePointer();
      this.updateArrows();
    }
    destroy() {
      this.closing = true;
      window.removeEventListener('wheel', this.onWheel);
      this.sources.clear();
      for (const bitmap of this.bitmaps) bitmap.destroy();
      this.bitmaps.length = 0; this.lines.length = 0;
    }
  }

  const _create = Scene_Drill_SEm.prototype.create;
  Scene_Drill_SEm.prototype.create = function() {
    _create.call(this);
    this._qjLanguagePanel = new LanguagePanel(this);
  };
  // 取代上面 Drill 原版的帧刷新：退出键也由面板处理（切换中不允许退出）
  Scene_Drill_SEm.prototype.update = function() {
    Scene_MenuBase.prototype.update.call(this);
    this._qjLanguagePanel?.update();
  };
  // Drill_MenuBackButton 的返回按钮走这里，它自己会播返回音效
  Scene_Drill_SEm.prototype.popScene = function() {
    if (this._qjLanguagePanel?.locked) return;
    ConfigManager.setCustomParam('Language', ConfigManager.language);
    Scene_MenuBase.prototype.popScene.call(this);
  };
  const _terminate = Scene_Drill_SEm.prototype.terminate;
  Scene_Drill_SEm.prototype.terminate = function() {
    _terminate.call(this);
    this._qjLanguagePanel?.destroy();
  };
})();


//=============================================================================
// 翻译包版本记录（只在编辑器测试运行时）
//   写进 data/Configuration.json（游戏启动时会读成 window.systemConfiguration）：
//   - translationPackage：{ "gameVersion": "1.4.4", "tag": "1.4" }。游戏仓库同步到翻译库后，翻译库打包时按
//     tag（大版本）把 data.zip 发布到同名 Release；客户端（shiroin_autoUpdateSystem.js）只下载自己大版本的包。
//   - translationFiles：data/EN 下的文本文件名，语言选择界面据此统计各文件的翻译完成度（手机和网页版列不了目录）。
//   - translationContributors：各粉丝翻译语言目录在 GitHub 翻译库上的提交者（"@账号"，按提交数排序，
//     不含机器人和仓库主），语言选择界面在该语言没写 translationCredits 时用它当志愿者名单。
//     查 GitHub 公开接口，成功后一天内不再查、失败一小时后再试；查不到就保留原名单。
//   正式版不写；试玩版的版本号是固定假值，也不写；内容没变就不动文件。
//=============================================================================
(function() {
  'use strict';
  if (!Utils.isOptionValid('test') || !Utils.isNwjs()) return;

  const CONFIG_PATH = 'data/Configuration.json';
  // 版本号要等启动时刷新窗口标题才写入 $dataSystem，最多等 60 秒
  const WAIT_MS = 500, WAIT_LIMIT = 120;
  const CONTRIBUTORS_REPO = 'shiroin000/USUIMO_translation_source';
  const CONTRIBUTORS_CHECK_KEY = 'translationContributorsCheckV1';
  const CONTRIBUTORS_INTERVAL = 24 * 60 * 60 * 1000, CONTRIBUTORS_RETRY = 60 * 60 * 1000;
  const OFFICIAL_CODES = ['CN', 'JP', 'EN', 'TW'];

  function isPlainObject(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }
  const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  function configFile() {
    const path = require('path');
    return path.join(path.dirname(process.mainModule.filename), CONFIG_PATH);
  }
  // 读得到却解析不了 / 不是对象：返回 null，宁可不写也不能把文件里其它配置冲掉
  function readConfig() {
    const fs = require('fs');
    let text = null;
    try { text = fs.readFileSync(configFile(), 'utf8'); } catch (e) {}
    if (text == null || !text.trim()) return {};
    let config;
    try { config = JSON.parse(text); } catch (e) {
      console.warn('[translation-package] Configuration.json 解析失败，未写入:', e);
      return null;
    }
    if (!isPlainObject(config)) {
      console.warn('[translation-package] Configuration.json 不是对象，未写入');
      return null;
    }
    return config;
  }
  function writeConfig(config) {
    require('fs').writeFileSync(configFile(), JSON.stringify(config, null, 2) + '\n', 'utf8');
  }

  function writeTranslationPackageInfo() {
    const gameVersion = String($dataSystem.gameVersion || '').trim();
    const tag = chahuiUtil.translationPackageTag(gameVersion);
    if (!tag) {
      console.warn('[translation-package] 无法从版本号得出大版本标签:', gameVersion);
      return;
    }
    const config = readConfig();
    if (!config) return;

    // 读不到 EN 目录时保留原清单，不写空清单
    let translationFiles = null;
    try {
      const path = require('path');
      translationFiles = require('fs').readdirSync(path.join(path.dirname(configFile()), 'EN'))
        .filter(name => /EN\d*\.json$/i.test(name)).sort();
    } catch (e) {}
    if (!translationFiles || !translationFiles.length) translationFiles = null;

    const old = config.translationPackage;
    const samePackage = isPlainObject(old) && old.gameVersion === gameVersion && old.tag === tag;
    const sameFiles = !translationFiles || sameJson(config.translationFiles, translationFiles);
    if (samePackage && sameFiles) return;

    config.translationPackage = { gameVersion, tag };
    if (translationFiles) config.translationFiles = translationFiles;
    writeConfig(config);
    console.info(`[translation-package] 已记录翻译包版本 ${gameVersion}（标签 ${tag}）与 ${translationFiles ? translationFiles.length : 0} 个文本文件:`, CONFIG_PATH);
  }

  // 一种语言一次请求（超过 100 条提交才翻页）；任何一页失败就整体放弃，保留原名单
  async function fetchContributors() {
    const owner = CONTRIBUTORS_REPO.split('/')[0].toLowerCase();
    const codes = (Array.isArray(window.LANG_CODE) ? window.LANG_CODE : []).filter(code => !OFFICIAL_CODES.includes(code));
    const result = {};
    for (const code of codes) {
      const counts = new Map();
      for (let page = 1; page <= 10; page++) {
        const response = await fetch(`https://api.github.com/repos/${CONTRIBUTORS_REPO}/commits?path=data/${code}&per_page=100&page=${page}`,
          { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const commits = await response.json();
        if (!Array.isArray(commits)) throw new Error('Unexpected response');
        for (const commit of commits) {
          const login = String(commit?.author?.login || ''), name = String(commit?.commit?.author?.name || '').trim();
          if (commit?.author?.type === 'Bot' || login.endsWith('[bot]') || name.endsWith('[bot]') || login.toLowerCase() === owner) continue;
          const label = login ? '@' + login : name;
          if (label) counts.set(label, (counts.get(label) || 0) + 1);
        }
        if (commits.length < 100) break;
      }
      const list = [...counts].sort((a, b) => b[1] - a[1] || a[0].toLowerCase().localeCompare(b[0].toLowerCase())).map(([label]) => label);
      if (list.length) result[code] = list;
    }
    return result;
  }
  async function updateContributors() {
    if (typeof fetch !== 'function') return;
    let state = null;
    try { state = JSON.parse(localStorage.getItem(CONTRIBUTORS_CHECK_KEY)); } catch (e) {}
    if (state && Number.isFinite(state.next) && Date.now() < state.next) return;
    const remember = ok => {
      try { localStorage.setItem(CONTRIBUTORS_CHECK_KEY, JSON.stringify({ next: Date.now() + (ok ? CONTRIBUTORS_INTERVAL : CONTRIBUTORS_RETRY) })); }
      catch (e) {}
    };
    let contributors;
    try { contributors = await fetchContributors(); } catch (e) {
      console.warn('[translation-package] GitHub 贡献者查询失败，保留原名单:', e);
      remember(false);
      return;
    }
    remember(true);
    // 查询期间文件可能已被上面写过，重新读一次再合并
    const config = readConfig();
    if (!config || sameJson(config.translationContributors, contributors)) return;
    config.translationContributors = contributors;
    writeConfig(config);
    if (isPlainObject(window.systemConfiguration)) window.systemConfiguration.translationContributors = contributors;
    console.info(`[translation-package] 已更新 ${Object.keys(contributors).length} 种语言的 GitHub 贡献者:`, CONFIG_PATH);
  }

  // 基础包标记 data/BasePackage.json：{"base":"主.次"}，供从工程打的完整安装包携带。
  //   补丁工具 make_incremental_patch.js 永远不把它当普通文件输出（小补丁不带），
  //   大版本首包由补丁工具自己生成；游戏在标题自动更新检测里据此识别"小补丁打在旧大版本上"。
  //   内容没变就不动文件（与工具生成的字节一致）。
  function writeBasePackageMarker() {
    const tag = chahuiUtil.translationPackageTag($dataSystem.gameVersion);
    if (!tag) return;
    const path = require('path'), fs = require('fs');
    const file = path.join(path.dirname(process.mainModule.filename), 'data', 'BasePackage.json');
    const text = JSON.stringify({ base: tag }, null, 2) + '\n';
    let old = null;
    try { old = fs.readFileSync(file, 'utf8'); } catch (e) {}
    if (old === text) return;
    fs.writeFileSync(file, text, 'utf8');
    console.info(`[base-package] 已写入基础包标记 base=${tag}: data/BasePackage.json`);
  }

  let tries = 0;
  function waitForGameVersion() {
    if (window.$dataSystem && $dataSystem.gameVersion) {
      if ($dataSystem.isDemo) return;
      try { writeTranslationPackageInfo(); } catch (e) {
        console.warn('[translation-package] 写入失败:', e);
      }
      try { writeBasePackageMarker(); } catch (e) {
        console.warn('[base-package] 写入失败:', e);
      }
      updateContributors().catch(e => console.warn('[translation-package] 贡献者写入失败:', e));
      return;
    }
    if (++tries < WAIT_LIMIT) setTimeout(waitForGameVersion, WAIT_MS);
  }
  waitForGameVersion();
})();
