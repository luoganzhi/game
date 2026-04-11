// 场景
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);

// ============ 游戏状态变量 ============
let currentLevel = 1;
let unlockedLevels = 1;
let gameStarted = false;
let score = 0;
let combo = 0;
let maxCombo = 0;
let hasReachedFinish = false;
let finishIndex = -60;
let finishX = -361.5;
let colors = [0xff3366, 0x33ff99, 0x3399ff, 0xffcc33, 0xff33cc, 0x33ffff, 0xff6633, 0x9933ff];

// ============ 音效系统 ============
let audioContext = null;
let audioEnabled = true;
let backgroundMusic = null;
let musicPlaying = false;
let musicVolume = 0.3; // 背景音乐音量
let musicAnalyser = null;
let musicSource = null;
let audioBuffer = null;
let beatDetector = null;
let lastBeatTime = 0;
let beatInterval = 0;
let onBeatCallbacks = [];

function initAudio() {
    try {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        audioEnabled = true;
        // 自动恢复音频上下文
        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }
        // 创建音频分析器
        musicAnalyser = audioContext.createAnalyser();
        musicAnalyser.fftSize = 256;
        musicAnalyser.smoothingTimeConstant = 0.8;
        // 加载背景音乐
        loadBackgroundMusic();
    } catch (e) {
        console.log('Web Audio API not supported');
        audioEnabled = false;
    }
}

function loadBackgroundMusic() {
    try {
        backgroundMusic = new Audio('the_mountain-synthwave-for-games-147920.mp3');
        backgroundMusic.loop = true; // 循环播放
        backgroundMusic.volume = musicVolume;
        backgroundMusic.addEventListener('canplay', () => {
            console.log('Background music loaded');
        });
        backgroundMusic.addEventListener('error', (e) => {
            console.log('Failed to load background music:', e);
        });
    } catch (e) {
        console.log('Could not create audio element:', e);
    }
}

function playBackgroundMusic() {
    if (!backgroundMusic || musicPlaying) return;
    try {
        // 如果还没有连接分析器，建立连接
        if (!musicSource && audioContext) {
            musicSource = audioContext.createMediaElementSource(backgroundMusic);
            musicSource.connect(musicAnalyser);
            musicAnalyser.connect(audioContext.destination);
        }
        backgroundMusic.currentTime = 8; // 跳过前奏，直接进入高潮部分
        backgroundMusic.play().then(() => {
            musicPlaying = true;
            startBeatDetection();
            console.log('Background music started');
        }).catch(e => {
            console.log('Could not play background music:', e);
        });
    } catch (e) {
        console.log('Play error:', e);
    }
}

function stopBackgroundMusic() {
    if (!backgroundMusic || !musicPlaying) return;
    try {
        stopBeatDetection();
        backgroundMusic.pause();
        backgroundMusic.currentTime = 0;
        musicPlaying = false;
    } catch (e) {
        console.log('Stop error:', e);
    }
}

// 节拍检测
let energyHistory = [];
const ENERGY_HISTORY_SIZE = 30;

function detectBeat() {
    if (!musicAnalyser || !musicPlaying) return false;

    const bufferLength = musicAnalyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    musicAnalyser.getByteFrequencyData(dataArray);

    // 计算整体能量
    let totalEnergy = 0;
    for (let i = 0; i < bufferLength; i++) {
        totalEnergy += dataArray[i];
    }
    totalEnergy /= bufferLength;

    // 更新能量历史
    energyHistory.push(totalEnergy);
    if (energyHistory.length > ENERGY_HISTORY_SIZE) {
        energyHistory.shift();
    }

    // 计算平均能量
    const avgEnergy = energyHistory.reduce((a, b) => a + b, 0) / energyHistory.length;

    const now = performance.now();
    const timeSinceLastBeat = now - lastBeatTime;

    // 检测节拍：能量突然增加到平均值的1.5倍以上
    const beatThreshold = avgEnergy * 1.4;
    if (totalEnergy > beatThreshold && totalEnergy > 80 && timeSinceLastBeat > 180) {
        lastBeatTime = now;
        return true;
    }
    return false;
}

// 注册节拍回调
function onBeat(callback) {
    onBeatCallbacks.push(callback);
}

// 节拍检测循环
let beatCheckId = null;
function startBeatDetection() {
    if (beatCheckId) return;
    // 注册视觉节拍回调
    onBeatCallbacks.push(onBeatVisual);
    function check() {
        if (detectBeat()) {
            onBeatCallbacks.forEach(cb => cb());
        }
        if (musicPlaying) {
            beatCheckId = requestAnimationFrame(check);
        }
    }
    check();
}

function stopBeatDetection() {
    if (beatCheckId) {
        cancelAnimationFrame(beatCheckId);
        beatCheckId = null;
    }
}

// 连击系统
function getComboResult() {
    if (combo >= 30) {
        return { text: 'PERFECT!', color: '#ffff00', multiplier: 3 };
    } else if (combo >= 20) {
        return { text: 'EXCELLENT!', color: '#ff00ff', multiplier: 2.5 };
    } else if (combo >= 15) {
        return { text: 'GREAT!', color: '#00ffff', multiplier: 2 };
    } else if (combo >= 10) {
        return { text: 'NICE!', color: '#00ff00', multiplier: 1.5 };
    } else if (combo >= 5) {
        return { text: 'GOOD!', color: '#ffaa00', multiplier: 1.2 };
    } else {
        return { text: '', color: '#ffffff', multiplier: 1 };
    }
}

function showComboText(text, color) {
    const comboTextEl = document.getElementById('comboText');
    const comboCountEl = document.getElementById('comboCount');
    if (!comboTextEl || !text) return;

    // 显示文字特效
    comboTextEl.innerHTML = text;
    comboTextEl.style.color = color;

    // 移除旧的动画类
    comboTextEl.classList.remove('show');
    void comboTextEl.offsetWidth;
    comboTextEl.classList.add('show');

    // 显示连击数
    if (comboCountEl) {
        comboCountEl.innerHTML = combo + 'x COMBO';
        comboCountEl.classList.remove('show');
        void comboCountEl.offsetWidth;
        comboCountEl.classList.add('show');
    }

    // 粒子炸开效果
    createComboExplosion(color);
}

function createComboExplosion(color) {
    const screenCenter = new THREE.Vector3(0, 2, 0);
    const particleCount = 30;

    for (let i = 0; i < particleCount; i++) {
        const particle = new THREE.Mesh(
            new THREE.SphereGeometry(0.15, 8, 8),
            new THREE.MeshBasicMaterial({
                color: new THREE.Color(color),
                transparent: true,
                opacity: 1,
                blending: THREE.AdditiveBlending
            })
        );

        particle.position.copy(screenCenter);

        // 随机方向炸开
        const angle = Math.random() * Math.PI * 2;
        const elevation = (Math.random() - 0.3) * Math.PI;
        const speed = 0.2 + Math.random() * 0.3;

        particle.userData.velocity = new THREE.Vector3(
            Math.cos(angle) * Math.cos(elevation) * speed,
            Math.sin(elevation) * speed + 0.1,
            Math.sin(angle) * Math.cos(elevation) * speed
        );
        particle.userData.life = 1.0;
        particle.userData.decay = 0.02 + Math.random() * 0.02;

        scene.add(particle);
        particleObjects.push(particle);
    }
}

function resetCombo() {
    combo = 0;
    maxCombo = 0;
}

