/*******************************************************************************
 * Loot Tables v1.0.1 by dingk
 * For use in RMMV 1.6.2
 ******************************************************************************/
var Imported = Imported || {};
Imported.dingk_LootTables = true;

var dingk = dingk || {};
dingk.Loot = dingk.Loot || {};
dingk.Loot.version = '1.0.1';
dingk.Loot.filename = document.currentScript.src.match(/([^\/]+)\.js/)[1];

/*:
 * @plugindesc [v1.0.1] Create randomized tier-based loot drops within the editor.
 * @author dingk
 *
 * @param Global Loot Tables
 * @desc Pre-define some loot tables if desired, so you don't have to remake them in the Enemies editor.
 * @type struct<DropTable>[]
 * @default ["{\"Name\":\"Sample\",\"Drop Pools\":\"[\\\"{\\\\\\\"Pool Name\\\\\\\":\\\\\\\"Common\\\\\\\",\\\\\\\"Weight\\\\\\\":\\\\\\\"55\\\\\\\",\\\\\\\"Min Amount\\\\\\\":\\\\\\\"1\\\\\\\",\\\\\\\"Max Amount\\\\\\\":\\\\\\\"1\\\\\\\"}\\\",\\\"{\\\\\\\"Pool Name\\\\\\\":\\\\\\\"Rare\\\\\\\",\\\\\\\"Weight\\\\\\\":\\\\\\\"30\\\\\\\",\\\\\\\"Min Amount\\\\\\\":\\\\\\\"1\\\\\\\",\\\\\\\"Max Amount\\\\\\\":\\\\\\\"1\\\\\\\"}\\\",\\\"{\\\\\\\"Pool Name\\\\\\\":\\\\\\\"Epic\\\\\\\",\\\\\\\"Weight\\\\\\\":\\\\\\\"12\\\\\\\",\\\\\\\"Min Amount\\\\\\\":\\\\\\\"1\\\\\\\",\\\\\\\"Max Amount\\\\\\\":\\\\\\\"1\\\\\\\"}\\\",\\\"{\\\\\\\"Pool Name\\\\\\\":\\\\\\\"Legendary\\\\\\\",\\\\\\\"Weight\\\\\\\":\\\\\\\"3\\\\\\\",\\\\\\\"Min Amount\\\\\\\":\\\\\\\"1\\\\\\\",\\\\\\\"Max Amount\\\\\\\":\\\\\\\"1\\\\\\\"}\\\"]\"}"]
 *
 * @param Plugin Command Settings
 *
 * @param Display Message
 * @parent Plugin Command Settings
 * @desc Allow the game to display the message of the item drop via plugin commands.
 * @on Yes
 * @off No
 * @default true
 *
 * @param Single Item Format
 * @parent Display Message
 * @desc The text to display when using the plugin command. Leave blank for none. %1 - Icon, %2 - Name
 * @default %1%2 found!
 *
 * @param Multiple Items Format
 * @parent Display Message
 * @desc The text to display when using the plugin command. Leave blank for none. %1 - Icon, %2 - Name, %3 - Count
 * @default %1%2 ×%3 found!
 *
 * @help
 * -----------------------------------------------------------------------------
 *   Introduction
 * -----------------------------------------------------------------------------
 *
 * Do you need your enemies to drop more loot or change how the game drops
 * items?
 *
 * This plugin adds a randomized tier-based loot drop mechanic to your game. 
 * You can customize loot tables in the plugin manager and set up various item 
 * pools. You can assign these loot tables to enemies or use plugin commands on
 * the map.
 *
 * Loot tables consist of different item pools, which are assigned different
 * weights. A pool with a higher weight has a higher chance of being selected.
 * A selected item pool will drop a random item that has been assigned to it.
 *
 * -----------------------------------------------------------------------------
 *   Notetags
 * -----------------------------------------------------------------------------
 *
 * In the notetags below, the keywords Item / Drop / Loot are interchangeable.
 * For example, you can use <Item Table>, <Drop Table>, or <Loot Table>.
 *
 * Item, Weapon, and Armor Notetags:
 *
 * <Loot Pool: name>
 *  - Put this item in the specified item pool.
 *  - Replace 'name' with the name of the item pool.
 *
 * Actor, Class, Weapon, Armor, and State Notetags:
 *
 * <name Weight: +n>
 * <name Weight: -n>
 * <name Weight: *n>
 *  - Adjust the weight at which an item pool is selected.
 *  - Replace 'name' with the name of the item pool.
 *  - Replace 'n' with a number (can be floating point). 
 *
 * Enemy Notetags:
 *
 * <Loot Table: name[, name, name, ...]>
 *  - Assign one or more loot tables in a comma-separated list to this enemy.
 *  - Replace 'name' with the name of the loot table.
 *
 * <Loot Table [rate]>
 * name
 * name: weight
 * name x[amount]: weight
 * name x[minAmount]-[maxAmount]: weight
 * ...
 * </Loot Table>
 *  - Create a local loot table for this enemy. Replace the following variables:
 *    - [Optional] rate : The probability that this table will drop items.
 *      Default is 100%. Replace with a decimal or percent value.
 *    - name : Name of the item or item pool. For items, you can use the names
 *      of the items or use 'Item [id]', 'Weapon [id]', or 'Armor [id]',
 *      replacing [id] with the item ID.
 *    - [amount] : Number of items to drop. Default is 1.
 *    - minAmount-maxAmount : Random range of items to drop (inclusive).
 *    - weight : Weight of the item or item pool. Default is 1.
 *  - Insert multiple of this notetag to allow multiple drops.
 * EXAMPLE:
 * <Loot Table 75%>
 * Item 3
 * Potion x2: 5
 * Common: 5
 * Common x3-5: 4
 * Rare: 1
 * </Loot Table>
 *  - There is a 75% chance that this enemy will drop an item with an ID of 3, 
 *    2 Potions, a random Common item, 3 to 5 of the same random Common item, or
 *    a random Rare item.
 *  - The total weight adds up to 16, so the Rare item has a 1/16 chance to drop,
 *    whereas the two Potions have a 5/16 chance.
 *
 * Spawn 条目(本工程追加)：
 * Spawn 66: 45
 * Spawn 66 x2: 45
 *  - 抽中时生成 1 号地图(敌人模板图)的 66 号事件，代替掉落物品；权重、数量写法同物品，
 *    装备/状态的 <Spawn 66 Weight: -n> 也能调它的权重。
 *  - 只有 specifiedLocationGenerateDrops 带了抽取来源标签(options.source)的调用才会生成，
 *    其他掉落入口(战斗、直接入包、贩卖机、商品等)抽到它照旧当空签，什么都不掉。
 *
 * -----------------------------------------------------------------------------
 *   Plugin Commands
 * -----------------------------------------------------------------------------
 *
 * In the plugin commands below, the keywords Item / Drop / Loot are
 * interchangeable. Customize the message displayed in the plugin manager.
 *
 * GiveLootPool name [minAmount] [maxAmount]
 *  - Give the player an item from this item pool. Replace 'name' with the name
 *    of the item pool.
 *  - [Optional] Replace 'minAmount' and 'maxAmount' with the amount to give
 *    the player. Default is 1.
 *
 * GiveLootTable name
 *  - Give the player an item from this item table. Replace 'name' with the name
 *    of the item table.
 *
 * EnableLootMessage
 * DisableLootMessage
 *  - Toggle the message displayed after using the commands above on or off.
 *
 * SingleLootMessageFormat string
 * MultipleLootMessageFormat string
 *  - Change the message format. Replace 'string' with the new format.
 *    %1 - Icon, %2 - Name, %3 - Count
 *
 * ResetLootMessage
 *  - Return all loot message settings to default.
 *
 * -----------------------------------------------------------------------------
 *   Compatibility
 * -----------------------------------------------------------------------------
 * No issues found
 *
 * -----------------------------------------------------------------------------
 *   Terms of Use
 * -----------------------------------------------------------------------------
 * Free and commercial use and redistribution (under MIT License).
 *
 * -----------------------------------------------------------------------------
 *   Changelog
 * -----------------------------------------------------------------------------
 * v1.0.1 - Compatibility patch for Moghunter's Treasure Popup
 * v1.0.0 - Initial release
 */
/*~struct~DropTable:
 * @param Name
 * @desc Name of the loot table. Use <Loot Pool: name> in enemy notetags.
 *
 * @param Drop Pools
 * @desc Define one or more pools.
 * @type struct<DropPool>[]
 */
/*~struct~DropPool:
 * @param Pool Name
 * @desc Name of this loot pool. Use an item name to drop that item only.
 *
 * @param Weight
 * @desc The weight of this loot pool.
 * @type number
 * @min 1
 * @default 1
 *
 * @param Min Amount
 * @desc The minimum number of items this loot pool will drop.
 * @type number
 * @min 0
 * @default 1
 *
 * @param Max Amount
 * @desc The maximum number of items this loot pool will drop.
 * @min 0
 * @default 1
 */

//--------------------------------------------------------------------------------------------------
// Classes
//--------------------------------------------------------------------------------------------------

/** Class for item drop object */
class ItemDrop {
	/**
	 * Create item drop
	 * @param {Number} kind - Item, weapon, or armor
	 * @param {Number} dataId - ID of item
	 * @param {Number} weight 在标签池内的权重（默认100）
	 */
	constructor(kind, dataId, weight) {
		this.kind   = kind;
		this.dataId = dataId;
		this.weight = weight;
	}
	
	/**
	 * Return database object
	 * @return {Object} Database object
	 */
	getDataItem() {
		switch(this.kind) {
			case 1:
				return $dataItems[this.dataId];
			case 2: {
				let item = $dataWeapons[this.dataId];
				if (Imported.YEP_ItemCore && Imported.dingk_EquipLevels) {
					return DataManager.registerNewItem(item);
				}
				return item;
			}
			case 3: {
				let item = $dataArmors[this.dataId];
				if (Imported.YEP_ItemCore && Imported.dingk_EquipLevels) {
					return DataManager.registerNewItem(item);
				}
				return item;
			}
		}

	}
};

/** Class for the item drop pool */
class DropPool {
	/**
	 * Create drop pool
	 * @param {String} name - Name of pool
	 * @param {Number} minAmount - Minimum number of items dropped
	 * @param {Number} maxAmound - Maximum number of items dropped
	 * @param {Number} level - Level of item
	 * @param {Number} tier - Tier of item
	 */
	constructor(name, weight = 1, minAmount = 0, maxAmount = 0, level = 0, tier = 0) {
		this.name = name;
		this._weight = Math.max(0, Number(weight) || 0);
		this.minAmount = Number(minAmount) || 0;
		this.maxAmount = Number(maxAmount) || 0;
		if (this.minAmount > this.maxAmount) {
			[this.minAmount, this.maxAmount] = [this.maxAmount, this.minAmount];
		}
		this.level = level;
		this.tier = tier;
	}
	/**
	 * Set weight of pool.
	 * @param {Number} weight - Desired weight
	 */
	set weight(weight) {
		if (!weight || weight < 0) weight = 0;
		this._weight = Number(weight) || 0;
	}
	/**
	 * Get weight of pool.
	 * @return {Number} Weight of the pool.
	 */
	get weight() {
		if (this._weight < 0) this._weight = 0;
		return this._weight;
	}
	/**
	 * Return random number of items to drop
	 * @return {Number} Number between minAmount and maxAmount (inclusive)
	 */
	getAmount() {
		return dingk.Loot.randomInt(this.minAmount, this.maxAmount);
	}
};

/** Class for loot table */
class DropTable {
	/**
	 * Create loot table
	 * @param {String} name - Name of table
	 * @param {Array} pools - Array of drop pools
	 * @param {Number} minLevel - Minimum level of items in this table
	 * @param {Number} maxLevel - Maximum level of items in this table
	 * @param {Number} rate - Drop rate of items (0.0 - 1.0)
	 */
	constructor(name = '', pools = [], minLevel = 0, maxLevel = 0, rate = 1.0) {
		this.pools = pools;
		this.name = name;
		this.minLevel = minLevel;
		this.maxLevel = maxLevel;
		this.rate = rate;
	}
	/**
	 * Insert pools in this loot table
	 * @param {Object} pool - DropPool object
	 */
	insert(pool) {
		this.pools = this.pools.concat(pool);
	}
	clear() {
		this.pools = [];
	}
};

//--------------------------------------------------------------------------------------------------
// Globals
//--------------------------------------------------------------------------------------------------
dingk.Loot.Pools = {};
dingk.Loot.Tables = {};

dingk.Loot.params = PluginManager.parameters(dingk.Loot.filename);
dingk.Loot.tablesJson = dingk.Loot.params['Global Loot Tables'];
dingk.Loot.displayMsg = dingk.Loot.params['Display Message'];
dingk.Loot.displaySingle = dingk.Loot.params['Single Item Format'];
dingk.Loot.displayMultiple = dingk.Loot.params['Multiple Items Format'];
dingk.Loot.allowStack = true;

//--------------------------------------------------------------------------------------------------
// DataManager
//--------------------------------------------------------------------------------------------------

/**
 * Check if database is loaded, then process notetags
 * @return {bool} Whether database has loaded
 */
dingk.Loot.DataManager_isDatabaseLoaded = DataManager.isDatabaseLoaded;
DataManager.isDatabaseLoaded = function() {
	if (!dingk.Loot.DataManager_isDatabaseLoaded.call(this)) return false;
	if (!dingk.Loot._loaded) {
		this.process_dingk_Loot_lootTables();
		dingk.Loot.getItemNames();
		dingk.Loot.getWeaponNames();
		dingk.Loot.getArmorNames();
		this.process_dingk_Loot_items($dataItems);
		this.process_dingk_Loot_items($dataWeapons);
		this.process_dingk_Loot_items($dataArmors);
		this.process_dingk_Loot_enemies();
		this.process_dingk_Loot_weights($dataActors);
		this.process_dingk_Loot_weights($dataClasses);
		this.process_dingk_Loot_weights($dataWeapons);
		this.process_dingk_Loot_weights($dataArmors);
		this.process_dingk_Loot_weights($dataStates);
		dingk.Loot._loaded = true;
	}
	return true;
};

/** Parse json */
DataManager.process_dingk_Loot_lootTables = function() {
	let jsonTables = JSON.parse(dingk.Loot.tablesJson);
	for (let jsonTable of jsonTables) {
		let table = JSON.parse(jsonTable);
		let name = table['Name'];
		let pools = JSON.parse(table['Drop Pools']);
		let dropTable = new DropTable(name);
		for (let pool of pools) {
			let obj = JSON.parse(pool);
			dropTable.insert(new DropPool(obj['Pool Name'], obj['Weight'],
				obj['Min Amount'], obj['Max Amount'], 0, obj['Tier']));
		}
		dingk.Loot.Tables[name] = dropTable;
	}
};

