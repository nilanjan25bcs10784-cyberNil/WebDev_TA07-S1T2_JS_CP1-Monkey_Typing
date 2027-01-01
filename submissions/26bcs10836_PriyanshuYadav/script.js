const words = ['the','be','of','and','a','to','in','he','have','it','that','for','they','with','as','not',
    'on','she','at','by','this','we','you','do','but','from','or','which','one','would','all','will',
    'there','say','who','make','when','can','more','if','no','man','out','other','so','what','time','up',
    'go','about','than','into','could','state','only','new','year','some','take','come','these','know',
    'see','use','get','like','then','first','any','work','now','may','such','give','over','think'];
const themes = ['serika dark', 'dracula', 'nord', 'light'];

const $ = (id) => document.querySelector(id);
const wordsBox = $('#words');
const inputField = $('#input-field');
const timerBox = $('#timer');
const resultBox = $('#result');
const modeButtons = document.querySelectorAll('.time-btn');

let allLetters = [];
let caret;
let text = '';
let mode = 'time';
let duration = 30;
let wordCount = 25;
let punctuation = false;
let numbers = false;
let timer = null;
let startTime = 0;
let seconds = 0;
let previousValue = '';
let keystrokes = 0;
let mistakes = 0;
let lastKeystrokes = 0;
let samples = [];
let tabPressed = false;
let muted = false;
let audio = null;
let themeIndex = 0;

// localStorage can be blocked, so wrap it
function load(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
}
function save(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* ignore */ }
}

function randomItem(list) {
    return list[Math.floor(Math.random() * list.length)];
}

function makeText(count) {
    const list = [];
    let capital = punctuation;
    for (let i = 0; i < count; i++) {
        let word = randomItem(words);
        if (numbers && (i % 6 === 2 || Math.random() < 0.1)) word = String(Math.floor(Math.random() * 1000));
        if (punctuation) {
            if (capital) word = word[0].toUpperCase() + word.slice(1);
            capital = false;
            const chance = Math.random();
            if (chance < 0.08 || i === count - 1) {
                word += randomItem(['.', '?', '!']);
                capital = true;
            } else if (chance < 0.18) {
                word += ',';
            }
        }
        list.push(word);
    }
    return list.join(' ');
}

// One <span class="letter"> per character, plus the caret
function renderText() {
    wordsBox.innerHTML = '';
    for (const character of text) {
        const span = document.createElement('span');
        span.classList.add('letter');
        span.textContent = character;
        wordsBox.appendChild(span);
    }
    caret = document.createElement('div');
    caret.id = 'caret';
    wordsBox.appendChild(caret);
    allLetters = document.querySelectorAll('.letter');
}

function moveCaret(index) {
    // After the last letter, sit at its right edge
    const letter = allLetters[Math.min(index, allLetters.length - 1)];
    if (!letter) return;
    const atEnd = index >= allLetters.length;
    if (!atEnd) letter.classList.add('current');
    caret.style.left = letter.offsetLeft + (atEnd ? letter.offsetWidth : 0) + 'px';
    caret.style.top = letter.offsetTop + 'px';
    wordsBox.scrollTop = letter.offsetTop - allLetters[0].offsetTop - 50;
}

// Re-checks every letter, so Backspace and clearing the input just work
function updateLetterDetails(input) {
    allLetters.forEach(function (letter, i) {
        letter.classList.remove('current', 'correct', 'incorrect');
        if (i < input.length) {
            letter.classList.add(input[i] === text[i] ? 'correct' : 'incorrect');
        }
    });
    moveCaret(input.length);
}

function updateCounter() {
    if (mode === 'time') {
        timerBox.textContent = Math.max(duration - seconds, 0);
    } else {
        const typed = inputField.value;
        const done = typed.length >= text.length
            ? wordCount
            : text.slice(0, typed.length).split(' ').length - 1;
        timerBox.textContent = done + '/' + wordCount;
    }
}

function startTest() {
    clearInterval(timer);
    timer = null;
    seconds = keystrokes = mistakes = lastKeystrokes = 0;
    samples = [];
    previousValue = '';
    resultBox.textContent = '';

    text = makeText(mode === 'time' ? 400 : wordCount);
    renderText();

    inputField.value = '';
    inputField.disabled = false;
    inputField.maxLength = text.length;
    wordsBox.scrollTop = 0;
    updateLetterDetails('');
    updateCounter();
    inputField.focus();
}

function startTimer() {
    startTime = Date.now();
    timer = setInterval(function () {
        seconds++;
        samples.push((keystrokes - lastKeystrokes) * 12); // chars per second -> WPM
        lastKeystrokes = keystrokes;
        updateCounter();
        if (mode === 'time' && seconds >= duration) endTest();
    }, 1000);
}

// 100% means a perfectly even speed
function getConsistency() {
    if (samples.length < 2) return '-';
    const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
    if (mean === 0) return '0%';
    const variance = samples.reduce((a, b) => a + (b - mean) ** 2, 0) / samples.length;
    return Math.max(0, Math.round(100 - (Math.sqrt(variance) / mean) * 100)) + '%';
}

