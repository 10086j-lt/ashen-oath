/**
 * English content catalogue, keyed by stable game IDs.
 *
 * Engine data files stay untouched: IDs, numbers, effects and Chinese source
 * text remain authoritative. Tests in i18n.test.ts verify that every live card,
 * relic, potion, inscription, enemy move, encounter, event option, class and
 * ascension entry has an English entry here.
 */
export interface CardTranslation {
  name: string;
  base: string;
  upgraded: string;
}

export const CARD_EN: Record<string, CardTranslation> = {
  // Knight
  strike: { name: "Strike", base: "Deal 6 damage.", upgraded: "Deal 9 damage." },
  defend: { name: "Defend", base: "Gain 5 Block.", upgraded: "Gain 8 Block." },
  "shield-bash": {
    name: "Shield Bash",
    base: "Deal 5 damage. Gain 3 Block. If you have Oath, gain 3 more Block.",
    upgraded: "Deal 7 damage. Gain 5 Block. If you have Oath, gain 3 more Block.",
  },
  cleave: { name: "Cleave", base: "Deal 5 damage to all enemies.", upgraded: "Deal 8 damage to all enemies." },
  "iron-wall": { name: "Iron Wall", base: "Gain 8 Block.", upgraded: "Gain 11 Block." },
  "battle-cry": { name: "Battle Cry", base: "Draw 1 card.", upgraded: "Draw 2 cards." },
  "armor-break": {
    name: "Armor Break",
    base: "Deal 10 damage. Apply 2 Vulnerable.",
    upgraded: "Deal 14 damage. Apply 3 Vulnerable.",
  },
  "double-slash": { name: "Double Slash", base: "Deal 4 damage 2 times.", upgraded: "Deal 4 damage 3 times." },
  "shield-wall": { name: "Shield Wall", base: "Gain 12 Block.", upgraded: "Gain 16 Block." },
  "quick-defense": {
    name: "Quick Defense",
    base: "Gain 3 Block. Draw 1 card. Exhaust.",
    upgraded: "Gain 5 Block. Draw 1 card. Exhaust.",
  },
  "heavy-blow": { name: "Heavy Blow", base: "Deal 14 damage.", upgraded: "Deal 19 damage." },
  "war-cry": {
    name: "War Cry",
    base: "Apply 2 Weak to all enemies.",
    upgraded: "Apply 3 Weak to all enemies.",
  },
  brace: {
    name: "Brace",
    base: "Gain 2 Strength until end of turn.",
    upgraded: "Gain 3 Strength until end of turn.",
  },
  "thorn-armor": { name: "Thorn Armor", base: "Gain 3 Thorns.", upgraded: "Gain 5 Thorns." },
  "battle-will": {
    name: "Battle Will",
    base: "Whenever you play an Attack, gain 1 Block.",
    upgraded: "Whenever you play an Attack, gain 2 Block.",
  },
  "blood-rage": { name: "Blood Rage", base: "Lose 3 HP. Gain 2 Strength.", upgraded: "Lose 3 HP. Gain 3 Strength." },
  "iron-charge": {
    name: "Iron Charge",
    base: "Deal 8 damage. Gain 5 Block.",
    upgraded: "Deal 12 damage. Gain 8 Block.",
  },
  toughness: {
    name: "Toughness",
    base: "At the start of your turn, gain 2 Block.",
    upgraded: "At the start of your turn, gain 3 Block.",
  },
  vengeance: {
    name: "Vengeance",
    base: "Retain. Deal damage equal to the HP you lost during the last enemy turn (max 20).",
    upgraded: "Retain. Deal damage equal to the HP you lost during the last enemy turn (max 30).",
  },
  execute: {
    name: "Execute",
    base: "Deal 20 damage. If the target is below 30% HP, deal 2× damage.",
    upgraded: "Deal 26 damage. If the target is below 30% HP, deal 2× damage.",
  },
  "holy-light": { name: "Holy Light", base: "Heal 5 HP. Exhaust.", upgraded: "Heal 8 HP. Exhaust." },
  indomitable: {
    name: "Indomitable",
    base: "The first time your HP would fall to 0 this combat, heal 10 HP.",
    upgraded: "The first time your HP would fall to 0 this combat, heal 15 HP.",
  },
  "oath-slash": {
    name: "Oath Slash",
    base: "Deal 7 damage. If you have Oath, spend 1 Oath to deal 6 additional damage.",
    upgraded: "Deal 10 damage. If you have Oath, spend 1 Oath to deal 8 additional damage.",
  },
  unstoppable: {
    name: "Unstoppable",
    base: "Gain 3 Strength. At the start of each turn, lose 1 Strength (Strength cannot fall below 0).",
    upgraded: "Gain 4 Strength. At the start of each turn, lose 1 Strength (Strength cannot fall below 0).",
  },
  "oath-shield": {
    name: "Oath Shield",
    base: "Your Block gain is increased by 1 for each Oath you have.",
    upgraded: "Your Block gain is increased by 1 for each Oath you have.",
  },
  "oath-breaker": {
    name: "Oathbreaker's Gambit",
    base: "Discard your hand. For each card discarded, gain 1 Energy and draw 1 card.",
    upgraded: "Discard your hand. For each card discarded, gain 1 Energy and draw 1 card.",
  },
  "ashen-judgment": {
    name: "Ashen Judgment",
    base: "Deal 12 damage to all enemies, plus 4 for each Oath.",
    upgraded: "Deal 12 damage to all enemies, plus 6 for each Oath.",
  },
  "holy-water": { name: "Holy Water", base: "Heal 3 HP. Exhaust.", upgraded: "Heal 5 HP. Exhaust." },
  torch: { name: "Torch", base: "Deal 3 damage to all enemies. Exhaust.", upgraded: "Deal 5 damage to all enemies. Exhaust." },
  "throwing-dagger": { name: "Throwing Dagger", base: "Deal 4 damage.", upgraded: "Deal 6 damage." },
  "iron-shard": { name: "Iron Shard", base: "Gain 4 Block.", upgraded: "Gain 6 Block." },

  // Witch
  "arcane-arrow": {
    name: "Arcane Arrow",
    base: "Deal 6 damage. If you have Arcane, spend 1 Arcane to deal 3 additional damage.",
    upgraded: "Deal 9 damage. If you have Arcane, spend 1 Arcane to deal 4 additional damage.",
  },
  "frost-shield": { name: "Frost Shield", base: "Gain 5 Block.", upgraded: "Gain 8 Block." },
  channel: { name: "Channel", base: "Gain 1 Arcane. Draw 1 card.", upgraded: "Gain 1 Arcane. Draw 2 cards." },
  "fire-arrow": {
    name: "Fire Arrow",
    base: "Deal 7 damage. If you have Arcane, spend 1 Arcane to deal 5 additional damage.",
    upgraded: "Deal 10 damage. If you have Arcane, spend 1 Arcane to deal 6 additional damage.",
  },
  "frost-ring": {
    name: "Frost Ring",
    base: "Gain 5 Block. If you have Arcane, spend 1 Arcane to deal 4 damage to all enemies.",
    upgraded: "Gain 7 Block. If you have Arcane, spend 1 Arcane to deal 6 damage to all enemies.",
  },
  "arcane-ray": {
    name: "Arcane Ray",
    base: "Deal 6 damage. If you have at least 3 Arcane, deal 4 additional damage.",
    upgraded: "Deal 9 damage. If you have at least 3 Arcane, deal 5 additional damage.",
  },
  "arcane-pulse": {
    name: "Arcane Pulse",
    base: "Deal 3 damage. If you have at least 2 Arcane, deal 2 additional damage.",
    upgraded: "Deal 4 damage. If you have at least 2 Arcane, deal 3 additional damage.",
  },
  "ice-arrow": { name: "Ice Arrow", base: "Deal 7 damage. Apply 2 Weak.", upgraded: "Deal 10 damage. Apply 2 Weak." },
  starfire: {
    name: "Starfire",
    base: "Deal 4 damage to all enemies. Apply 2 Burn.",
    upgraded: "Deal 6 damage to all enemies. Apply 3 Burn.",
  },
  "frost-nova": {
    name: "Frost Nova",
    base: "Deal 8 damage to all enemies. Apply 2 Weak.",
    upgraded: "Deal 11 damage to all enemies. Apply 2 Weak.",
  },
  "mana-siphon": {
    name: "Mana Siphon",
    base: "Draw 2 cards. If you have Arcane, spend 1 Arcane to gain 1 Energy.",
    upgraded: "Draw 3 cards. If you have Arcane, spend 1 Arcane to gain 1 Energy.",
  },
  "protective-ward": {
    name: "Protective Ward",
    base: "Gain 6 Block. If you have at least 3 Arcane, gain 4 additional Block.",
    upgraded: "Gain 8 Block. If you have at least 3 Arcane, gain 6 additional Block.",
  },
  fireball: {
    name: "Fireball",
    base: "Deal 12 damage. Apply 2 Burn.",
    upgraded: "Deal 16 damage. Apply 3 Burn.",
  },
  "elemental-affinity": {
    name: "Elemental Affinity",
    base: "The first time you gain Arcane each turn, draw 1 card.",
    upgraded: "The first time you gain Arcane each turn, draw 2 cards.",
  },
  "arcane-focus": {
    name: "Arcane Focus",
    base: "At the start of your turn, if you have at least 2 Arcane, draw 1 card.",
    upgraded: "At the start of your turn, if you have at least 1 Arcane, draw 1 card.",
  },
  pyroblast: {
    name: "Pyroblast",
    base: "Deal 10 damage. If you have Arcane, spend 1 Arcane to deal 8 additional damage.",
    upgraded: "Deal 13 damage. If you have Arcane, spend 1 Arcane to deal 10 additional damage.",
  },
  "frost-armor": {
    name: "Frost Armor",
    base: "Gain 8 Block. If you have Arcane, spend 1 Arcane to apply 2 Weak to all enemies.",
    upgraded: "Gain 11 Block. If you have Arcane, spend 1 Arcane to apply 2 Weak to all enemies.",
  },
  "arcane-overload": {
    name: "Arcane Overload",
    base: "Gain 2 Arcane. Draw 1 card.",
    upgraded: "Gain 2 Arcane. Draw 2 cards.",
  },
  frostfire: {
    name: "Frostfire",
    base: "Deal 5 damage to 1 enemy. If you have Arcane, spend 1 Arcane to deal 5 damage to all enemies.",
    upgraded: "Deal 7 damage to 1 enemy. If you have Arcane, spend 1 Arcane to deal 7 damage to all enemies.",
  },
  "arcane-shield": {
    name: "Arcane Shield",
    base: "Whenever you spend 1 Arcane, gain 3 Block.",
    upgraded: "Whenever you spend 1 Arcane, gain 4 Block.",
  },
  kindle: {
    name: "Kindle",
    base: "Spend 1 Arcane. Draw 2 cards. Exhaust.",
    upgraded: "Spend 1 Arcane. Draw 3 cards. Exhaust.",
  },
  "chaos-spark": {
    name: "Chaos Spark",
    base: "Deal 4 damage 2 times. If you have Arcane, spend 1 Arcane to deal 5 additional damage.",
    upgraded: "Deal 5 damage 2 times. If you have Arcane, spend 1 Arcane to deal 5 additional damage.",
  },
  frostbite: {
    name: "Frostbite",
    base: "Deal 8 damage. If you have Arcane, spend 1 Arcane to apply 3 Burn.",
    upgraded: "Deal 11 damage. If you have Arcane, spend 1 Arcane to apply 3 Burn.",
  },
  "arcane-storm": {
    name: "Arcane Storm",
    base: "Spend all Arcane (at least 1). Deal 6 + 4 per Arcane spent damage to all enemies.",
    upgraded: "Spend all Arcane (at least 1). Deal 8 + 5 per Arcane spent damage to all enemies.",
  },
  "eternal-frost-prison": {
    name: "Eternal Frost Prison",
    base: "The first time you spend Arcane each turn, deal 6 damage to all enemies and apply 2 Weak.",
    upgraded: "The first time you spend Arcane each turn, deal 9 damage to all enemies and apply 2 Weak.",
  },
  "elemental-incarnation": {
    name: "Elemental Incarnation",
    base: "Gain 2 Arcane. Increase your Arcane cap by 2 (max 7; additional plays do not stack).",
    upgraded: "Gain 2 Arcane. Increase your Arcane cap by 2 (max 7; additional plays do not stack).",
  },
  "primordial-flame": {
    name: "Primordial Flame",
    base: "Spend all Arcane (at least 1). Deal 14 + 6 per Arcane spent damage to 1 enemy.",
    upgraded: "Spend all Arcane (at least 1). Deal 18 + 6 per Arcane spent damage to 1 enemy.",
  },

  // Ranger
  dagger: { name: "Dagger", base: "Deal 6 damage.", upgraded: "Deal 9 damage." },
  dodge: { name: "Dodge", base: "Gain 5 Block.", upgraded: "Gain 8 Block." },
  envenom: { name: "Envenom", base: "Apply 4 Poison.", upgraded: "Apply 6 Poison." },
  finisher: {
    name: "Finisher",
    base: "Deal 6 damage. If you have Combo Points, spend 1 to deal 4 additional damage.",
    upgraded: "Deal 9 damage. If you have Combo Points, spend 1 to deal 5 additional damage.",
  },
  "poison-sting": {
    name: "Poison Sting",
    base: "Deal 7 damage. Apply 1 Poison.",
    upgraded: "Deal 10 damage. Apply 2 Poison.",
  },
  "triple-shot": { name: "Triple Shot", base: "Deal 3 damage 3 times.", upgraded: "Deal 4 damage 3 times." },
  "wind-step": { name: "Wind Step", base: "Gain 5 Block. Draw 1 card.", upgraded: "Gain 8 Block. Draw 1 card." },
  "cut-throat": {
    name: "Cut Throat",
    base: "Deal 7 damage. If you have already played an Attack this turn (other than this card), deal 3 additional damage.",
    upgraded: "Deal 10 damage. If you have already played an Attack this turn (other than this card), deal 4 additional damage.",
  },
  "arrow-rain": {
    name: "Arrow Rain",
    base: "Deal 3 damage to all enemies 2 times.",
    upgraded: "Deal 3 damage to all enemies 3 times.",
  },
  "poison-blade": {
    name: "Poison Blade",
    base: "Deal 5 damage. Apply 2 Poison.",
    upgraded: "Deal 8 damage. Apply 3 Poison.",
  },
  "paralyzing-dart": {
    name: "Paralyzing Dart",
    base: "Deal 3 damage. Apply 2 Weak. Exhaust.",
    upgraded: "Deal 5 damage. Apply 2 Weak. Exhaust.",
  },
  "dodge-roll": { name: "Dodge Roll", base: "Gain 8 Block.", upgraded: "Gain 11 Block." },
  "armor-piercer": {
    name: "Armor Piercer",
    base: "Deal 6 damage. Apply 2 Vulnerable.",
    upgraded: "Deal 9 damage. Apply 2 Vulnerable.",
  },
  "smoke-screen": {
    name: "Smoke Screen",
    base: "Apply 2 Weak to all enemies. Draw 1 card.",
    upgraded: "Apply 3 Weak to all enemies. Draw 1 card.",
  },
  "serpent-kiss": {
    name: "Serpent's Kiss",
    base: "Apply 2 Poison. Draw 1 card.",
    upgraded: "Apply 3 Poison. Draw 1 card.",
  },
  whetstone: {
    name: "Whetstone",
    base: "Draw 1 card. Your next Attack this turn deals 3 additional damage.",
    upgraded: "Draw 1 card. Your next Attack this turn deals 5 additional damage.",
  },
  "hunter-instinct": {
    name: "Hunter's Instinct",
    base: "Whenever you gain 1 Combo Point, draw 1 card.",
    upgraded: "Whenever you gain 1 Combo Point, draw 1 card.",
  },
  "deadly-strike": {
    name: "Deadly Strike",
    base: "Deal 15 damage. Spend 1 Combo Point to gain 1 Energy and draw 1 card.",
    upgraded: "Deal 20 damage. Spend 1 Combo Point to gain 1 Energy and draw 1 card.",
  },
  "poison-mist": {
    name: "Poison Mist",
    base: "Apply 3 Poison to all enemies.",
    upgraded: "Apply 5 Poison to all enemies.",
  },
  shadowstrike: {
    name: "Shadowstrike",
    base: "Deal 9 damage. Spend all Combo Points to deal 8 additional damage per point spent.",
    upgraded: "Deal 12 damage. Spend all Combo Points to deal 10 additional damage per point spent.",
  },
  "quick-blade": { name: "Quick Blade", base: "Deal 3 damage.", upgraded: "Deal 5 damage." },
  "poison-vial": {
    name: "Poison Vial",
    base: "Apply 3 Poison. If the target is already Poisoned, apply 2 more Poison.",
    upgraded: "Apply 4 Poison. If the target is already Poisoned, apply 3 more Poison.",
  },
  tracker: {
    name: "Tracker",
    base: "Whenever you spend 1 Combo Point, draw 1 card and gain 2 Block.",
    upgraded: "Whenever you spend 1 Combo Point, draw 1 card and gain 3 Block.",
  },
  dash: {
    name: "Dash",
    base: "Gain 1 Energy. Exhaust.",
    upgraded: "Gain 1 Energy. Draw 1 card. Exhaust.",
  },
  "poison-burst": {
    name: "Poison Burst",
    base: "2× the Poison on 1 enemy. Exhaust.",
    upgraded: "3× the Poison on 1 enemy. Exhaust.",
  },
  "corrupt-blood": {
    name: "Corrupt Blood",
    base: "Enemy Poison triggers 1 additional time at the end of its turn.",
    upgraded: "Enemy Poison triggers 1 additional time at the end of its turn.",
  },
  "shadow-dance": {
    name: "Shadow Dance",
    base: "Deal 5 damage to all enemies. Spend all Combo Points to deal 1 additional hit per point spent.",
    upgraded: "Deal 7 damage to all enemies. Spend all Combo Points to deal 1 additional hit per point spent.",
  },
  "thousand-shadows": {
    name: "Thousand Shadows",
    base: "Increase your Combo Point cap by 2 (max 5; additional plays do not stack). At the start of each turn, gain 1 Combo Point.",
    upgraded: "Increase your Combo Point cap by 2 (max 5; additional plays do not stack). At the start of each turn, gain 1 Combo Point.",
  },

  // Curses
  greed: {
    name: "Greed",
    base: "Unplayable. If this is in your hand at the end of your turn, lose 2 Gold.",
    upgraded: "Unplayable. If this is in your hand at the end of your turn, lose 2 Gold.",
  },
  burden: {
    name: "Burden",
    base: "Unplayable. If this is in your hand at the end of your turn, gain 2 Weak.",
    upgraded: "Unplayable. If this is in your hand at the end of your turn, gain 2 Weak.",
  },
  remorse: {
    name: "Remorse",
    base: "Unplayable. If this is in your hand at the end of your turn, lose 1 HP.",
    upgraded: "Unplayable. If this is in your hand at the end of your turn, lose 1 HP.",
  },
  sluggish: {
    name: "Sluggish",
    base: "Unplayable. If this is in your hand at the end of your turn, draw 1 fewer card next turn.",
    upgraded: "Unplayable. If this is in your hand at the end of your turn, draw 1 fewer card next turn.",
  },
};