/** 
 * Parse notetags
 * @param {Array} group - List of database objects
 */
DataManager.process_dingk_Loot_items = function(group) {
  const alias = '(?:drop|loot|item)';
  // 允许可选的权重数字：<Loot Pool: 名称> 或 <Loot Pool: 名称 600>
  const regex = new RegExp('<' + alias + '\\s+pool:\\s*(.+?)(?:\\s+(\\d+))?\\s*>', 'i');

  for (let n = 1; n < group.length; n++) {
    const obj = group[n];
    const notedata = obj.note.split(/[\r\n]+/);
    for (const note of notedata) {
      const m = note.match(regex);
      if (m) {
        const poolName = m[1].trim();             
        const kind = dingk.Loot.getItemType(obj);
		let w = (m[2] !== undefined && m[2] !== null && m[2] !== '')
		  ? Number(m[2])
		  : (kind === 3 ? 60 : 100);
        if (!dingk.Loot.Pools[poolName]) dingk.Loot.Pools[poolName] = [];
        dingk.Loot.Pools[poolName].push(new ItemDrop(kind, n, w));
      }
    }
  }
};

/** Parse enemy notetags */
DataManager.process_dingk_Loot_enemies = function() {
	const group = $dataEnemies;
	const alias = '(?:drop|loot|item) table';
	const longLine = '\\s*(\\d*\\.?\\d+?)?(%)?(?: level)?\\s*(\\d+)?-?(\\d+)?';
	const regex = [
		new RegExp('<' + alias + longLine + '>', 'i'),
		new RegExp('<' + alias + longLine + ': (.*)>', 'i'),
		new RegExp('</' + alias + '(.*)?>', 'i')
	];

	for (let n = 1; n < group.length; n++) {
		let obj = group[n];
		const notedata = obj.note.split(/[\r\n]+/);

		let mode = '';
		let table = [];
		obj.dropTables = [];

		for (const note of notedata) {
			let result;
			// <drop table> <drop table rate> <drop table rate level x-y>
			if ([, ...result] = note.match(regex[0]) || '') {
				mode = 'drop table';
				table = new DropTable();
				// drop rate
				if (result[0]) {
					let rate = Number(result[0]);
					// %
					if (result[1]) rate /= 100;
					table.rate = rate;
				}
				// level
				if (result[2]) {
					let minLevel = Number(result[2]);
					let maxLevel = result[3] ? Number(result[3]) : minLevel;
					if (minLevel > maxLevel) {
						[minLevel, maxLevel] = [maxLevel, minLevel];
					}
					table.minLevel = minLevel;
					table.maxLevel = maxLevel;
				}
			}
			// <drop table: name> <drop table rate: name> <drop table rate level x-y: name>
			else if ([, ...result] = note.match(regex[1]) || '') {
				let rate, minLevel, maxLevel;
				// rate
				if (result[0]) {
					rate = Number(result[0]);
					// %
					if (result[1]) rate /= 100;
				}
				// level
				if (result[2]) {
					minLevel = Number(result[2]);
					maxLevel = result[3] ? Number(result[3]) : minLevel;
					if (minLevel > maxLevel) {
						[minLevel, maxLevel] = [maxLevel, minLevel];
					}
				}
				let names = result[4].split(',').map(a => a.trim());
				for (let name of names) {
					let dropTable = dingk.Loot.Tables[name];
					if (dropTable) {
						if (rate) dropTable.rate = rate;
						if (minLevel) dropTable.minLevel = minLevel;
						if (maxLevel) dropTable.maxLevel = maxLevel;
						obj.dropTables.push(dropTable);
					}
				}
			}
			// </drop table>
			else if (note.match(regex[2])) {
				mode = '';
				obj.dropTables.push(table);
				table = [];
			} else if (mode === 'drop table') {
				// name xmin // name xmin-max // name xmin-max: weight
				if ([, ...result] = note.match(/(.*) x(\d+)-?(\d+)?:?\s*(\d+)?/i) || '') {
					let name = result[0];
					let min = Number(result[1]);
					let max = result[2] ? Number(result[2]) : min;
					let weight = result[3] ? Number(result[3]) : 1;
					table.insert(new DropPool(name, weight, min, max));
				}
				// name: weight
				else if ([, ...result] = note.match(/(.*):\s*(\d+)/) || '') {
					let name = result[0];
					let weight = Number(result[1]);
					table.insert(new DropPool(name, weight, 1, 1));
				}
				// name
				else if ([, result] = note.match(/(.*)/) || '') {
					table.insert(new DropPool(result, 1, 1, 1));
				}
			}
		}
	}
};

/** 
 * Parse notetags
 * @param {Array} group - List of database objects
 */
DataManager.process_dingk_Loot_weights = function(group) {
	const regex = /<(.*) weight:\s*([*+-])?(\d*.?\d+?)>/i;
	for (let n = 1; n < group.length; n++) {
		let obj = group[n];
		const notedata = obj.note.split(/[\r\n]+/);
		
		obj.lootBuffs = {};
		
		for (const note of notedata) {
			let result;
			// <poolName weight: +n> <poolName weight: -n> <poolName weight: *n>
			if ([, ...result] = note.match(regex) || '') {
				if (result[1] === undefined) result[1] = '+';
				let rateAdj = {operation: result[1], rate: Number(result[2])};
				obj.lootBuffs[result[0]] = rateAdj;
			}
		}
	}
}

//--------------------------------------------------------------------------------------------------
// Game_Actor
//--------------------------------------------------------------------------------------------------

/**
 * Return list of weight adjustments of the actor, class, states, and equipment
 * @param {String} name - Name of drop pool
 * @return {Array} List of weight adjustments
 */
Game_Actor.prototype.getWeightAdjustments = function(name) {
	let buff = [this.actor().lootBuffs[name]];
	buff.push(this.currentClass().lootBuffs[name]);
	
	let states = this.states();
	for (let state of states) {
		if (!state) continue;
		buff.push(state.lootBuffs[name]);
	}
	/*
	let equips = this.equips();
	for (let equip of equips) {
		if (!equip) continue;
		buff.push(equip.lootBuffs[name]);
	}
	*/
    const eqs = this.equips ? this.equips() : [];	
    for (const eq of eqs) {
      if (!eq) continue;
      let src = eq.lootBuffs;
      if (!src && typeof eq.baseItemId === 'number') {
        if (DataManager.isWeapon(eq))  src = $dataWeapons[eq.baseItemId] && $dataWeapons[eq.baseItemId].lootBuffs;
        if (DataManager.isArmor(eq))   src = $dataArmors[eq.baseItemId]  && $dataArmors[eq.baseItemId].lootBuffs;
      }
      buff.push(src ? src[name] : undefined);
    }
	
	return buff;
};

//--------------------------------------------------------------------------------------------------
// Game_Enemy
//--------------------------------------------------------------------------------------------------

/**
 * Get drops from loot table
 * @return {Array} List of drops
 */
dingk.Loot.Game_Enemy_makeDropItems = Game_Enemy.prototype.makeDropItems;
Game_Enemy.prototype.makeDropItems = function() {
	// MOG_TrPopUpBattle compatibility patch
	if (Imported.MOG_TrPopUpBattle && this._treasure.checked) {
		return this._treasure.item;
	}
	let drops = dingk.Loot.Game_Enemy_makeDropItems.call(this);
	if (this.enemy().dropTables) {
		let pools = this.getDropCategory();
		if (pools && pools.length) {
			drops = drops.concat(this.getItemsFromPool(pools));
		}
	}
	return drops;
};

/**
 * Get pools from table
 * @return {Array} List of pools
 */
Game_Enemy.prototype.getDropCategory = function() {
	let poolsToDrop = [];
	for (let table of this.enemy().dropTables) {
		if (table.rate * this.dropItemRate() < Math.random()) continue;
		let pool = dingk.Loot.getDropCategory(table);
		if (pool) poolsToDrop.push(pool);
	}
	return poolsToDrop;
};

/**
 * Get items from pools
 * @param {Array} pools - List of pools
 * @return {Array} List of items to be dropped
 */
Game_Enemy.prototype.getItemsFromPool = function(pools) {
	if (Imported.dingk_EquipLevels && dingk.EL.enableEnemyLevels) {
		// Yanfly's Enemy Levels
		if (Imported.YEP_EnemyLevels) {
			return dingk.Loot.getItemsFromPool(pools, this.level);
		}
		// Tsukihime's Enemy Levels
		if (Imported.EnemyLevels) {
			return dingk.Loot.getItemsFromPool(pools, this.level());
		}
	}
	return dingk.Loot.getItemsFromPool(pools);
};

//--------------------------------------------------------------------------------------------------
// Game_Interpreter
//--------------------------------------------------------------------------------------------------

/**
 * Add plugin commands to drop items from pools/tables
 * @param {String} command
 * @param {Array} args
 */
dingk.Loot.GI_pluginCommand = Game_Interpreter.prototype.pluginCommand;
Game_Interpreter.prototype.pluginCommand = function(command, args) {
	dingk.Loot.GI_pluginCommand.call(this, command, args);
	let cmd = command.toUpperCase();
	let alias = '(?:drop|loot|item)';
	let rx1 = new RegExp('give' + alias + 'pool', 'i');
	let rx2 = new RegExp('give' + alias + 'table', 'i');
	dingk.Loot._event = $gameMap.event(this._eventId);
	if (cmd.match(rx1)) {
		let amountLo = Number(args[1]) || 1;
		let amountHi = Number(args[2]) || amountLo;
		let pool = new DropPool(args[0], 1, amountLo, amountHi)
		let drops = dingk.Loot.getItemsFromPool([pool]);
        drops.forEach(function(drop) {
		   if (DataManager.isItem(drop)) {
        $gameNumberArray.value(12).push(drop.id);
		  }else if (DataManager.isWeapon(drop)) {
	    $gameNumberArray.value(13).push(drop.id);
		  }else if (DataManager.isArmor(drop)) {
	    $gameNumberArray.value(14).push(drop.id);
		  }
     })
		//dingk.Loot.giveDrops(drops);
	} else if (cmd.match(rx2)) {
		let name = args[0];
		let table = dingk.Loot.Tables[name];
		let pool = dingk.Loot.getDropCategory(table);
		let drops = dingk.Loot.getItemsFromPool([pool]);		
        drops.forEach(function(drop) {
		   if (DataManager.isItem(drop)) {
        $gameNumberArray.value(12).push(drop.id);
		  }else if (DataManager.isWeapon(drop)) {
	    $gameNumberArray.value(13).push(drop.id);
		  }else if (DataManager.isArmor(drop)) {
	    $gameNumberArray.value(14).push(drop.id);
		  }
     })				
		//dingk.Loot.giveDrops(drops);
	} else if (cmd.match(/EnableLootMessage/i)) {
		dingk.Loot.displayMsg = true;
	} else if (cmd.match(/DisableLootMessage/i)) {
		dingk.Loot.displayMsg = false;
	} else if (cmd.match(/SingleLootMessageFormat/i)) {
		dingk.Loot.displaySingle = args.join(' ');
	} else if (cmd.match(/MultipleLootMessageFormat/i)) {
		dingk.Loot.displayMultiple = args.join(' ');
	} else if (cmd.match(/ResetLootMessage/i)) {
		dingk.Loot.displayMsg = dingk.Loot.params['Display Message'];
		dingk.Loot.displaySingle = dingk.Loot.params['Single Item Format'];
		dingk.Loot.displayMultiple = dingk.Loot.params['Multiple Items Format'];
	}
	dingk.Loot._event = undefined;
};

//--------------------------------------------------------------------------------------------------
// Game_Party
//--------------------------------------------------------------------------------------------------

/**
 * Adjust the weights of the loot table based on buffs on actors in party
 * @param {Object} table - Loot table
 * @return {Object} New loot table with adjusted weights
 */
Game_Party.prototype.getWeightAdjustments = function(table) {
	let dropTable = Object.assign(new DropTable(), table);
	dropTable.clear();
	for (let pool of table.pools) {
		let newPool = Object.assign(new DropPool(), pool);
		let [add, multiply] = [0, 1];
		for (let member of this.battleMembers()) {
			let buffs = member.getWeightAdjustments(pool.name);
			for (let buff of buffs) {
				if (!buff) continue;
				if (buff.operation.includes('*')) {
					multiply *= buff.rate;
				} else if (buff.operation.includes('-')) {
					add -= buff.rate;
				} else {
					add += buff.rate;
				}
			}
		}
		newPool.weight = newPool.weight * multiply + add;
		dropTable.insert(newPool);
	}
	return dropTable;
};

//--------------------------------------------------------------------------------------------------
//  dingk.Loot and Utils
//--------------------------------------------------------------------------------------------------

/** Make associative arrays of items with their IDs */
dingk.Loot.getItemNames = function() {
	if (dingk.ItemIds) return;
	dingk.ItemIds = {};
	let group = $dataItems;
	for (let n = 1; n < group.length; n++) {
		if (group[n].name) {
			dingk.ItemIds[group[n].name] = n;
		}
	}
};

/** Make associative arrays of weapons with their IDs */
dingk.Loot.getWeaponNames = function() {
	if (dingk.WeaponIds) return;
	dingk.WeaponIds = {};
	let group = $dataWeapons;
	for (let n = 1; n < group.length; n++) {
		if (group[n].name) {
			dingk.WeaponIds[group[n].name] = n;
		}
	}
};

/** Make associative arrays of armors with their IDs */
dingk.Loot.getArmorNames = function() {
	if (dingk.ArmorIds) return;
	dingk.ArmorIds = {};
	let group = $dataArmors;
	for (let n = 1; n < group.length; n++) {
		if (group[n].name) {
			dingk.ArmorIds[group[n].name] = n;
		}
	}
};

/**
 * Return item type as a number
 * @param {Object} item
 * @return {Number} Item type
 */
dingk.Loot.getItemType = function(item) {
	if (DataManager.isItem(item)) return 1;
	if (DataManager.isWeapon(item)) return 2;
	if (DataManager.isArmor(item)) return 3;
};

/**
 * Get items from pools
 * @param {Array} pools - List of pools
 * @param {Number} level - Level of items
 * @return {Array} List of items to be dropped
 */