// 节拍视觉效果
let beatFlash = 0; // 节拍时的光效强度
let beatParticle = false; // 节拍时是否触发粒子

function onBeatVisual() {
    beatFlash = 1.0;
    beatParticle = true;
}

function ensureAudioReady() {
    if (audioContext && audioContext.state === 'suspended') {
        audioContext.resume();
    }
}

function playSound(type) {
    if (!audioEnabled || !audioContext) return;

    // 确保音频上下文已启动
    ensureAudioReady();

    const now = audioContext.currentTime;

    switch(type) {
        case 'jump':
            playJumpSound(now);
            break;
        case 'colorChange':
            playColorChangeSound(now);
            break;
        case 'death':
            playDeathSound(now);
            break;
        case 'victory':
            playVictorySound(now);
            break;
        case 'start':
            playStartSound(now);
            break;
    }
}

function createReverb() {
    if (!audioContext) return null;
    const convolver = audioContext.createConvolver();
    // 简单的混响 impulse response
    const rate = audioContext.sampleRate;
    const length = rate * 1.5;
    const impulse = audioContext.createBuffer(2, length, rate);
    for (let channel = 0; channel < 2; channel++) {
        const channelData = impulse.getChannelData(channel);
        for (let i = 0; i < length; i++) {
            channelData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2);
        }
    }
    convolver.buffer = impulse;
    return convolver;
}

let reverbNode = null;

function getReverb() {
    if (!reverbNode) {
        reverbNode = createReverb();
    }
    return reverbNode;
}

function playJumpSound(time) {
    // 弹跳音 - 更好听的 bounce 效果
    const osc = audioContext.createOscillator();
    const osc2 = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const gain2 = audioContext.createGain();
    const filter = audioContext.createBiquadFilter();

    // 主音 - 柔和的正弦波
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, time);
    osc.frequency.exponentialRampToValueAtTime(80, time + 0.15);

    // 谐音
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(420, time);
    osc2.frequency.exponentialRampToValueAtTime(120, time + 0.12);

    // 低通滤波器让声音更柔和
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2000, time);
    filter.frequency.exponentialRampToValueAtTime(400, time + 0.15);

    // 音量包络
    gain.gain.setValueAtTime(0.4, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);

    gain2.gain.setValueAtTime(0.2, time);
    gain2.gain.exponentialRampToValueAtTime(0.001, time + 0.12);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(audioContext.destination);

    osc2.connect(gain2);
    gain2.connect(audioContext.destination);

    osc.start(time);
    osc2.start(time);
    osc.stop(time + 0.15);
    osc2.stop(time + 0.15);
}

function playColorChangeSound(time) {
    // 颜色变化 - 水晶般的叮咚声
    const notes = [659, 784, 988, 1319]; // E5, G5, B5, E6

    notes.forEach((freq, i) => {
        const osc = audioContext.createOscillator();
        const osc2 = audioContext.createOscillator();
        const gain = audioContext.createGain();
        const gain2 = audioContext.createGain();

        // 主音
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, time + i * 0.06);

        // 谐音增加亮度
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2, time + i * 0.06);

        gain.gain.setValueAtTime(0, time + i * 0.06);
        gain.gain.linearRampToValueAtTime(0.25, time + i * 0.06 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, time + i * 0.06 + 0.4);

        gain2.gain.setValueAtTime(0, time + i * 0.06);
        gain2.gain.linearRampToValueAtTime(0.08, time + i * 0.06 + 0.02);
        gain2.gain.exponentialRampToValueAtTime(0.001, time + i * 0.06 + 0.3);

        osc.connect(gain);
        osc2.connect(gain2);
        gain.connect(audioContext.destination);
        gain2.connect(audioContext.destination);

        osc.start(time + i * 0.06);
        osc2.start(time + i * 0.06);
        osc.stop(time + i * 0.06 + 0.4);
        osc2.stop(time + i * 0.06 + 0.3);
    });
}

function playDeathSound(time) {
    // 死亡音 - 戏剧性的下降
    const osc = audioContext.createOscillator();
    const osc2 = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const gain2 = audioContext.createGain();
    const filter = audioContext.createBiquadFilter();

    // 主音 - 下降到低频
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(600, time);
    osc.frequency.exponentialRampToValueAtTime(40, time + 0.8);

    // 噪声层
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(200, time);
    osc2.frequency.exponentialRampToValueAtTime(30, time + 0.6);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3000, time);
    filter.frequency.exponentialRampToValueAtTime(200, time + 0.8);

    gain.gain.setValueAtTime(0.35, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.9);

    gain2.gain.setValueAtTime(0.2, time);
    gain2.gain.exponentialRampToValueAtTime(0.001, time + 0.7);

    osc.connect(filter);
    osc2.connect(gain2);
    filter.connect(gain);
    gain.connect(audioContext.destination);
    gain2.connect(audioContext.destination);

    osc.start(time);
    osc2.start(time);
    osc.stop(time + 0.9);
    osc2.stop(time + 0.7);
}

function playVictorySound(time) {
    // 胜利音 - 辉煌的凯旋曲
    const melody = [
        { freq: 523, start: 0, dur: 0.15 },     // C5
        { freq: 659, start: 0.12, dur: 0.15 }, // E5
        { freq: 784, start: 0.24, dur: 0.15 }, // G5
        { freq: 1047, start: 0.36, dur: 0.4 }, // C6
        { freq: 784, start: 0.6, dur: 0.15 }, // G5
        { freq: 1047, start: 0.72, dur: 0.5 }, // C6
    ];

    melody.forEach(note => {
        const osc = audioContext.createOscillator();
        const osc2 = audioContext.createOscillator();
        const gain = audioContext.createGain();
        const gain2 = audioContext.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(note.freq, time + note.start);

        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(note.freq * 2, time + note.start);

        gain.gain.setValueAtTime(0, time + note.start);
        gain.gain.linearRampToValueAtTime(0.3, time + note.start + 0.03);
        gain.gain.setValueAtTime(0.25, time + note.start + note.dur * 0.5);
        gain.gain.exponentialRampToValueAtTime(0.001, time + note.start + note.dur);

        gain2.gain.setValueAtTime(0, time + note.start);
        gain2.gain.linearRampToValueAtTime(0.1, time + note.start + 0.02);
        gain2.gain.exponentialRampToValueAtTime(0.001, time + note.start + note.dur * 0.6);

        osc.connect(gain);
        osc2.connect(gain2);
        gain.connect(audioContext.destination);
        gain2.connect(audioContext.destination);

        osc.start(time + note.start);
        osc2.start(time + note.start);
        osc.stop(time + note.start + note.dur);
        osc2.stop(time + note.start + note.dur);
    });

    // 和弦垫音
    const chord = [523, 659, 784];
    chord.forEach((freq, i) => {
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, time + 0.9);

        gain.gain.setValueAtTime(0.12, time + 0.9);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 2.0);

        osc.connect(gain);
        gain.connect(audioContext.destination);

        osc.start(time + 0.9);
        osc.stop(time + 2.0);
    });
}

function playStartSound(time) {
    // 开始音 - 轻快的上升音调
    const notes = [262, 330, 392, 523, 659]; // C4 E4 G4 C5 E5

    notes.forEach((freq, i) => {
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, time + i * 0.07);

        gain.gain.setValueAtTime(0, time + i * 0.07);
        gain.gain.linearRampToValueAtTime(0.2, time + i * 0.07 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, time + i * 0.07 + 0.3);

        osc.connect(gain);
        gain.connect(audioContext.destination);

        osc.start(time + i * 0.07);
        osc.stop(time + i * 0.07 + 0.3);
    });
}

