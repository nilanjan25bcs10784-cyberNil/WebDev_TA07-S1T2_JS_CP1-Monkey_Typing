const SENTENCES = [
    "The quick brown fox jumps over the lazy dog.",
    "Practice makes progress when accuracy comes first.",
    "JavaScript updates the page using DOM events."
];

const TIME_LIMIT = 30;

const typingBox = document.querySelector("#typing-box");
const textDisplay = document.querySelector("#text-display");
const inputField = document.querySelector("#input-field");
const timerEl = document.querySelector("#timer");
const wpmEl = document.querySelector("#wpm");
const accuracyEl = document.querySelector("#accuracy");
const resetBtn = document.querySelector("#reset-btn");

let allLetters = [];
let timeLeft = TIME_LIMIT;
let timerId = null;

function loadSentence() {
    const sentence = SENTENCES[Math.floor(Math.random() * SENTENCES.length)];
    textDisplay.innerHTML = "";

    for (const char of sentence) {
        const span = document.createElement("span");
        span.className = "letter";
        span.textContent = char;
        textDisplay.appendChild(span);
    }

    allLetters = document.querySelectorAll(".letter");
    allLetters[0]?.classList.add("current");
}

function updateStats(correct, typedLength, forceElapsed = false) {
    const elapsed = forceElapsed ? Math.max(1, TIME_LIMIT - timeLeft) : TIME_LIMIT - timeLeft;
    wpmEl.textContent = elapsed > 0 ? Math.round((correct / 5) / (elapsed / 60)) : 0;
    accuracyEl.textContent = typedLength ? Math.round((correct / typedLength) * 100) : 100;
}

function updateLetters() {
    const input = inputField.value;
    let correct = 0;

    allLetters.forEach((letter, i) => {
        letter.classList.remove("correct", "incorrect", "current");
        if (i < input.length) {
            const ok = input[i] === letter.textContent;
            letter.classList.add(ok ? "correct" : "incorrect");
            if (ok) correct++;
        }
    });

    if (input.length < allLetters.length) {
        allLetters[input.length].classList.add("current");
    }

    return correct;
}

function finishTest() {
    clearInterval(timerId);
    timerId = null;
    inputField.disabled = true;
    updateStats(updateLetters(), inputField.value.length, true);
}

function startTimer() {
    if (timerId) return;
    timerId = setInterval(() => {
        timeLeft--;
        timerEl.textContent = timeLeft;
        updateStats(updateLetters(), inputField.value.length);
        if (timeLeft <= 0) finishTest();
    }, 1000);
}

function resetTest() {
    clearInterval(timerId);
    timerId = null;
    timeLeft = TIME_LIMIT;
    inputField.disabled = false;
    inputField.value = "";
    timerEl.textContent = TIME_LIMIT;
    wpmEl.textContent = "0";
    accuracyEl.textContent = "100";
    loadSentence();
    inputField.focus();
}

inputField.addEventListener("input", () => {
    if (inputField.value.length > 0) startTimer();
    updateStats(updateLetters(), inputField.value.length);
    if (inputField.value.length >= allLetters.length) finishTest();
});

inputField.addEventListener("focus", () => typingBox.classList.add("active"));
inputField.addEventListener("blur", () => typingBox.classList.remove("active"));
resetBtn.addEventListener("click", resetTest);
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") resetTest();
});
document.addEventListener("DOMContentLoaded", resetTest);