export interface NameDescriptionTranslation {
  name: string;
  description: string;
}

export const RELIC_EN: Record<string, NameDescriptionTranslation> = {
  "tattered-banner": { name: "Tattered Banner", description: "Gain 1 Oath at the start of combat." },
  "iron-amulet": { name: "Iron Oath Amulet", description: "Gain 1 Strength at the start of combat." },
  "ash-pendant": { name: "Ash Pendant", description: "Heal 2 HP at the start of combat." },
  "thorn-brooch": { name: "Thorn Brooch", description: "Gain 2 Thorns at the start of combat." },
  "stamina-bracer": { name: "Stamina Bracer", description: "Gain 3 Block at the start of combat." },
  "wolf-whistle": { name: "Wolfcall Whistle", description: "Draw 1 extra card on the first turn of each combat." },
  "traveler-cloak": { name: "Traveler's Cloak", description: "Gain 1 Dexterity at the start of combat." },
  "cracked-orb": { name: "Cracked Orb", description: "Gain 1 Arcane at the start of combat." },
  "hunter-sigil": {
    name: "Hunter's Sigil",
    description: "The first time you apply Poison each combat, apply 1 additional Poison.",
  },
  "ember-crown": {
    name: "Ember Crown",
    description: "Attacks deal +1 damage per hit for each point of your class resource.",
  },
  "eternal-wick": {
    name: "Eternal Wick",
    description: "Gain 1 additional Energy each turn. Lose 2 HP at the end of your turn.",
  },
  "ashbearer-crown": {
    name: "Crown of the Ashbearer",
    description: "Gain 2 class resource at the start of combat. Gain 5 Max HP when acquired.",
  },
  "worn-coin": { name: "Worn Coin", description: "Gain 5 additional Gold after each combat victory." },
  "prayer-beads": {
    name: "Prayer Beads",
    description: "The first Skill you play each turn grants 2 Block.",
  },
  "sharpening-stone": {
    name: "Whetstone",
    description: "The first hit of the first Attack you play each turn deals +2 damage.",
  },
  "shepherd-bell": {
    name: "Shepherd's Bell",
    description: "Draw 1 additional card each turn. Lose 5 Max HP when acquired.",
  },
  "astral-hourglass": {
    name: "Astral Hourglass",
    description: "Gain 1 additional Energy on the first turn of each combat.",
  },
  "blood-grail": { name: "Blood Grail", description: "Whenever you heal, heal an additional 50%." },
  "potion-belt": { name: "Potion Belt", description: "+1 potion slot (maximum 3)." },
  bellows: { name: "Blacksmith's Bellows", description: "After Forging at a rest site, heal 5 HP." },
  "snake-fang": {
    name: "Snake Fang",
    description: "The first time you apply Poison each combat, apply 1 additional Poison.",
  },
  "night-lantern": {
    name: "Nightwatch Lantern",
    description: "Gain 1 additional Energy on the first turn of each combat.",
  },
  "cleansing-censer": {
    name: "Cleansing Censer",
    description: "The first time you would receive a negative status (Vulnerable, Weak, Poison, or Burn) each combat, negate it.",
  },
  "pocket-watch": {
    name: "Worn Pocket Watch",
    description: "Draw 2 additional cards on the first turn of each combat.",
  },
  "blood-ledger": {
    name: "Blood Ledger",
    description: "Your Attacks deal +1 damage per hit. Lose 5 Max HP when acquired.",
  },
  "awakened-ember": {
    name: "Awakened Ember",
    description: "The first Attack you play each turn grants 2 Block.",
  },
  "greed-chalice": {
    name: "Chalice of Greed",
    description: "Gain 10 additional Gold after each combat victory. Lose 8 Max HP when acquired.",
  },
  "twin-hourglass": {
    name: "Twin Hourglass",
    description: "On the first turn of each combat, gain 1 additional Energy and draw 2 additional cards.",
  },
  "immortal-heart": {
    name: "Immortal Heart",
    description: "The first time your HP would fall to 0 each combat, heal 10 HP.",
  },
  "duelist-gauntlet": {
    name: "Duelist's Gauntlet",
    description: "The first hit of the first Attack you play each turn deals +4 damage.",
  },
};

