// =========================================
// Type Master - Typing Speed Test Logic
// Handles text loading, highlighting, timer, stats, and results.
// =========================================

// 1. Select the HTML elements we need
const timerButtons = document.querySelectorAll(".timer-btn");
const textDisplay = document.getElementById("text-display");
const typingInput = document.getElementById("typing-input");
const restartBtn = document.getElementById("restart-btn");
const newTestBtn = document.getElementById("new-test-btn");

const wpmValue = document.getElementById("wpm-value");
const accuracyValue = document.getElementById("accuracy-value");
const timeLeftValue = document.getElementById("time-left-value");

const resultsSection = document.getElementById("results-section");
const resultsHeading = document.getElementById("results-heading");
const resultMessage = document.getElementById("result-message");
const resultWpm = document.getElementById("result-wpm");
const resultAccuracy = document.getElementById("result-accuracy");
const resultCorrect = document.getElementById("result-correct");
const resultIncorrect = document.getElementById("result-incorrect");

// 2. Typing passages grouped by timer duration (15s, 30s, and 60s)
const passagesByTime = {
  15: [
    "Practice every day to boost your typing speed and accuracy.",
    "Stay relaxed on the keyboard and keep your eyes on the text.",
    "Small daily habits build strong and steady typing skills.",
    "Focus on clean accuracy first and speed will follow soon."
  ],
  30: [
    "Practice typing every day to improve your speed and accuracy. Stay calm, focus on the words, and try to keep a smooth rhythm as you move through each line.",
    "A good typist pays attention to accuracy before chasing speed. When you hit fewer wrong keys, your flow improves and your overall words per minute rises naturally.",
    "Keep your wrists relaxed and your fingers close to the home row. Building steady muscle memory takes patience, but each short session makes typing feel easier.",
    "Writing code and messages becomes much faster when you can type without looking down. Take your time with tricky letters and celebrate small gains every day."
  ],
  60: [
    "Improving your typing skills is a great habit that saves time in everyday work, study, and coding. Start by keeping your posture comfortable and placing your fingers lightly on the home row keys. When you practice, aim for a calm and steady pace instead of rushing through words. Accurate typing builds stronger muscle memory, and with regular sessions you will notice your speed climbing without extra effort.",
    "Most beginners try to type as fast as possible right away, which often leads to repeated mistakes and constant use of the backspace key. A better approach is to slow down slightly and focus on hitting the right letter on the first try. Once your hands learn the position of each key, your confidence grows and your fingers move smoothly across the keyboard without needing to look down at your hands.",
    "Consistent practice beats long sessions done only once in a while. Spending just a few minutes each day typing full sentences trains your eyes to read ahead and prepares your fingers for the next word. Over the course of a few weeks, you will spend less energy searching for letters and more energy thinking clearly about the ideas you want to express in your emails, notes, and projects.",
    "Typing well is not just about raw speed; it is also about rhythm, focus, and staying relaxed under a ticking clock. Breathe steadily when a long sentence appears and handle each word one step at a time. If you make a mistake, fix it quickly and return to your natural flow. With patience and regular practice, clean and fast typing becomes second nature for almost anyone."
  ]
};

let selectedTime = 30;       // Default test duration in seconds
let timeLeft = selectedTime; // Remaining time in seconds
let timerInterval = null;    // Stores the setInterval ID so we can stop it later
let isTimerRunning = false;  // Prevents starting multiple timers at once
let isTestFinished = false;  // Tracks whether the current test has ended
let currentCorrectChars = 0; // Tracks correct characters without re-scanning every second
let allLetters = [];         // Will store all generated letter <span> elements

// Remembers the last passage index shown for each timer mode to avoid repeats
const lastPassageByTime = {
  15: -1,
  30: -1,
  60: -1
};