dingk.Loot.getItemsFromPool = function(pools, level) {
	let drops = [];
	let item, result;
	for (let pool of pools) {
		let amount = dingk.Loot.randomInt(pool.minAmount, pool.maxAmount);
		if (dingk.ItemIds[pool.name]) {
			item = $dataItems[dingk.ItemIds[pool.name]];
		} else if (dingk.WeaponIds[pool.name]) {
			item = $dataWeapons[dingk.WeaponIds[pool.name]];
		} else if (dingk.ArmorIds[pool.name]) {
			item = $dataArmors[dingk.ArmorIds[pool.name]];
		} else if ([, ...result] = pool.name.match(/(ITEM|WEAPON|ARMOR)\s*(\d+)/i) || '') {
			if (result[0].match(/ITEM/i)) {
				item = $dataItems[result[1]];
			} else if (result[0].match(/WEAPON/i)) {
				item = $dataWeapons[result[1]];
			} else if (result[0].match(/ARMOR/i)) {
				item = $dataArmors[result[1]];
			}
		} else {
			let iPool = dingk.Loot.Pools[pool.name];
			if (!iPool || iPool.length === 0) continue;
			// 计算权重总和（默认100已在构造时处理）
			let total = 0;
			for (const drop of iPool) total += (drop.weight > 0 ? drop.weight : 0);
			if (total <= 0) continue;
			// 加权随机
			let r = Math.random() * total;
			let acc = 0, picked = null;
			for (const drop of iPool) {
			  const w = (drop.weight > 0 ? drop.weight : 0);
			  acc += w;
			  if (r < acc) { picked = drop; break; }
			}
			item = picked ? picked.getDataItem() : null;
		}
		
		// dingk_EquipLevels compatibility patch
		if (Imported.YEP_ItemCore && Imported.dingk_EquipLevels && !DataManager.isItem(item)) {
			let newItem = ItemManager.registerEquipLevel(item, level);
			for (let i = 0; newItem && i < amount; i++) drops.push(newItem);
		} else {
			for (let i = 0; item && i < amount; i++) drops.push(item);
		}
	}
	return drops;
};

/**
 * Return a random pool
 * @param {Object} table - Loot table
 * @return {Object} Drop pool
 */
dingk.Loot.getDropCategory = function(table) {
	if (!table) return;
	let newTable = $gameParty.getWeightAdjustments(table);
	let pools = newTable.pools;
	let totalWeight = pools.reduce((a, dp) => a + dp.weight, 0);
	let randWeight = Math.random() * totalWeight;
	let accWeight = 0;
	for (let pool of pools) {
		accWeight += pool.weight;
		if (randWeight < accWeight) {
			return pool;
		}
	}
};

/**
 * Give the party items from a list and display the message
 * @param {Array} drops - List of items to be given
 */
dingk.Loot.giveDrops = function(drops) {
	let itemCount = {}, weaponCount = {}, armorCount = {};

	for (let item of drops) {
		if (DataManager.isItem(item)) {
			itemCount[item.id] = itemCount[item.id] + 1 || 1;
		} else if (DataManager.isWeapon(item)) {
			weaponCount[item.id] = weaponCount[item.id] + 1 || 1;
		} else if (DataManager.isArmor(item)) {
			armorCount[item.id] = armorCount[item.id] + 1 || 1;
		}
	}
	for (let item of drops) {
		if (!item) continue;
		let icon = '\x1bI[' + item.iconIndex + ']';
		let name = item.textColor ?
			'\x1bC[' + item.textColor + ']' + item.name + '\x1bC[0]':
			item.name;

		if (DataManager.isItem(item)) {
			var amount = itemCount[item.id];
			if (amount > 1) itemCount[item.id] = 0;
		} else if (DataManager.isWeapon(item)) {
			var amount = weaponCount[item.id];
			if (amount > 1) weaponCount[item.id] = 0;
		} else if (DataManager.isArmor(item)) {
			var amount = armorCount[item.id];
			if (amount > 1) armorCount[item.id] = 0;
		} else {
			continue;
		}
		if (dingk.Loot.displayMsg && amount > 0) {
			if (amount === 1) {
				let fmt = dingk.Loot.displaySingle;
				if (fmt) $gameMessage.add(fmt.format(icon, name));
			} else {
				let fmt = dingk.Loot.displayMultiple;
				if (fmt) $gameMessage.add(fmt.format(icon, name, amount));
			}
		}
		$gameParty.gainItem(item, 1);
		
		// Moghunter Treasure Popup compatibility patch
		if (Imported.MOG_TreasurePopup && $gameSystem._trspupVisible) {
			if (amount > 0 && SceneManager._scene instanceof Scene_Map) {
				let [x, y] = [this._event.screenX(), this._event.screenY()];
				$gameSystem._trspupData.push([item, amount, x, y]);
			}
		}
	}
};

/**
 * Return random integer between two numbers (inclusive)
 * @param {Number} min
 * @param {Number} max
 * @return {Number} Random integer between min and max (inclusive)
 */
dingk.Loot.randomInt = function(min, max) {
	if (max < min) [min, max] = [max, min];
	return Math.floor(Math.random() * (max + 1 - min)) + min;
};

//直接计算随机物品ID
dingk.Loot.calculateRandomItemIndex = function(enemyId) {

	const tables = dingk.Loot.enemyDropTables(enemyId);
    let drops = [];

    // 确保每个敌人只处理一次掉落表
    if (tables) {
		let rate = 1;
        for (let table of tables) {
            // 根据掉落概率和权重调整来确定是否进行掉落
            if (table.rate * rate >= Math.random()) {
                let adjustedTable = dingk.Loot.adjustTableWeights(table);
                let pool = dingk.Loot.getDropCategory(adjustedTable);
                if (pool) {
                    // 合并调整后的掉落池中获取的物品
                    drops = drops.concat(dingk.Loot.getItemsFromPool([pool]));
                }
            }
        }
    }

    if (drops.length > 0) {
         return drops[0].id;
    } else {
		 return 0;
	}
};

//直接获取掉落物
dingk.Loot.directlyAcquireDrops = function(enemyId, display = false, showOnlyResults = false) {
    const interpreter = new Game_Interpreter();
    const tables = dingk.Loot.enemyDropTables(enemyId);
    let drops = [];
	let needSettlement = false;

    // 确保每个敌人只处理一次掉落表
    if (tables.length > 0) {
		let rate = 1;
        for (let table of tables) {
            // 根据掉落概率和权重调整来确定是否进行掉落
            if (table.rate * rate >= Math.random()) {
                let adjustedTable = dingk.Loot.adjustTableWeights(table);
                let pool = dingk.Loot.getDropCategory(adjustedTable);
                if (pool) {
                    // 合并调整后的掉落池中获取的物品
                    drops = drops.concat(dingk.Loot.getItemsFromPool([pool]));
                }
            }
        }
    }
    if (showOnlyResults) {
		return drops;
	}
    const languageTexts = {
        0: "找到了",  // 中文
        1: "見つけた", // 日语
        2: "Found",   // 英语
    };

    const language = $gameVariables.value(1) || 0;
    const foundText = languageTexts[language] || "Found";

    drops.forEach(function(drop) {
        if (DataManager.isItem(drop)) { // 物品
            $gameSystem._drill_GFTH_styleId =
                $gameSystem.recordCollectedItem(0, drop.id) ? 2 : 3;
			
			if ([4,5,6,7,8,9,10,11,12].includes(drop.id)) needSettlement = true;
            let context = interpreter.drill_GFTH_getText_item(drop.id, 1);
            $gameTemp.drill_GFTH_pushNewText(context);
            $gameParty.gainItem(drop, 1);
        } else if (DataManager.isWeapon(drop)) { // 武器
            if (!QJ.MPMZ.tl.checkplayerWeaponWeight(drop)) {
				dingk.Loot.getMapDrops($gamePlayer,drop);				
                return; // 背包超重
            }
            $gameSystem._drill_GFTH_styleId =
                $gameSystem.recordCollectedItem(1, drop.id) ? 2 : 3;
            let context = interpreter.drill_GFTH_getText_weapon(drop.id, 1);
            $gameTemp.drill_GFTH_pushNewText(context);
            $gameParty.gainItem(drop, 1);
        } else if (DataManager.isArmor(drop)) { // 护甲
            if (!QJ.MPMZ.tl.checkplayerGearWeight(drop)) {
				dingk.Loot.getMapDrops($gamePlayer,drop);					
                return; // 背包超重
            }
            $gameSystem._drill_GFTH_styleId =
                $gameSystem.recordCollectedItem(2, drop.id) ? 2 : 3;
            let context = interpreter.drill_GFTH_getText_armor(drop.id, 1);
            $gameTemp.drill_GFTH_pushNewText(context);
            $gameParty.gainItem(drop, 1);
        }

        if (display) { // 只有在有效掉落后才显示文本
            let itemTypeTag = DataManager.isItem(drop) ? "\\ii" : DataManager.isWeapon(drop) ? "\\iw" : "\\ia";
            let text = `${foundText} ${itemTypeTag}[${drop.id}]！`;
            $gameMessage.setBackground(0);
            $gameMessage.setPositionType(2);
            $gameMessage.add(text);
        }
    });
	
	// 处理玩家身上未清算掉的金钱道具
	if (needSettlement) {
    const itemIdArray = [4,5,6,7,8,9,10,11,12];
    const allItems = $gameParty.allItems();
    for (const item of allItems) {
        if (!item) continue;
        if (!DataManager.isItem(item)) continue;
        if (!itemIdArray.includes(item.id)) continue;
        const qty = $gameParty.numItems(item);
        for (let i = 0; i < qty; i++) {
            QJ.MPMZ.tl.ex_playerDropsValueChange(item);
        }
      }
    }		
};

// 通用的用于结算道具名称方法
dingk.Loot.generateItemNameFormat = function (item) {

    if (!item) return "";
	
	let fontSize = "\\fs[28]";
	let colorCode = "";
	let nameSuffix = "";
    let itemId = item.id;
    // 独立物品适配
    if (item.baseItemId != undefined) itemId = item.baseItemId;	
    // 判断物品类型，设置色码
    if (DataManager.isItem(item)) {
        colorCode = $gameTemp.drill_ITC_getColorCode_Item(itemId);
    }
    if (DataManager.isWeapon(item)) {
        colorCode = $gameTemp.drill_ITC_getColorCode_Weapon(itemId);
    }
    if (DataManager.isArmor(item)) {
        colorCode = $gameTemp.drill_ITC_getColorCode_Armor(item.id);
    }
    
	if (!!item.nameSuffix) {
		nameSuffix = item.nameSuffix;
	}
	
	if (colorCode != "") {
         itemName = "\\dDCOG[11:2:2:2]" + fontSize + "\x1bcsave\x1bcc[" + colorCode + "]" + item.name + nameSuffix + "\x1bcload";
     } else {
         itemName = "\\dDCOG[11:2:2:2]" + fontSize + item.name + nameSuffix;
     }

    return itemName; 	 
};

// 通用的显示道具名称方法
QJ.MPMZ.showObjectName = function(extra={}) {
	setTimeout(() => {
		if (!this) return;
		if (!this._dropItemType || !this._dropItemId) {
			return;
		}
		let item     = null;
		let color    = "#ffffff";
		let itemId   = this._dropItemId;
		let itemType = this._dropItemType;				
		switch (itemType) {
			case 1:
				item  = $dataItems[itemId];
				color = $gameTemp.drill_ITC_getColorCode_Item(itemId);
			break;
			case 2:
				item  = $dataWeapons[itemId];
				color = $gameTemp.drill_ITC_getColorCode_Weapon(itemId);
			break;
			case 3:
				item  = $dataArmors[itemId];
				color = $gameTemp.drill_ITC_getColorCode_Armor(itemId);
			break;		
		}

		if (!item) return;
		let groupName = 'itemName' + this._eventId;
		let itemName = item.name;
		const wb     = new Window_Base(0, 0, 0, 0);
		itemName     = wb.convertEscapeCharacters(itemName);
		const posX   = `$gameMap.event(${this._eventId})?.screenShootXQJ()`;
		const posY   = `$gameMap.event(${this._eventId})?.screenShootYQJ() - 36`;
		QJ.MPMZ.Shoot({
			img: ['T', {
					text: itemName,
					arrangementMode: 0,
					textColor: color || "#ffffff",
					fontSize: 27,
					fontFace: DrillUp.g_DFF_fontFace,
					fontItalic: false,
					fontBold: true,
					width: -1,
					height: -1,
					textAlign: 5,
					outlineColor: "#000000",
					outlineWidth: 2,
					backgroundColor: null,
					backgroundOpacity: 1,
					shadowBlur: 0,
			}],
			groupName: [groupName],
			position: [['S', posX], ['S', posY]],
			initialRotation: ['S', 0],
			imgRotation: ['S',0],
			moveType: ['D', true],
			anchor:[0.5, 0.5],
			opacity: 1,
			z: 6,
			scale: 0.5,
			existData: [
				
			]
		});	
	}, 200);
};

// 掉落光效的宿主子弹：跟着图标子弹走，随图标消失。QJ.Shoot 会改写传入的参数，每颗子弹要一份新的
dingk.Loot.dropFxHost = bullet => ({
	moveType: ['D', true],
	groupName: [],
	position: [['B', bullet], ['B', bullet]],
	initialRotation: ['S', 0],
	imgRotation: ['F'],
	z: 5,
	existData: [{ t: ['BE', bullet], d: [0, 10] }],
});

// 金色和红色物品的光效都分两部分：背后光晕只有掉落物才有，表面特效（金色的镀金闪光、红色的火花）掉落物和装备栏图标都有。
// 表面特效的 host 是返回子弹参数的函数：QJ.Shoot 会改写传入的参数，每颗子弹要一份新的。
dingk.Loot.legendarySurface = function(icon, host) {
	globalThis.ShiroinPixelFX.shoot('legend-shine', { icon, scale: 1 }, { ...host(), blendMode: 3 });
};
dingk.Loot.crimsonSurface = function(icon, host) {
	globalThis.ShiroinPixelFX.shoot('crimson-flame', { icon, scale: 1, seed: 11, look: 'sparks' }, host());
};