export const POTION_EN: Record<string, NameDescriptionTranslation> = {
  heal: { name: "Healing Potion", description: "Heal 15 HP. Can be used outside combat." },
  fire: {
    name: "Fire Potion",
    description: "Deal 12 fire damage to 1 enemy (status damage; unaffected by Strength or Vulnerable).",
  },
  iron: { name: "Ironhide Potion", description: "Gain 12 Block." },
  dexterity: { name: "Dexterity Potion", description: "Gain 2 Dexterity for this combat." },
  strength: { name: "Strength Potion", description: "Gain 2 Strength for this combat." },
  energy: { name: "Energy Potion", description: "Gain 2 Energy." },
  insight: { name: "Insight Potion", description: "Draw 3 cards." },
  poison: { name: "Poison Potion", description: "Apply 5 Poison to 1 enemy." },
  ember: {
    name: "Ember Potion",
    description: "Gain 2 of your class resource (Oath / Arcane / Combo Points).",
  },
  cleanse: {
    name: "Cleansing Potion",
    description: "Remove all negative statuses from yourself (Vulnerable, Weak, Poison, Burn).",
  },
};

export const INSCRIPTION_EN: Record<string, NameDescriptionTranslation> = {
  vigil: { name: "Vigil Inscription", description: "Draw 1 additional card on the first turn of each combat." },
  oathbreak: { name: "Oathbreak Inscription", description: "The first Attack you play each combat costs 1 less." },
  bulwark: { name: "Bulwark Inscription", description: "Gain 5 Block at the start of each combat." },
  ascetic: {
    name: "Ascetic Inscription",
    description: "Lose 8 Max HP; healing at rest sites is increased by 40%.",
  },
  ashgreed: {
    name: "Ashgreed Inscription",
    description: "Gain 10 additional Gold after combat victories; shop prices +25%.",
  },
  ember: {
    name: "Ember Inscription",
    description: "Once per run, when your HP would fall to 0, survive at 1 HP and draw 1 card.",
  },
  hunter: { name: "Hunter Inscription", description: "Gain 1 class resource at the start of each combat." },
  resolve: { name: "Resolve Inscription", description: "The first Power you play each combat costs 1 less." },
  bloodpact: { name: "Bloodpact Inscription", description: "Lose 15 Max HP; all Attacks deal +2 damage." },
  focus: {
    name: "Focus Inscription",
    description: "Hand size -1 (to 9); draw 1 additional card each turn.",
  },
  starfire: {
    name: "Starfire Inscription",
    description: "Gain 1 Energy at the start of each combat (first turn).",
  },
  mist: {
    name: "Mist Inscription",
    description: "Enemies deal 2 less damage during the first 2 enemy turns of each combat.",
  },
};

