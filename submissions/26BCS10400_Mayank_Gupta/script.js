// Word bank & sentence pieces for dynamic test generation
const WORD_BANK = [
    "time", "year", "people", "way", "day", "man", "thing", "woman", "life", "child",
    "world", "school", "state", "family", "student", "group", "country", "problem", "hand",
    "part", "place", "case", "week", "company", "system", "program", "question", "work",
    "number", "night", "point", "home", "water", "room", "mother", "area", "money", "story",
    "fact", "month", "lot", "right", "study", "book", "eye", "job", "word", "business",
    "issue", "side", "kind", "head", "house", "service", "friend", "father", "power", "hour",
    "game", "line", "end", "member", "law", "car", "city", "community", "name", "president",
    "team", "minute", "idea", "kid", "body", "information", "back", "parent", "face", "others",
    "level", "office", "door", "health", "person", "art", "war", "history", "party", "result",
    "change", "morning", "reason", "research", "girl", "guy", "moment", "air", "teacher", "force",
    "education", "light", "sound", "music", "river", "mountain", "forest", "ocean", "dream",
    "focus", "build", "create", "learn", "write", "speak", "listen", "travel", "explore", "design",
    "simple", "clean", "quick", "smart", "bright", "strong", "calm", "clear", "modern", "steady",
    "code", "logic", "event", "input", "value", "class", "style", "index", "array", "object",
    "string", "button", "window", "screen", "border", "shadow", "layout", "render", "update", "state",
    "always", "never", "often", "still", "again", "under", "between", "through", "before", "after",
    "around", "without", "because", "while", "during", "across", "beyond", "toward", "within", "along"
];

const TIME_OPTIONS = [15, 30, 60, 120];
const WORD_OPTIONS = [10, 25, 50, 100];

const STORAGE_KEYS = {
    theme: "typeMasterTheme",
    sound: "typeMasterSound",
    personalBests: "typeMasterPersonalBests"
};

// DOM references
const inputField = document.querySelector("#input-field");
const typingWrapper = document.querySelector("#typing-wrapper");
const wordsViewport = document.querySelector("#words-viewport");
const wordsContainer = document.querySelector("#words-container");
const caretEl = document.querySelector("#caret");

const timerDisplay = document.querySelector("#timer-display");
const progressLabel = document.querySelector("#progress-label");
const liveWpmEl = document.querySelector("#live-wpm");
const liveAccEl = document.querySelector("#live-acc");
const pbValueEl = document.querySelector("#pb-value");

const subOptionsEl = document.querySelector("#sub-options");
const modeButtons = document.querySelectorAll("[data-mode]");
const modifierButtons = document.querySelectorAll("[data-modifier]");
const resetBtn = document.querySelector("#reset-btn");
const resultsRestartBtn = document.querySelector("#results-restart-btn");
const themeSelect = document.querySelector("#theme-select");
const soundToggleBtn = document.querySelector("#sound-toggle");
const soundIconEl = document.querySelector("#sound-icon");
const soundLabelEl = document.querySelector("#sound-label");

const testSection = document.querySelector("#test-section");
const resultsSection = document.querySelector("#results-section");
const resultsModeLabel = document.querySelector("#results-mode-label");
const newPbBanner = document.querySelector("#new-pb-banner");
const resWpmEl = document.querySelector("#res-wpm");
const resAccEl = document.querySelector("#res-acc");
const resRawEl = document.querySelector("#res-raw");
const resCharsEl = document.querySelector("#res-chars");
const resConsistencyEl = document.querySelector("#res-consistency");
const resTimeEl = document.querySelector("#res-time");

// Dynamic letter collection (re-selected whenever text is rendered)
let allLetters = document.querySelectorAll(".letter");

// App state
let mode = "time"; // "time" | "words"
let timeLimit = 30;
let wordLimit = 25;
let modifiers = {
    punctuation: false,
    numbers: false
};
let soundEnabled = false;

