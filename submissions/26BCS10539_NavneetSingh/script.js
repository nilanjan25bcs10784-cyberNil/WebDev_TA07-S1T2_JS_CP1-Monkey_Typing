'use strict';

const passages = [
  'Small steps become meaningful progress when you practise with patience and pay attention to the details. Build a steady rhythm, stay relaxed, and let accuracy guide your speed. Every attempt gives you useful feedback.',
  'Technology is most useful when it helps people solve real problems. A thoughtful idea can become a practical tool through curiosity, careful planning, testing, and a willingness to improve.',
  'Learning a new skill takes time, focus, and repetition. Set a clear goal, work in short sessions, notice your mistakes, and celebrate the progress that comes from consistent practice.',
  'A good journey is not only about reaching a destination. It is also about the choices you make, the people you meet, and the small discoveries that change how you see the world.',
  'Clear communication begins with careful thought. Choose the right words, organise your ideas, and make space for other perspectives. Simple explanations often make difficult topics easier to understand.'
];

const elements = {
  passage: document.querySelector('#passage'),
  input: document.querySelector('#typingInput'),
  wpm: document.querySelector('#wpmValue'),
  accuracy: document.querySelector('#accuracyValue'),
  time: document.querySelector('#timeValue'),
  correct: document.querySelector('#correctValue'),
  attempted: document.querySelector('#attemptedValue'),
  progress: document.querySelector('#progressFill'),
  wordProgress: document.querySelector('#wordProgress'),
  restart: document.querySelector('#restartBtn'),
  finish: document.querySelector('#finishBtn'),
  durationButtons: [...document.querySelectorAll('.duration-btn')],
  resultCard: document.querySelector('#resultCard'),
  resultRestart: document.querySelector('#resultRestartBtn'),
  finalWpm: document.querySelector('#finalWpm'),
  finalAccuracy: document.querySelector('#finalAccuracy'),
  finalCorrect: document.querySelector('#finalCorrect'),
  finalIncorrect: document.querySelector('#finalIncorrect')
};

let targetWords = [];
let duration = 30;
let secondsLeft = duration;
let startedAt = null;
let timerId = null;
let isFinished = false;
let previousPassageIndex = -1;