export interface EnemyTranslation {
  name: string;
  moves: string[];
  phase2Moves?: string[];
}

export const ENEMY_EN: Record<string, EnemyTranslation> = {
  imp: { name: "Imp", moves: ["Claw", "Claw", "Gather Power", "Slam"] },
  goblin: { name: "Goblin Scout", moves: ["Sling Stone", "Backstab"] },
  skeleton: { name: "Skeleton Soldier", moves: ["Bone Sword", "Raise Shield"] },
  skeletonArcher: { name: "Skeleton Archer", moves: ["Bone Arrow", "String the Bow"] },
  wolf: { name: "Carrion Wolf", moves: ["Howl", "Bite"] },
  slime: { name: "Bog Slime", moves: ["Ram", "Split"] },
  smallSlime: { name: "Lesser Slime", moves: ["Ram"] },
  gargoyle: { name: "Gargoyle", moves: ["Stone Claw", "Harden", "Stone Claw", "Stone Claw"] },
  bandit: { name: "Bandit", moves: ["Plunder", "Slash", "Slash"] },
  cultist: { name: "Cultist", moves: ["Whisper", "Dark Word", "Dark Word"] },
  trollOverseer: { name: "Troll Overseer", moves: ["Rally", "Lash", "Frenzy", "Lash"] },
  fallenKnight: { name: "Fallen Knight", moves: ["Slash", "Shield Bash", "Slash", "Execute"] },
  gatewarden: {
    name: "Selwyn, the Stone Knight",
    moves: ["Stone Fist", "Forge Shield", "Stomp"],
    phase2Moves: ["Stone Fist", "Forge Shield", "Stomp"],
  },
  "abbey-ghost": { name: "Abbey Ghost", moves: ["Chill Touch", "Wail"] },
  flagellant: { name: "Flagellant", moves: ["Self-Flagellation", "Lash", "Lash"] },
  "crypt-spider": { name: "Crypt Spider", moves: ["Venom Fang", "Weave Web"] },
  "blasphemous-priest": { name: "Blasphemous Priest", moves: ["Shadow Bolt", "Blaspheme", "Shadow Bolt"] },
  "corrupted-choir": { name: "Corrupted Choir", moves: ["Sonic Wave", "Harmony"] },
  "bone-knight": { name: "Bone Knight", moves: ["Bone Spear", "Bone Shield"] },
  drowned: { name: "Drowned", moves: ["Drag Down", "Sink", "Drag Down"] },
  "penitent-nun": { name: "Penitent Nun", moves: ["Penance", "Prayer"] },
  inquisitor: { name: "Inquisitor", moves: ["Condemn", "Burn at the Stake", "Judgment", "Burn at the Stake"] },
  wraith: { name: "Wraith", moves: ["Wail", "Drain", "Shriek"] },
  morga: {
    name: "Abbess Morga",
    moves: ["Silent Prayer", "Whip of Penitence", "Tide"],
    phase2Moves: ["Drowned Hymn", "Whip of Penitence", "Tide"],
  },
  "royal-guard": { name: "Royal Guard", moves: ["Halberd Strike", "Form Ranks"] },
  "ash-mage": { name: "Ash Mage", moves: ["Ash Bolt", "Ember Ward", "Ignite"] },
  "weary-griffin": { name: "Weary Griffin", moves: ["Pounce", "Wing Buffet"] },
  "shadow-assassin": { name: "Shadow Assassin", moves: ["Daggers", "Daggers", "Killing Blow"] },
  "bound-fire-elemental": { name: "Bound Fire Elemental", moves: ["Flame Jet", "Burning Aegis"] },
  "oathless-knight": { name: "Oathless Knight", moves: ["Oathsever Slash", "Ash Shield"] },
  "court-scribe": { name: "Court Scribe", moves: ["Inkblade", "Rewrite"] },
  "ash-hound": { name: "Ash Hound", moves: ["Pounce", "Searing Breath"] },
  oathbreaker: { name: "Oathbreaker", moves: ["Break Oath", "Ash Storm", "Steal Oath"] },
  "dragon-warden": { name: "Dragon Warden", moves: ["Dragon Claw", "Dragon Breath", "Dragon Scales"] },
  usurper: {
    name: "Edric, the Usurper",
    moves: ["Blade of Kings", "Usurp", "Ember Ward"],
    phase2Moves: ["The Long Night Falls", "Blade of Kings", "Usurp"],
  },
  oathshade: {
    name: "Oathshade",
    moves: ["Blade of the First Oath", "Echo of Ash", "Oathfire"],
    phase2Moves: ["Blade of the First Oath", "Echo of Ash", "Oathfire"],
  },
};