let targetText = "";
let testStarted = false;
let testFinished = false;
let timerInterval = null;
let startTimeMs = 0;
let elapsedSeconds = 0;
let remainingSeconds = timeLimit;
let wpmSamples = [];
let keystrokeStats = {
    totalKeystrokes: 0,
    correctKeystrokes: 0,
    extraCount: 0
};
let prevInputValue = "";
let tabPressed = false;
let caretIdleTimeout = null;
let audioCtx = null;

// --- Persistence Helpers ---
function loadPersonalBests() {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.personalBests);
        return raw ? JSON.parse(raw) : {};
    } catch {
        return {};
    }
}

function savePersonalBests(data) {
    try {
        localStorage.setItem(STORAGE_KEYS.personalBests, JSON.stringify(data));
    } catch {
        // Ignore storage quota errors
    }
}

function getCurrentModeKey() {
    const base = mode === "time" ? `time-${timeLimit}` : `words-${wordLimit}`;
    const mods = [];
    if (modifiers.punctuation) mods.push("p");
    if (modifiers.numbers) mods.push("n");
    return mods.length ? `${base}-${mods.join("")}` : base;
}

function updatePersonalBestDisplay() {
    const bests = loadPersonalBests();
    const key = getCurrentModeKey();
    pbValueEl.textContent = bests[key] !== undefined ? bests[key] : "--";
}

function applyTheme(theme) {
    const allowed = ["serika-dark", "dracula", "nord", "light"];
    const safeTheme = allowed.includes(theme) ? theme : "serika-dark";
    document.body.setAttribute("data-theme", safeTheme);
    themeSelect.value = safeTheme;
    try {
        localStorage.setItem(STORAGE_KEYS.theme, safeTheme);
    } catch {
        // Ignore storage errors
    }
}

function updateSoundUI() {
    soundToggleBtn.setAttribute("aria-pressed", String(soundEnabled));
    soundIconEl.textContent = soundEnabled ? "🔊" : "🔇";
    soundLabelEl.textContent = soundEnabled ? "Sound On" : "Sound Off";
}

