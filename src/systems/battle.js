export const PLAYER_MAX_HP = 24;
export const WISP_MAX_HP = 18;

export class BattleSystem {
  constructor({ hp = PLAYER_MAX_HP, potions = 2, rng = Math.random } = {}) {
    this.playerHp = clamp(hp, 0, PLAYER_MAX_HP);
    this.maxHp = PLAYER_MAX_HP;
    this.potions = Math.max(0, Math.floor(potions));
    this.enemyHp = WISP_MAX_HP;
    this.enemyMaxHp = WISP_MAX_HP;
    this.rng = rng;
    this.guarding = false;
    this.outcome = null;
    this.message = "ภูตหลงทางขวางทางอยู่ — เลือกการกระทำของคุณ";
  }

  act(action) {
    if (this.outcome) return this.snapshot();
    if (!["attack", "guard", "potion"].includes(action)) {
      return this.snapshot("ไม่รู้จักคำสั่งนั้น");
    }

    let actionMessage = "";
    if (action === "attack") {
      const damage = 6 + Math.floor(this.rng() * 5);
      this.enemyHp = Math.max(0, this.enemyHp - damage);
      actionMessage = `คุณโจมตีภูตหลงทาง สร้างความเสียหาย ${damage} หน่วย`;
      if (this.enemyHp === 0) {
        this.outcome = "victory";
        this.message = `${actionMessage} — ภูตสลายไปในแสงอำพัน!`;
        return this.snapshot();
      }
    } else if (action === "guard") {
      this.guarding = true;
      actionMessage = "คุณตั้งรับ เตรียมลดแรงโจมตีครั้งถัดไป";
    } else {
      if (this.potions <= 0) return this.snapshot("ยาไม่เหลือแล้ว");
      if (this.playerHp === this.maxHp) return this.snapshot("พลังชีวิตเต็มอยู่แล้ว เก็บยาไว้ก่อนดีกว่า");

      const healed = Math.min(10, this.maxHp - this.playerHp);
      this.playerHp += healed;
      this.potions -= 1;
      actionMessage = `คุณใช้ยา ฟื้นพลังชีวิต ${healed} หน่วย`;
    }

    const incomingDamage = 3 + Math.floor(this.rng() * 4);
    const damageTaken = this.guarding ? Math.ceil(incomingDamage / 2) : incomingDamage;
    this.playerHp = Math.max(0, this.playerHp - damageTaken);
    const defenseMessage = this.guarding ? `ตั้งรับไว้ จึงรับความเสียหายเพียง ${damageTaken}` : `ภูตสวนกลับ สร้างความเสียหาย ${damageTaken}`;
    this.guarding = false;

    if (this.playerHp === 0) {
      this.outcome = "defeat";
      this.message = `${actionMessage} — ${defenseMessage} หน่วย คุณหมดแรงลง`;
    } else {
      this.message = `${actionMessage} · ${defenseMessage} หน่วย`;
    }

    return this.snapshot();
  }

  snapshot(message = this.message) {
    return {
      playerHp: this.playerHp,
      maxHp: this.maxHp,
      potions: this.potions,
      enemyHp: this.enemyHp,
      enemyMaxHp: this.enemyMaxHp,
      outcome: this.outcome,
      message,
    };
  }
}

function clamp(value, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return min;
  return Math.min(max, Math.max(min, Math.floor(number)));
}