export interface EncounterTranslation {
  name: string;
  subtitle: string;
}

export const ENCOUNTER_EN: Record<string, EncounterTranslation> = {
  "debug-dummy": {
    name: "Training Dummy",
    subtitle: "A training encounter for testing and debugging.",
  },
  "trial-1": {
    name: "First Trial · Before the Gate",
    subtitle: "An imp blocks the steps. It has not yet learned to be afraid.",
  },
  "trial-2": {
    name: "Second Trial · The Oathless Corridor",
    subtitle: "A goblin scout and an imp burst out from behind a broken pillar.",
  },
  "trial-3": {
    name: "Third Trial · The Sleeping Guard",
    subtitle: "A skeleton soldier and archer still carry out an order three centuries old.",
  },
  "patrol-imp": {
    name: "Before the Tower Gate",
    subtitle: "An imp roots through the grey snow for something.",
  },
  "patrol-goblin": {
    name: "The Oathless Corridor",
    subtitle: "A goblin scout raises a rusted sling.",
  },
  "patrol-skeleton": {
    name: "The Sleeping Sentinel",
    subtitle: "It still waits for a relief order that will never come.",
  },
  "patrol-archer": {
    name: "Cold Arrows from Above",
    subtitle: "A dry bowstring creaks from an arrow slit.",
  },
  "patrol-goblin-imp": {
    name: "Whispers Behind the Broken Pillar",
    subtitle: "A goblin scout and an imp lunge out together.",
  },
  "patrol-skeleton-archer": {
    name: "The Unlit Watchpost",
    subtitle: "A skeleton soldier shields the archer behind it.",
  },
  "patrol-imp-imp": {
    name: "Twin Imps",
    subtitle: "Two imps squabble over the same scrap of armour.",
  },
  "patrol-skeleton-goblin": {
    name: "The Oathbreakers' Squad",
    subtitle: "A deserter and a skeleton hold the broken battlement side by side.",
  },
  "patrol-wolf": {
    name: "A Low Howl on the Waste",
    subtitle: "A carrion wolf lifts its head from the grey snow, blood still wet on its jaws.",
  },
  "patrol-slime": {
    name: "Breathing in the Mire",
    subtitle: "The bog slime swells slowly, like a mound of mud that breathes.",
  },
  "patrol-gargoyle": {
    name: "The Gargoyle's Eye",
    subtitle: "A dull red spark kindles in the gargoyle's eye slit.",
  },
  "patrol-bandit": {
    name: "Steel in the Roadside",
    subtitle: "“Leave the gold, and keep your life.”",
  },
  "patrol-cultist": {
    name: "Whispers of Ash",
    subtitle: "A cultist mutters beneath a broken wall.",
  },
  "patrol-wolf-goblin": {
    name: "Encircled on the Waste",
    subtitle: "A carrion wolf and a goblin scout close in together.",
  },
  "patrol-cultist-skeleton": {
    name: "Whispers and Bone Blades",
    subtitle: "The cultist keeps chanting from behind a skeleton soldier.",
  },
  "patrol-bandit-archer": {
    name: "Cold Arrows, Cold Steel",
    subtitle: "A bandit and a skeleton archer bar the way.",
  },
  "elite-knight": {
    name: "The Fallen Knight",
    subtitle: "His oath burned out long ago. Only the instinct to swing a sword remains.",
  },
  "elite-overseer": {
    name: "The Troll Overseer",
    subtitle: "“Back to work, imp! Tear the sword-wielder apart first!”",
  },
  "boss-selwyn": {
    name: "Gatekeeper · The Stone Knight",
    subtitle: "“Halt. Answer me: who gave the order?”",
  },
  "monastery-ghost": {
    name: "The Cold, Wet Cloister",
    subtitle: "Moisture runs down the pillars while an incomplete shadow murmurs prayers at the far end.",
  },
  "monastery-spider": {
    name: "The Webspinner",
    subtitle: "Black threads hang from the confessional door. Something at the centre of the web is drawing tight.",
  },
  "monastery-priest": {
    name: "The Priest Who Broke His Vows",
    subtitle: "He has turned his prayers into blasphemy, yet he will not set down his candle.",
  },
  "monastery-nun": {
    name: "The Nun Who Prayed Too Late",
    subtitle: "She kneels among the flooded pews and does not look up until you crack a floor tile.",
  },
  "monastery-ghost-spider": {
    name: "Chill Touch and Cobweb",
    subtitle: "The ghost glides along the wall, but the web beneath your feet catches your ankle first.",
  },
  "monastery-drowned": {
    name: "Hands in the Tide",
    subtitle: "A pale hand reaches from the standing water and catches the hem of your cloak.",
  },
  "monastery-flagellant": {
    name: "The Flagellant's Lash",
    subtitle: "The lash cuts the damp air—and opens his own back.",
  },
  "monastery-bone-knight": {
    name: "The Bone Sentinel",
    subtitle: "A skeletal knight rises from the water, a rotted strip of oath-cloth still caught on its spear.",
  },
  "monastery-choir": {
    name: "A Hymn Out of Tune",
    subtitle: "Three sodden mouths open and close without end. Their song sets the marrow humming in your bones.",
  },
  "monastery-priest-drowned": {
    name: "The Drowned Confession",
    subtitle: "The priest still hears confessions—but those who confess now crawl up from the water.",
  },
  "monastery-bone-nun": {
    name: "Bone and Prayer",
    subtitle: "The nun prays while polishing the shield of the bone knight behind her.",
  },
  "monastery-spider-flagellant": {
    name: "Penance and Venom",
    subtitle: "The web trembles in the rafters, but the flagellant only lashes himself harder.",
  },
  "monastery-ghost-choir": {
    name: "A Choir of Ghosts",
    subtitle: "The ghost's wail tangles with the choir's harmony, like countless cold, wet threads.",
  },
  "monastery-choir-pair": {
    name: "A Hymn in Two Voices",
    subtitle: "Two voices answer one another—one high, one higher still.",
  },
  "monastery-flagellant-nun": {
    name: "The Lash and the Prayer",
    subtitle: "As the nun whispers her prayers, the flagellant's lashes fall harder.",
  },
  "monastery-inquisitor": {
    name: "A Trial in Blood",
    subtitle: "“In the name of the extinguished flame.” The Inquisitor raises his torch above his head.",
  },
  "monastery-wraith": {
    name: "The Grudge That Would Not Fade",
    subtitle: "Once a monk, now little more than hunger and a shriek.",
  },
  "boss-morga": {
    name: "Abbess · Morga",
    subtitle: "“You think the tide is punishment. No. The tide is refuge.”",
  },
  "throne-guard": {
    name: "The Hall of Broken Oaths",
    subtitle: "Royal guards still stand watch over a throne empty for a year, ash dripping from their halberds.",
  },
  "throne-mage": {
    name: "The Caster in the Ashes",
    subtitle: "An ash mage traces an unfinished ring before the burnt royal banners.",
  },
  "throne-assassin": {
    name: "The Reflection in the Rafters",
    subtitle: "Your shadow moves first. The assassin's daggers follow.",
  },
  "throne-griffin": {
    name: "The Weary Watcher",
    subtitle: "A griffin crouches on the collapsed vault, wings heavy with ash.",
  },
  "throne-hound": {
    name: "The Hound in the Ashes",
    subtitle: "A hound slips from behind the throne, a dull red ember glowing in its throat.",
  },
  "throne-guard-mage": {
    name: "Guards and Embers",
    subtitle: "The guard holds the front while the mage slowly raises a hand behind him.",
  },
  "throne-oathless": {
    name: "The Corridor of Severed Oaths",
    subtitle: "The oathless knight's armour is scored with one crossed-out vow after another.",
  },
  "throne-elemental": {
    name: "The Bound Fire",
    subtitle: "A fire elemental strains against the court's chains. The links glow white with heat.",
  },
  "throne-scribe": {
    name: "The One Who Rewrites Names",
    subtitle: "The scribe's nib glistens with ink—and with something darker.",
  },
  "throne-assassin-hound": {
    name: "Shadows and Hounds",
    subtitle: "A shadow skims across the floor, and a hound lunges after it.",
  },
  "throne-guard-assassin": {
    name: "Halberd and Dagger",
    subtitle: "The guard advances from the front while the assassin hides in the throne's shadow.",
  },
  "throne-mage-scribe": {
    name: "Ashes and Rewriting",
    subtitle: "The mage burns names away; the scribe writes them anew.",
  },
  "throne-oathless-elemental": {
    name: "The Oathless Flame",
    subtitle: "The oathless knight drags a chain, and the thing at the other end is burning.",
  },
  "throne-griffin-assassin": {
    name: "A Shadow in the Air",
    subtitle: "The griffin's wings kick up a flurry of ash as the assassin drops from above.",
  },
  "throne-oathbreaker": {
    name: "The Oathbreaker's Judgment",
    subtitle: "“Your vows are broken. Who do you still keep watch for?”",
  },
  "throne-dragon-warden": {
    name: "The Dragonkin's Afterimage",
    subtitle: "Scale after scale catches the throne's firelight on the dragon warden's body.",
  },
  "boss-usurper": {
    name: "The Usurper · Edric",
    subtitle: "“A new oath, you say? Someone still has to pay for a new oath.”",
  },
  "boss-oathshade": {
    name: "The Oathshade",
    subtitle: "The First Oath never left the throne. It only waited for someone willing to speak the true names.",
  },
};