// 金色物品掉落的闪光：图标后面是外发光，图标上面是镀金闪光。
// 不传图标（比如 1 号图 112 号贪欲存钱罐的金色光环）就只有外发光，保留圆形白核。
// look 是给非掉落物用的：scale 显示比例，y 光心下移几像素，z 图层，groups 宿主子弹另外加进的组（跟着那个组一起删、一起淡出）
// 金色、红色掉落物的自发光(Shiroin_GpuLighting,挂在图标子弹上):光跟着图标飞、被吸走;捡起时随图标 20 帧的消失动画一起淡掉。
// 和 81 号天上之石碎片同一套平铺光型:gain .62 × 光照增益 1.6 ≈ 1,图标和特效保持原色、不过曝。
// 金色取 legend-flare 色阶中段 (170,140,4) 的提亮,光心对准光芒汇聚处(图标下方 4 像素);红色同 81 号的火焰红,火往上烧,光心在图标上方一点
dingk.Loot.dropGlowLook = {
	4: { radius: 140, gain: 0.62, color: '#ffd24a', core: 0, flicker: false, offsetY: 4, fadeIn: 10, falloff: 1, height: 0, shine: 0 },
	5: { radius: 140, gain: 0.62, color: '#ff2e2e', core: 0, flicker: true, offsetY: -8, fadeIn: 10, falloff: 1, height: 0, shine: 0 },
};
dingk.Loot.dropGlow = function(bullet, rank) {
	const look = dingk.Loot.dropGlowLook[rank];
	if (look) globalThis.ShiroinGpuLighting?.setBulletGlow?.(bullet, look);
};
dingk.Loot.legendaryDropFlare = function(bullet, icon, look = {}) {
	const { scale = 1, y = 4, z = 5, groups = [] } = look;
	const host = () => ({ ...dingk.Loot.dropFxHost(bullet), groupName: [...groups], z });
	try {
		const fx = globalThis.ShiroinPixelFX;
		// 读得出轮廓就用贴合图标的轮廓光代替圆形白核；图标几乎全透明时保留白核
		const outlined = icon != null && fx?.captureIcon(icon);
		// 滤色而不是加算：亮地面上才不会冲成刺眼的纯黄。图标平均下移约 4 像素，光芒汇聚在那
		// 显示比例 1：每个特效像素等于 1 个地图像素，和图标一样细；放大显示时光芒的锯齿很明显
		if (fx?.shoot('legend-flare', { y, scale, look: outlined ? 'bare' : null }, { ...host(), blendMode: 3, opacity: 1 })) {
			if (outlined) {
				// 和图标同一条时间轴才贴得住
				const onIcon = (z) => ({ ...host(), z, timeline: ['S', 0, 160, [180, 6, 80]] });
				// 图标后面：120 帧一循环，和闪光原来的白核同步涨落
				fx.shoot('legend-halo', { icon, scale: 1 }, { ...onIcon(5), blendMode: 3, opacity: '0|0.55~8|0.55~28/1~72|1~4/0.6~7/0.55' });
				dingk.Loot.legendarySurface(icon, () => onIcon(7));
			}
			return;
		}
	} catch (error) {
		console.warn('[掉落闪光] 特效启动失败', error);
	}
	// Light4 一格 192 像素：光心下移 y 像素就是锚点上移 y / (192 × 显示比例)
	QJ.MPMZ.Shoot({ ...host(), img: 'Light4[5,6,4]', scale, blendMode: 1, opacity: 0.75, anchor: [0.5, 0.5 - y / (192 * scale)] });
};

// 装备栏图标只要表面特效。slot 是装备栏序号，图标换了（米斯特汀切换形态）再调用一次即可。
// 宿主子弹进 playerEquipment 组，打开物品栏、图鉴时才会和图标一起隐藏；不能进 playerWeaponImg，那个组别处当武器图标遍历。
dingk.Loot.equipSurfaceFx = function(gear, item, icon, slot) {
	const group = `playerEquipFx${slot}`;
	QJ.MPMZ.deleteProjectile(group);
	const rank = ItemManager.getItemRankByColor(DataManager.getBaseItem(item));
	if (rank !== 4 && rank !== 5) return;
	try {
		if (!globalThis.ShiroinPixelFX?.captureIcon(icon)) return;
		const surface = rank === 4 ? dingk.Loot.legendarySurface : dingk.Loot.crimsonSurface;
		// 定位方式要和图标一样：onScreen 每帧自己补镜头位移，配 moveType D 会补两次，镜头一动就偏。
		// 图标的 scale 是相对 64 像素的，0.5 就是原始的 32 像素，所以这里是 1。图标已经弹完就不再弹一次
		const x = gear.x - $gameMap.displayX() * $gameMap.tileWidth(), y = gear.y - $gameMap.displayY() * $gameMap.tileHeight();
		const scale = gear.time > 15 ? 1 : '0|0~10/2~5/1~999999999|1';
		surface(icon, () => ({
			moveType: ['S', 0],
			groupName: [group, 'playerEquipment'],
			position: [['S', x], ['S', y]],
			initialRotation: ['S', 0],
			imgRotation: ['F'],
			scale,
			onScreen: true,
			immuneTimeStop: true,
			z: 'A',
			existData: [{ t: ['BE', gear.index], d: [0, 10] }],
		}));
	} catch (error) {
		console.warn('[装备图标] 表面特效启动失败', error);
	}
};

// 红色物品掉落的火焰：图标轮廓每一段都向上喷火，火身在图标后面，前层的气团、飞线和火花在图标前面。
// 用普通混合：实色的红在亮地面上才鲜艳，靠发光在亮地面上看不清
// source 是要沿谁的轮廓燃烧：{ icon: 图标号 }，或 { actorFrom: 事件ID, trim: true }（事件贴图）
// extra(look) 给某一层加的子弹参数（比如 81 号事件的惯性 moveF），返回 {} 就是不加；frontZ 给 null 就只烧背后那层
dingk.Loot.crimsonFlame = function(source, host, backZ, frontZ, extra = () => ({})) {
	try {
		const fx = globalThis.ShiroinPixelFX;
		if (!fx || (source.icon != null && !fx.captureIcon(source.icon))) return;
		const layer = (look, z) => {
			const { options = {}, ...params } = extra(look);
			fx.shoot('crimson-flame', { ...source, scale: 1, seed: 11, look, ...options }, { ...host(), z, ...params });
		};
		layer(null, backZ);
		if (frontZ != null) layer('front', frontZ);
	} catch (error) {
		console.warn('[掉落灵魂之火] 特效启动失败', error);
	}
};
dingk.Loot.crimsonDropFlame = function(bullet, icon) {
	// 和图标同一条时间轴才贴得住
	dingk.Loot.crimsonFlame({ icon }, () => ({ ...dingk.Loot.dropFxHost(bullet), timeline: ['S', 0, 160, [180, 6, 80]] }), 5, 7);
};
// 地图事件身上的火焰：宿主子弹跟着事件走，事件没了就灭。y 是相对 QJ 事件坐标的偏移
dingk.Loot.crimsonEventHost = (eid, y, groups) => ({
	moveType: ['D', true],
	groupName: [`crimsonEvent${eid}`, ...groups],
	position: [['E', eid], ['E', eid, y]],
	initialRotation: ['S', 0],
	imgRotation: ['F'],
	existData: [{ t: ['S', `!$gameMap.event(${eid}) || $gameMap.event(${eid})._erased`, true], d: [0, 10] }],
});
// 地图事件形式的红色物品（81 号天上之石碎片）：没有图标子弹可绑，宿主子弹跟着事件走，z 夹住事件的 3。
// 已经在烧就什么都不做：读档时子弹还在，换地图回来子弹没了，所以事件页的自定义路线会反复调用它。
// group 是事件自己的文字子弹组，拾取时删这个组，火焰就和文字一起淡出。
dingk.Loot.crimsonEventFlame = function(eid, icon, group) {
	const event = $gameMap.event(eid);
	if (!event) return;
	// 第一页开头已经预录过，这里管读档：录制不进存档，火焰子弹却进，所以要放在下面的判断之前
	dingk.Loot.crimsonEventPrewarm();
	if ($gameMap.getGroupBulletListQJ(`crimsonEvent${eid}`).length) return;
	// 点火时顺便把甩出去的火花录好：事件随时可能跳起来
	dingk.Loot.crimsonMotionPrewarm(icon);
	// 图标画在 48×48 的行走图格子正中，QJ 的事件坐标比格子中心低了 shiftY
	// 两层都跟着运动弯曲（bend 只改显示，不加录制），只有背后那层甩火花，两层都甩就是两份
	dingk.Loot.crimsonFlame({ icon }, () => dingk.Loot.crimsonEventHost(eid, -event.shiftY(), group ? [group] : []), 2.9, 3.5,
		(look) => ({ options: { bend: true }, moveF: [[0, 0, dingk.Loot.crimsonMotionTick, [eid, icon, look == null]]] }));
};
// 81 号这类事件身上的火焰跟着事件的运动走：
// 火身被自己的速度甩在后面——升起时压矮、下落时拉长、横移时向后倒，停下时带着惯性晃两下再站直，是一个阻尼弹簧；
// 背后那层还沿途甩下火花：每走 step 像素放一份红色道具自己的火花和余烬（crimson-flame 的 shed0~shed3：火花层在循环的
// 四个时刻之一离手，之后不再生出新的），随机挑一个时刻，不和身上的火花同步。甩出去时带着事件 inherit 倍的速度、顺着跳跃
// 的方向继续飞，按 drag（[离手后的帧数, 剩下的速度比例]，分段近似空气阻力）慢下来；hold 帧后一边变小一边用 fade 帧淡掉。
// 变小画在录制里（火花由两像素宽变一像素、变短，余烬缩小后消失），hold、fade 要和 crimson-flame.js 的 SHED_HOLD、SHED_FADE 一致。
// 速度取事件本身的坐标（含跳跃高度）：宿主子弹的坐标随镜头取整，镜头一动就有 1 像素的抖动，乘上 k 火就会抖。
dingk.Loot.crimsonMotion = {
	k: 4, maxX: 0.45, down: 0.35, up: 0.6, stiff: 0.14, damp: 0.8, base: 14, length: 48,  // 弯曲：位移=速度×k，按 length 计的上限
	step: 36, hold: 16, fade: 36, teleport: 96, z: 2.9,                                    // 火花
	inherit: 0.8, drag: [[0, 1], [8, 0.45], [20, 0.15], [40, 0]],
};
dingk.Loot.crimsonMotionTick = function(eid, icon, sparks) {
	const M = dingk.Loot.crimsonMotion, fx = globalThis.ShiroinPixelFX, event = $gameMap.event(eid);
	if (!fx || !event) return;
	const px = event._realX * $gameMap.tileWidth(), py = event._realY * $gameMap.tileHeight() - event.jumpHeight();
	const s = this._crimsonMotion || (this._crimsonMotion = { at: [px, py], drop: [this.x, this.y], w: [0, 0], v: [0, 0] });
	let vx = px - s.at[0], vy = py - s.at[1];
	s.at[0] = px; s.at[1] = py;
	if (Math.hypot(vx, vy) > M.teleport) { vx = vy = 0; s.drop[0] = this.x; s.drop[1] = this.y; }  // 瞬移不算速度，也不连一串火花
	const L = M.length, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
	const target = [clamp(-M.k * vx, -M.maxX * L, M.maxX * L), clamp(-M.k * vy, -M.up * L, M.down * L)];
	for (let i = 0; i < 2; i++) {
		s.v[i] = (s.v[i] + (target[i] - s.w[i]) * M.stiff) * M.damp;
		s.w[i] += s.v[i];
		if (Math.abs(s.w[i]) < 0.05 && Math.abs(s.v[i]) < 0.05) s.w[i] = s.v[i] = 0;
	}
	fx.bend(this, s.w[0], s.w[1], M.base, L);
	if (!sparks || Math.hypot(this.x - s.drop[0], this.y - s.drop[1]) < M.step) return;
	s.drop[0] = this.x;
	s.drop[1] = this.y;
	try {
		const ox = $gameMap.displayX() * $gameMap.tileWidth(), oy = $gameMap.displayY() * $gameMap.tileHeight();
		// QJ 的方向 0 朝上、顺时针；速度用 QJ 的数值曲线（帧|值 保持、帧/值 渐变），子弹自己按曲线走，不用逐帧回调
		const tx = vx * M.inherit, ty = vy * M.inherit, v0 = Math.hypot(tx, ty);
		const speed = M.drag.map(([t, k], i) => i ? `${t - M.drag[i - 1][0]}/${(v0 * k).toFixed(3)}` : `0|${(v0 * k).toFixed(3)}`).join('~') + '~99999|0';
		fx.shoot('crimson-flame', { icon, scale: 1, seed: 11, look: `shed${Math.randomInt(4)}` }, {
			moveType: ['S', speed],
			groupName: [],
			position: [['S', this.x - ox], ['S', this.y - oy]],
			initialRotation: ['S', v0 ? Math.atan2(tx, -ty) * 180 / Math.PI : 0],
			imgRotation: ['S', 0],
			z: M.z,
			opacity: `${M.hold}|1~${M.fade}/0~99999|0`,
			existData: [{ t: ['Time', M.hold + M.fade] }],
		});
	} catch (error) {
		console.warn('[掉落灵魂之火] 甩出火花失败', error);
	}
};
dingk.Loot.crimsonMotionPrewarm = function(icon) {
	try { for (let i = 0; i < 4; i++) globalThis.ShiroinPixelFX?.prewarm('crimson-flame', { icon, seed: 11, look: `shed${i}` }); }
	catch (error) { console.warn('[掉落灵魂之火] 火花预录失败', error); }
};
// 沿事件自身贴图的轮廓燃烧（46 号封印的米斯特汀）。用注释 =>scriptCall[dingk.Loot.crimsonSpriteFlame.call(this)] 调用，
// 事件页建立时运行，所以换地图回来也会点燃。这时场景和精灵往往还没好，事件也可能还没进 $gameMap，要等一下。
// 事件是居中对齐的大贴图（z 5），贴图中心就是 screenY，比 QJ 的事件坐标高 tileSize/2 - shiftY
// look 给别的事件用，46 号不传：
//   scale 贴图放大了几倍（126 号哥雷姆是 3）：宿主子弹跟着放大，火的像素和贴图的像素一样粗
//   z [背后, 前面] 两层的图层，默认夹住 z 5
//   pages 火属于哪几页（_pageIndex，从 0 数）：换到别的页就淡出。true 是只属于点燃它的那一页，新的一页要烧就自己再点，
//         轮廓按新一页的样子重读（126 号躺着、站着不一样）；轮廓只读一次，页里姿势变化大（倒下、站起）就别给那一页点火
//   density 火量（特效的 density，默认 1）：小于 1 火舌短、甩出去的气团和火花少而近，是闷烧
//   opacity 整团火的不透明度（宿主子弹的），默认 1
//   front false 时不烧盖在身上的前层，只有轮廓后面透出来的火
//   recapture 事件转身时按新朝向重读轮廓（会走动、转身的敌人），每个朝向的轮廓和录制各一份，转回来直接复用
//   glow 点火时顺便给事件设的自发光（Shiroin_GpuLighting.setEventGlow 的参数），火光跟着火一起换档
//   contain 火不出身体轮廓的包围盒（上沿和左右两边，单位是贴图原尺寸像素，0 就是贴着框），靠近边缘的几像素渐渐变淡
//   rate 播放快慢（PixelFX 的 rate），小于 1 烧得慢，共用同一份录制
//   fadeIn 点着后这么多帧内渐渐显出来，换档时接上一档的淡出
//   name 火的名字：身上烧着别的名字的火（另一档）就先把它淡掉再点这一档，同名的就当已经在烧
//   until 熄灭条件（JS 表达式字符串），成立就淡出，用于 pages 管不到的时候
//   reread 已经在烧同名的火时，按事件现在的样子重读轮廓（不熄火）：点火时的姿势和之后常态差很多时用
dingk.Loot.crimsonSpriteFlame = function(look = {}) {
	const { scale = 1, z = [4.9, 5.5], density = 1, opacity = 1, front = true, recapture = false, glow = null,
		contain = null, rate = 1, fadeIn = 0, name = null, until = null, reread = false } = look;
	const event = this, eid = event.eventId(), mapId = $gameMap.mapId(), page = event._pageIndex;
	const pages = look.pages === true ? [page] : look.pages || null;
	if (pages && !pages.includes(page)) return;  // 已经换到不该烧的页（比如死亡页那一帧还有人来点）
	const light = (tries) => {
		if ($gameMap.mapId() !== mapId || event._pageIndex !== page || event._erased) return;
		const scene = SceneManager._scene;
		if ($gameMap.event(eid) !== event || !(scene instanceof Scene_Map) || !scene.isActive()) {
			if (tries > 0) setTimeout(() => light(tries - 1), 100);
			return;
		}
		const burning = dingk.Loot.crimsonSpriteBurning(eid, page, name);
		if (burning.length) {
			if (reread) for (const bullet of burning) globalThis.ShiroinPixelFX?.reread?.(bullet);
			return;
		}
		if (glow) globalThis.ShiroinGpuLighting?.setEventGlow?.(eid, glow);
		const y = $gameMap.tileHeight() / 2 - event.shiftY();
		const host = () => {
			const params = dingk.Loot.crimsonEventHost(eid, y, []);
			if (scale !== 1) params.scale = scale;
			if (opacity !== 1) params.opacity = opacity;
			if (name != null) params.crimsonName = name;
			if (until) params.existData.push({ t: ['S', until, true], d: [0, 10] });
			if (pages) {
				params.crimsonPages = pages;
				params.existData.push({ t: ['S', `![${pages}].includes($gameMap.event(${eid})?._pageIndex)`, true], d: [0, 10] });
			}
			return params;
		};
		const options = {};
		if (density !== 1) options.density = density;
		if (recapture) options.recapture = true;
		if (contain != null) options.contain = contain;
		if (rate !== 1) options.rate = rate;
		if (fadeIn > 0) options.fadeIn = fadeIn;
		const extra = Object.keys(options).length ? { options } : {};
		dingk.Loot.crimsonFlame({ actorFrom: eid, trim: true }, host, z[0], front ? z[1] : null, () => extra);
	};
	setTimeout(() => light(50), 100);
};
// 身上正在烧、可以留着的火（子弹列表）。火限定了页（crimsonPages）又不含当前这一页的，或者名字（crimsonName）和这次要点的
// 不一样的（换档），还活着就当场淡掉：换页那一帧它的 existData 可能还没查到
dingk.Loot.crimsonSpriteBurning = function(eid, page, name = null) {
	const burning = [];
	for (const id of $gameMap.getGroupBulletListQJ(`crimsonEvent${eid}`)) {
		const bullet = $gameMap.bulletQJ(id);
		if (!bullet || bullet.dead) continue;
		const pages = bullet.data.crimsonPages;
		if ((!pages || pages.includes(page)) && (bullet.data.crimsonName ?? null) === name) burning.push(bullet);
		else bullet.setDead({ t: ['Time', 0], d: [0, 10] });
	}
	return burning;
};
// 灭火：默认留在原地淡出，事件这时可能要瞬移，跟着走会闪一下。stay 为 false 时跟着事件淡出（还在走动的敌人）
dingk.Loot.crimsonEventFlameStop = function(eid, fade = 20, stay = true) {
	for (const id of $gameMap.getGroupBulletListQJ(`crimsonEvent${eid}`)) {
		const bullet = $gameMap.bulletQJ(id);
		if (!bullet || bullet.dead) continue;
		if (stay) bullet.changeAttribute('moveType', ['S', 0]);
		bullet.setDead({ t: ['Time', 0], d: [0, fade] });
	}
};