// 3. Load a random passage matching the selected timer and wrap each character in a <span>
function loadNewText() {
  // Choose the passage collection for the current timer duration
  const passages = passagesByTime[selectedTime] || passagesByTime[30];
  const previousIndex = lastPassageByTime[selectedTime];

  // Pick a random index, avoiding the immediately previous passage when possible
  let randomIndex = Math.floor(Math.random() * passages.length);
  if (passages.length > 1) {
    while (randomIndex === previousIndex) {
      randomIndex = Math.floor(Math.random() * passages.length);
    }
  }
  lastPassageByTime[selectedTime] = randomIndex;

  const selectedPassage = passages[randomIndex];

  // Clear any existing content inside #text-display
  textDisplay.textContent = "";

  // Loop through every character in the selected passage
  for (let i = 0; i < selectedPassage.length; i++) {
    // Create a new <span> element for this character
    const span = document.createElement("span");

    // Add the "letter" class so we can select or style it later
    span.classList.add("letter");

    // Put the single character inside the <span>
    span.textContent = selectedPassage[i];

    // Add the <span> inside #text-display
    textDisplay.appendChild(span);
  }

  // Select all generated letter spans and store them in allLetters
  allLetters = document.querySelectorAll(".letter");
}

// 4. Helper function to remove all highlighting classes from every letter
function clearLetterHighlights() {
  allLetters.forEach(function (letterSpan) {
    letterSpan.classList.remove("correct", "incorrect", "current");
  });
}

// 5. Count correctly typed characters and update letter highlighting
function updateHighlights() {
  const typedText = typingInput.value;
  let correctChars = 0;

  // Clear previous classes so Backspace updates highlighting properly
  clearLetterHighlights();

  // Compare each typed character against the matching span in allLetters
  for (let i = 0; i < allLetters.length; i++) {
    if (i >= typedText.length) {
      break;
    }

    const expectedChar = allLetters[i].textContent;
    const typedChar = typedText[i];

    if (typedChar === expectedChar) {
      allLetters[i].classList.add("correct");
      correctChars++;
    } else {
      allLetters[i].classList.add("incorrect");
    }
  }

  // Highlight the next character the user needs to type
  if (typedText.length < allLetters.length) {
    allLetters[typedText.length].classList.add("current");
  }

  return correctChars;
}

// 6. Calculate and display WPM and Accuracy, and return final numbers
function updateStats(correctChars) {
  const totalTyped = typingInput.value.length;
  // Any mismatch OR extra character past the sentence length counts as incorrect
  const incorrectChars = Math.max(0, totalTyped - correctChars);
  const elapsedSeconds = selectedTime - timeLeft;

  let wpm = 0;
  let accuracy = 100;

  // Calculate WPM: (correct characters / 5) divided by elapsed minutes
  if (elapsedSeconds > 0) {
    const elapsedMinutes = elapsedSeconds / 60;
    wpm = Math.round((correctChars / 5) / elapsedMinutes);
  }
  wpmValue.textContent = wpm;

  // Calculate Accuracy: (correct characters / total typed characters) * 100
  if (totalTyped > 0) {
    accuracy = Math.round((correctChars / totalTyped) * 100);
  }
  accuracyValue.textContent = accuracy + "%";

  return {
    wpm: wpm,
    accuracy: accuracy,
    correctChars: correctChars,
    incorrectChars: incorrectChars
  };
}

// 7. Pick a simple encouraging message based on the user's result
function getResultMessage(wpm, accuracy) {
  if (wpm >= 50 && accuracy >= 95) {
    return "Great job! Your typing is fast and very accurate.";
  } else if (wpm >= 35 && accuracy >= 90) {
    return "Nice work! Keep practicing to get even faster.";
  } else if (accuracy >= 85) {
    return "Good effort! Your accuracy is solid—speed will grow with practice.";
  } else {
    return "Keep going! Focus on accuracy first and try another round.";
  }
}

// 8. Fill in and reveal the Final Results section
function showResults(stats, completedEarly) {
  resultsHeading.textContent = completedEarly ? "Passage Complete!" : "Time's Up!";
  resultWpm.textContent = stats.wpm;
  resultAccuracy.textContent = stats.accuracy + "%";
  resultCorrect.textContent = stats.correctChars;
  resultIncorrect.textContent = stats.incorrectChars;
  resultMessage.textContent = getResultMessage(stats.wpm, stats.accuracy);

  resultsSection.classList.remove("hidden");
}