export interface EventOptionTranslation {
  label: string;
  detail: string;
}

export interface EventTranslation {
  title: string;
  kicker: string;
  text: string;
  options: Record<string, EventOptionTranslation>;
}

export const EVENT_EN: Record<string, EventTranslation> = {
  "extinguished-altar": {
    title: "The Cold Altar",
    kicker: "Act I · An Altar by the Road",
    text: "The embers on the altar have long gone cold. Only the hollow remains—and something within it can still be traded for.",
    options: {
      "offer-hp": { label: "Offer 10 HP", detail: "Gain 1 random Uncommon relic" },
      "offer-potion": { label: "Offer 1 potion", detail: "Gain 40 Gold" },
      leave: { label: "Leave", detail: "Do nothing" },
    },
  },
  "broken-sword-grave": {
    title: "The Broken Sword's Grave",
    kicker: "Act I · A Nameless Grave",
    text: "A broken sword stands planted before the stone, its hilt wrapped in faded oath-cloth. It seems to wait for someone willing to keep watch.",
    options: {
      "keep-watch": { label: "Take up the sword and keep watch", detail: "Remove 1 card from your deck" },
      sit: { label: "Sit in silence", detail: "Heal 15% of Max HP" },
      oath: {
        label: "Swear by the embers",
        detail: "Surrender 1 non-Starter relic to gain a True Name Ember (1/3)",
      },
      leave: { label: "Leave", detail: "Do nothing" },
    },
  },
  "bound-merchant": {
    title: "The Bound Merchant",
    kicker: "Act I · Rope and Pack",
    text: "A merchant is tied to a broken pillar with his own cargo ropes. He lowers his voice: “Cut me loose, or take something—either way, I don't lose.”",
    options: {
      "pay-gold": { label: "Pay 50 Gold", detail: "Gain 2 random potions" },
      "take-bag": {
        label: "Take his pack",
        detail: "Gain 1 random Common relic and a Greed curse",
      },
      "take-curio": { label: "Take a trinket", detail: "Gain 1 random Neutral card" },
      leave: { label: "Leave", detail: "Do nothing" },
    },
  },
  "ember-trial": {
    title: "The Ember Trial",
    kicker: "Act I · The Trial by Fire",
    text: "Embers trace an unclosed ring on the stone dais. A voice asks: “Prove yourself worthy to climb on.”",
    options: {
      accept: {
        label: "Accept the trial",
        detail: "Fight an Elite from the current act (win for Elite rewards; lose and the run ends)",
      },
      "pay-blood": {
        label: "Pay 30% of your current HP to leave",
        detail: "Pay the price and return to the map",
      },
      leave: { label: "Leave", detail: "Decline the trial" },
    },
  },
  "tower-gambler": {
    title: "The Tower Gambler",
    kicker: "Act I · Dice in the Shadows",
    text: "He cups two worn dice under his palm and grins. “Twenty down. Forty if you win.”",
    options: {
      bet: {
        label: "Bet 20 Gold",
        detail: "50% chance to win 40 Gold, 50% to lose your stake; up to 2 bets",
      },
      leave: { label: "Leave", detail: "Keep your purse closed" },
    },
  },
  "whispering-mist": {
    title: "Whispers in the Mist",
    kicker: "Act II · Whispers in the Mist",
    text: "Thick fog crawls along the cloister floor. Many voices speak at once within it, and one of them is saying your name.",
    options: {
      listen: { label: "Listen", detail: "Gain 1 random Rare card and 1 Burden curse" },
      "cover-ears": {
        label: "Cover your ears",
        detail: "Lose 20 Gold; if you cannot pay, lose 5 HP instead",
      },
      leave: { label: "Leave", detail: "Hear nothing more" },
    },
  },
  "monastery-cellar": {
    title: "The Abbey Cellar",
    kicker: "Act II · The Cellar",
    text: "A nameless monk's true name is carved into the cellar wall. The damp has not worn it away—each stroke is clearer for it.",
    options: {
      tidy: { label: "Sort the old manuscripts", detail: "Upgrade 1 card" },
      carry: {
        label: "Carry off the book chests",
        detail: "Gain 60 Gold; all enemies gain 2 Strength at the start of the next combat",
      },
      rubbing: {
        label: "Take a rubbing of the inscription",
        detail: "Pay 30 Gold to gain a True Name Ember (2/3)",
      },
      leave: { label: "Leave", detail: "Let the true name stay buried" },
    },
  },
  "broken-icon": {
    title: "The Broken Icon",
    kicker: "Act II · The Icon",
    text: "The tide has worn the icon's face beyond recognition. Only a ring of guttering candlelight remains at its base.",
    options: {
      mend: { label: "Restore it", detail: "Gain 5 Max HP (does not heal)" },
      candle: { label: "Take the candlestick", detail: "Gain 1 Holy Light card" },
      clean: { label: "Clear the pedestal", detail: "Remove 1 card from your deck" },
      leave: { label: "Leave", detail: "Do nothing" },
    },
  },
  "nameless-requiem": {
    title: "The Nameless Requiem",
    kicker: "Act II · The Nameless Requiem",
    text: "No one sang for the dead, so the wind learned the melody on its own. It circles your deck as though searching for names that need to be let go.",
    options: {
      sing: {
        label: "Join the singing",
        detail: "Remove all Curses from your deck; lose 5 HP for each Curse removed",
      },
      listen: { label: "Listen to the end", detail: "Gain 1 random Rare card" },
      leave: { label: "Leave", detail: "Let the wind finish the song alone" },
    },
  },
  "court-mirror-hall": {
    title: "The Mirror Hall Before the Throne",
    kicker: "Act III · The Mirror Hall",
    text: "The mirrors along the corridor do not show your face. They show only what you have lost on the way. In the last mirror stands a whole version of you.",
    options: {
      gaze: {
        label: "Meet your reflection",
        detail: "Copy 1 non-Curse card from your deck (keeping its upgrade) into your deck",
      },
      smash: { label: "Shatter the mirror", detail: "Remove 1 card from your deck" },
      gem: {
        label: "Take the gem from the frame",
        detail: "Gain 1 Remorse curse and 1 random Rare relic",
      },
      leave: { label: "Leave", detail: "Refuse the reflection" },
    },
  },
  "forgotten-spring": {
    title: "The Spring of Forgetfulness",
    kicker: "Act III · The Spring",
    text: "The water in the stone basin casts no reflection. As you lean closer, it speaks in your voice: “Drink, and you will have nothing left to remember.”",
    options: {
      drink: { label: "Drink from the spring", detail: "Heal to full and gain 1 Sluggish curse" },
      reach: { label: "Reach into the water", detail: "Remove 2 cards from your deck; lose 5 Max HP" },
      leave: { label: "Leave", detail: "Neither drink nor reach" },
    },
  },
  "keepers-sarcophagus": {
    title: "The Keeper's Sarcophagus",
    kicker: "Act III · The Sarcophagus",
    text: "There are no bones inside—only an ember long gone cold and many names carved into the stone. The topmost name is waiting to be spoken.",
    options: {
      relic: {
        label: "Take the grave goods",
        detail: "Gain 1 random Boss relic you do not own and 2 Remorse curses (random Rare relic instead if all Boss relics are owned)",
      },
      "only-true-name": {
        label: "Take only the true name",
        detail: "Gain no relic; gain a True Name Ember (3/3)",
      },
      leave: { label: "Leave", detail: "Let the name remain on the stone" },
    },
  },
  "quiet-corridor": {
    title: "The Silent Cloister",
    kicker: "Act I · Nothing Here",
    text: "No merchant waits in the cloister, and no dead walk it. Only ash drifts slowly through the arrow slits.",
    options: {
      leave: { label: "Leave", detail: "Climb on" },
    },
  },
};