// 拾取这类红色物品时火焰炸开、火花四溅。留在原地播完，不跟事件走：事件随后就会被删除。
dingk.Loot.crimsonBurstLook = { seed: 11 };
// 爆发很长，边录边播可能掉帧，所以要在拾取之前录好。已经录好时什么都不做，可以反复调用。
// 传了图标就连跳跃时甩出的火花一起录（第一页开头，跳起来之前）。火花先录：跳起来十几帧就要用，
// 爆发要到拾取时才用，而且有 16MiB，排在前面会把火花压到起跳之后
dingk.Loot.crimsonEventPrewarm = function(icon) {
	if (icon != null) dingk.Loot.crimsonMotionPrewarm(icon);
	try { globalThis.ShiroinPixelFX?.prewarm('crimson-burst', dingk.Loot.crimsonBurstLook); }
	catch (error) { console.warn('[掉落灵魂之火] 爆发预录失败', error); }
};
dingk.Loot.crimsonEventBurst = function(eid) {
	try {
		const event = $gameMap.event(eid);
		if (!event) return;
		globalThis.ShiroinPixelFX?.shoot('crimson-burst', { ...dingk.Loot.crimsonBurstLook, scale: 1, stream: true }, {
			moveType: ['S', 0],
			groupName: ['crimsonBurst'],  // Shiroin_GpuLighting 发光表按这个分组给爆发配红色闪光
			position: [['E', eid], ['E', eid, -event.shiftY()]],
			initialRotation: ['S', 0],
			imgRotation: ['S', 0],
			z: 3.5,
			existData: [{ t: ['Time', 146] }],  // 特效 2.4 秒，子弹按 60 帧计时
		});
	} catch (error) {
		console.warn('[掉落灵魂之火] 爆发启动失败', error);
	}
};

// 掉落物模板
QJ.MPMZ.eventDropItemIndicator = function(extra={}, args) {
	/*
	// 主动捡取道具
	*/	
	if (extra.pickUp) {	
        if (extra.forceItemDestroy) {
		// 强制销毁道具，比如ASABA吃掉道具
			if (!args.bulletTarget || args.bulletTarget.dead) return;
			let ownerEid = args.bulletTarget?.data?.ownerEid;
			if (!ownerEid) return;
            let srandomSeName = ["リンゴをかじる", "お菓子を食べる1", "お菓子を食べる2"];
            let seNames = srandomSeName[Math.floor(Math.random() * srandomSeName.length)];	
            let randomPitch = Math.randomInt(80) + 41;
            AudioManager.playSe({ name: seNames, volume: 90, pitch: randomPitch, pan: 0 });						
			$gameMap._backUpSpawnEventDataQJ = $gameMap._backUpSpawnEventDataQJ || {};
			delete $gameMap._backUpSpawnEventDataQJ[ownerEid];
			args.bulletTarget.setDead({t:['Time', 0], d:[1, 20, 1.5]});
            // 仅 ASABA 的喂食调用记录珍藏草莓；其他销毁道具流程不计入。
            if (extra.asabaFeeding && args.bulletTarget.data.itemType === 0 &&
                args.bulletTarget.data.itemId === 122) {
                QJ.MPMZ.tl.recordKarmaOnce('feedAsabaStrawberry', args.bulletTarget);
            }
			return;
		}	
        // 该标记只过滤招财猫追加的事件碰撞；玩家亲自接触时仍可拾取。
        if (this._ManekiNekoRejected && args?.target instanceof Game_Event) return;
        if (this.time < 40) return;
        let item     = null;
		let ownerEid = this.data.ownerEid;
		let itemId   = this.data.itemId;
		let itemType = this.data.itemType;				
		switch (itemType) {
			case 0:
				item = $dataItems[itemId];
			break;
			case 1:
				item = $dataWeapons[itemId];
			break;
			case 2:
				item = $dataArmors[itemId];
			break;		
		}		
        if ( !item ) return;		
	    // 检查背包容量
	    if (itemType == 1 && !QJ.MPMZ.tl.checkplayerWeaponWeight(item)) {
		    if (this._ManekiNeko) {
		        this._ManekiNeko = false;
		        this._ManekiNekoRejected = true;
		    }
            this.addTimelineEffect('S', [0,24,10]);
			this.changeAttribute("moveType", ['S',0]);
		    return;
	    }		  
	    if (itemType == 2 && !QJ.MPMZ.tl.checkplayerGearWeight(item)) {
		    if (this._ManekiNeko) {
		        this._ManekiNeko = false;
		        this._ManekiNekoRejected = true;
		    }
            this.addTimelineEffect('S', [0,24,10]);
			this.changeAttribute("moveType", ['S',0]);
		    return;
	    }			
	    // 检查收集物图鉴
        QJ.collectionCheck(itemType, itemId); 
        $gameParty.gainItem(item, 1, false);
		// 捡取演出
		QJ.MPMZ.tl.ex_pickupDropsAnimation.call(this, item);
		// 适配金钱转化
		if (itemType === 0) {
		    let goldItem = [4,5,6,7,8,9,10,11,12];
            if (goldItem.includes(itemId)) QJ.MPMZ.tl.ex_playerDropsValueChange(item);
		}
		// 捡取道具成功时，需要删除备份事件模板
		$gameMap._backUpSpawnEventDataQJ = $gameMap._backUpSpawnEventDataQJ || {};
		delete $gameMap._backUpSpawnEventDataQJ[ownerEid];
		this.setDead({t:['Time', 0], d:[1, 20, 1.5]});
		return;
	}
	/*
	// 自动检测是否处于无法捡取的坐标，如果是，就重新寻找可用坐标
	*/	
	if (extra.positionCheck) {
	    // 兜底：管家子弹万一没了(旧档、被误删)，最多两秒内补回来，名字层随之重建
	    if (this.data.dropLabel) dingk.Loot.ensureDropNameManager();
	    if (this._ManekiNeko) return;
	    let posX = this._realX;
		let posY = this._realY;
		let oid  = this.data.ownerEid;
		if ($gameMap._backUpSpawnEventDataQJ?.[oid]) {
		  // 刷新原型事件位置
		   posX  = Math.floor(posX*10) / 10;
		   posY  = Math.floor(posY*10) / 10;
		   $gameMap._backUpSpawnEventDataQJ[oid][5]._x     = posX;
		   $gameMap._backUpSpawnEventDataQJ[oid][5]._y     = posY;
		   $gameMap._backUpSpawnEventDataQJ[oid][5]._realX = posX;
		   $gameMap._backUpSpawnEventDataQJ[oid][5]._realY = posY;
		}
		// 弹幕 x/y 是图标中心像素坐标；_realX/_realY 另减了半格，不能直接取整。
		if (!dingk.Loot.isDropTilePassable(Math.floor(this.x / 48), Math.floor(this.y / 48))) {
				 const p = dingk.Loot.findReachableDropPoint($gamePlayer.centerRealX()*48, $gamePlayer.centerRealY()*48);
				 if (!p) return;
				 const tx = p.x;
				 const ty = p.y;	
                 const sx = this.x;		
                 const sy = this.y;				 
				 const angle = QJ.calculateAngleByTwoPointAngle(sx, sy, tx, ty);
				 const dist  = Math.hypot(tx - sx, ty - sy);
                 this.data.initialRotation = angle; 			 
				 const times = 1;
                 this.changeAttribute("moveType", ['QC', 60, times, dist / times, 45]);	              		 
		}
        return;
	}	
	/*
	// 生成掉落物判定弹幕+备份事件
	*/
	let mapId    = $gameMap.mapId();
	let eid      = this._eventId;
	let itemId   = this._dropItemId   ?? $gameSelfVariables.value([$gameMap.mapId(), eid, 'dropsId']);
	let itemType = this._dropItemType ?? $gameSelfVariables.value([$gameMap.mapId(), eid, 'dropsType']) - 1;
	let item,color;
	let groupName = ["itemDrops"];

	// 备份掉落物数据
	this._dropItemId   = itemId;
	this._dropItemType = itemType;	
	if (!$gameSystem._spawnEventSaveDataListQJ[mapId]) {
        $gameSystem.initNewSaveDataSpawnEventMapQJ(mapId);
    }
	$gameSystem.addBackUpSpawnEventSaveDataQJ(eid,this.makeSaveData());
	
	switch (itemType) {
		case 0:
		    item     = $dataItems[itemId];
			color    = $gameTemp.drill_ITC_getColorCode_Item(itemId);
			if ([4,5,6,7,8,9,10,11,12].includes(itemId)) groupName.push("money");
		break;
		case 1:
		    item     = $dataWeapons[itemId];
			color    = $gameTemp.drill_ITC_getColorCode_Weapon(itemId);
		break;
		case 2:
		    item     = $dataArmors[itemId];
			color    = $gameTemp.drill_ITC_getColorCode_Armor(itemId);
		break;
	}
	if (!item) return;

	// 金色、红色的光效按基础物品的数据库备注实时判定。不读独立实例：
	// 实例的 meta/itemRank 是生成时的快照，会随存档保留，改品质后旧档跟不上。
	const rank = ItemManager.getItemRankByColor(DataManager.getBaseItem(item));

	let itemName = item.name;
	const wb     = new Window_Base(0, 0, 0, 0);
	itemName     = wb.convertEscapeCharacters(itemName);
    let posX     = this.centerRealX() - 0.5;
	let posY     = this.centerRealY() - 0.5;
    let angle    = this._targetPosition?.angle    || 0; 
	let distance = this._targetPosition?.distance || 4;
	// 掉落物图标
	let moveType = ['QC',60,1,distance,25];
	if (!angle || !distance)  {
		moveType = ['S',0];
	} else {
		this._x  = this._targetPosition?.targetX || this._x;
		this._y  = this._targetPosition?.targetY || this._y;
	}
	// 有光之加护的 35 号:和武器栏一样藏进扭曲滤镜(MF_BR,在角色下面);先比基础 ID,其他掉落物只多这一次比较
	const shadowless = itemType === 1 && (item.baseItemId || item.id) === 35 && !!QJ.MPMZ.tl.ex_cliuLightIconHidden?.(item);
	let itemIcon = QJ.MPMZ.Shoot({
						groupName: groupName,
						position: [["Map",posX], ["Map",posY]],
						img:['I',item.iconIndex],
						initialRotation: ['S',Math.floor(angle)],
						imgRotation:['S',0],
						collisionBox: ['C', 30],
						moveType: moveType,
						scale: dingk.Loot.DROP_ICON_SCALE,
						ownerEid: eid,
						itemId,
						itemType: itemType,
						// 名字由掉落物名字层统一绘制(见 dingk.Loot.Sprite_DropNameLayer)，不再单独发一颗文字弹幕
						dropLabel: { text: itemName, color: color || "#ffffff" },
						z: shadowless ? 'MF_BR' : 6,
						existData:[
							{ t:['P'], a:['F',QJ.MPMZ.eventDropItemIndicator,[{pickUp:true}]], p:[-1,false,true] },
						],
						moveF: [
						    [30,120,QJ.MPMZ.eventDropItemIndicator,[{positionCheck:true}]]
						],
						timeline:['S',0,160,[180,6,80]]
					});
	if (!itemIcon) return;

	// 掉落物名称：登记到名字层(没有名字层时，管家子弹下一帧建层并补齐)
	dingk.Loot.ensureDropNameManager();
	const nameLayer = dingk.Loot._dropNameLayer;
	if (nameLayer && !nameLayer._destroyed) nameLayer.addDrop(itemIcon);
    // 史诗闪光动画演出(藏起来的 35 号不传图标:贴着轮廓的光晕和镀金闪光会把剑形描出来,只留圆形白核)
    if (rank === 4) dingk.Loot.legendaryDropFlare(itemIcon.index, shadowless ? null : item.iconIndex);
    // 红色品质的火焰
    if (rank === 5) dingk.Loot.crimsonDropFlame(itemIcon.index, item.iconIndex);
    // 金色、红色物品的自发光
    if (rank === 4 || rank === 5) dingk.Loot.dropGlow(itemIcon, rank);
    // 是玩家扔下的道具
    if (this._playerDiscarded) {
        if (itemId === 109 || itemId === 122) {  // ASABA的草莓
		    let extraTag = itemId === 122 ? "ASABAstrawberry" : "Strawberry";
            itemIcon.data.groupName.push(extraTag);
	        $gameMap.addMapBulletsNameQJ(itemIcon.index, itemIcon.data.groupName);	
			itemIcon.addMoveData("F", [120, 120, QJ.MPMZ.tl.spawnASABAchototsumoushin]);
		}
	}
};