function endTest() {
    clearInterval(timer);
    inputField.disabled = true;

    const typed = inputField.value;
    let correct = 0, incorrect = 0, extra = 0;
    for (let i = 0; i < typed.length; i++) {
        if (typed[i] === text[i]) correct++;
        else if (text[i] === ' ') extra++; // typed past the end of a word
        else incorrect++;
    }

    const elapsed = Math.max((Date.now() - startTime) / 1000, 1);
    const minutes = (mode === 'time' ? Math.min(elapsed, duration) : elapsed) / 60;
    const raw = Math.round(keystrokes / 5 / minutes);
    const net = Math.round(correct / 5 / minutes);
    const accuracy = keystrokes ? Math.round((keystrokes - mistakes) / keystrokes * 100) : 0;

    const key = 'pb-' + mode + '-' + (mode === 'time' ? duration : wordCount);
    const best = Math.max(net, Number(load(key)) || 0);
    save(key, best);

    const stats = {
        'Net WPM': net,
        'Raw WPM': raw,
        'Accuracy': accuracy + '%',
        'Consistency': getConsistency(),
        'Correct / incorrect / extra': correct + ' / ' + incorrect + ' / ' + extra,
        'Personal best (WPM)': best
    };
    resultBox.innerHTML = '';
    for (const label in stats) {
        const item = document.createElement('div');
        item.innerHTML = '<small>' + label + '</small>' + stats[label];
        resultBox.appendChild(item);
    }
}

function playSound(isError) {
    if (muted) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    audio = audio || new AudioContext();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = isError ? 150 : 600;
    gain.gain.value = 0.04;
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.03);
}

inputField.addEventListener('input', function () {
    const value = inputField.value;
    if (timer === null && value.length > 0) startTimer();

    // count only newly typed characters
    let isError = false;
    for (let i = previousValue.length; i < value.length; i++) {
        keystrokes++;
        if (value[i] !== text[i]) {
            mistakes++;
            isError = true;
        }
    }
    previousValue = value;
    playSound(isError);
    updateLetterDetails(value);
    if (mode === 'words') updateCounter();
    if (value.length >= text.length) endTest();
});

// Typing only happens at the end, so block cursor movement and paste
inputField.addEventListener('keydown', function (event) {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
    }
});
inputField.addEventListener('paste', (event) => event.preventDefault());

inputField.addEventListener('focus', () => wordsBox.classList.remove('blurred'));
inputField.addEventListener('blur', () => wordsBox.classList.add('blurred'));
wordsBox.addEventListener('click', () => inputField.focus());

// Esc, or Tab then Enter, restarts
document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' || (event.key === 'Enter' && tabPressed)) {
        event.preventDefault();
        tabPressed = false;
        startTest();
    } else if (event.key === 'Tab') {
        event.preventDefault();
        tabPressed = true;
    } else {
        tabPressed = false;
    }
});

function setMode(newMode) {
    mode = newMode;
    const options = mode === 'time' ? [15, 30, 60, 120] : [10, 25, 50, 100];
    const selected = mode === 'time' ? duration : wordCount;
    modeButtons.forEach(function (button, i) {
        button.textContent = options[i];
        button.classList.toggle('active', options[i] === selected);
    });
    $('#time-btn').classList.toggle('active', mode === 'time');
    $('#words-btn').classList.toggle('active', mode === 'words');
    startTest();
}

function setTheme(index) {
    themeIndex = index;
    document.body.dataset.theme = themes[index];
    $('#theme-btn').textContent = '🎨 ' + themes[index];
    save('theme', index);
}

document.addEventListener('DOMContentLoaded', function () {
    $('#reload-btn').addEventListener('click', startTest);
    $('#time-btn').addEventListener('click', () => setMode('time'));
    $('#words-btn').addEventListener('click', () => setMode('words'));

    modeButtons.forEach(function (button) {
        button.addEventListener('click', function () {
            if (mode === 'time') duration = Number(button.textContent);
            else wordCount = Number(button.textContent);
            setMode(mode);
        });
    });

    $('#punctuation-btn').addEventListener('click', function () {
        punctuation = !punctuation;
        this.classList.toggle('active', punctuation);
        startTest();
    });
    $('#numbers-btn').addEventListener('click', function () {
        numbers = !numbers;
        this.classList.toggle('active', numbers);
        startTest();
    });

    $('#theme-btn').addEventListener('click', function () {
        setTheme((themeIndex + 1) % themes.length);
        inputField.focus();
    });
    $('#sound-btn').addEventListener('click', function () {
        muted = !muted;
        this.textContent = muted ? '🔇 sound off' : '🔊 sound on';
        inputField.focus();
    });

    window.addEventListener('resize', () => updateLetterDetails(inputField.value));
    document.fonts.ready.then(() => updateLetterDetails(inputField.value));

    setTheme(Number(load('theme')) % themes.length || 0);
    startTest();
});