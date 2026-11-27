/**
 * Level 1 encounter waves and interactive prop placements
 * mapped directly to the extracted Sprite 1745 world coordinates.
 */

export const KID_NAMES = [
  'TIMMY', 'BILLY', 'JIMMY', 'KYLE', 'BOBBY', 'CHAD', 'RICKY', 'TOMMY',
  'KEVIN', 'STEVIE', 'DANNY', 'MIKEY', 'ALEX', 'ZACH', 'TYLER', 'JOSH',
  'MATTY', 'SAMMY', 'JOEY', 'CODY', 'BRAD', 'DYLAN', 'ETHAN', 'NOAH',
];

export const KID_TINTS = [
  null,
  [1.0, 0.85, 0.85, 1, 25, -10, -10, 0],
  [0.85, 1.0, 0.85, 1, -10, 20, -10, 0],
  [0.85, 0.9, 1.0, 1, -10, 0, 25, 0],
  [1.0, 0.95, 0.78, 1, 20, 10, -20, 0],
  [0.95, 0.82, 1.0, 1, 15, -15, 25, 0],
];

/**
 * Waves unlock the camera lockX progressively from left to right.
 * triggerX: player.x threshold to start wave
 * lockMinX / lockMaxX: camera world-left bounds while wave is active
 */
export const LEVEL_WAVES = [
  {
    id: 1,
    name: '游乐场沙坑',
    triggerX: -520,
    lockX: -360,
    spawns: [
      { type: 'sandbox', x: -245, y: 305, name: 'TIMMY' },
      { type: 'normal', x: 140, y: 260, name: 'BILLY' },
      { type: 'normal', x: 220, y: 340, name: 'JIMMY' },
    ],
  },
  {
    id: 2,
    name: '游乐场围墙',
    triggerX: 350,
    lockX: 460,
    spawns: [
      { type: 'normal', x: 980, y: 245, name: 'KYLE' },
      { type: 'normal', x: 1060, y: 330, name: 'BOBBY' },
      { type: 'normal', x: 1120, y: 290, name: 'RICKY' },
      { type: 'helmet', x: 1180, y: 270, name: 'CHAD' },
    ],
  },
  {
    id: 3,
    name: '公园秋千区',
    triggerX: 1200,
    lockX: 1250,
    spawns: [
      { type: 'normal', x: 1760, y: 255, name: 'TOMMY' },
      { type: 'normal', x: 1820, y: 345, name: 'KEVIN' },
      { type: 'ninja', x: 1920, y: 280, name: 'SHADOW' },
      { type: 'normal', x: 1120, y: 310, name: 'STEVIE' },
    ],
  },
  {
    id: 4,
    name: '足球场混战',
    triggerX: 2050,
    lockX: 2020,
    spawns: [
      { type: 'soccer', x: 2450, y: 250, name: 'BECKHAM' },
      { type: 'soccer', x: 2580, y: 335, name: 'RONALDO' },
      { type: 'soccer', x: 2640, y: 285, name: 'MESSI' },
      { type: 'normal', x: 2720, y: 315, name: 'DANNY' },
    ],
  },
  {
    id: 5,
    name: '公路货车与沙滩车',
    triggerX: 3200,
    lockX: 3250,
    spawns: [
      { type: 'normal', x: 3650, y: 250, name: 'MIKEY' },
      { type: 'normal', x: 3730, y: 320, name: 'ALEX' },
      { type: 'atv', x: 4050, y: 295, name: 'TURBO KID' },
      { type: 'helmet', x: 3920, y: 350, name: 'TANK' },
    ],
  },
  {
    id: 6,
    name: '篮球场 · 太阳薯片大佬',
    triggerX: 5200,
    lockX: 5150,
    isMiniBoss: true,
    spawns: [
      { type: 'sunchips', x: 5760, y: 295, name: 'SUNCHIPS' },
      { type: 'normal', x: 5860, y: 240, name: 'ZACH' },
      { type: 'normal', x: 5890, y: 350, name: 'TYLER' },
    ],
  },
  {
    id: 7,
    name: '药店街区 · 忍者埋伏',
    triggerX: 6500,
    lockX: 6450,
    spawns: [
      { type: 'ninja', x: 7050, y: 250, name: 'NINJA A' },
      { type: 'ninja', x: 7140, y: 340, name: 'NINJA B' },
      { type: 'helmet', x: 7200, y: 290, name: 'BRUISER' },
      { type: 'normal', x: 6340, y: 310, name: 'JOSH' },
    ],
  },
  {
    id: 8,
    name: '煤气罐街区 · 暴走小队',
    triggerX: 8800,
    lockX: 8750,
    spawns: [
      { type: 'atv', x: 9550, y: 280, name: 'SPEEDY' },
      { type: 'helmet', x: 9380, y: 245, name: 'BULLDOZER' },
      { type: 'ninja', x: 9440, y: 345, name: 'VIPER' },
      { type: 'ninja', x: 8620, y: 300, name: 'BLADE' },
    ],
  },
  {
    id: 9,
    name: '最终决战 · 街区大王',
    triggerX: 11450,
    lockX: 11420,
    isBoss: true,
    spawns: [
      { type: 'boss1', x: 12020, y: 295, name: 'FINAL BOSS' },
      { type: 'ninja', x: 12120, y: 240, name: 'GUARD 1' },
      { type: 'helmet', x: 12150, y: 350, name: 'GUARD 2' },
    ],
  },
];

/**
 * Interactive props placed at their authentic Sprite 1745 world locations.
 */
export const INITIAL_PROPS = [
  { type: 'trash', x: 250, y: 265 },
  { type: 'horse', x: 676.4, y: 368.4 },
  { type: 'trash', x: 915, y: 360 },
  { type: 'soccerball', x: 2305, y: 295 },
  { type: 'mower', x: 4360, y: 230 },
  { type: 'bball', x: 5520, y: 290 },
  { type: 'trash', x: 6275, y: 235 },
  { type: 'propane', x: 9225, y: 250 },
  { type: 'medkit', x: 11310, y: 345 },
  { type: 'propane', x: 12070, y: 255 },
  { type: 'propane', x: 12160, y: 325 },
];