//=============================================================================
// 掉落物名字层
// 名字标签不再是弹幕：所有掉落物的名字画在同一个容器里(地图图块层 z 11，和原来的文字弹幕同层)。
// 只在地图上有带名字的掉落物时存在——第一个掉落物生成时登记一颗管家子弹，管家每帧确认名字层
// 还挂在当前地图的精灵组上(开菜单、读档、回想都会重建精灵组)；没有掉落物时管家自毁、拆掉名字层。
// 战斗、HUD 等其他弹幕完全不经过这里。名字层和位图是运行时对象，不进存档；
// 进存档的只有图标弹幕上的 data.dropLabel 和管家子弹本身。
// 旧存档里已有的文字弹幕(图标没有 dropLabel)照旧运行，直到被捡走或换图后按新方式重新生成。
//=============================================================================
dingk.Loot.DROP_ICON_SCALE = 0.5;               // 掉落物图标的缩放；名字的缩放按它的比例跟随(拾取时放大 1.5 倍)
dingk.Loot.DROP_NAME_SCALE = 0.5;
dingk.Loot.DROP_NAME_GROUP = 'dropNameManager';
dingk.Loot._dropNameBitmaps = new Map();       // 名字+颜色 → 位图，同名物品共用一张
dingk.Loot._dropNameMapId = 0;
dingk.Loot._dropNameLayer = null;

// 参数与原来的文字弹幕一致，经 QJ 自己的参数补全和文字绘制函数生成，画出来逐像素相同
dingk.Loot.dropNameBitmap = function(text, color) {
	const key = text + '\n' + color;
	let bitmap = this._dropNameBitmaps.get(key);
	if (bitmap) return bitmap;
	const img = QJ.MPMZ.model[0].img(['T', {
		text: text,
		arrangementMode: 0,
		textColor: color,
		fontSize: 27,
		fontFace: DrillUp.g_DFF_fontFace,
		fontItalic: false,
		fontBold: true,
		width: -1,
		height: -1,
		textAlign: 5,
		outlineColor: "#000000",
		outlineWidth: 2,
		backgroundColor: null,
		backgroundOpacity: 1,
		shadowBlur: 0,
	}]);
	const holder = { bitmap: null, setBitmap(b) { this.bitmap = b; } };
	Sprite_QJBulletMZ.prototype.drawBulletTextData.call(holder, img[1]);
	bitmap = holder.bitmap;
	bitmap.smooth = false;   // 文字弹幕在 Sprite_QJBulletMZ.setBitmap 里也是关平滑
	this._dropNameBitmaps.set(key, bitmap);
	return bitmap;
};

dingk.Loot.clearDropNameBitmaps = function() {
	for (const bitmap of this._dropNameBitmaps.values()) bitmap.destroy();
	this._dropNameBitmaps.clear();
};

dingk.Loot.Sprite_DropNameLayer = class extends Sprite {
	constructor() {
		super();
		this.z = 11;                 // 原文字弹幕的 z
		this._drops = [];            // 图标弹幕
		this._names = [];            // 对应的名字精灵(下标一一对应；按下标遍历，每帧不分配内存)
		this._known = new Set();
		this._rescanWait = 0;
		this._needSort = false;
		this.rescan();
	}
	get labelCount() {
		return this._drops.length;
	}
	// 建层时、以及每 120 帧兜底一次：把地图上带名字的掉落物补齐(读档、换图回来、建层前生成的)
	rescan() {
		const group = $gameMap._mapBulletsNameQJ && $gameMap._mapBulletsNameQJ.itemDrops;
		if (!group) return;
		const bullets = $gameMap._mapBulletsQJ;
		for (const id in group) {
			const b = bullets[id];
			if (b && b.data && b.data.dropLabel && !this._known.has(b)) this.addDrop(b);
		}
	}
	addDrop(b) {
		if (!b || !b.data || !b.data.dropLabel || this._known.has(b)) return;
		const label = b.data.dropLabel;
		const sprite = new Sprite(dingk.Loot.dropNameBitmap(label.text, label.color));
		sprite.anchor.set(0.5, 1.6);
		sprite.visible = false;
		sprite._dropMapY = NaN;
		this._known.add(b);
		this._drops.push(b);
		this._names.push(sprite);
		this.addChild(sprite);
	}
	// 精灵阶段由图块层每帧调用(不走 Sprite.update，名字精灵本身没有要更新的)。
	// 坐标公式与 Sprite_QJBulletMZ.updateBaseData 相同，所以和图标贴在一起，漂浮也用图标的偏移。
	update() {
		if (++this._rescanWait >= 120) {
			this._rescanWait = 0;
			this.rescan();
		}
		const drops = this._drops;
		if (drops.length === 0) return;
		const names = this._names;
		const map = $gameMap;
		const zoom = $gameScreen.zoomScale() || 1;
		const tw = map.tileWidth();
		const th = map.tileHeight();
		const margin = 96;           // 和弹幕精灵一样留 2 格余量，避免边缘突然消失
		const W = Graphics.width + margin;
		const H = Graphics.height + margin;
		const scaleRate = dingk.Loot.DROP_NAME_SCALE / dingk.Loot.DROP_ICON_SCALE;
		for (let i = drops.length - 1; i >= 0; i--) {
			const b = drops[i];
			const sprite = names[i];
			if (b.deadOver || !b.data) {
				// 图标弹幕销毁(拾取淡出播完、被删除)：和末尾交换后删掉，只销毁精灵自己的纹理，共用的位图留在缓存里
				const last = drops.length - 1;
				drops[i] = drops[last];
				names[i] = names[last];
				drops.pop();
				names.pop();
				this._known.delete(b);
				this.removeChild(sprite);
				sprite.destroy();
				continue;
			}
			// 原来每个名字是图块层里 z 相同的子节点，按 y 排先后；只在图标真的挪过位置时才重排
			if (sprite._dropMapY !== b.y) {
				sprite._dropMapY = b.y;
				this._needSort = true;
			}
			const x = Math.round(map.adjustX(b.x / 48) * tw * zoom) / zoom + (b.timeLineX || 0);
			const y = Math.round(map.adjustY(b.y / 48) * th * zoom) / zoom + (b.timeLineY || 0);
			const onScreen = x > -margin && x < W && y > -margin && y < H;
			sprite.visible = onScreen;
			if (!onScreen) continue;
			sprite.x = x;
			sprite.y = y;
			// 原文字弹幕：生成后 20 帧淡入；拾取时跟着图标一起淡出、放大(死亡动画改的是图标的 opacity 和 scaleX/Y)
			const fadeIn = b.time < 20 ? b.time / 20 : 1;
			sprite.alpha = fadeIn * (b.opacity === undefined ? 1 : b.opacity);
			const scale = (b.scaleX === undefined ? dingk.Loot.DROP_ICON_SCALE : b.scaleX) * scaleRate;
			if (sprite.scale.x !== scale) sprite.scale.set(scale, scale);
		}
		if (this._needSort) {
			this._needSort = false;
			this.children.sort(dingk.Loot.compareDropNameY);
		}
	}
};

// 名字精灵按图标的地图 y 排先后(下方的盖住上方的)，和原来图块层里同 z 子节点的排法一致
dingk.Loot.compareDropNameY = function(a, b) {
	return a._dropMapY - b._dropMapY;
};

// 返回挂在当前地图精灵组上的名字层；精灵组重建过(开菜单、读档、回想)就重新建一个
dingk.Loot.ensureDropNameLayer = function() {
	const scene = SceneManager._scene;
	const tilemap = scene instanceof Scene_Map && scene._spriteset ? scene._spriteset._tilemap : null;
	if (!tilemap) return null;
	let layer = this._dropNameLayer;
	if (layer && !layer._destroyed && layer.parent === tilemap) return layer;
	if (layer && !layer._destroyed) layer.destroy();
	if (this._dropNameMapId !== $gameMap.mapId()) {
		// 换了地图：旧精灵组已随旧场景销毁，旧位图可以放掉
		this.clearDropNameBitmaps();
		this._dropNameMapId = $gameMap.mapId();
	}
	layer = this._dropNameLayer = new this.Sprite_DropNameLayer();
	tilemap.addChild(layer);
	return layer;
};

dingk.Loot.removeDropNameLayer = function() {
	const layer = this._dropNameLayer;
	if (layer && !layer._destroyed) layer.destroy();
	this._dropNameLayer = null;
	this.clearDropNameBitmaps();
};

// 第一个带名字的掉落物生成时调用；按组名查重，地图上只有一颗
dingk.Loot.ensureDropNameManager = function() {
	const group = $gameMap._mapBulletsNameQJ && $gameMap._mapBulletsNameQJ[this.DROP_NAME_GROUP];
	if (group) for (const id in group) return;
	QJ.MPMZ.Shoot({
		img: '', position: [0, 0], initialRotation: 0, moveType: ['S', 0], opacity: 0,
		existData: [], groupName: [this.DROP_NAME_GROUP], collisionBox: ['C', 1], isPluginObject: true,
		immuneTimeStop: true, moveF: [[0, 0, dingk.Loot.dropNameTick]]
	});
};

// 管家子弹每帧调用(逻辑阶段)：保证名字层在；名字层空了且地图上没有带名字的掉落物就收工
dingk.Loot.dropNameTick = function() {
	const layer = dingk.Loot.ensureDropNameLayer();
	if (!layer || layer.labelCount > 0) return;
	const group = $gameMap._mapBulletsNameQJ && $gameMap._mapBulletsNameQJ.itemDrops;
	const bullets = $gameMap._mapBulletsQJ;
	if (group) for (const id in group) {
		const b = bullets[id];
		if (b && b.data && b.data.dropLabel) return;
	}
	dingk.Loot.removeDropNameLayer();
	this.setDead();
};

// 自定义地点生成掉落物
//   enemyId 掉落池(敌人编号，用它备注里的 <Loot Table>)，XX/YY 地图格坐标(可带小数)
//   options(可选)：传给 ex_getEnemyDrops 的额外参数，例如 {} = 普通掉落音效。不传 = 炸鱼(钓鱼音效)
//   QJ 的 moveF/'F' 动作会在参数末尾追加数组或 {actionData,...}，这两种不算 options
//   options.source(可选)：抽取来源标签，例如草丛的 'tallGrass'。带了来源才认 <Loot Table> 里的 Spawn 条目，
//     抽中就在掉落位置生成 1 号地图的对应事件(代替物品)；没带来源时 Spawn 条目照旧当空签
//   options.spawnData(可选)：Spawn 条目生成事件时的额外数据(spawnEventQJ 第 6 参)，例如 {fromTallGrass:true}
//   返回生成的物品数组；Spawn 条目生成的事件编号放在返回数组的 spawned 属性上(没有就是空数组)
dingk.Loot.specifiedLocationGenerateDrops = function (enemyId, XX, YY, options) {
    if (!options || typeof options !== 'object' || Array.isArray(options) || options.actionData) options = null;

    const enemy = $dataEnemies[enemyId];
    const canSpawn = !!(options && options.source);
    let drops = [];
    const spawns = [];

    // 确保每个敌人只处理一次掉落表
    if (enemy.dropTables) {
		let rate = 1;
        for (let table of enemy.dropTables) {
            // 根据掉落概率和权重调整来确定是否进行掉落
            if (table.rate * rate >= Math.random()) {
                let adjustedTable = dingk.Loot.adjustTableWeights(table);
                let pool = dingk.Loot.getDropCategory(adjustedTable);
                if (pool) {
                    if (canSpawn && dingk.Loot.spawnEntryId(pool)) spawns.push(pool);
                    // 合并调整后的掉落池中获取的物品(没带来源时 Spawn 条目在这里自然落空)
                    else drops = drops.concat(dingk.Loot.getItemsFromPool([pool]));
                }
            }
        }
    }

	if (this && this instanceof Game_QJBulletMZ) {
		XX = Math.floor(this.x / 48);
		YY = Math.floor(this.y / 48);
	}

    const extra = Object.assign(options ? {} : {bombingFish:true}, options, {posX:XX,posY:YY});
    drops.forEach(function (drop) {
         QJ.MPMZ.tl.ex_getEnemyDrops(undefined,drop,extra);
    });

    // Spawn 条目：在物品会出现的同一位置生成敌人模板(存档跟着地图走，同每日刷敌)
    drops.spawned = [];
    for (const pool of spawns) {
        const eventId = dingk.Loot.spawnEntryId(pool);
        const amount = dingk.Loot.randomInt(pool.minAmount, pool.maxAmount);
        for (let i = 0; i < amount; i++) {
            const eid = $gameMap.spawnEventQJ(1, eventId, XX, YY, true, Object.assign({}, options.spawnData));
            if (eid === null || eid === undefined) continue;
            // 模板第 1 页的「=>随机出生点」(每日刷敌用)在生成那一刻就把事件随机挪走了，
            //   这时附加数据还没写进去，模板拦不住；Spawn 条目要出现在掉落位置，这里挪回来
            const ev = $gameMap.event(eid);
            if (ev && (ev._x !== XX || ev._y !== YY)) {
                ev.locate(XX, YY);
                ev.event().x = XX;
                ev.event().y = YY;
            }
            drops.spawned.push(eid);
        }
    }

    return drops;
};