export interface ClassTranslation {
  name: string;
  title: string;
  resourceName: string;
  tagline: string;
  description: string;
}

export const CLASS_EN: Record<"knight" | "witch" | "ranger", ClassTranslation> = {
  knight: {
    name: "Knight",
    title: "Cedric",
    resourceName: "Oath",
    tagline: "Defend, counter, and unleash Strength",
    description:
      "End any turn without losing HP to gain Oath. Shield Bash and Oath cards are stronger while you have Oath.",
  },
  witch: {
    name: "Witch",
    title: "Moira",
    resourceName: "Arcane",
    tagline: "Cycle resources · Fire and Frost",
    description:
      "Spend Arcane for bonus effects. Arcane caps at 5 (Elemental Incarnation raises it to 7).",
  },
  ranger: {
    name: "Ranger",
    title: "Rowan",
    resourceName: "Combo Points",
    tagline: "Poison · Combo finishers",
    description:
      "Each Attack you play builds your combo counter; at 3, gain 1 Combo Point. Finishers spend Combo Points.",
  },
};

export interface ActTranslation {
  indexLabel: string;
  mapKicker: string;
  mapTitle: string;
  mapSubtitle: string;
  mapAriaLabel: string;
  restKicker: string;
  shopKicker: string;
  shopTitle: string;
  bossName: string;
  completeKicker: string;
  completeTitle: string;
  completeText: string;
  nextActNotice: string;
}

