const SIZE = 4;
const BEST_KEY = "2048_arcade_best_score";
const SOUND_KEY = "2048_arcade_sound_enabled";

let board = [];
let score = 0;
let bestScore = Number(localStorage.getItem(BEST_KEY) || 0);
let soundEnabled = localStorage.getItem(SOUND_KEY) !== "false";
let wonShown = false;
let isGameOver = false;
let previousState = null;

let streak = 0;
let activePower = null;
let powerUps = { smash: 1, shuffle: 1, boost: 1 };

let audioCtx = null;

function getAudioCtx() {
    if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
            audioCtx = new AudioContextClass();
        }
    }
    if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
    }
    return audioCtx;
}

function playTone(freq, duration, type = "sine", volume = 0.14, delay = 0, endFreq = null) {
    if (!soundEnabled) return;
    const ctx = getAudioCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
}

function playMoveSound() {
    playTone(190, 0.055, "triangle", 0.06, 0, 140);
}

function playMergeSound(maxMerged) {
    const step = Math.max(0, Math.log2(maxMerged || 4) - 2);
    const streakBoost = Math.min(streak, 5) * 18;
    const baseFreq = Math.min(1020, 440 * Math.pow(1.09, step) + streakBoost);
    playTone(baseFreq, 0.11, "sine", 0.16, 0, baseFreq * 1.18);
    if (maxMerged >= 64) {
        playTone(baseFreq * 1.5, 0.14, "triangle", 0.1, 0.04);
    }
}

function playPowerSound() {
    playTone(520, 0.08, "triangle", 0.14, 0, 880);
    playTone(780, 0.12, "sine", 0.12, 0.06, 1040);
}

function playGameOverSound() {
    // Distinct descending "wah-wah-wah-waaaah" game-over melody + low bass thud
    const notes = [
        { freq: 330, dur: 0.22, delay: 0 },
        { freq: 293.66, dur: 0.22, delay: 0.2 },
        { freq: 261.63, dur: 0.22, delay: 0.4 },
        { freq: 196, dur: 0.55, delay: 0.62, end: 145 }
    ];
    notes.forEach((n) => {
        playTone(n.freq, n.dur, "sawtooth", 0.13, n.delay, n.end || n.freq * 0.94);
    });
    playTone(95, 0.45, "triangle", 0.18, 0.62, 55);
}

function playWinSound() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
        playTone(freq, 0.18, "triangle", 0.15, idx * 0.09);
    });
}

function updateSoundButton() {
    const icon = document.getElementById("sound-icon");
    const label = document.getElementById("sound-label");
    icon.textContent = soundEnabled ? "🔊" : "🔇";
    label.textContent = soundEnabled ? "Sound On" : "Muted";
}

function toggleSound() {
    soundEnabled = !soundEnabled;
    localStorage.setItem(SOUND_KEY, String(soundEnabled));
    updateSoundButton();
    if (soundEnabled) {
        playTone(520, 0.09, "sine", 0.12);
    }
}

function updatePowerUI() {
    document.getElementById("count-smash").textContent = powerUps.smash;
    document.getElementById("count-shuffle").textContent = powerUps.shuffle;
    document.getElementById("count-boost").textContent = powerUps.boost;

    const smashBtn = document.getElementById("power-smash");
    const shuffleBtn = document.getElementById("power-shuffle");
    const boostBtn = document.getElementById("power-boost");

    smashBtn.disabled = powerUps.smash <= 0 || isGameOver;
    shuffleBtn.disabled = powerUps.shuffle <= 0 || isGameOver;
    boostBtn.disabled = powerUps.boost <= 0 || isGameOver;

    smashBtn.classList.toggle("active", activePower === "smash");
    boostBtn.classList.toggle("active", activePower === "boost");

    const hintEl = document.getElementById("power-hint");
    if (activePower === "smash") {
        hintEl.textContent = "Tap any tile to smash & remove it (tap Smash again to cancel)";
        hintEl.classList.remove("hidden");
    } else if (activePower === "boost") {
        hintEl.textContent = "Tap any tile to 2× double its value (tap 2× Boost again to cancel)";
        hintEl.classList.remove("hidden");
    } else {
        hintEl.classList.add("hidden");
    }
}

