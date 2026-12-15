//=============================================================================
// CommonInterceptor.js
// ----------------------------------------------------------------------------
// (C)2016 Triacontane
// This software is released under the MIT License.
// http://opensource.org/licenses/mit-license.php
// ----------------------------------------------------------------------------
// Version
// 1.1.0 2023/09/07 割り込みコモンを並列処理扱いで実行できる機能を追加
// 1.0.3 2022/10/09 リファクタリング
// 1.0.2 2020/09/04 ロードコモンが正常に呼ばれていなかった問題を修正
// 1.0.1 2020/08/23 MZ用にヘルプを修正
// 1.0.0 2016/01/20 初版
// ----------------------------------------------------------------------------
// [Blog]   : https://triacontane.blogspot.jp/
// [Twitter]: https://twitter.com/triacontane/
// [GitHub] : https://github.com/triacontane/
//=============================================================================

/*:
 * @plugindesc 割り込みコモンイベントプラグイン
 * @target MZ
 * @url https://github.com/triacontane/RPGMakerMV/tree/mz_master/CommonInterceptor.js
 * @author トリアコンタン
 *
 * @param newGameCommon
 * @text ニューゲームコモン
 * @desc ニューゲーム時に呼ばれるコモンイベントID
 * @default 0
 * @type common_event
 *
 * @param loadCommon
 * @text ロードコモン
 * @desc ロード完了時に呼ばれるコモンイベントID
 * @default 0
 * @type common_event
 *
 * @param menuCommon
 * @text メニューコモン
 * @desc メニュー画面を閉じた時に呼ばれるコモンイベントID
 * @default 0
 * @type common_event
 *
 * @param deathCommon
 * @text 死亡コモン
 * @desc パーティ全滅時に呼ばれるコモンイベントID。0の場合は通常のゲームオーバー処理になります。
 * @default 0
 * @type common_event
 *
 * @param parallel
 * @text 並列処理
 * @desc 割り込みコモンを並列処理で実行する場合はONにしてください。
 * @default false
 * @type boolean
 *
 * @help CommonInterceptor.js
 *
 * 以下のタイミングでコモンイベントを呼び出します。
 * ・ニューゲーム時
 * ・ロード完了時
 * ・メニュー終了時
 * ・パーティ全滅時
 *
 * このプラグインの利用にはベースプラグイン『PluginCommonBase.js』が必要です。
 * 『PluginCommonBase.js』は、RPGツクールMZのインストールフォルダ配下の
 * 以下のフォルダに格納されています。
 * dlc/BasicResources/plugins/official
 *
 * 利用規約：
 *  作者に無断で改変、再配布が可能で、利用形態（商用、18禁利用等）
 *  についても制限はありません。
 *  このプラグインはもうあなたのものです。
 */