export const ACT_EN: Record<1 | 2 | 3, ActTranslation> = {
  1: {
    indexLabel: "Act I",
    mapKicker: "Act I · The Road to the Tower",
    mapTitle: "The Forsaken Rampart",
    mapSubtitle:
      "Grey snow settles on the broken battlements. Choose where to set foot next and climb toward the tower gate.",
    mapAriaLabel: "Act I map",
    restKicker: "The Forsaken Rampart · Ember Camp",
    shopKicker: "Act I · Rampart Trading Post",
    shopTitle: "The Ember Exchange",
    bossName: "Selwyn, the Stone Knight",
    completeKicker: "Act I Complete",
    completeTitle: "You Have Slain the Gatekeeper",
    completeText:
      "Act I — The Forsaken Rampart is cleared. The wind beyond the gate grows nearer—but that is a story for the next act.",
    nextActNotice: "After you choose, you will enter Act II — The Drowned Abbey.",
  },
  2: {
    indexLabel: "Act II",
    mapKicker: "Act II · The Drowned Abbey",
    mapTitle: "The Drowned Abbey",
    mapSubtitle:
      "Tidewater laps over the pews, and whispers seep through the confessional doors. Cross the cloister and press deeper into the abbey.",
    mapAriaLabel: "Act II map",
    restKicker: "The Drowned Abbey · Ember Camp",
    shopKicker: "Act II · Abbey Trading Post",
    shopTitle: "The Tideworn Exchange",
    bossName: "Abbess Morga",
    completeKicker: "Act II Complete",
    completeTitle: "You Have Slain the Abbess",
    completeText:
      "Act II — The Drowned Abbey is cleared. Deeper tides echo from the tower's crown—but Act III is not yet open.",
    nextActNotice: "After you choose, you will enter Act III — The Ember Throne.",
  },
  3: {
    indexLabel: "Act III",
    mapKicker: "Act III · The Ember Throne",
    mapTitle: "The Ember Throne",
    mapSubtitle:
      "The fire upon the throne went out long ago, yet the embers still breathe. Pass through the Hall of the Oathless and go to the Usurper.",
    mapAriaLabel: "Act III map",
    restKicker: "The Ember Throne · Ember Camp",
    shopKicker: "Act III · Court Trading Post",
    shopTitle: "The Court Exchange",
    bossName: "Edric, the Usurper",
    completeKicker: "Act III Complete",
    completeTitle: "You Have Slain the Usurper",
    completeText:
      "Act III — The Ember Throne is cleared. The First Flame's heart burns quietly before you.",
    nextActNotice: "After you defeat the Usurper, you will choose your ending.",
  },
};

export const ASCENSION_EN: Record<number, string> = {
  1: "Elites appear more often (node weight 12% → 18%)",
  2: "Normal enemies deal +10% damage",
  3: "Elites have +15% HP",
  4: "Bosses have +10% HP",
  5: "Rest-site healing is halved",
  6: "Starting Gold -25",
  7: "Normal enemies have +10% HP",
  8: "Elites deal +10% damage",
  9: "Bosses deal +10% damage",
  10: "When entering each act (including Act I), add 1 random Curse to your deck",
  11: "Potion drop chance is halved",
  12: "Uncommon and Rare cards appear 20% less often in card rewards",
  13: "Bosses gain 2 Strength the first time their HP falls below 50%",
  14: "Max HP -10%",
  15: "Shop prices +25%",
  16: "Elites appear even more often (node weight 18% → 24%)",
  17: "Draw 1 fewer card on the first turn of each combat",
  18: "Gain 2 Strength at the start of Elite combats",
  19: "Bosses have an additional +5% HP",
  20: "The first time Edric the Usurper's HP falls below 50%, he immediately gains 1 Strength",
};

/** English epithets for the hand-drawn boss portraits in Artwork.tsx. */
export const BOSS_EPITHET_EN: Record<string, string> = {
  gatewarden: "Gatekeeper · The Stone Knight",
  morga: "Abbess · The Drowned Devotee",
  usurper: "The Usurper · Thief of Flame",
  oathshade: "The Oathshade · Foe of True Names",
};