function updateComboUI() {}

function updateScores(gained = 0) {
    const scoreEl = document.getElementById("score");
    const bestEl = document.getElementById("best-score");

    scoreEl.textContent = score;
    if (score > bestScore) {
        bestScore = score;
        localStorage.setItem(BEST_KEY, String(bestScore));
    }
    bestEl.textContent = bestScore;

    if (gained > 0) {
        const layer = document.getElementById("score-float-layer");
        const floatEl = document.createElement("span");
        floatEl.className = "score-float";
        floatEl.textContent = `+${gained}`;
        layer.appendChild(floatEl);
        setTimeout(() => floatEl.remove(), 740);
    }
}

function cloneBoard(b) {
    return b.map((row) => [...row]);
}

function startGame() {
    board = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
    score = 0;
    streak = 0;
    activePower = null;
    powerUps = { smash: 1, shuffle: 1, boost: 1 };
    wonShown = false;
    isGameOver = false;
    previousState = null;

    document.getElementById("game-over-overlay").classList.add("hidden");
    document.getElementById("win-overlay").classList.add("hidden");
    document.getElementById("undo-btn").disabled = true;

    const first = addNumber();
    const second = addNumber();
    updateScores(0);
    updateComboUI();
    updatePowerUI();
    drawBoard([first, second].filter(Boolean), []);
}

function undoMove() {
    if (!previousState) return;
    board = cloneBoard(previousState.board);
    score = previousState.score;
    streak = previousState.streak;
    powerUps = { ...previousState.powerUps };
    activePower = null;
    isGameOver = false;
    previousState = null;

    document.getElementById("game-over-overlay").classList.add("hidden");
    document.getElementById("undo-btn").disabled = true;
    updateScores(0);
    updateComboUI();
    updatePowerUI();
    drawBoard([], []);
}

function addNumber() {
    const empty = [];
    for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
            if (board[r][c] === 0) empty.push({ r, c });
        }
    }
    if (empty.length === 0) return null;

    const pos = empty[Math.floor(Math.random() * empty.length)];
    board[pos.r][pos.c] = Math.random() < 0.9 ? 2 : 4;
    return pos;
}

function drawBoard(newPositions = [], mergedPositions = []) {
    const boardDiv = document.getElementById("board");
    boardDiv.innerHTML = "";

    const isNew = (r, c) => newPositions.some((p) => p.r === r && p.c === c);
    const isMerged = (r, c) => mergedPositions.some((p) => p.r === r && p.c === c);

    for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
            const val = board[r][c];
            const tile = document.createElement("div");
            tile.className = "tile";

            if (val !== 0) {
                tile.textContent = val;
                tile.classList.add(val <= 2048 ? `tile-${val}` : "tile-super");
                if (isNew(r, c)) tile.classList.add("tile-new");
                if (isMerged(r, c)) tile.classList.add("tile-merged");

                if (activePower === "smash" || activePower === "boost") {
                    tile.classList.add("selectable");
                    tile.addEventListener("click", () => applyTilePower(r, c));
                }
            }

            boardDiv.appendChild(tile);
        }
    }
}

function applyTilePower(r, c) {
    if (!activePower || board[r][c] === 0) return;

    previousState = {
        board: cloneBoard(board),
        score,
        streak,
        powerUps: { ...powerUps }
    };
    document.getElementById("undo-btn").disabled = false;

    if (activePower === "smash" && powerUps.smash > 0) {
        board[r][c] = 0;
        powerUps.smash--;
        activePower = null;
        playPowerSound();
        updatePowerUI();
        drawBoard([], []);
    } else if (activePower === "boost" && powerUps.boost > 0) {
        const nextVal = board[r][c] * 2;
        board[r][c] = nextVal;
        powerUps.boost--;
        activePower = null;
        score += nextVal;
        playPowerSound();
        updateScores(nextVal);
        updatePowerUI();
        drawBoard([], [{ r, c }]);
        checkWinOrOver();
    }
}