// <Loot Table> 里的「Spawn 事件编号」条目 → 1 号地图的事件编号；不是 Spawn 条目返回 0
dingk.Loot.SPAWN_ENTRY = /^\s*spawn\s+(\d+)\s*$/i;
dingk.Loot.spawnEntryId = function (pool) {
    const m = pool && typeof pool.name === 'string' ? pool.name.match(dingk.Loot.SPAWN_ENTRY) : null;
    return m ? Number(m[1]) : 0;
};



// 自定义地点生成掉落物(商品类型)
dingk.Loot.specifiedLocationGenerateGoods = function (times) {
    const XX = this._x;
    const YY = this._y + 0.15;
    const Oid = this._eventId;

    if (!times) times = 4;

    const enemy = $dataEnemies[188];
    let drops = [];

    for (let i = 0; i < times; i++) {
        // 如果没有掉落表，直接跳过
        if (!enemy.dropTables) continue;

        let drop = null;
        let attemptCount = 0;

        // 最多尝试 10 次，寻找一个不重复的掉落
        while (attemptCount < 10) {
            attemptCount++;

            // 遍历所有掉落表，一旦抽到物品就检查并决定是否使用
            for (let table of enemy.dropTables) {
                let rand = Math.random();
				let rate = 1;
                // 先判断当前掉落表是否触发
                if (table.rate * rate >= rand) {
                    let adjustedTable = dingk.Loot.adjustTableWeights(table);
                    let pool = dingk.Loot.getDropCategory(adjustedTable);
                    if (pool) {
                        let candidate = dingk.Loot.getItemsFromPool([pool])[0];
                        if (!candidate) continue;
                        // 数据库里被置空的道具（SFW 版删掉的 NSFW 道具：名字为空）不算，重新抽一轮
                        if (typeof candidate.name !== 'string' || !candidate.name.trim()) continue;

                        // 这里假设 candidate 有 type 字段用来标识物品类型
                        let candidateType = candidate.type;

                        // 检查是否已在 drops 里
                        let isDuplicate = drops.some(d => {
                            // 同时比较 id + 物品类型，才算真正重复
                            let dType = d.type;
                            return (d.id === candidate.id && dType === candidateType);
                        });
                        
						if (candidate.id === 19 && $gameParty.hasItem($dataItems[19])) isDuplicate = true;
						
                        if (!isDuplicate) {
                            drop = candidate;
                            break;
                        }
                    }
                }
            }

            if (drop) break;
        }

        // 如果 10 次都找不到非重复物品，则用 $dataItems[3] 作为保底物品
        if (!drop) {
            drop = $dataItems[3];
            // 如果需要在后续逻辑中使用 drop.id、drop.type 等字段，可以手动扩展：
            // drop.id = 3;
            // drop.type = 'item';
        }

        // 在这里统一 push
        drops.push(drop);
    }

    QJ.MPMZ.Shoot({
        groupName: ['chahuiGoods'],
        position: [['S',0], ['S',0]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        opacity: 0,
        moveType: ['S', 0],
        existData: [],
        moveF: [
            [10, 36, dingk.Loot.loopGenerateGoods, [XX, YY, times, Oid]]
        ],
        dropsArray: drops
    });
};

dingk.Loot.loopGenerateGoods = function (XX,YY,times,Oid) {
      
	if (!times) times = 4;
	this._loopTimes = this._loopTimes || 0;
	this._loopTimes += 1;
	let dropsCount = $gameSelfVariables.value([$gameMap.mapId(), Oid, 'dropsCount']);
	$gameSelfVariables.setValue([$gameMap.mapId(), Oid, 'dropsCount'], dropsCount+1);
    let target = $gameMap.event(Oid);
	if (!target || $gameSelfSwitches.value([$gameMap.mapId(), Oid, 'B']) || $gameSelfSwitches.value([$gameMap.mapId(), Oid, 'D'])) {
		this.setDead({t:['Time',0]});
		return;
	}
	
            if (this._loopTimes >= times || dropsCount >= times) {
				if (target._drill_EASe_controller !== undefined) {
					target.drill_EASe_setSimpleStateNode( ["微笑"] );
				}
                this.setDead({t:['Time',0]});
                return; 
            }	   

    let randomIndex = Math.floor(Math.random() * this.data.dropsArray.length);
    let drop = this.data.dropsArray.splice(randomIndex, 1)[0]; 

            if (this.data.dropsArray.length == 0) {
				if (target._drill_EASe_controller !== undefined) {
					target.drill_EASe_setSimpleStateNode( ["微笑"] );
				}				
                this.setDead({t:['Time',0]});
                return; 
            }	

    let eid = $gameMap.spawnEventQJ(1, 100, XX, YY, true);
    let e = $gameMap.event(eid);
    if (!e) return;

    e._opacity = 0;
	e._dropItemId = drop.id;
    
    if (DataManager.isItem(drop)) {
		e._dropItemType = 1;      
    } else if (DataManager.isWeapon(drop)) {
        e._dropItemType = 2;  
    } else if (DataManager.isArmor(drop)) {
        e._dropItemType = 3;
    }

    let text = dingk.Loot.generateItemNameFormat(drop);

    $gameSelfSwitches.setValue([$gameMap.mapId(), e._eventId, "A"], true);

    let iconIndex = "$DrillEIIconSet_" + drop.iconIndex;
    e.setImage(iconIndex, e._characterIndex);
    e._opacity = 255;
    // 绑定物品名称弹幕
	QJ.MPMZ.showObjectName.call(e);
    var condition = DrillUp.g_COFA_condition_list[6];
    var c_area = $gameMap.drill_COFA_getCustomPointsByIdWithCondition(Oid, 8, condition);
	
    if (c_area.length > 0) {
        var p = c_area[Math.floor(Math.random() * c_area.length)];
        var xPlus = p.x - XX;
        var yPlus = p.y - YY;
        e.jump(xPlus, yPlus);
    } else {
        e.jump(0, 0);
    }

    let se = { name: "Heal1", volume: 60, pitch: 130, pan: 0 };
    AudioManager.playSe(se);

};

// 武器红化/打红字
dingk.Loot.applyRubedoToWeapon = weapon => {
    if (!DataManager.isWeapon(weapon)) return;

    const itemId = weapon.id;
    const itemRank = DataManager.itemRank(weapon);
    // 金色品质无法红化
    if (itemRank >= 4) return;

    let colorCode = String(DrillUp.drill_COC_getSeniorColor(16));
    switch (itemRank) {
        case 1:
            colorCode = String(DrillUp.drill_COC_getSeniorColor(15));
            break;
        case 2:
            colorCode = String(DrillUp.drill_COC_getSeniorColor(14));
            break;
        case 3:
            colorCode = String(DrillUp.drill_COC_getSeniorColor(13));
            break;
    }

    const durabilityBoost = 200 + Math.randomInt(200);
    // 记录红化的原始随机结果；数值使用整数百分比，避免小数累计误差。
    const hasValidFingerprint =
        weapon._rubedoFingerprint &&
        weapon._rubedoFingerprint.schema === 1 &&
        Array.isArray(weapon._rubedoFingerprint.applications);
    const rubedoFingerprint = hasValidFingerprint
        ? weapon._rubedoFingerprint
        : { schema: 1, applications: [] };
    const rubedoApplication = {
        durabilityBoost,
        rateParamBoosts: {},
        colorCode
    };

    weapon.durMax = Math.floor(
        weapon.durMax * (1 + durabilityBoost / 100)
    );
    weapon.durability = Math.floor(
        weapon.durability * (1 + durabilityBoost / 100)
    );

    const traitsPool = [2, 3, 4, 5, 7];
    for (let index = 0; index < 2; index++) {
        const dataId = traitsPool[Math.randomInt(traitsPool.length)];
        const paramBoost = Math.randomInt(31) - 10;
        const currentRate = weapon.rateParams[dataId] == null
            ? 1
            : weapon.rateParams[dataId];
        const currentBoost =
            rubedoApplication.rateParamBoosts[dataId] == null
                ? 0
                : rubedoApplication.rateParamBoosts[dataId];

        weapon.rateParams[dataId] = currentRate + paramBoost / 100;
        rubedoApplication.rateParamBoosts[dataId] =
            currentBoost + paramBoost;
    }

    rubedoFingerprint.applications.push(rubedoApplication);
    weapon._rubedoFingerprint = rubedoFingerprint;
    $gameSystem._drill_ITC_colorCode_Weapon[itemId] = colorCode;
    $gameMap.chahuiMapTemp.switchRubedo = null;
};

// 玩家丢弃装备
// extra 原样传给 ex_getEnemyDrops：不填=在玩家身边随机落点；
// 丢弃物举起投掷落地时传 {posX, posY, targetPoint}，掉在扔到的地方
dingk.Loot.playerdiscardsEquipment = function ( drop, extra = {} ) {	

    if (!$gamePlayer) return;
    drop.description = "";

	// 初号机会自动回归
	if (drop.baseItemId && drop.baseItemId === 100) {
		SoundManager.playBuzzer();
		return;
	}
	if (Utils.isOptionValid("test")) {
		dingk.Loot.applyRubedoToWeapon(drop);
	}
	// 如果丢弃地点是星之门，标记无法删除
	if ($gameMap.mapId() === 51) {
      // 星之门内最多可丢弃200件物品		
	  if ($gameMap.getGroupBulletListQJ("itemDrops").length >= 200 || $gameMap.drill_COET_getEventsByTag_direct("掉落物").length >= 200) {
	     var lang = window.mapCommonEventDialogue?.warehouseIsFull || "Can't store any more items!";
		 var text = "\\fs[28]\\c[101]\\dDCOG[11:1:1:1]" + lang;
		 var x =  $gamePlayer.screenX() * $gameScreen.zoomScale();
		 var y = ($gamePlayer.screenY() * $gameScreen.zoomScale()) - 48;
		 $gameTemp.drill_GFTT_createSimple( [x, y], text, 5, 0, 90 );	
		 AudioManager.playSe({ name: "014myuu_YumeSE_SystemBuzzer03", volume: 90, pitch: 100, pan: 0 });
		 // 囤积癖成就
		 chahuiUtil.unlockSpecificAchievement("HoardingHabit");
         return;		 
	  }
		
	  drop.description = "不可删除";
	} 
	QJ.MPMZ.tl.ex_getEnemyDrops($gamePlayer,drop,extra);
	// 从玩家背包移除
	$gameParty.loseItem(drop, 1);
	
};
	
	
//敌人掉落物
dingk.Loot.generateEnemyDrops = function ( target, enemyId ) {
	if (!target) return;
	if (!enemyId) {
	    enemyId = $gameSelfVariables.value([$gameMap.mapId(), target._eventId, 'enemyId']);
	}
	if (enemyId === 0) return;
	const tables = dingk.Loot.enemyDropTables(enemyId);
    let drops = [];

    // 确保每个敌人只处理一次掉落表
    if (tables) {
		let rate = 1;
        for (let table of tables) {
            // 根据掉落概率和权重调整来确定是否进行掉落
            if (table.rate * rate >= Math.random()) {
                let adjustedTable = dingk.Loot.adjustTableWeights(table);
                let pool = dingk.Loot.getDropCategory(adjustedTable);
                if (pool) {
                    // 合并调整后的掉落池中获取的物品
                    drops = drops.concat(dingk.Loot.getItemsFromPool([pool]));
                }
            }
        }
    }
    drops.forEach(function(drop) {
		QJ.MPMZ.tl.ex_getEnemyDrops(target,drop);	 		 
    });

    return drops;
};

//敌人掉落物事件模板
QJ.MPMZ.tl.ex_getEnemyDrops = function(target, drop, extra = {}) {
	
    let posX,posY;
	if (target) {
	    posX = target.centerRealX();
        posY = target.centerRealY();
	}
    if (extra.posX && extra.posY) {
		posX = extra.posX;
		posY = extra.posY;
	}
	if (!posX || !posY) return;
	if (!drop) return;
	let eid  = $gameMap.spawnEventQJ(1,82,posX,posY,true);
	let e    = $gameMap.event(eid);
    if (!e) return;	
    e._opacity = 0;
	e._dropItemId = drop.id;

    if (DataManager.isItem(drop)) {
		e._dropItemType = 0;      
    } else if (DataManager.isWeapon(drop)) {
        e._dropItemType = 1;  
    } else if (DataManager.isArmor(drop)) {
        e._dropItemType = 2;
    }
    
	if (!extra.disableAnimation) {
		let p         = {x:posX, y:posY};
		let condition = DrillUp.g_COFA_condition_list[6];
		let c_area    = {};
		if (extra.vendingMachine) {
			//condition = DrillUp.g_COFA_condition_list[10];
			c_area    = $gameMap.drill_COFA_getCustomPointsByIdWithCondition( eid, 7, condition );
            p         = c_area[Math.floor(Math.random() * c_area.length)];			
		} else if (extra.targetPoint !== undefined) {
			// 指定落点(格子中心，地图格坐标)：丢弃物扔出去落地时用；null=原地不动
			p         = extra.targetPoint;
			c_area    = p ? [p] : [];
		} else {
			let range = 120;
			if (extra.mapDrops) range = 180;
			p         = dingk.Loot.randCleanPointInCircle(posX*48, posY*48, range);
			c_area    = p ? [p] : [];
			if (p) p = { x: p.x/48, y: p.y/48 };
		}
		if (c_area.length > 0) {
			const tw = $gameMap.tileWidth();   
			const th = $gameMap.tileHeight(); 
			const tx = p.x * tw - tw * 0.5;
			const ty = p.y * th - th * 0.5;			
			const sx = posX * tw;
			const sy = posY * th;
			let angle   = QJ.calculateAngleByTwoPointAngle(sx, sy, tx, ty);
			const dist  = Math.hypot(tx - sx, ty - sy);		
			e._targetPosition = {angle:angle, distance:dist, targetX:p.x, targetY:p.y};
		} else {
			// 没有可达格时先保留掉落物，由定期位置检查继续补救。
			e._targetPosition = {angle:0, distance:0};
		}
 	
		let se = { name: "Heal1", volume: 60, pitch: 130, pan: 0 };
        if (extra.bombingFish) {
			se = { name: "魚を釣り上げる", volume: 100, pitch: 100, pan: 0 }; 
		}		
		AudioManager.playSe(se);
	}
	
	if (extra.playerDiscarded) {
		e._playerDiscarded = true;
	}
};

dingk.Loot.randCleanPointInCircle = function (cx, cy, R, maxTries = 300) {
  const cxMap = cx / 48;
  const cyMap = cy / 48;
  const radiusMap = R / 48;
  for (let i = 0; i < maxTries; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * radiusMap;
    const mapX = cxMap + r * Math.cos(a);
    const mapY = cyMap + r * Math.sin(a);
    const tx = Math.floor(mapX);
    const ty = Math.floor(mapY);

    // 始终对齐到格子中心，避免“计算坐标”和“实际显示/碰撞坐标”错位
    const x = Math.round((tx + 0.5) * 48);
    const y = Math.round((ty + 0.5) * 48);
    const point = { x:x, y:y };

    const hit = dingk.Loot.drill_COFA_selectPoints_bullet(point);

    if (hit) return point;
  }

  // 没有空位时允许重叠，但不能返回被筛掉的禁行坐标。
    let randomPitch = Math.randomInt(40) + 80;
    let se = { name: "014myuu_YumeSE_SystemBuzzer03", volume: 55, pitch: randomPitch, pan: 0 };
    AudioManager.playSe(se);
	/*
    let BulletText;
    switch (ConfigManager.language) {
        case 0:
            BulletText = "附近没有合适的空位啦！";
            break;
        case 1:
            BulletText = "近くに空きがありません！"
            break;
        default:
            BulletText = "There’s no suitable empty space nearby!"
            break;
    }

    let text = "\\fs[28]\\c[101]\\dDCOG[11:1:1:1]" + BulletText;
    let xx = $gamePlayer.screenX() * $gameScreen.zoomScale();
    let yy = ($gamePlayer.screenY() * $gameScreen.zoomScale()) - 48;
    $gameTemp.drill_GFTT_createSimple([xx, yy], text, 5, 0, 120);
	*/
    return dingk.Loot.findReachableDropPoint(cx, cy);
};

// 仅在随机找点失败或落点补救时使用，寻找最近的可达格，不检查掉落物重叠。
dingk.Loot.findReachableDropPoint = function(cx, cy) {
    const originX = Math.floor(cx / 48);
    const originY = Math.floor(cy / 48);
    if (dingk.Loot.canPlayerReachDropTile(originX, originY)) {
        return { x: (originX + 0.5) * 48, y: (originY + 0.5) * 48 };
    }

    let nearest = null;
    let nearestDistance = Infinity;
    for (let y = 0; y < $gameMap.height(); y++) {
        for (let x = 0; x < $gameMap.width(); x++) {
            const px = (x + 0.5) * 48;
            const py = (y + 0.5) * 48;
            const distance = (px - cx) ** 2 + (py - cy) ** 2;
            if (distance >= nearestDistance) continue;
            if (!dingk.Loot.canPlayerReachDropTile(x, y)) continue;
            nearest = { x: px, y: py };
            nearestDistance = distance;
        }
    }
    return nearest;
};

// 检查地形和落点上的事件碰撞，不随玩家的穿透、跳跃状态放行。
dingk.Loot.isDropTilePassable = function(x, y) {
    if (!$gameMap.isValid(x, y)) return false;
    if ($gameNumberArray.value(5).includes($gameMap.regionId(x, y))) return false;
    if (!($gameMap.isPassable(x, y, 2) || $gameMap.isPassable(x, y, 4) ||
        $gameMap.isPassable(x, y, 6) || $gameMap.isPassable(x, y, 8))) return false;

    // canPass 检查的是相邻格，不能判断目标格是否已被街灯等事件占据。
    const px = x + 0.5 - $gamePlayer.width() / 2;
    const py = y + 0.5 - $gamePlayer.height() / 2;
    const collisions = $gamePlayer.mover().checkCollisionCharacters(px, py, 2, Game_Event);
    return !collisions.some(result => !result.targetObject._erased);
};

// 筛选不含掉落物的点
dingk.Loot.drill_COFA_selectPoints_bullet = function( point ) {
	let tx = Math.floor(point.x / 48);
	let ty = Math.floor(point.y / 48);
	let xx = tx + 0.5;
	let yy = ty + 0.5;
	if (QJ.MPMZ.tl.isPlayerImmovable(tx, ty)) return false;
	if (!dingk.Loot.canPlayerReachDropTile(tx, ty)) return false;
	let check = QJ.MPMZ.rangeAtk([['Map', xx],['Map', yy]],['B','itemDrops'],[],['C',25]);
	if ( check.length === 0 ) {
		return true;
	}
	return false;
};

// 检查玩家是否能实际移动到目标掉落点（避免掉入不可达区域）
dingk.Loot.canPlayerReachDropTile = function(targetX, targetY) {
	if (!$gameMap || !$gamePlayer) return false;
	if (!dingk.Loot.isDropTilePassable(targetX, targetY)) return false;

	// 复用 QJ-MPMZLib-Player 底部的连通分量缓存判断（性能优于逐点 BFS）
	if (QJ && QJ.MPMZ && QJ.MPMZ.tl && typeof QJ.MPMZ.tl.isTileReachableForPlayer === 'function') {
		return QJ.MPMZ.tl.isTileReachableForPlayer(targetX, targetY);
	}

	// 兜底：若该函数不存在，至少确保目标点不是不可移动区
	return !QJ.MPMZ.tl.isPlayerImmovable(targetX, targetY);
};

//自动贩售机掉落
dingk.Loot.generateVendingMachineDrops = function ( target ) {
	if (!target) return;
	let enemyId = 5;
    const tables = dingk.Loot.enemyDropTables(enemyId);
    let drops = [];

    // 确保每个敌人只处理一次掉落表
    if (tables) {
		let rate = 1;
        for (let table of tables) {
            // 根据掉落概率和权重调整来确定是否进行掉落
            if (table.rate * rate >= Math.random()) {
                let adjustedTable = dingk.Loot.adjustTableWeights(table);
                let pool = dingk.Loot.getDropCategory(adjustedTable);
                if (pool) {
                    // 合并调整后的掉落池中获取的物品
                    drops = drops.concat(dingk.Loot.getItemsFromPool([pool]));
                }
            }
        }
    }

    drops.forEach(function(drop) {
		//QJ.MPMZ.tl.ex_getVendingMachineDrops(target,drop);	 
        QJ.MPMZ.tl.ex_getEnemyDrops(target,drop,{vendingMachine:true});
    });

    return drops;
};

//自动贩售机掉落模板
QJ.MPMZ.tl.ex_getVendingMachineDrops = function(target, drop) {
    if (!target) return;
    
    let posX = target.centerRealX();
    let posY = target.centerRealY();

	let eid = $gameMap.spawnEventQJ(1,82,posX,posY,true);
	let e = $gameMap.event(eid);
    if (!e) return;	
    e._opacity = 0;
	e._dropItemId = drop.id;
    
    if (DataManager.isItem(drop)) {
		e._dropItemType = 0;      
    } else if (DataManager.isWeapon(drop)) {
        e._dropItemType = 1;  
    } else if (DataManager.isArmor(drop)) {
        e._dropItemType = 2;
    }

    var condition = DrillUp.g_COFA_condition_list[10];
    //var c_area = $gameMap.drill_COFA_getShapePointsWithCondition(XX, YY, "圆形区域", 6, condition);
	var c_area = $gameMap.drill_COFA_getCustomPointsByIdWithCondition( e._eventId, 7, condition );
    if (c_area.length > 0) {
        var p = c_area[Math.floor(Math.random() * c_area.length)];
        var xPlus = p.x - posX;
        var yPlus = p.y - posY;
        e.jump(xPlus, yPlus);
    } else {
        e.jump(0, 0);
    }

    var se = { name: "Heal1", volume: 60, pitch: 130, pan: 0 };
    AudioManager.playSe(se);
};

//地图掉落物模板
dingk.Loot.getMapDrops = function(target,drop,extra={}) {
	
	let playerDiscarded = false;
	if (extra.playerDiscarded) playerDiscarded = true;
	
	QJ.MPMZ.tl.ex_getEnemyDrops(target,drop,{mapDrops:true, playerDiscarded:playerDiscarded});
};

//指定地点地图掉落物模板
dingk.Loot.specifyPositionGetMapDrops = function(XX,YY,drop) {
	
    if (!XX || !YY) return;
	XX *= 48;
	YY *= 48;
    QJ.MPMZ.tl.ex_getEnemyDrops(undefined,drop,{posX:XX,posY:YY});    
};

// 调整权重的方法
dingk.Loot.adjustTableWeights = function (table) {
    let adjustedTable = Object.assign(new DropTable(), table);
    adjustedTable.clear();
    
    for (let pool of table.pools) {
        let newPool = Object.assign(new DropPool(), pool);
        let [add, multiply] = [0, 1];
        
        for (let member of $gameParty.battleMembers()) {
            let buffs = member.getWeightAdjustments(pool.name);
            for (let buff of buffs) {
                if (!buff) continue;
                if (buff.operation.includes('*')) {
                    multiply *= buff.rate;
                } else if (buff.operation.includes('-')) {
                    add -= buff.rate;
                } else {
                    add += buff.rate;
                }
            }
        }

        newPool.weight = newPool.weight * multiply + add;
        adjustedTable.insert(newPool);
    }

    return adjustedTable;
};



dingk.Loot.generateGoods = function (enemyId) {
	const enemy = new Game_Enemy(enemyId, 0, 0);
    const drops = enemy.makeDropItems();
	var item = [];
    drops.forEach(function(drop) {
		   if (DataManager.isItem(drop)) {
        item.push(1);
		item.push(drop.id);
		  }else if (DataManager.isWeapon(drop)) {
        item.push(2);
		item.push(drop.id);
		  }else if (DataManager.isArmor(drop)) {
        item.push(3);
		item.push(drop.id);
		  }
    })

    return item;
}

/* ============================================================================
 *  Runtime Enemy LootTable Overrides
 *  运行时敌人掉落表覆盖
 
// 用法参考： 修改原掉落池的配方
$gameSystem.cloneDefaultEnemyLoot(5);
let tables = $gameSystem.getEnemyLootOverride(5);
if (tables && tables[0]) {
    let t = tables[0];
    t.pools.forEach(function(pool) {
        if (pool.name === "Rare") {
            pool.weight = 999;
        }
    });
} 

// 用法参考： 重新定义掉落池内容
let t = new DropTable("Dynamic5", [], 0, 0, 1.0);
t.insert(new DropPool("Common", 10, 1, 2));
t.insert(new DropPool("Rare", 2, 1, 1));
$gameSystem.setEnemyLootOverride(5, [t]);
 
 * ==========================================================================*/

    Game_System.prototype._ensureLootOverrideStorage = function() {
        if (!this._lootEnemyDropOverrides) {
            this._lootEnemyDropOverrides = {};
        }
    };

    /**
     * 设置某个敌人的“掉落表覆盖”
     */
    Game_System.prototype.setEnemyLootOverride = function(enemyId, dropTables) {
        this._ensureLootOverrideStorage();
        this._lootEnemyDropOverrides[enemyId] = dropTables || [];
    };

    /**
     * 删除某个敌人的掉落表覆盖，恢复读取数据库原始数据
     */
    Game_System.prototype.clearEnemyLootOverride = function(enemyId) {
        this._ensureLootOverrideStorage();
        delete this._lootEnemyDropOverrides[enemyId];
    };

    /**
     * 取得某个敌人的覆盖掉落表（没有则返回 undefined）
     */
    Game_System.prototype.getEnemyLootOverride = function(enemyId) {
        this._ensureLootOverrideStorage();
        return this._lootEnemyDropOverrides[enemyId];
    };

    /**
     * 便捷函数：把数据库里的掉落表「克隆」一份写入覆盖区
     */
    Game_System.prototype.cloneDefaultEnemyLoot = function(enemyId) {
        const enemy = $dataEnemies[enemyId];
        if (!enemy || !enemy.dropTables || !enemy.dropTables.length) return;

        const copiedTables = enemy.dropTables.map(function(table) {
            const newTable = new DropTable(
                table.name,
                [],
                table.minLevel,
                table.maxLevel,
                table.rate
            );

            for (const pool of table.pools) {
                const newPool = new DropPool(
                    pool.name,
                    pool.weight,
                    pool.minAmount,
                    pool.maxAmount,
                    pool.level,
                    pool.tier
                );
                newTable.insert(newPool);
            }
            return newTable;
        });

        this.setEnemyLootOverride(enemyId, copiedTables);
    };

    /**
     * 便捷函数：用插件参数里定义的“全局掉落表”名字来覆盖某个敌人
     */
    Game_System.prototype.setEnemyLootOverrideByNames = function(enemyId, tableNames) {
        if (!Array.isArray(tableNames)) tableNames = [tableNames];
        const result = [];
        for (const name of tableNames) {
            const t = dingk.Loot.Tables[name];
            if (t) result.push(t);
        }
        this.setEnemyLootOverride(enemyId, result);
    };

    /**
     * 取得某个敌人“最终使用的掉落表数组”
     * 优先读 Game_System 的覆盖，否则用数据库里的 enemy.dropTables
     */
    dingk.Loot.enemyDropTables = function(enemyId) {
        const system = $gameSystem;
        if (system && system.getEnemyLootOverride) {
            const override = system.getEnemyLootOverride(enemyId);
            if (override && override.length) {
                return override;
            }
        }
        const enemy = $dataEnemies[enemyId];
        return (enemy && enemy.dropTables) ? enemy.dropTables : [];
    };