// --- Web Audio Keystroke Feedback ---
function playKeySound(isError) {
    if (!soundEnabled) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    if (!audioCtx) {
        audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
        audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    oscillator.type = isError ? "sawtooth" : "triangle";
    oscillator.frequency.setValueAtTime(isError ? 180 : 520 + Math.random() * 80, now);
    oscillator.frequency.exponentialRampToValueAtTime(isError ? 110 : 180, now + 0.045);

    gain.gain.setValueAtTime(isError ? 0.06 : 0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    oscillator.connect(gain);
    gain.connect(audioCtx.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.055);
}

// --- Word / Text Generation ---
function generateWords(count) {
    const result = [];
    const punctEndings = [".", ",", "!", "?", ";", ":"];

    for (let i = 0; i < count; i++) {
        let word;
        const insertNumber = modifiers.numbers && Math.random() < 0.14;

        if (insertNumber) {
            word = String(Math.floor(Math.random() * 9999));
        } else {
            word = WORD_BANK[Math.floor(Math.random() * WORD_BANK.length)];
        }

        if (modifiers.punctuation) {
            const startSentence = i === 0 || (result[i - 1] && /[.!?]$/.test(result[i - 1]));
            if (startSentence && !insertNumber) {
                word = word.charAt(0).toUpperCase() + word.slice(1);
            } else if (Math.random() < 0.2) {
                const ending = punctEndings[Math.floor(Math.random() * punctEndings.length)];
                word += ending;
            }
        }

        result.push(word);
    }

    if (modifiers.punctuation && result.length > 0 && !/[.!?]$/.test(result[result.length - 1])) {
        result[result.length - 1] += ".";
    }

    return result.join(" ");
}

function renderText(text) {
    targetText = text;

    // Remove previous letter spans while keeping the animated caret element
    wordsContainer.innerHTML = "";
    wordsContainer.appendChild(caretEl);
    wordsContainer.style.transform = "translateY(0)";

    const fragment = document.createDocumentFragment();
    for (let i = 0; i < text.length; i++) {
        const span = document.createElement("span");
        span.classList.add("letter");
        span.textContent = text[i];
        fragment.appendChild(span);
    }

    wordsContainer.appendChild(fragment);
    allLetters = document.querySelectorAll(".letter");

    if (allLetters.length > 0) {
        allLetters[0].classList.add("current");
    }

    positionCaret(0);
}

function appendMoreWords(extraCount) {
    const addition = " " + generateWords(extraCount);
    targetText += addition;

    const fragment = document.createDocumentFragment();
    for (let i = 0; i < addition.length; i++) {
        const span = document.createElement("span");
        span.classList.add("letter");
        span.textContent = addition[i];
        fragment.appendChild(span);
    }

    wordsContainer.appendChild(fragment);
    allLetters = document.querySelectorAll(".letter");
}

// --- Sub-Options Rendering ---
function renderSubOptions() {
    subOptionsEl.innerHTML = "";
    const options = mode === "time" ? TIME_OPTIONS : WORD_OPTIONS;
    const activeVal = mode === "time" ? timeLimit : wordLimit;

    options.forEach((value) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "mode-btn";
        btn.textContent = mode === "time" ? `${value}s` : String(value);

        const isActive = value === activeVal;
        if (isActive) btn.classList.add("active");
        btn.setAttribute("aria-pressed", String(isActive));

        btn.addEventListener("click", () => {
            if (mode === "time") {
                timeLimit = value;
            } else {
                wordLimit = value;
            }
            renderSubOptions();
            resetTest();
        });

        subOptionsEl.appendChild(btn);
    });
}

// --- Caret & Auto-Scroll ---
function positionCaret(index) {
    if (allLetters.length === 0) return;

    const clampedIndex = Math.max(0, Math.min(index, allLetters.length - 1));
    const currentLetter = allLetters[clampedIndex];
    const lineHeight = parseFloat(getComputedStyle(wordsContainer).lineHeight) || 48;

    let x = currentLetter.offsetLeft;
    const y = currentLetter.offsetTop;

    // If user typed past the last character, put caret on the right edge of the last span
    if (index >= allLetters.length) {
        x += currentLetter.offsetWidth;
    }

    caretEl.style.transform = `translate(${x}px, ${y}px)`;

    // Keep active line within the visible viewport by scrolling smoothly
    const currentLine = Math.floor(y / lineHeight);
    const scrollLines = Math.max(0, currentLine - 1);
    wordsContainer.style.transform = `translateY(-${scrollLines * lineHeight}px)`;
}

function pulseCaretSolid() {
    caretEl.classList.add("is-typing");
    clearTimeout(caretIdleTimeout);
    caretIdleTimeout = setTimeout(() => {
        caretEl.classList.remove("is-typing");
    }, 450);
}

// --- Core Typing Logic (Edge-case safe) ---
function updateLetterDetails(input) {
    const length = allLetters.length;
    if (length === 0) return;

    // Re-evaluate every letter cleanly so Backspace, selection delete, and paste all work
    for (let i = 0; i < length; i++) {
        const letterEl = allLetters[i];
        letterEl.classList.remove("correct", "incorrect", "space-incorrect", "current");

        if (i < input.length) {
            if (input[i] === letterEl.textContent) {
                letterEl.classList.add("correct");
            } else {
                letterEl.classList.add("incorrect");
                if (letterEl.textContent === " ") {
                    letterEl.classList.add("space-incorrect");
                }
            }
        }
    }

    // Place .current safely without ever hitting -1 or out-of-bounds
    const nextLetterIndex = Math.min(input.length, length - 1);
    if (input.length < length) {
        allLetters[nextLetterIndex].classList.add("current");
    }

    // Track extra characters typed past the end of the text
    keystrokeStats.extraCount = Math.max(0, input.length - length);

    positionCaret(input.length);
}

// --- Stats Calculations ---
function getCharacterCounts(input) {
    let correct = 0;
    let incorrect = 0;
    const comparable = Math.min(input.length, allLetters.length);

    for (let i = 0; i < comparable; i++) {
        if (input[i] === allLetters[i].textContent) {
            correct++;
        } else {
            incorrect++;
        }
    }

    const extra = Math.max(0, input.length - allLetters.length);
    const missed = Math.max(0, allLetters.length - input.length);
    return { correct, incorrect, extra, missed };
}

function getElapsedSecondsLive() {
    if (!testStarted) return 0;
    return Math.max((performance.now() - startTimeMs) / 1000, 0.001);
}

function calculateWpm(correctChars, seconds) {
    if (seconds <= 0) return 0;
    const minutes = seconds / 60;
    return Math.max(0, Math.round(correctChars / 5 / minutes));
}

function calculateAccuracy() {
    if (keystrokeStats.totalKeystrokes === 0) return 100;
    return Math.max(
        0,
        Math.min(100, Math.round((keystrokeStats.correctKeystrokes / keystrokeStats.totalKeystrokes) * 100))
    );
}

function calculateConsistency(samples) {
    if (samples.length < 2) return 100;
    const mean = samples.reduce((sum, v) => sum + v, 0) / samples.length;
    if (mean === 0) return 0;
    const variance = samples.reduce((sum, v) => sum + (v - mean) ** 2, 0) / samples.length;
    const stdDev = Math.sqrt(variance);
    const cv = stdDev / mean;
    return Math.max(0, Math.min(100, Math.round(100 * (1 - cv))));
}

function updateLiveStats() {
    const input = inputField.value;
    const { correct } = getCharacterCounts(input);
    const seconds = getElapsedSecondsLive();

    const wpm = testStarted ? calculateWpm(correct, seconds) : 0;
    const acc = calculateAccuracy();

    liveWpmEl.textContent = String(wpm);
    liveAccEl.textContent = `${acc}%`;

    if (mode === "time") {
        progressLabel.textContent = "time";
        timerDisplay.textContent = String(remainingSeconds);
    } else {
        progressLabel.textContent = "words";
        const typedWords = input.trim().length === 0 ? 0 : input.trim().split(/\s+/).length;
        timerDisplay.textContent = `${Math.min(typedWords, wordLimit)}/${wordLimit}`;
    }
}

// --- Timer Control ---
function startTimer() {
    if (testStarted || testFinished) return;
    testStarted = true;
    startTimeMs = performance.now();
    elapsedSeconds = 0;
    remainingSeconds = timeLimit;
    wpmSamples = [];

    timerInterval = setInterval(() => {
        elapsedSeconds++;
        const { correct } = getCharacterCounts(inputField.value);
        wpmSamples.push(calculateWpm(correct, elapsedSeconds));

        if (mode === "time") {
            remainingSeconds = Math.max(0, timeLimit - elapsedSeconds);
            timerDisplay.textContent = String(remainingSeconds);
            updateLiveStats();

            if (remainingSeconds <= 0) {
                finishTest();
            }
        } else {
            updateLiveStats();
        }
    }, 1000);
}

function stopTimer() {
    if (timerInterval !== null) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
}

function finishTest() {
    if (testFinished) return;
    testFinished = true;
    stopTimer();
    inputField.blur();
    inputField.disabled = true;

    const totalSeconds = mode === "time"
        ? timeLimit
        : Math.max((performance.now() - startTimeMs) / 1000, 0.5);

    const input = inputField.value;
    const { correct, incorrect, extra, missed } = getCharacterCounts(input);

    const netWpm = calculateWpm(correct, totalSeconds);
    const rawWpm = calculateWpm(input.length, totalSeconds);
    const acc = calculateAccuracy();
    const consistency = calculateConsistency(wpmSamples);

    // Save personal best per mode
    const bests = loadPersonalBests();
    const modeKey = getCurrentModeKey();
    const prevBest = bests[modeKey];
    const isNewBest = netWpm > 0 && (prevBest === undefined || netWpm > prevBest);
    if (isNewBest) {
        bests[modeKey] = netWpm;
        savePersonalBests(bests);
        updatePersonalBestDisplay();
    }

    // Populate results view
    const modeDescParts = [mode === "time" ? `time ${timeLimit}s` : `words ${wordLimit}`];
    if (modifiers.punctuation) modeDescParts.push("punctuation");
    if (modifiers.numbers) modeDescParts.push("numbers");
    resultsModeLabel.textContent = modeDescParts.join(" · ");

    resWpmEl.textContent = String(netWpm);
    resAccEl.textContent = `${acc}%`;
    resRawEl.textContent = String(rawWpm);
    resCharsEl.textContent = `${correct} / ${incorrect} / ${extra} / ${missed}`;
    resConsistencyEl.textContent = `${consistency}%`;
    resTimeEl.textContent = `${Math.round(totalSeconds)}s`;
    newPbBanner.classList.toggle("hidden", !isNewBest);

    testSection.classList.add("hidden");
    resultsSection.classList.remove("hidden");
    resultsRestartBtn.focus();
}

function resetTest() {
    stopTimer();
    testStarted = false;
    testFinished = false;
    startTimeMs = 0;
    elapsedSeconds = 0;
    remainingSeconds = timeLimit;
    wpmSamples = [];
    prevInputValue = "";
    tabPressed = false;
    keystrokeStats = {
        totalKeystrokes: 0,
        correctKeystrokes: 0,
        extraCount: 0
    };

    inputField.disabled = false;
    inputField.value = "";

    const initialCount = mode === "time" ? Math.max(45, timeLimit * 2) : wordLimit;
    renderText(generateWords(initialCount));

    testSection.classList.remove("hidden");
    resultsSection.classList.add("hidden");

    updatePersonalBestDisplay();
    updateLiveStats();
    inputField.focus();
}

// --- Event Listeners ---
inputField.addEventListener("input", () => {
    if (testFinished) return;

    const inputValue = inputField.value;

    // Prevent typing before the test starts on empty backspace
    if (!testStarted && inputValue.length > 0) {
        startTimer();
    }

    // Track newly inserted character for accurate keystroke-based accuracy & sound
    if (inputValue.length > prevInputValue.length) {
        const idx = inputValue.length - 1;
        const expectedChar = idx < allLetters.length ? allLetters[idx].textContent : null;
        const isCorrect = expectedChar !== null && inputValue[idx] === expectedChar;
        keystrokeStats.totalKeystrokes++;
        if (isCorrect) {
            keystrokeStats.correctKeystrokes++;
        }
        playKeySound(!isCorrect);
    }

    prevInputValue = inputValue;
    pulseCaretSolid();

    // In time mode, seamlessly append more words before user reaches the end
    if (mode === "time" && allLetters.length - inputValue.length < 30) {
        appendMoreWords(30);
    }

    updateLetterDetails(inputValue);
    updateLiveStats();

    // Finish words mode when all characters have been typed
    if (mode === "words" && inputValue.length >= allLetters.length && allLetters.length > 0) {
        finishTest();
    }
});

inputField.addEventListener("focus", () => {
    typingWrapper.classList.add("is-focused");
    typingWrapper.classList.remove("is-blurred");
    positionCaret(inputField.value.length);
});

inputField.addEventListener("blur", () => {
    typingWrapper.classList.remove("is-focused");
    if (!testFinished) {
        typingWrapper.classList.add("is-blurred");
    }
});

typingWrapper.addEventListener("click", () => {
    if (!testFinished) {
        inputField.focus();
    }
});

// Keyboard shortcuts: Esc or Tab + Enter to restart, Backspace sound feedback
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        event.preventDefault();
        resetTest();
        return;
    }

    if (event.key === "Tab") {
        event.preventDefault();
        tabPressed = true;
        return;
    }

    if (event.key === "Enter" && tabPressed) {
        event.preventDefault();
        tabPressed = false;
        resetTest();
        return;
    }

    tabPressed = false;

    // Auto-focus typing input when user begins typing a character key directly
    if (
        !testFinished &&
        document.activeElement !== inputField &&
        document.activeElement.tagName !== "SELECT" &&
        document.activeElement.tagName !== "BUTTON" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        event.key.length === 1
    ) {
        inputField.focus();
    }
});

modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
        const selectedMode = btn.dataset.mode;
        if (selectedMode === mode) return;
        mode = selectedMode;

        modeButtons.forEach((b) => {
            const active = b.dataset.mode === mode;
            b.classList.toggle("active", active);
            b.setAttribute("aria-pressed", String(active));
        });

        renderSubOptions();
        resetTest();
    });
});

modifierButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
        const mod = btn.dataset.modifier;
        modifiers[mod] = !modifiers[mod];
        btn.setAttribute("aria-pressed", String(modifiers[mod]));
        resetTest();
    });
});

resetBtn.addEventListener("click", resetTest);
resultsRestartBtn.addEventListener("click", resetTest);

themeSelect.addEventListener("change", (event) => {
    applyTheme(event.target.value);
});

soundToggleBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    updateSoundUI();
    try {
        localStorage.setItem(STORAGE_KEYS.sound, String(soundEnabled));
    } catch {
        // Ignore storage errors
    }
    if (soundEnabled) {
        playKeySound(false);
    }
});

window.addEventListener("resize", () => {
    positionCaret(inputField.value.length);
});

// Initialize on DOMContentLoaded
document.addEventListener("DOMContentLoaded", () => {
    try {
        const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
        if (savedTheme) applyTheme(savedTheme);
        soundEnabled = localStorage.getItem(STORAGE_KEYS.sound) === "true";
    } catch {
        // Ignore storage errors
    }

    updateSoundUI();
    renderSubOptions();
    resetTest();
});