function normaliseWord(word) {
  return word.toLocaleLowerCase().replace(/[.,!?;:()[\]{}"“”‘’…]/g, '').replace(/[’]/g, "'");
}

function choosePassage() {
  if (passages.length === 1) return passages[0];
  let index;
  do {
    index = Math.floor(Math.random() * passages.length);
  } while (index === previousPassageIndex);
  previousPassageIndex = index;
  return passages[index];
}

function splitTypedWords(value) {
  const trimmed = value.trim();
  return trimmed ? trimmed.split(/\s+/) : [];
}

// A word is scored once the user presses Space after it. At the end of a test,
// a non-empty unfinished final word is also included in the accuracy count.
function getMetrics(includePartial = false) {
  const raw = elements.input.value;
  const tokens = splitTypedWords(raw);
  const endsWithSpace = /\s$/.test(raw);
  const completedCount = includePartial
    ? tokens.length
    : Math.max(0, tokens.length - (endsWithSpace ? 0 : 1));

  let correctWords = 0;
  let incorrectWords = 0;
  for (let i = 0; i < completedCount; i += 1) {
    if (i < targetWords.length && normaliseWord(tokens[i]) === normaliseWord(targetWords[i])) {
      correctWords += 1;
    } else {
      incorrectWords += 1;
    }
  }

  const attemptedWords = correctWords + incorrectWords;
  const accuracy = attemptedWords === 0 ? 100 : Math.round((correctWords / attemptedWords) * 100);
  const elapsedSeconds = startedAt === null ? 0 : Math.max(0, (Date.now() - startedAt) / 1000);
  const minutes = elapsedSeconds / 60;
  const wpm = minutes > 0 ? Math.round(correctWords / minutes) : 0;
  const progress = Math.min(100, (completedCount / targetWords.length) * 100);

  return { correctWords, incorrectWords, attemptedWords, accuracy, wpm, progress, completedCount };
}

function renderPassage() {
  const raw = elements.input.value;
  const typedTokens = splitTypedWords(raw);
  const hasTrailingSpace = /\s$/.test(raw);
  const activeIndex = hasTrailingSpace ? typedTokens.length : Math.max(0, typedTokens.length - 1);

  elements.passage.replaceChildren();
  targetWords.forEach((word, index) => {
    const span = document.createElement('span');
    span.className = 'word';
    span.textContent = word;

    if (index < typedTokens.length && (index < activeIndex || (isFinished && index < typedTokens.length))) {
      span.classList.add(normaliseWord(typedTokens[index]) === normaliseWord(word) ? 'correct' : 'incorrect');
    } else if (!isFinished && index === activeIndex && typedTokens.length < targetWords.length) {
      span.classList.add('current');
    }

    elements.passage.append(span, document.createTextNode(' '));
  });
}

function renderStats() {
  const stats = getMetrics(false);
  elements.wpm.textContent = String(stats.wpm);
  elements.accuracy.textContent = String(stats.accuracy);
  elements.time.textContent = String(secondsLeft);
  elements.correct.textContent = String(stats.correctWords);
  elements.attempted.textContent = String(stats.attemptedWords);
  elements.progress.style.width = `${stats.progress}%`;
  elements.wordProgress.textContent = `${stats.completedCount} / ${targetWords.length} words completed`;
  renderPassage();
}

function startTimer() {
  if (startedAt !== null || isFinished) return;
  startedAt = Date.now();
  const endAt = startedAt + duration * 1000;
  timerId = window.setInterval(() => {
    const remainingMs = Math.max(0, endAt - Date.now());
    secondsLeft = Math.ceil(remainingMs / 1000);
    renderStats();
    if (remainingMs <= 0) finishTest();
  }, 100);
}

function finishTest() {
  if (isFinished) return;
  isFinished = true;
  if (timerId !== null) window.clearInterval(timerId);
  timerId = null;

  const stats = getMetrics(true);
  const elapsedSeconds = startedAt === null ? 0 : Math.min(duration, Math.max(1, (Date.now() - startedAt) / 1000));
  const finalWpm = elapsedSeconds > 0 ? Math.round(stats.correctWords / (elapsedSeconds / 60)) : 0;

  elements.input.disabled = true;
  elements.finish.disabled = true;
  elements.finalWpm.textContent = String(finalWpm);
  elements.finalAccuracy.textContent = String(stats.accuracy);
  elements.finalCorrect.textContent = String(stats.correctWords);
  elements.finalIncorrect.textContent = String(stats.incorrectWords);
  elements.resultCard.classList.remove('hidden');
  secondsLeft = Math.max(0, secondsLeft);
  renderStats();
  elements.resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function resetTest() {
  if (timerId !== null) window.clearInterval(timerId);
  timerId = null;
  startedAt = null;
  isFinished = false;
  secondsLeft = duration;
  targetWords = choosePassage().split(/\s+/);

  elements.input.value = '';
  elements.input.disabled = false;
  elements.finish.disabled = true;
  elements.resultCard.classList.add('hidden');
  elements.time.textContent = String(duration);
  renderStats();
  elements.input.focus({ preventScroll: true });
}

function handleInput() {
  if (isFinished) return;
  if (elements.input.value.length > 0) startTimer();

  // Keep the input aligned with the prompt: only the supplied number of words can be tested.
  const typed = splitTypedWords(elements.input.value);
  if (typed.length > targetWords.length) {
    const clipped = typed.slice(0, targetWords.length).join(' ');
    elements.input.value = clipped;
  }

  const metrics = getMetrics(false);
  elements.finish.disabled = metrics.attemptedWords === 0;
  renderStats();

  const allWordsEntered = typed.length >= targetWords.length && /\s$/.test(elements.input.value);
  if (allWordsEntered) finishTest();
}

function setDuration(nextDuration) {
  duration = nextDuration;
  elements.durationButtons.forEach((button) => {
    const active = Number(button.dataset.duration) === duration;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  resetTest();
}

elements.input.addEventListener('input', handleInput);
elements.input.addEventListener('paste', (event) => {
  // Pasting a passage would defeat the typing test.
  event.preventDefault();
});
elements.passage.addEventListener('click', () => elements.input.focus());
elements.restart.addEventListener('click', resetTest);
elements.resultRestart.addEventListener('click', resetTest);
elements.finish.addEventListener('click', finishTest);
elements.durationButtons.forEach((button) => {
  button.addEventListener('click', () => setDuration(Number(button.dataset.duration)));
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Tab' && document.activeElement !== elements.input) {
    // Tab keeps its normal browser behaviour; the hint is only descriptive.
    return;
  }
  if (event.key === 'Escape' && !isFinished) {
    elements.input.blur();
  }
});

resetTest();
