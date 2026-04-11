// ============ 游戏配置常量 ============

// 游戏状态
const CONFIG = {
    currentLevel: 1,
    unlockedLevels: 1,
    gameStarted: false,
    score: 0,
    combo: 0,
    maxCombo: 0,
    hasReachedFinish: false
};

// 关卡配置
const LEVELS = [
    {
        id: 1,
        name: '霓虹漂移',
        subtitle: '入门关卡',
        instructions: '<p>使用 ← → 或 A D 左右移动</p><p>踩到相同颜色的轨道继续前进</p><p>到达终点获得胜利!</p>',
        background: 0x1a1a2e,
        trackColors: [0xff3366, 0x33ff99, 0x3399ff, 0xffcc33, 0xff33cc, 0x33ffff, 0xff6633, 0x9933ff],
        ballStartColor: 0xff3366,
        gateColor: 0x33ff99,
        progressBarColor: 'linear-gradient(90deg, #ff3366, #33ff99)',
        bounceSpeed: 0.1,
        bounceVelocity: 0.18,
        finishIndex: -60,
        jumpFreq: [280, 420],
        jumpFilterFreq: 2000,
        colorChangeNotes: [659, 784, 988, 1319],
    },
    {
        id: 2,
        name: '深海潜行',
        subtitle: '冰凉深邃',
        instructions: '<p>使用 ← → 或 A D 左右移动</p><p>保持冷静,穿越深海!</p><p>到达终点获得胜利!</p>',
        background: 0x0a1628,
        trackColors: [0x0033cc, 0x00ffff, 0x6633ff, 0x00ff88, 0xff00ff, 0xff6600, 0x00ccff, 0xffff00],
        ballStartColor: 0x00ffff,
        gateColor: 0x00ff88,
        progressBarColor: 'linear-gradient(90deg, #0066cc, #00ffcc)',
        bounceSpeed: 0.1,
        bounceVelocity: 0.18,
        finishIndex: -70,
        jumpFreq: [320, 480],
        jumpFilterFreq: 2400,
        colorChangeNotes: [528, 660, 792, 1056],
    },
    {
        id: 3,
        name: '烈焰风暴',
        subtitle: '炽热激情',
        instructions: '<p>使用 ← → 或 A D 左右移动</p><p>穿越烈焰,不要停下!</p><p>到达终点获得胜利!</p>',
        background: 0x1a0a0a,
        trackColors: [0xff3300, 0xff6600, 0xff9900, 0xffcc00, 0xff0033, 0xff3300, 0xcc3300, 0xff6600],
        ballStartColor: 0xff6600,
        gateColor: 0xffcc00,
        progressBarColor: 'linear-gradient(90deg, #ff3300, #ffcc00)',
        bounceSpeed: 0.1,
        bounceVelocity: 0.18,
        finishIndex: -75,
        jumpFreq: [350, 525],
        jumpFilterFreq: 2800,
        colorChangeNotes: [659, 784, 988, 1319],
    },
    {
        id: 4,
        name: '星空漫游',
        subtitle: '梦幻深邃',
        instructions: '<p>使用 ← → 或 A D 左右移动</p><p>漫游星空,探索宇宙!</p><p>到达终点获得胜利!</p>',
        background: 0x0a0a1a,
        trackColors: [0x9933ff, 0xff00ff, 0x6600ff, 0xff3399, 0x3399ff, 0x9933ff, 0xff00cc, 0x6600cc],
        ballStartColor: 0xff00ff,
        gateColor: 0xff99ff,
        progressBarColor: 'linear-gradient(90deg, #9933ff, #ff00ff)',
        bounceSpeed: 0.1,
        bounceVelocity: 0.18,
        finishIndex: -80,
        jumpFreq: [300, 450],
        jumpFilterFreq: 2200,
        colorChangeNotes: [587, 740, 880, 1175],
    },
    {
        id: 5,
        name: '极光幻境',
        subtitle: '神秘空灵',
        instructions: '<p>使用 ← → 或 A D 左右移动</p><p>穿越极光,抵达彼岸!</p><p>到达终点获得胜利!</p>',
        background: 0x0a1a1a,
        trackColors: [0x00ff99, 0x00ffcc, 0x00ff66, 0x33ffcc, 0x00cc99, 0x66ffcc, 0x00ff99, 0x33ff99],
        ballStartColor: 0x00ffcc,
        gateColor: 0x99ffcc,
        progressBarColor: 'linear-gradient(90deg, #00ff99, #00ffcc)',
        bounceSpeed: 0.1,
        bounceVelocity: 0.18,
        finishIndex: -85,
        jumpFreq: [260, 390],
        jumpFilterFreq: 1800,
        colorChangeNotes: [495, 587, 740, 880],
    }
];

// 轨道参数
const TRACK = {
    markLength: 3,
    gap: 3,
    get step() { return this.markLength + this.gap; },
    renderDistance: 30
};

// 物理参数
const PHYSICS = {
    gravity: 0.006,
    trackY: 0.05,
    trackHeight: 0.1,
    defaultBounceVelocity: 0.18,
    defaultMoveSpeed: -0.1
};

// Z轴位置（左右移动）
const Z_POSITIONS = [-1.6, 0, 1.6];

// 音频参数
const AUDIO = {
    musicVolume: 0.3,
    beatThreshold: 1.4,
    minBeatInterval: 180,
    minEnergy: 80
};

// 连击系统
const COMBO = {
    levels: [
        { min: 30, text: 'PERFECT!', color: '#ffff00', multiplier: 3 },
        { min: 20, text: 'EXCELLENT!', color: '#ff00ff', multiplier: 2.5 },
        { min: 15, text: 'GREAT!', color: '#00ffff', multiplier: 2 },
        { min: 10, text: 'NICE!', color: '#00ff00', multiplier: 1.5 },
        { min: 5, text: 'GOOD!', color: '#ffaa00', multiplier: 1.2 }
    ]
};