// 初始化音频
initAudio();

// 加载游戏进度
loadProgress();
updateLevelCards();

// 设置关卡卡片点击事件
function setupLevelCardListeners() {
    const cards = document.querySelectorAll('.level-card');
    cards.forEach((card, index) => {
        // 清除可能存在的onclick属性
        card.removeAttribute('onclick');

        card.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            const level = index + 1;
            selectLevel(level);
        });
    });
}

// 立即设置一次（如果DOM已加载）
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupLevelCardListeners);
} else {
    setupLevelCardListeners();
}

// 点击页面播放开始音效
document.addEventListener('click', function() {
    ensureAudioReady();
    playSound('start');
}, { once: true });

// ============ 关卡配置系统 ============
const levels = [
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

// 加载保存的进度
function loadProgress() {
    const saved = localStorage.getItem('neonDriftProgress');
    if (saved) {
        unlockedLevels = parseInt(saved);
        updateLevelCards();
    }
}

// 保存进度
function saveProgress() {
    if (unlockedLevels > 1) {
        localStorage.setItem('neonDriftProgress', unlockedLevels.toString());
    }
}

// 更新关卡卡片显示
function updateLevelCards() {
    const cards = document.querySelectorAll('.level-card');
    cards.forEach((card, index) => {
        if (index < unlockedLevels) {
            card.classList.remove('locked');
            const stars = card.querySelector('.stars');
            if (index < unlockedLevels - 1 || (index === unlockedLevels - 1 && unlockedLevels > 1)) {
                stars.textContent = '★★★';
            }
        } else {
            card.classList.add('locked');
            const stars = card.querySelector('.stars');
            stars.textContent = '？？？';
        }
    });
}

// 显示关卡选择
function showLevelSelect() {
    document.getElementById('levelSelectOverlay').style.display = 'flex';
    document.getElementById('startOverlay').style.display = 'none';
    document.getElementById('gameOverOverlay').style.display = 'none';
    document.getElementById('victoryOverlay').style.display = 'none';
    gameStarted = false;
    updateTouchControlsVisibility();
}

// 选择关卡
function selectLevel(level) {
    currentLevel = level;
    const levelConfig = levels[level - 1];
    if (!levelConfig) {
        console.error('Level config not found for level', level);
        return;
    }

    // 更新轨道颜色
    colors = [...levelConfig.trackColors];

    // 更新开始界面
    const levelTitle = document.getElementById('levelTitle');
    const levelName = document.getElementById('levelName');
    const levelInstructions = document.getElementById('levelInstructions');

    if (levelTitle) levelTitle.textContent = '第 ' + level + ' 关';
    if (levelName) levelName.textContent = levelConfig.name;
    if (levelInstructions) levelInstructions.innerHTML = levelConfig.instructions;

    // 隐藏关卡选择,显示开始界面
    const levelSelectOverlay = document.getElementById('levelSelectOverlay');
    const startOverlay = document.getElementById('startOverlay');
    if (levelSelectOverlay) levelSelectOverlay.style.display = 'none';
    if (startOverlay) startOverlay.style.display = 'flex';
}

// 下一关
function nextLevel() {
    if (currentLevel < levels.length) {
        selectLevel(currentLevel + 1);
        restartGame();
    } else {
        showLevelSelect();
    }
}

// 获取当前关卡配置
function getLevelConfig() {
    return levels[currentLevel - 1];
}

// 相机 - 第三人称跟随
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(5, 3, 0);
camera.lookAt(0, 1, 0);

// 渲染器
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// 光照
const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
directionalLight.position.set(5, 10, 5);
directionalLight.castShadow = true;
scene.add(directionalLight);

// 球体
const geometry = new THREE.SphereGeometry(1, 32, 32);
const material = new THREE.MeshStandardMaterial({
    color: 0xff3366,
    metalness: 0.3,
    roughness: 0.5
});
const sphere = new THREE.Mesh(geometry, material);
sphere.position.y = 1;
sphere.castShadow = true;
scene.add(sphere);

// 粒子效果系统 - 使用GSAP
const particleObjects = [];
const trailHistory = [];

// ============ 运行时梦幻特效 ============

// 漂移轨迹系统 - 使用大量透明粒子
const trailParticles = [];
const maxTrailParticles = 50;

// 朦胧光晕
let sphereGlowMesh = null;
let sphereGlowLight = null;
let sphereTrailMesh = null;
let trailGlowMesh = null;

// 环绕星尘
const orbitStars = [];
const orbitStarCount = 20;

// 速度流光
const speedTrails = [];
const maxSpeedTrails = 40;

// 动态雾效粒子
const mistParticles = [];
const maxMistParticles = 30;

// ============ 运行时特效函数 ============

function createDreamyTrail(color) {
    // 清除旧的轨迹
    for (const p of trailParticles) {
        scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
    }
    trailParticles.length = 0;

    // 创建多个朦胧的轨迹粒子
    for (let i = 0; i < maxTrailParticles; i++) {
        const size = 0.15 + Math.random() * 0.3;
        const geometry = new THREE.SphereGeometry(size, 12, 12);
        const material = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.visible = false;
        scene.add(mesh);
        trailParticles.push({
            mesh: mesh,
            life: 0,
            maxLife: 20 + Math.random() * 20,
            offset: new THREE.Vector3(
                (Math.random() - 0.5) * 0.5,
                (Math.random() - 0.5) * 0.8,
                (Math.random() - 0.5) * 0.5
            )
        });
    }
}

function createSphereGlow() {
    // 外层朦胧光晕 - 使用多个叠加层
    const glowLayers = [];
    for (let i = 0; i < 3; i++) {
        const glowGeometry = new THREE.SphereGeometry(1.2 + i * 0.4, 32, 32);
        const glowMaterial = new THREE.MeshBasicMaterial({
            color: 0xff3366,
            transparent: true,
            opacity: 0.08 - i * 0.02,
            side: THREE.BackSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const glowMesh = new THREE.Mesh(glowGeometry, glowMaterial);
        glowLayers.push(glowMesh);
        sphere.add(glowMesh);
    }
    sphereGlowMesh = glowLayers;

    // 动态光源
    sphereGlowLight = new THREE.PointLight(0xff3366, 1.5, 10);
    sphereGlowLight.position.set(0, 0, 0);
    sphere.add(sphereGlowLight);
}

function createOrbitStars(color) {
    // 清除旧的星尘
    for (const star of orbitStars) {
        sphere.remove(star.mesh);
        star.mesh.geometry.dispose();
        star.mesh.material.dispose();
    }
    orbitStars.length = 0;

    // 创建环绕星尘粒子
    for (let i = 0; i < orbitStarCount; i++) {
        const size = 0.03 + Math.random() * 0.06;
        const geometry = new THREE.SphereGeometry(size, 8, 8);
        const material = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 0.4 + Math.random() * 0.4,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const mesh = new THREE.Mesh(geometry, material);

        const angle = (i / orbitStarCount) * Math.PI * 2;
        const radius = 1.6 + Math.random() * 0.8;
        const height = (Math.random() - 0.5) * 2;

        mesh.userData = {
            baseAngle: angle,
            radius: radius,
            height: height,
            speed: 0.01 + Math.random() * 0.02,
            phase: Math.random() * Math.PI * 2
        };

        orbitStars.push(mesh);
        sphere.add(mesh);
    }
}

function spawnMistParticle(color) {
    if (mistParticles.length >= maxMistParticles) return;

    const size = 0.3 + Math.random() * 0.5;
    const geometry = new THREE.SphereGeometry(size, 10, 10);
    const material = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const mesh = new THREE.Mesh(geometry, material);

    mesh.position.copy(sphere.position);
    mesh.position.x += (Math.random() - 0.5) * 2;
    mesh.position.y += (Math.random() - 0.5) * 2;
    mesh.position.z += (Math.random() - 0.5) * 2;

    scene.add(mesh);
    mistParticles.push(mesh);

    // 漂浮上升并消散
    gsap.to(mesh.position, {
        x: mesh.position.x + (Math.random() - 0.5) * 3,
        y: mesh.position.y + 1.5 + Math.random(),
        z: mesh.position.z + (Math.random() - 0.5) * 3,
        duration: 1.5 + Math.random(),
        ease: "power1.out"
    });

    gsap.to(material, {
        opacity: 0.3,
        duration: 0.3,
        ease: "power2.in",
        onComplete: function() {
            gsap.to(material, {
                opacity: 0,
                duration: 1.2,
                ease: "power2.out"
            });
        }
    });

    gsap.to(mesh.scale, {
        x: 1.5, y: 1.5, z: 1.5,
        duration: 1.5 + Math.random(),
        ease: "power1.out",
        onComplete: function() {
            scene.remove(mesh);
            mesh.geometry.dispose();
            mesh.material.dispose();
            const idx = mistParticles.indexOf(mesh);
            if (idx > -1) mistParticles.splice(idx, 1);
        }
    });
}

function updateRunningEffects(time) {
    if (!bounce.alive) return;

    const currentColor = sphere.material.color.getHex();

    // 初始化特效（如果还没创建）
    if (!sphereGlowMesh) {
        createDreamyTrail(new THREE.Color(currentColor));
        createSphereGlow();
        createOrbitStars(new THREE.Color(currentColor));
    }

    // 更新漂移轨迹
    // 找一个空闲的轨迹粒子来激活
    let idleParticle = null;
    for (const p of trailParticles) {
        if (p.life <= 0 && !p.mesh.visible) {
            idleParticle = p;
            break;
        }
    }

    if (idleParticle) {
        idleParticle.mesh.visible = true;
        idleParticle.life = idleParticle.maxLife;
        idleParticle.mesh.position.copy(sphere.position);
        idleParticle.mesh.position.add(idleParticle.offset);
        idleParticle.mesh.material.opacity = 0.4;
        idleParticle.mesh.scale.set(1, 1, 1);
    }

    // 更新所有轨迹粒子
    for (const p of trailParticles) {
        if (p.life > 0) {
            p.life--;
            const lifeRatio = p.life / p.maxLife;
            p.mesh.material.opacity = lifeRatio * 0.4;
            p.mesh.scale.setScalar(lifeRatio * 0.8 + 0.2);
            // 跟随球移动但有延迟
            const targetPos = sphere.position.clone().add(p.offset);
            p.mesh.position.lerp(targetPos, 0.3);
            p.mesh.material.color.set(currentColor);
        }
    }

    // 更新星尘环绕
    for (const star of orbitStars) {
        const data = star.userData;
        data.baseAngle += data.speed;
        star.position.x = Math.cos(data.baseAngle) * data.radius;
        star.position.z = Math.sin(data.baseAngle) * data.radius;
        star.position.y = data.height + Math.sin(time * 2 + data.phase) * 0.3;
        star.material.color.set(currentColor);
    }

    // 更新球体光晕
    if (sphereGlowMesh) {
        const intensity = 0.8 + Math.abs(bounce.velocityY) * 8 + beatFlash * 2;
        sphereGlowLight.intensity = Math.min(4, intensity);
        sphereGlowLight.color.set(currentColor);

        for (let i = 0; i < sphereGlowMesh.length; i++) {
            sphereGlowMesh[i].material.color.set(currentColor);
            const pulse = 1 + Math.sin(time * 3 + i) * 0.1 + beatFlash * 0.3;
            sphereGlowMesh[i].scale.setScalar(pulse);
        }
    }

    // 节拍闪光衰减
    if (beatFlash > 0) {
        beatFlash -= 0.08;
        if (beatFlash < 0) beatFlash = 0;
    }

    // 生成雾效粒子
    if (Math.random() < 0.15) {
        spawnMistParticle(new THREE.Color(currentColor));
    }

    // 节拍时触发额外粒子效果
    if (beatParticle && sphere) {
        beatParticle = false;
        // 在球周围产生一圈粒子
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const p = new THREE.Mesh(
                new THREE.SphereGeometry(0.1, 8, 8),
                new THREE.MeshBasicMaterial({
                    color: currentColor,
                    transparent: true,
                    opacity: 0.8,
                    blending: THREE.AdditiveBlending
                })
            );
            p.position.set(
                sphere.position.x + Math.cos(angle) * 0.5,
                sphere.position.y + Math.sin(angle) * 0.5,
                sphere.position.z + Math.sin(angle) * 0.5
            );
            scene.add(p);
            particleObjects.push(p);
        }
    }

    // 更新炸开粒子
    for (let i = particleObjects.length - 1; i >= 0; i--) {
        const p = particleObjects[i];
        if (p.userData.velocity) {
            p.position.add(p.userData.velocity);
            p.userData.velocity.y -= 0.008; // 重力
            p.userData.life -= p.userData.decay;
            p.material.opacity = p.userData.life;
            p.scale.setScalar(p.userData.life);

            if (p.userData.life <= 0) {
                scene.remove(p);
                if (p.geometry) p.geometry.dispose();
                if (p.material) p.material.dispose();
                particleObjects.splice(i, 1);
            }
        }
    }
}

function createFlash(position, color) {
    // 创建朦胧闪光 - 多层叠加
    for (let i = 0; i < 3; i++) {
        const flashGeometry = new THREE.SphereGeometry(0.6 + i * 0.4, 16, 16);
        const flashMaterial = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 0.5,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const flash = new THREE.Mesh(flashGeometry, flashMaterial);
        flash.position.copy(position);
        flash.position.y += 0.5;
        scene.add(flash);
        particleObjects.push(flash);

        gsap.to(flash.scale, {
            x: 0.1 + i * 0.1, y: 0.1 + i * 0.1, z: 0.1 + i * 0.1,
            duration: 0.5 + i * 0.1,
            ease: "power2.out",
            onUpdate: function() {
                flash.material.opacity *= 0.92;
            },
            onComplete: function() {
                scene.remove(flash);
                flash.geometry.dispose();
                flash.material.dispose();
                const idx = particleObjects.indexOf(flash);
                if (idx > -1) particleObjects.splice(idx, 1);
            }
        });
    }

    // 添加动态光源
    const light = new THREE.PointLight(color.getHex(), 3, 8);
    light.position.copy(position);
    light.position.y += 1;
    scene.add(light);
    particleObjects.push(light);

    gsap.to(light, {
        intensity: 0,
        duration: 0.6,
        ease: "power2.out",
        onComplete: function() {
            scene.remove(light);
            const idx = particleObjects.indexOf(light);
            if (idx > -1) particleObjects.splice(idx, 1);
        }
    });
}

function createSparkles(position, color) {
    // 朦胧火花效果 - 使用加法混合
    const sparkleCount = 30;
    for (let i = 0; i < sparkleCount; i++) {
        const size = 0.1 + Math.random() * 0.15;
        const geometry = new THREE.SphereGeometry(size, 10, 10);
        const material = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 0.7,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.copy(position);
        mesh.position.y += 0.5;

        // 球形爆发
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI;
        const speed = Math.random() * 3 + 1.5;

        const vx = Math.sin(phi) * Math.cos(theta) * speed;
        const vy = Math.cos(phi) * speed * 0.8 + 1;
        const vz = Math.sin(phi) * Math.sin(theta) * speed;

        scene.add(mesh);
        particleObjects.push(mesh);

        gsap.to(mesh.position, {
            x: mesh.position.x + vx,
            y: mesh.position.y + vy,
            z: mesh.position.z + vz,
            duration: 0.8 + Math.random() * 0.4,
            ease: "power2.out",
            onUpdate: function() {
                mesh.material.opacity *= 0.95;
                mesh.scale.multiplyScalar(0.98);
            },
            onComplete: function() {
                scene.remove(mesh);
                mesh.geometry.dispose();
                mesh.material.dispose();
                const idx = particleObjects.indexOf(mesh);
                if (idx > -1) particleObjects.splice(idx, 1);
            }
        });
    }
}

function createColorExplosion(position, color) {
    // 朦胧彩色爆炸 - 多色粒子混合
    const particleCount = 50;
    const explosionColors = [
        color,
        new THREE.Color(color).offsetHSL(0.15, 0.3, 0.3),
        new THREE.Color(color).offsetHSL(-0.15, 0.3, 0.3),
        new THREE.Color(0xffffff)
    ];

    for (let i = 0; i < particleCount; i++) {
        const size = 0.15 + Math.random() * 0.2;
        const geometry = new THREE.SphereGeometry(size, 12, 12);
        const matColor = explosionColors[Math.floor(Math.random() * explosionColors.length)];
        const material = new THREE.MeshBasicMaterial({
            color: matColor,
            transparent: true,
            opacity: 0.6,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.copy(position);
        mesh.position.y += 0.5;

        // 向各个方向爆发
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.8 + 0.1;
        const speed = Math.random() * 3 + 1;

        const vx = Math.cos(theta) * Math.sin(phi) * speed;
        const vy = Math.cos(phi) * speed * 1.2;
        const vz = Math.sin(theta) * Math.sin(phi) * speed;

        scene.add(mesh);
        particleObjects.push(mesh);

        gsap.to(mesh.position, {
            x: mesh.position.x + vx,
            y: mesh.position.y + vy,
            z: mesh.position.z + vz,
            duration: 1.2 + Math.random() * 0.5,
            ease: "power2.out",
            onUpdate: function() {
                mesh.material.opacity *= 0.97;
                mesh.scale.multiplyScalar(0.98);
            },
            onComplete: function() {
                scene.remove(mesh);
                mesh.geometry.dispose();
                mesh.material.dispose();
                const idx = particleObjects.indexOf(mesh);
                if (idx > -1) particleObjects.splice(idx, 1);
            }
        });
    }
}

function createShockwave(position, color) {
    // 朦胧冲击波 - 多层环形扩散
    for (let i = 0; i < 6; i++) {
        const innerRadius = 0.4 + i * 0.3;
        const outerRadius = innerRadius + 0.25;
        const ringGeometry = new THREE.RingGeometry(innerRadius, outerRadius, 64);
        const ringMaterial = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 0.5 - i * 0.06,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const ring = new THREE.Mesh(ringGeometry, ringMaterial);
        ring.position.copy(position);
        ring.position.y = 0.1;
        ring.rotation.x = -Math.PI / 2;
        scene.add(ring);
        particleObjects.push(ring);

        const targetScale = 10 + i * 2;
        gsap.to(ring.scale, {
            x: targetScale,
            y: targetScale,
            duration: 1.5 + i * 0.15,
            ease: "power2.out",
            delay: i * 0.1,
            onUpdate: function() {
                ring.material.opacity *= 0.97;
            },
            onComplete: function() {
                scene.remove(ring);
                ring.geometry.dispose();
                ring.material.dispose();
                const idx = particleObjects.indexOf(ring);
                if (idx > -1) particleObjects.splice(idx, 1);
            }
        });
    }
}

function createFloatingOrbs(position, color) {
    // 朦胧漂浮光球 - 慢慢上升的粒子
    const orbCount = 20;
    for (let i = 0; i < orbCount; i++) {
        const size = 0.15 + Math.random() * 0.2;
        const geometry = new THREE.SphereGeometry(size, 12, 12);
        const material = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 0.4,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.copy(position);
        mesh.position.x += (Math.random() - 0.5) * 3;
        mesh.position.z += (Math.random() - 0.5) * 3;
        mesh.position.y += 0.5;

        scene.add(mesh);
        particleObjects.push(mesh);

        const startY = mesh.position.y;
        gsap.to(mesh.position, {
            y: startY + 4 + Math.random() * 3,
            duration: 2.5 + Math.random() * 1.5,
            ease: "power1.out",
            delay: i * 0.04,
            onUpdate: function() {
                mesh.material.opacity *= 0.99;
                mesh.scale.multiplyScalar(1.005);
            },
            onComplete: function() {
                scene.remove(mesh);
                mesh.geometry.dispose();
                mesh.material.dispose();
                const idx = particleObjects.indexOf(mesh);
                if (idx > -1) particleObjects.splice(idx, 1);
            }
        });
    }
}

function createRainbowBurst(position) {
    // 彩虹爆发
    const rainbowColors = [0xff3366, 0xff6633, 0xffcc33, 0x33ff99, 0x33ccff, 0x9933ff, 0xff33cc];
    const particleCount = 30;

    for (let i = 0; i < particleCount; i++) {
        const color = rainbowColors[i % rainbowColors.length];
        const size = Math.random() * 0.1 + 0.04;
        const geometry = new THREE.SphereGeometry(size, 10, 10);
        const material = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 1
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.copy(position);
        mesh.position.y += 0.5;

        const angle = (i / particleCount) * Math.PI * 2;
        const speed = Math.random() * 3 + 2;
        const vy = Math.random() * 4 + 2;

        scene.add(mesh);
        particleObjects.push(mesh);

        gsap.to(mesh.position, {
            x: mesh.position.x + Math.cos(angle) * speed,
            y: mesh.position.y + vy,
            z: mesh.position.z + Math.sin(angle) * speed,
            duration: 0.8 + Math.random() * 0.4,
            ease: "power3.out",
            onUpdate: function() {
                mesh.material.opacity -= 0.025;
                mesh.scale.multiplyScalar(0.97);
            },
            onComplete: function() {
                scene.remove(mesh);
                mesh.geometry.dispose();
                mesh.material.dispose();
                const idx = particleObjects.indexOf(mesh);
                if (idx > -1) particleObjects.splice(idx, 1);
            }
        });
    }
}

function createParticles(position, color) {
    // 1. 瞬间闪光效果
    createFlash(position, color);

    // 2. 彩色爆炸 - 主粒子效果
    createColorExplosion(position, color);

    // 3. 高速火花
    createSparkles(position, color);

    // 4. 冲击波 - 多层环形扩散
    createShockwave(position, color);

    // 5. 漂浮光球 - 缓慢上升
    createFloatingOrbs(position, color);

    // 6. 彩虹爆发 - 增强视觉冲击
    createRainbowBurst(position);
}

// 轨道分割 - 断开的长条，无限生成
const trackMarks = new Map();
const trackInfo = new Map(); // 记录轨道信息
const markLength = 3;
const gap = 3;
const step = markLength + gap;

// 判断轨道是否拆分（避免连续两个不拆分）
function isTrackSplit(idx) {
    if (idx > -5) return false; // 前4个不拆分

    // 检查下一个轨道（ball移动方向）是否不拆分
    const nextIdx = idx - 1;
    const nextSeed = Math.sin(nextIdx * 12.9898 + nextIdx * 78.233) * 43758.5453;
    const nextRand = nextSeed - Math.floor(nextSeed);
    const nextIsSplit = nextIdx > -5 || nextRand < 0.7;

    if (!nextIsSplit) {
        // 下一个不拆分，当前必须拆分
        return true;
    }

    // 下一个拆分，当前70%拆分
    const seed = Math.sin(idx * 12.9898 + idx * 78.233) * 43758.5453;
    const rand = seed - Math.floor(seed);
    return rand < 0.7;
}

// 获取轨道颜色
function getTrackColor(idx) {
    const seed = Math.sin(idx * 77.77) * 77777;
    const rand = (seed - Math.floor(seed)) * colors.length;
    return colors[Math.floor(rand) % colors.length];
}

// 查找球的颜色来源
// 球从 idx+1 跳到 idx
// 如果 idx+1 不拆分，球的颜色 = idx+1 的颜色
// 如果 idx+1 拆分，球的颜色 = idx+1 的 middle 颜色 = getPrevNonSplitColor(idx+1)
function getBallColorFrom(idx) {
    // 先检查 idx+1 是否拆分
    if (idx + 1 > -5 || !isTrackSplit(idx + 1)) {
        // idx+1 不拆分，球的颜色是 idx+1 的颜色
        return getTrackColor(idx + 1);
    }
    // idx+1 拆分，球的颜色是 idx+1 的 middle 颜色
    // 递归查找
    return getBallColorFrom(idx + 1);
}

// 拆分轨道的中间块颜色应该等于球的颜色（从上一个轨道跳过来时的颜色）
function getMiddleColor(idx) {
    return getBallColorFrom(idx);
}

function createTrackMark(index) {
    const meshes = [];
    const isSplit = isTrackSplit(index);
    const trackColor = getTrackColor(index);

    // 记录轨道信息
    trackInfo.set(index, { isSplit: isSplit, color: trackColor });

    if (isSplit) {
        const subTrackWidth = 0.8;
        const safeColor = getMiddleColor(index);

        // 随机生成另外两个颜色
        const seed1 = Math.sin(index * 12.9898) * 43758.5453;
        const seed2 = Math.sin(index * 78.233) * 12345.6789;
        const rand1 = (seed1 - Math.floor(seed1));
        const rand2 = (seed2 - Math.floor(seed2));

        let idx1 = Math.floor(rand1 * colors.length);
        let idx2 = Math.floor(rand2 * colors.length);
        while (colors[idx1] === safeColor) idx1 = (idx1 + 1) % colors.length;
        while (colors[idx2] === safeColor || idx2 === idx1) {
            idx2 = (idx2 + 1) % colors.length;
        }

        // 随机决定安全色在左边还是右边（不在中间）
        // 这样玩家一次按键就能到达安全位置
        const safeSide = Math.sin(index * 99.99) > 0 ? 0 : 2; // 0=左边, 2=右边
        let trackColors = [null, null, null];
        trackColors[safeSide] = safeColor;

        // 剩下的两个位置放随机颜色
        let placed = 0;
        for (let i = 0; i < 3; i++) {
            if (trackColors[i] === null) {
                trackColors[i] = placed === 0 ? colors[idx1] : colors[idx2];
                placed++;
            }
        }

        const zOffsets = [-1.6, 0, 1.6];

        for (let z = 0; z < 3; z++) {
            const markMaterial = new THREE.MeshStandardMaterial({
                color: trackColors[z],
                metalness: 0.3,
                roughness: 0.5
            });
            const markGeometry = new THREE.BoxGeometry(markLength, 0.12, subTrackWidth);
            const mark = new THREE.Mesh(markGeometry, markMaterial);
            mark.position.x = index * step + markLength/2;
            mark.position.y = 0.06;
            mark.position.z = zOffsets[z];
            scene.add(mark);
            meshes.push(mark);
        }
    } else {
        const markMaterial = new THREE.MeshStandardMaterial({
            color: trackColor,
            metalness: 0.3,
            roughness: 0.5
        });
        const markGeometry = new THREE.BoxGeometry(markLength, 0.12, 4.0);
        const mark = new THREE.Mesh(markGeometry, markMaterial);
        mark.position.x = index * step + markLength/2;
        mark.position.y = 0.06;
        mark.position.z = 0;
        scene.add(mark);
        meshes.push(mark);
    }

    return { meshes: meshes, isSplit: isSplit, color: trackColor };
}

// 初始化轨道
for (let i = -10; i < 50; i++) {
    trackMarks.set(i, createTrackMark(i));
}

// 可见距离
const renderDistance = 30;

// 开始游戏
function startGame() {
    const levelConfig = getLevelConfig();

    // 应用关卡配置
    document.getElementById('levelIndicator').textContent = '第 ' + currentLevel + ' 关';
    document.getElementById('progressBar').style.background = levelConfig.progressBarColor;

    // 设置终点
    finishIndex = levelConfig.finishIndex;
    finishX = finishIndex * step + 1.5;
    if (finishGate) {
        finishGate.position.x = finishX;
    }

    // 设置速度
    bounce.moveSpeed = -levelConfig.bounceSpeed;
    bounce.bounceVelocity = levelConfig.bounceVelocity;
    bounce.velocityY = levelConfig.bounceVelocity;

    // 设置轨道颜色
    colors = [...levelConfig.trackColors];

    // 设置背景色
    scene.background = new THREE.Color(levelConfig.background);

    // 重置球的位置和颜色
    bounce.alive = true;
    bounce.moveX = -4.5;
    bounce.moveZ = 0;
    bounce.currentColor = null;
    sphere.position.set(-4.5, 1, 0);
    sphere.material.color.setHex(levelConfig.ballStartColor);

    // 重置积分
    score = 0;
    hasReachedFinish = false;

    // 清空所有粒子和轨迹
    for (const obj of particleObjects) {
        scene.remove(obj);
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
    }
    particleObjects.length = 0;

    trailHistory.length = 0;
    if (sphereTrailMesh) {
        sphereTrailMesh.visible = false;
        trailGlowMesh.visible = false;
    }

    for (const p of mistParticles) {
        scene.remove(p);
        if (p.geometry) p.geometry.dispose();
        if (p.material) p.material.dispose();
    }
    mistParticles.length = 0;

    // 重新生成轨道
    for (const [index, trackData] of trackMarks) {
        trackData.meshes.forEach(mark => {
            scene.remove(mark);
            mark.geometry.dispose();
        });
    }
    trackMarks.clear();
    trackInfo.clear();

    for (let i = -10; i < 50; i++) {
        trackMarks.set(i, createTrackMark(i));
    }

    // 隐藏开始界面,开始游戏
    document.getElementById('levelSelectOverlay').style.display = 'none';
    document.getElementById('startOverlay').style.display = 'none';
    gameStarted = true;
    updateTouchControlsVisibility();
    ensureAudioReady();
    playSound('start');
    playBackgroundMusic();
}

// 弹跳参数 - 同步到分割段中心
// 分割段长度3，间隔3，总步长6
// 分割段中心: x = index * 6 + 1.5
// 负方向分割段中心: -4.5 (index -1), -10.5 (index -2)...
let bounce = {
    velocityY: 0.18,
    gravity: 0.006,
    trackY: 0.05,
    trackHeight: 0.1,
    bounceVelocity: 0.18,
    moveX: -4.5,  // 从分割段中心开始(index -1)
    moveSpeed: -0.1,
    moveZ: 0,  // Z轴位置
    alive: true,
    currentColor: null  // 当前球颜色
};

// 创建终点光门
function createFinishGate() {
    const levelConfig = getLevelConfig();
    const gateGroup = new THREE.Group();

    // 左侧门柱
    const pillarGeo = new THREE.CylinderGeometry(0.2, 0.2, 4, 16);
    const pillarMat = new THREE.MeshStandardMaterial({
        color: levelConfig.gateColor,
        emissive: levelConfig.gateColor,
        emissiveIntensity: 0.5,
        metalness: 0.8,
        roughness: 0.2
    });

    const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
    leftPillar.position.set(-1.5, 2, -2);
    gateGroup.add(leftPillar);

    const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
    rightPillar.position.set(-1.5, 2, 2);
    gateGroup.add(rightPillar);

    // 顶部横梁
    const topBarGeo = new THREE.BoxGeometry(0.3, 0.3, 4.5);
    const topBar = new THREE.Mesh(topBarGeo, pillarMat);
    topBar.position.set(-1.5, 4, 0);
    gateGroup.add(topBar);

    // 光幕 (半透明的能量墙)
    const curtainGeo = new THREE.PlaneGeometry(0.1, 3.8);
    const curtainMat = new THREE.MeshBasicMaterial({
        color: levelConfig.gateColor,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending
    });

    const curtain = new THREE.Mesh(curtainGeo, curtainMat);
    curtain.position.set(-1.5, 2, 0);
    curtain.rotation.y = Math.PI / 2;
    gateGroup.add(curtain);

    // 添加脉冲光环
    const ringGeo = new THREE.TorusGeometry(2.5, 0.1, 16, 32);
    const ringMat = new THREE.MeshBasicMaterial({
        color: levelConfig.gateColor,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(-1.5, 2, 0);
    ring.rotation.y = Math.PI / 2;
    gateGroup.add(ring);

    // 动态光源
    const gateLight = new THREE.PointLight(levelConfig.gateColor, 2, 8);
    gateLight.position.set(-1.5, 2, 0);
    gateGroup.add(gateLight);

    gateGroup.userData = { ring: ring, light: gateLight, time: 0 };
    gateGroup.position.x = finishX;

    return gateGroup;
}

const finishGate = createFinishGate();
scene.add(finishGate);

// 鼠标控制
let isDragging = false;
let previousMousePosition = { x: 0, y: 0 };
let sphereRotation = { x: 0, y: 0 };

document.addEventListener('mousedown', (e) => {
    isDragging = true;
    previousMousePosition = { x: e.clientX, y: e.clientY };
});

document.addEventListener('mousemove', (e) => {
    if (!isDragging) return;

    const deltaMove = {
        x: e.clientX - previousMousePosition.x,
        y: e.clientY - previousMousePosition.y
    };

    sphereRotation.y += deltaMove.x * 0.01;
    sphereRotation.x += deltaMove.y * 0.01;

    previousMousePosition = { x: e.clientX, y: e.clientY };
});

document.addEventListener('mouseup', () => {
    isDragging = false;
});

// 键盘控制 - Z轴方向移动（固定位置）
const zPositions = [-1.6, 0, 1.6];  // 左、中、右三个固定位置
let canSwitchZ = true;  // 防止连续切换

document.addEventListener('keydown', (e) => {
    if (!canSwitchZ) return;

    const currentIndex = zPositions.indexOf(bounce.moveZ);
    if (currentIndex === -1) {
        bounce.moveZ = 0;  // 重置到中间
        return;
    }

    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        // 向右移动（数组索引增大）
        const newIndex = Math.min(currentIndex + 1, zPositions.length - 1);
        bounce.moveZ = zPositions[newIndex];
        canSwitchZ = false;
    }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        // 向左移动（数组索引减小）
        const newIndex = Math.max(currentIndex - 1, 0);
        bounce.moveZ = zPositions[newIndex];
        canSwitchZ = false;
    }
});

document.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowRight' || e.code === 'KeyD') {
        canSwitchZ = true;
    }
});

// 鼠标滚轮缩放
document.addEventListener('wheel', (e) => {
    camera.position.z += e.deltaY * 0.01;
    camera.position.z = Math.max(3, Math.min(15, camera.position.z));
});

// 移动端触控按钮
const touchLeft = document.getElementById('touchLeft');
const touchRight = document.getElementById('touchRight');

function handleTouchMove(direction) {
    if (!canSwitchZ) return;
    const currentIndex = zPositions.indexOf(bounce.moveZ);
    if (currentIndex === -1) {
        bounce.moveZ = 0;
        return;
    }
    if (direction === 'left') {
        const newIndex = Math.min(currentIndex + 1, zPositions.length - 1);
        bounce.moveZ = zPositions[newIndex];
    } else if (direction === 'right') {
        const newIndex = Math.max(currentIndex - 1, 0);
        bounce.moveZ = zPositions[newIndex];
    }
    canSwitchZ = false;
}

function handleTouchEnd() {
    canSwitchZ = true;
}

if (touchLeft) {
    touchLeft.addEventListener('touchstart', (e) => {
        e.preventDefault();
        handleTouchMove('left');
    });
    touchLeft.addEventListener('touchend', (e) => {
        e.preventDefault();
        handleTouchEnd();
    });
}

if (touchRight) {
    touchRight.addEventListener('touchstart', (e) => {
        e.preventDefault();
        handleTouchMove('right');
    });
    touchRight.addEventListener('touchend', (e) => {
        e.preventDefault();
        handleTouchEnd();
    });
}

// 隐藏移动端按钮在非游戏状态
function updateTouchControlsVisibility() {
    if (touchLeft && touchRight) {
        const visible = gameStarted;
        touchLeft.style.display = visible ? 'flex' : 'none';
        touchRight.style.display = visible ? 'flex' : 'none';
    }
}

// 窗口大小调整
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// 动画循环
function animate() {
    requestAnimationFrame(animate);

    // 游戏未开始时只渲染静态画面
    if (!gameStarted) {
        renderer.render(scene, camera);
        return;
    }

    if (bounce.alive) {
        // 沿轨道方向运动
        bounce.moveX += bounce.moveSpeed;
    }
    sphere.position.x = bounce.moveX;

    // 相机跟随球（第三人称，在球后面）
    camera.position.x = bounce.moveX + 5;
    camera.lookAt(bounce.moveX, 1, 0);

    // 动态创建/删除轨道实现无限效果
    const ballIndex = Math.round(bounce.moveX / step);
    const minIndex = ballIndex - renderDistance;
    const maxIndex = ballIndex + renderDistance;

    // 删除不在范围内的轨道
    for (const [index, trackData] of trackMarks) {
        if (index < minIndex || index > maxIndex) {
            trackData.meshes.forEach(mark => {
                scene.remove(mark);
                mark.geometry.dispose();
            });
            trackMarks.delete(index);
            trackInfo.delete(index);
        }
    }

    // 创建前方需要的轨道
    for (let i = minIndex; i <= maxIndex; i++) {
        if (!trackMarks.has(i)) {
            trackMarks.set(i, createTrackMark(i));
        }
    }

    // 物理弹跳
    bounce.velocityY -= bounce.gravity;
    sphere.position.y += bounce.velocityY;

    // 轨道碰撞 - 强制对齐到轨道中心
    const ballBottom = sphere.position.y - 1;
    const trackTop = bounce.trackY + bounce.trackHeight / 2;

    if (ballBottom <= trackTop && bounce.alive) {
        // 计算当前应该落在哪个轨道中心
        const currentIndex = Math.round((bounce.moveX - 1.5) / step);
        const targetX = currentIndex * step + 1.5;
        bounce.moveX = targetX;

        sphere.position.y = trackTop + 1;
        bounce.velocityY = bounce.bounceVelocity;
        playSound('jump'); // 弹跳音效

        const currentTrack = trackMarks.get(currentIndex);
        if (currentTrack) {
            if (currentTrack.isSplit) {
                // 拆分的轨道：检查球落在哪个sub-track上
                const zPositions = [-1.6, 0, 1.6];
                const subIndex = zPositions.indexOf(bounce.moveZ);
                if (subIndex >= 0 && currentTrack.meshes[subIndex]) {
                    const trackColor = currentTrack.meshes[subIndex].material.color.getHex();
                    // 如果颜色不同则死亡
                    if (bounce.currentColor !== null && trackColor !== bounce.currentColor) {
                        bounce.alive = false;
                        sphere.material.color.set(0x888888); // 变灰表示死亡
                        document.getElementById('finalScore').textContent = score;
                        document.getElementById('gameOverOverlay').style.display = 'flex';
                        playSound('death'); // 死亡音效
                        stopBackgroundMusic(); // 停止背景音乐
                        resetCombo(); // 重置连击
                    } else if (trackColor !== bounce.currentColor) {
                        // 变色且没死亡，添加粒子效果
                        const color = new THREE.Color(trackColor);
                        createParticles(sphere.position.clone(), color);
                        sphere.material.color.set(trackColor); // 更新球体颜色
                        playSound('colorChange'); // 变色音效
                    }
                    bounce.currentColor = trackColor;
                    // 计分：每成功跳跃一次+10分
                    combo++;
                    if (combo > maxCombo) maxCombo = combo;
                    const comboResult = getComboResult();
                    const multiplier = comboResult.multiplier;
                    const comboScore = 10 * multiplier;
                    score += comboScore;
                    showComboText(comboResult.text, comboResult.color);
                }
            } else {
                // 不拆分的轨道：变色但不死亡
                const trackColor = currentTrack.meshes[0].material.color.getHex();
                if (trackColor !== bounce.currentColor) {
                    // 变色，添加粒子效果
                    const color = new THREE.Color(trackColor);
                    createParticles(sphere.position.clone(), color);
                    playSound('colorChange'); // 变色音效
                }
                bounce.currentColor = trackColor;
                sphere.material.color.set(trackColor);
                // 计分：每成功跳跃一次+10分
                combo++;
                if (combo > maxCombo) maxCombo = combo;
                const comboResult = getComboResult();
                const multiplier = comboResult.multiplier;
                const comboScore = 10 * multiplier;
                score += comboScore;
                showComboText(comboResult.text, comboResult.color);
            }

            // 检查是否到达终点
            if (currentIndex <= finishIndex && !hasReachedFinish) {
                hasReachedFinish = true;
                bounce.alive = false;
                // 到达终点，给与额外分数奖励
                score += 500;
                document.getElementById('victoryScore').textContent = score;
                document.getElementById('victoryOverlay').style.display = 'flex';
                // 通关粒子效果
                createParticles(sphere.position.clone(), new THREE.Color(getLevelConfig().gateColor));
                playSound('victory'); // 胜利音效
                stopBackgroundMusic(); // 停止背景音乐

                // 解锁下一关
                if (currentLevel >= unlockedLevels && currentLevel < levels.length) {
                    unlockedLevels = currentLevel + 1;
                    saveProgress();
                    updateLevelCards();
                }
            }
        }
    }

    // 更新球的Z轴位置
    sphere.position.z = bounce.moveZ;

    // 更新运行时的酷炫特效
    updateRunningEffects(performance.now() * 0.001);

    // 更新UI
    const currentIndex = Math.round((bounce.moveX - 1.5) / step);
    const totalDistance = Math.abs(finishIndex) - 1;
    const traveledDistance = Math.abs(Math.max(finishIndex + 1, currentIndex));
    const progress = Math.min(100, (traveledDistance / totalDistance) * 100);
    const remainingDistance = Math.max(0, finishIndex - currentIndex + 1);

    document.getElementById('score').textContent = '积分: ' + score + (combo >= 5 ? ' | ' + combo + 'x连击' : '');
    document.getElementById('distance').textContent = '距离终点: ' + remainingDistance + ' 步';
    document.getElementById('progressBar').style.width = progress + '%';

    // 更新终点光门动画
    if (finishGate.userData) {
        finishGate.userData.time += 0.05;
        const ring = finishGate.userData.ring;
        const light = finishGate.userData.light;
        if (ring) {
            ring.rotation.z = finishGate.userData.time;
            ring.material.opacity = 0.3 + Math.sin(finishGate.userData.time * 2) * 0.2;
        }
        if (light) {
            light.intensity = 1.5 + Math.sin(finishGate.userData.time * 3) * 0.5;
        }
    }

    // 旋转
    if (!isDragging && bounce.alive) {
        sphere.rotation.x += 0.02;
        sphere.rotation.y += 0.02;
    } else {
        sphere.rotation.x = sphereRotation.x;
        sphere.rotation.y = sphereRotation.y;
    }

    renderer.render(scene, camera);
}

animate();

// 重新开始游戏
function restartGame() {
    const levelConfig = getLevelConfig();

    // 隐藏所有overlay
    document.getElementById('gameOverOverlay').style.display = 'none';
    document.getElementById('victoryOverlay').style.display = 'none';
    gameStarted = true;
    updateTouchControlsVisibility();

    // 重置球的状态
    bounce.alive = true;
    bounce.moveX = -4.5;
    bounce.moveZ = 0;
    bounce.velocityY = bounce.bounceVelocity;
    bounce.currentColor = null;

    // 重置球的位置和颜色
    sphere.position.set(-4.5, 1, 0);
    sphere.material.color.setHex(levelConfig.ballStartColor);

    // 重置积分
    score = 0;
    hasReachedFinish = false;

    // 更新当前关卡的轨道颜色
    colors = [...levelConfig.trackColors];

    // 清空粒子
    for (const obj of particleObjects) {
        scene.remove(obj);
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
    }
    particleObjects.length = 0;

    // 重置轨迹
    trailHistory.length = 0;
    if (sphereTrailMesh) {
        sphereTrailMesh.visible = false;
        trailGlowMesh.visible = false;
    }

    // 清空雾效粒子
    for (const p of mistParticles) {
        scene.remove(p);
        p.geometry.dispose();
        p.material.dispose();
    }
    mistParticles.length = 0;

    // 重新生成轨道
    for (const [index, trackData] of trackMarks) {
        trackData.meshes.forEach(mark => {
            scene.remove(mark);
            mark.geometry.dispose();
        });
    }
    trackMarks.clear();
    trackInfo.clear();

    for (let i = -10; i < 50; i++) {
        trackMarks.set(i, createTrackMark(i));
    }

    // 重新播放背景音乐
    playBackgroundMusic();
}