(()=> {
    'use strict';
    const script = document.currentScript;
    const param = PluginManagerEx.createParameter(script);

    DataManager._interceptorType = null;
    const _DataManager_setupNewGame = DataManager.setupNewGame;
    DataManager.setupNewGame = function() {
        _DataManager_setupNewGame.apply(this, arguments);
        this._interceptorType = 'newGameCommon';
    };

    const _DataManager_loadGame = DataManager.loadGame;
    DataManager.loadGame = function(savefileId) {
        return _DataManager_loadGame.apply(this, arguments).then(()=> {
            this._interceptorType = 'loadCommon';
        })
    };

    const _Scene_Menu_terminate = Scene_Menu.prototype.terminate;
    Scene_Menu.prototype.terminate = function() {
        _Scene_Menu_terminate.apply(this, arguments);
        DataManager._interceptorType = 'menuCommon';
    };

    const isDeathCommonValid = function() {
        const commonId = Number(param.deathCommon || 0);
        return commonId > 0 && !!$dataCommonEvents[commonId];
    };

    const setupDeathCommonEvent = function() {
        const commonId = Number(param.deathCommon || 0);
        if (commonId <= 0 || !$dataCommonEvents[commonId]) {
            return false;
        }
        if ($gameParty.leader()) {
            $gameParty.leader().setHp(Math.max($gameParty.leader().hp, 1));
        }
        if (typeof $gameMap.steupCEQJ === 'function') {
            // lockFlow:死亡演出期间锁住玩家操作(Shiroin_CEQJLockFlow)
            $gameMap.steupCEQJ(commonId, 1, { lockFlow: true });
        } else {
            $gameTemp.reserveCommonEvent(commonId);
        }
        return true;
    };

    const isDeathCommonRunning = function() {
        const commonId = Number(param.deathCommon || 0);
        const queue = $gameMap && $gameMap._commonEventQJ;
        return Array.isArray(queue) && queue.some(interpreter => {
            return interpreter && interpreter.commonEventId === commonId && !interpreter.overLifeQJ;
        });
    };

    Game_Party.prototype.reviveLeader = Game_Party.prototype.reviveLeader || function() {
        if (this.isAllDead() && this.leader()) {
            this.leader().setHp(1);
        }
    };

    DataManager._interceptorDeathTriggered = false;

    const _Scene_Base_checkGameover = Scene_Base.prototype.checkGameover;
    Scene_Base.prototype.checkGameover = function() {
        if (!isDeathCommonValid()) {
            _Scene_Base_checkGameover.apply(this, arguments);
            return;
        }
        if ($gameParty.isAllDead()) {
            if (isDeathCommonRunning()) {
                DataManager._interceptorDeathTriggered = true;
            } else if (!DataManager._interceptorDeathTriggered && !$gameTemp._eventReserved) {
                DataManager._interceptorDeathTriggered = true;
                setupDeathCommonEvent();
            }
        } else {
            DataManager._interceptorDeathTriggered = false;
        }
    };

    const _BattleManager_processDefeat = BattleManager.processDefeat;
    BattleManager.processDefeat = function() {
        if (!isDeathCommonValid()) {
            _BattleManager_processDefeat.apply(this, arguments);
            return;
        }
        this.displayDefeatMessage();
        this.playDefeatMe();
        if (this._canLose) {
            this.replayBgmAndBgs();
            this.endBattle(2);
        } else {
            AudioManager.stopBgm();
            $gameParty.reviveLeader();
            $gameTemp.reserveCommonEvent(Number(param.deathCommon || 0));
            $gameTroop.setupBattleEvent();
        }
    };

    //=============================================================================
    // Game_Map
    //  条件を満たした場合のコモンイベント呼び出し処理を追加定義します。
    //=============================================================================
    const _Game_Map_setupStartingEvent = Game_Map.prototype.setupStartingEvent;
    Game_Map.prototype.setupStartingEvent = function() {
        const result = _Game_Map_setupStartingEvent.apply(this, arguments);
        if (!param.parallel) {
            return result || this.setupInterceptorCommonEvent();
        } else {
            return result;
        }
    };

    const _Game_Map_updateInterpreter = Game_Map.prototype.updateInterpreter;
    Game_Map.prototype.updateInterpreter = function() {
        _Game_Map_updateInterpreter.apply(this, arguments);
        if (param.parallel) {
            this.setupInterceptorCommonEventParallel();
        }
    };

    Game_Map.prototype.setupInterceptorCommonEventParallel = function() {
        const commonId = param[DataManager._interceptorType];
        if (commonId) {
            this.setupDynamicCommon(commonId);
            DataManager._interceptorType = null;
        }
    };

    Game_Map.prototype.setupInterceptorCommonEvent = function() {
        if (!DataManager._interceptorType) {
            return false;
        }
        const commonId = param[DataManager._interceptorType];
        const event    = $dataCommonEvents[commonId];
        if (commonId > 0 && !this.isEventRunning() && event) {
            this._interpreter.setup(event.list);
            DataManager._interceptorType = null;
            return true;
        }
        return false;
    };
})();