// 9. Stop the countdown timer, lock input, and show final results
function finishTest(completedEarly) {
  if (isTestFinished) {
    return;
  }

  clearInterval(timerInterval);
  timerInterval = null;
  isTimerRunning = false;
  isTestFinished = true;

  // Set displayed time to 0s only when the timer ran out
  if (!completedEarly) {
    timeLeft = 0;
    timeLeftValue.textContent = "0s";
  }

  // Stop accepting more input once the test ends
  typingInput.disabled = true;

  // Display final stats and reveal the results section
  const finalStats = updateStats(currentCorrectChars);
  showResults(finalStats, Boolean(completedEarly));
}

// 10. Start the countdown timer once when the user begins typing
function startTimer() {
  // Prevent starting multiple timers or restarting after the test ends
  if (timerInterval !== null || isTimerRunning || isTestFinished) {
    return;
  }

  isTimerRunning = true;

  timerInterval = setInterval(function () {
    timeLeft--;
    timeLeftValue.textContent = timeLeft + "s";

    // Stop the test at zero, otherwise refresh WPM/Accuracy with latest elapsed time
    if (timeLeft <= 0) {
      finishTest(false);
    } else {
      updateStats(currentCorrectChars);
    }
  }, 1000);
}

// 11. Reset timer, input, highlights, WPM, accuracy, and hide final results
function resetInterface() {
  // Stop any running timer
  clearInterval(timerInterval);
  timerInterval = null;
  isTimerRunning = false;
  isTestFinished = false;
  currentCorrectChars = 0;

  // Restore time, input field, and stats
  timeLeft = selectedTime;
  typingInput.disabled = false;
  typingInput.value = "";
  wpmValue.textContent = "0";
  accuracyValue.textContent = "100%";
  timeLeftValue.textContent = timeLeft + "s";

  // Hide the final results section until the next test finishes
  resultsSection.classList.add("hidden");

  // Reset letter highlights so the first character is marked as current again
  clearLetterHighlights();
  if (allLetters.length > 0) {
    allLetters[0].classList.add("current");
  }

  typingInput.focus();
}

// 12. Load a fresh sentence and reset the test state
function startNewTest() {
  loadNewText();
  resetInterface();
}

// 13. Handle typing inside the input box
typingInput.addEventListener("input", function () {
  // Ignore input if the test has already ended
  if (isTestFinished) {
    return;
  }

  // Prevent accidental leading spaces before typing starts
  if (typingInput.value.startsWith(" ")) {
    typingInput.value = typingInput.value.trimStart();
  }

  // Start the countdown only when the user actually types something
  if (typingInput.value.length > 0 && !isTimerRunning) {
    startTimer();
  }

  // Update character highlighting and live stats
  currentCorrectChars = updateHighlights();
  updateStats(currentCorrectChars);

  // Finish early if the user completes the entire sentence accurately
  if (
    allLetters.length > 0 &&
    typingInput.value.length === allLetters.length &&
    currentCorrectChars === allLetters.length
  ) {
    finishTest(true);
  }
});

// 14. Focus the typing input when clicking the displayed text area
textDisplay.addEventListener("click", function () {
  if (!typingInput.disabled) {
    typingInput.focus();
  }
});

// 15. Allow pressing Escape anywhere on the page to quickly start a new test
document.addEventListener("keydown", function (event) {
  if (event.key === "Escape") {
    startNewTest();
  }
});

// 16. Handle timer button clicks (15s, 30s, 60s)
timerButtons.forEach(function (button) {
  button.addEventListener("click", function () {
    // Remove the "active" class from all timer buttons
    timerButtons.forEach(function (btn) {
      btn.classList.remove("active");
    });

    // Highlight the button the user clicked
    button.classList.add("active");

    // Read the chosen time from the data-time attribute
    selectedTime = Number(button.getAttribute("data-time"));

    // Load a passage matching the new duration and reset the entire test
    startNewTest();
  });
});

// 17. Handle Restart and New Test button clicks
restartBtn.addEventListener("click", startNewTest);
newTestBtn.addEventListener("click", startNewTest);

// 18. Start the first test when the page opens
startNewTest();