function useShufflePower() {
    if (isGameOver || powerUps.shuffle <= 0) return;
    activePower = null;

    const values = [];
    for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
            if (board[r][c] !== 0) values.push(board[r][c]);
        }
    }
    if (values.length <= 1) return;

    previousState = {
        board: cloneBoard(board),
        score,
        streak,
        powerUps: { ...powerUps }
    };
    document.getElementById("undo-btn").disabled = false;

    for (let i = values.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [values[i], values[j]] = [values[j], values[i]];
    }

    let idx = 0;
    for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
            if (board[r][c] !== 0) {
                board[r][c] = values[idx++];
            }
        }
    }

    powerUps.shuffle--;
    playPowerSound();
    updatePowerUI();
    drawBoard([], []);
}

function slideLine(line) {
    const filtered = line.filter((v) => v !== 0);
    const mergedIndices = [];
    let gained = 0;
    let maxMerged = 0;

    for (let i = 0; i < filtered.length - 1; i++) {
        if (filtered[i] === filtered[i + 1]) {
            filtered[i] *= 2;
            filtered[i + 1] = 0;
            gained += filtered[i];
            if (filtered[i] > maxMerged) maxMerged = filtered[i];
            mergedIndices.push(i);
        }
    }

    const compact = [];
    const finalMergedIndices = [];
    let compactIdx = 0;
    for (let i = 0; i < filtered.length; i++) {
        if (filtered[i] !== 0) {
            compact.push(filtered[i]);
            if (mergedIndices.includes(i)) {
                finalMergedIndices.push(compactIdx);
            }
            compactIdx++;
        }
    }

    while (compact.length < SIZE) {
        compact.push(0);
    }

    return { line: compact, gained, maxMerged, mergedIndices: finalMergedIndices };
}

function hasAvailableMoves() {
    for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
            if (board[r][c] === 0) return true;
            if (c < SIZE - 1 && board[r][c] === board[r][c + 1]) return true;
            if (r < SIZE - 1 && board[r][c] === board[r + 1][c]) return true;
        }
    }
    return false;
}

function hasReached2048() {
    for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
            if (board[r][c] >= 2048) return true;
        }
    }
    return false;
}

function checkWinOrOver() {
    if (!wonShown && hasReached2048()) {
        wonShown = true;
        playWinSound();
        document.getElementById("win-score").textContent = score;
        document.getElementById("win-overlay").classList.remove("hidden");
        return;
    }

    if (!hasAvailableMoves()) {
        isGameOver = true;
        playGameOverSound();
        updatePowerUI();
        document.getElementById("final-score").textContent = score;
        document.getElementById("game-over-overlay").classList.remove("hidden");
    }
}

function rewardPowerUps(highestMerged) {
    if (highestMerged >= 64 && highestMerged < 128) {
        powerUps.smash++;
    } else if (highestMerged >= 128 && highestMerged < 256) {
        powerUps.shuffle++;
    } else if (highestMerged >= 256) {
        powerUps.boost++;
    } else if (streak > 0 && streak % 5 === 0) {
        powerUps.boost++;
    }
}

