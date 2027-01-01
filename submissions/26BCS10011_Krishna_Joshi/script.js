const text = "The sun rises in the morning. Birds sit on the trees and people walk to the park. It is a good day to learn something new.";
const passage = document.getElementById("passage");
const typing = document.getElementById("typing");
const time = document.getElementById("time");
const wpm = document.getElementById("wpm");
const accuracy = document.getElementById("accuracy");
const message = document.getElementById("message");
let seconds = 60;
let timer = null;

function showPassage() {
  passage.innerHTML = "";
  for (const letter of text) {
    const span = document.createElement("span");
    span.textContent = letter;
    passage.appendChild(span);
  }
}

function updateStats() {
  const typed = typing.value;
  let correct = 0;
  for (let i = 0; i < typed.length; i++) {
    if (typed[i] === text[i]) correct++;
  }
  accuracy.textContent = typed.length ? Math.round(correct / typed.length * 100) : 0;
  const elapsed = Math.max(1, 60 - seconds);
  wpm.textContent = Math.round((correct / 5) / (elapsed / 60));
}

function finish() {
  clearInterval(timer);
  timer = null;
  typing.disabled = true;
  message.textContent = "Test finished!";
}

typing.addEventListener("input", function () {
  if (timer === null && seconds > 0) {
    timer = setInterval(function () {
      seconds--;
      time.textContent = seconds;
      updateStats();
      if (seconds === 0) finish();
    }, 1000);
  }
  typing.value = typing.value.slice(0, text.length);
  const typed = typing.value;
  for (let i = 0; i < text.length; i++) {
    passage.children[i].className = i < typed.length
      ? (typed[i] === text[i] ? "correct" : "wrong")
      : "";
  }
  updateStats();
  if (typed.length === text.length) finish();
});

document.getElementById("reset").addEventListener("click", function () {
  clearInterval(timer);
  timer = null;
  seconds = 60;
  time.textContent = seconds;
  wpm.textContent = 0;
  accuracy.textContent = 0;
  message.textContent = "";
  typing.value = "";
  typing.disabled = false;
  showPassage();
  typing.focus();
});

showPassage();