inputField.addEventListener("focus", () => {
    typingWrapper.classList.add("is-focused");
    typingWrapper.classList.remove("is-blurred");
    positionCaret(inputField.value.length);
});

inputField.addEventListener("blur", () => {
    typingWrapper.classList.remove("is-focused");
    if (!testFinished) {
        typingWrapper.classList.add("is-blurred");
    }
});

typingWrapper.addEventListener("click", () => {
    if (!testFinished) {
        inputField.focus();
    }
});

// Keyboard shortcuts: Esc or Tab + Enter to restart, Backspace sound feedback
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        event.preventDefault();
        resetTest();
        return;
    }

    if (event.key === "Tab") {
        event.preventDefault();
        tabPressed = true;
        return;
    }

    if (event.key === "Enter" && tabPressed) {
        event.preventDefault();
        tabPressed = false;
        resetTest();
        return;
    }

    tabPressed = false;

    // Auto-focus typing input when user begins typing a character key directly
    if (
        !testFinished &&
        document.activeElement !== inputField &&
        document.activeElement.tagName !== "SELECT" &&
        document.activeElement.tagName !== "BUTTON" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        event.key.length === 1
    ) {
        inputField.focus();
    }
});

modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
        const selectedMode = btn.dataset.mode;
        if (selectedMode === mode) return;
        mode = selectedMode;

        modeButtons.forEach((b) => {
            const active = b.dataset.mode === mode;
            b.classList.toggle("active", active);
            b.setAttribute("aria-pressed", String(active));
        });

        renderSubOptions();
        resetTest();
    });
});

modifierButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
        const mod = btn.dataset.modifier;
        modifiers[mod] = !modifiers[mod];
        btn.setAttribute("aria-pressed", String(modifiers[mod]));
        resetTest();
    });
});

resetBtn.addEventListener("click", resetTest);
resultsRestartBtn.addEventListener("click", resetTest);

themeSelect.addEventListener("change", (event) => {
    applyTheme(event.target.value);
});

soundToggleBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    updateSoundUI();
    try {
        localStorage.setItem(STORAGE_KEYS.sound, String(soundEnabled));
    } catch {
        // Ignore storage errors
    }
    if (soundEnabled) {
        playKeySound(false);
    }
});

window.addEventListener("resize", () => {
    positionCaret(inputField.value.length);
});

// Initialize on DOMContentLoaded
document.addEventListener("DOMContentLoaded", () => {
    try {
        const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
        if (savedTheme) applyTheme(savedTheme);
        soundEnabled = localStorage.getItem(STORAGE_KEYS.sound) === "true";
    } catch {
        // Ignore storage errors
    }

    updateSoundUI();
    renderSubOptions();
    resetTest();
});