function move(direction) {
    if (isGameOver) return;
    if (activePower) {
        activePower = null;
        updatePowerUI();
    }

    const snapshotBoard = cloneBoard(board);
    const snapshotScore = score;
    const snapshotStreak = streak;
    const snapshotPowers = { ...powerUps };

    let changed = false;
    let totalGained = 0;
    let highestMerged = 0;
    const mergedPositions = [];

    if (direction === "left" || direction === "right") {
        for (let r = 0; r < SIZE; r++) {
            const old = [...board[r]];
            const working = direction === "right" ? [...board[r]].reverse() : [...board[r]];
            const res = slideLine(working);
            const nextRow = direction === "right" ? res.line.reverse() : res.line;

            if (old.some((v, idx) => v !== nextRow[idx])) changed = true;
            board[r] = nextRow;
            totalGained += res.gained;
            if (res.maxMerged > highestMerged) highestMerged = res.maxMerged;

            res.mergedIndices.forEach((idx) => {
                const c = direction === "right" ? SIZE - 1 - idx : idx;
                mergedPositions.push({ r, c });
            });
        }
    } else {
        for (let c = 0; c < SIZE; c++) {
            const old = [board[0][c], board[1][c], board[2][c], board[3][c]];
            const working = direction === "down" ? [...old].reverse() : [...old];
            const res = slideLine(working);
            const nextCol = direction === "down" ? res.line.reverse() : res.line;

            if (old.some((v, idx) => v !== nextCol[idx])) changed = true;
            for (let r = 0; r < SIZE; r++) board[r][c] = nextCol[r];
            totalGained += res.gained;
            if (res.maxMerged > highestMerged) highestMerged = res.maxMerged;

            res.mergedIndices.forEach((idx) => {
                const r = direction === "down" ? SIZE - 1 - idx : idx;
                mergedPositions.push({ r, c });
            });
        }
    }

    if (!changed) return;

    previousState = {
        board: snapshotBoard,
        score: snapshotScore,
        streak: snapshotStreak,
        powerUps: snapshotPowers
    };
    document.getElementById("undo-btn").disabled = false;

    if (totalGained > 0) {
        streak++;
        const comboBonus = streak >= 3 ? Math.round(totalGained * 0.25) : 0;
        const pointsEarned = totalGained + comboBonus;
        score += pointsEarned;
        rewardPowerUps(highestMerged);
        updateScores(pointsEarned);
        playMergeSound(highestMerged);
    } else {
        streak = 0;
        playMoveSound();
    }

    updateComboUI();
    updatePowerUI();

    const spawned = addNumber();
    drawBoard(spawned ? [spawned] : [], mergedPositions);
    checkWinOrOver();
}

document.addEventListener("keydown", (e) => {
    const keyMap = {
        ArrowLeft: "left", a: "left", A: "left",
        ArrowRight: "right", d: "right", D: "right",
        ArrowUp: "up", w: "up", W: "up",
        ArrowDown: "down", s: "down", S: "down"
    };
    const dir = keyMap[e.key];
    if (dir) {
        e.preventDefault();
        move(dir);
    }
});

let touchStartX = 0;
let touchStartY = 0;
const boardEl = document.getElementById("board");

boardEl.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
}, { passive: true });

boardEl.addEventListener("touchend", (e) => {
    if (e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (Math.max(absX, absY) < 24) return;
    if (absX > absY) move(dx > 0 ? "right" : "left");
    else move(dy > 0 ? "down" : "up");
}, { passive: true });

document.getElementById("power-smash").addEventListener("click", () => {
    if (isGameOver || powerUps.smash <= 0) return;
    activePower = activePower === "smash" ? null : "smash";
    updatePowerUI();
    drawBoard([], []);
});

document.getElementById("power-boost").addEventListener("click", () => {
    if (isGameOver || powerUps.boost <= 0) return;
    activePower = activePower === "boost" ? null : "boost";
    updatePowerUI();
    drawBoard([], []);
});

document.getElementById("power-shuffle").addEventListener("click", useShufflePower);
document.getElementById("sound-toggle").addEventListener("click", toggleSound);
document.getElementById("undo-btn").addEventListener("click", undoMove);
document.getElementById("restart-btn").addEventListener("click", startGame);
document.getElementById("try-again-btn").addEventListener("click", startGame);
document.getElementById("win-restart-btn").addEventListener("click", startGame);
document.getElementById("keep-playing-btn").addEventListener("click", () => {
    document.getElementById("win-overlay").classList.add("hidden");
});

updateSoundButton();
startGame();
