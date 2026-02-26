// script.js

let port;
let reader;
let saveCount = 0;
let roundCount = 0;
let growthCount = 0;
let balance = 0;
let goal = null;
let goalName = "Saving Goal";
const webAppUrl = "https://script.google.com/macros/s/AKfycbwHC24Zke28kDUHVyHDFsavijAe93bCpULXqVauCNKn-wxO0i8sYrAIgXRiY5ttKk4e/exec";
const medalIcons = ['🏅', '🎖️', '🏆'];

const connectBtn = document.getElementById("connectBtn");
const saveCountDisplay = document.getElementById("saveCount");
const roundCountDisplay = document.getElementById("roundCount");
const balanceDisplay = document.getElementById("balance");
const medalsDisplay = document.getElementById("medals");
const growthDisplay = document.getElementById("growth");
const connectionStatus = document.getElementById("connectionStatus");
const inputSource = document.getElementById("inputSource");

connectBtn.addEventListener("click", async () => {
  try {
    port = await navigator.serial.requestPort();
    await port.open({ baudRate: 115200 });
    connectBtn.textContent = "Connected";
    connectBtn.disabled = true;
    connectBtn.classList.add("connected");
    listenToSerial();
  } catch (err) {
    console.error("Connection failed:", err);
  }
});

async function listenToSerial() {
  const decoder = new TextDecoderStream();
  const inputDone = port.readable.pipeTo(decoder.writable);
  const inputStream = decoder.readable;
  reader = inputStream.getReader();

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value) handleSerialData(value.trim());
  }
}

function handleSerialData(data) {
  inputSource.textContent = "Last Input: Web Serial";
  console.log("Data received from Arduino:", data); // Debug log

  if (data.startsWith("MONEY_SAVED:")) {
    const amount = parseInt(data.split(":")[1]);
    console.log("Expected:", challengeSequence[currentStep], "Received:", amount);
    if (!isNaN(amount)) {
      saveCount++;
      balance += amount;

      fetch(webAppUrl + "?amount=" + amount, { method: "POST" });

      if (saveCount === 3) {
        roundCount++;
        saveCount = 0;
        medalsDisplay.textContent += medalIcons[roundCount % medalIcons.length];
        growthDisplay.textContent = "🌳";
        growthCount++;
        showPopupAnimation("🌳");
      } else {
        growthDisplay.textContent = ["🌱", "🌿", "🌴"][saveCount - 1];
      }

      updateDisplay();
      updateVisualStepProgress();  // Ensure progress indicators update on serial input
      document.getElementById("medalCount").textContent = `Medals: ${roundCount}`;
      document.getElementById("growthCount").textContent = `Growths: ${growthCount}`;

      // --- Challenge mode progress logic for Arduino input ---
      if (stepMode === "challenge" && !skipNextChallengeCheck) {
        if (amount === challengeSequence[currentStep]) {
          currentStep++;
          updateStepPrompt();
          updateSequenceProgress();
          updateVisualStepProgress();
          if (currentStep >= challengeSequence.length) {
            currentStep = 0;
            setTimeout(() => {
              updateStepPrompt();
              updateSequenceProgress();
              updateVisualStepProgress();
            }, 2000);
          }
        } else {
          alert(`❌ Wrong order! Please insert ${challengeSequence[currentStep]} PLN.`);
        }
      }
      // --- End challenge mode progress logic ---

      skipNextChallengeCheck = false;
    }
  }
}

function updateDisplay() {
  // saveCountDisplay.textContent = `Progress: ${saveCount}`;
  roundCountDisplay.textContent = roundCount;
  balanceDisplay.textContent = `${balance} PLN`;
  document.getElementById("goalTitle").textContent = `${goalName}`;
  document.getElementById("goalProgress").textContent = goal ? `${balance} / ${goal} PLN` : `${balance} PLN`;
  document.getElementById("medalCount").textContent = `Medals: ${roundCount}`;
  document.getElementById("growthCount").textContent = `Growths: ${growthCount}`;
  renderProgressBar();
  // Removed extra updateVisualStepProgress() call here
}

function syncBalanceFromSheet() {
  fetch(webAppUrl)
    .then(res => res.text())
    .then(total => {
      const numericTotal = Number(total);
      if (!isNaN(numericTotal)) {
        balance = numericTotal;

        // Calculate medals and growths based on balance
        const medals = Math.floor(balance / 100);
        const growths = Math.floor(balance / 50);

        medalsDisplay.textContent = "🏅".repeat(medals);
        document.getElementById("medalCount").textContent = `Medals: ${medals}`;

        growthDisplay.textContent = "🌱".repeat(growths);
        document.getElementById("growthCount").textContent = `Growths: ${growths}`;

        updateDisplay();
        updateVisualStepProgress();
      }
    })
    .catch(err => {
      console.error("Failed to fetch balance from Google Sheets:", err);
    });
}

function openGoalEditor() {
  document.getElementById("goalEditor").style.display = "block";
}

function saveGoal() {
  const nameInput = document.getElementById("goalNameInput").value.trim();
  const valueInput = parseInt(document.getElementById("goalValueInput").value);

  if (nameInput !== "") goalName = nameInput;
  if (!isNaN(valueInput) && valueInput > 0) goal = valueInput;

  renderProgressBar(); // Ensure progress bar updates after setting goal

  document.getElementById("goalEditor").style.display = "none";
  updateDisplay();
}


// --- Challenge & Free Mode Logic ---
let currentStep = 0;
let challengeSequence = [10, 20, 50];
let stepMode = "challenge";
let skipNextChallengeCheck = false;

function switchMode(mode) {
  stepMode = mode;
  currentStep = 0;
  console.log("Mode switched to:", mode);
  document.getElementById("challengeMode").style.display = mode === "challenge" ? "block" : "none";
  document.getElementById("freeMode").style.display = mode === "free" ? "block" : "none";
  updateStepPrompt();
  updateSequenceProgress();
  updateVisualStepProgress();
}

function sendAmount(amount) {
  if (stepMode === "challenge") {
    if (amount === challengeSequence[currentStep]) {
      inputSource.textContent = "Last Input: Web Button";
      skipNextChallengeCheck = true;
      sendToSerial(amount);

      currentStep++;
      updateStepPrompt();
      updateSequenceProgress();
      updateVisualStepProgress();
      if (currentStep >= challengeSequence.length) {
        currentStep = 0;
        setTimeout(() => {
          updateStepPrompt();
          updateSequenceProgress();
          updateVisualStepProgress();
        }, 2000);
      }
    } else {
      alert(`❌ Wrong order! Please insert ${challengeSequence[currentStep]} PLN.`);
    }
  }
}

function sendFree() {
  const input = document.getElementById("freeInput");
  const amount = parseInt(input.value);
  if (!isNaN(amount) && amount > 0) {
    inputSource.textContent = "Last Input: Free Mode";
    sendToSerial(amount);
    input.value = "";
  } else {
    alert("Please enter a valid amount.");
  }
}

function sendToSerial(value) {
  if (port && port.writable) {
    const writer = port.writable.getWriter();
    const data = new TextEncoder().encode(value + "\n");
    writer.write(data).then(() => writer.releaseLock());
  }
}

function updateStepPrompt() {
  const prompt = document.getElementById("stepPrompt");
  if (stepMode === "challenge") {
    prompt.textContent = currentStep < 3
      ? `Current Stage: Please insert ${challengeSequence[currentStep]} PLN`
      : `Round complete! Resetting...`;
  }
}

function showPopupAnimation(symbol) {
  const popup = document.createElement("div");
  popup.textContent = symbol;
  popup.style.position = "fixed";
  popup.style.top = "50%";
  popup.style.left = "50%";
  popup.style.transform = "translate(-50%, -50%)";
  popup.style.fontSize = "5rem";
  popup.style.opacity = "1";
  popup.style.transition = "opacity 2s ease-out";
  document.body.appendChild(popup);
  setTimeout(() => {
    popup.style.opacity = "0";
  }, 100);
  setTimeout(() => {
    document.body.removeChild(popup);
  }, 2100);
}

syncBalanceFromSheet();

function openSequenceEditor() {
  document.getElementById("sequenceEditor").style.display = "block";
}

function saveSequence() {
  const s1 = parseInt(document.getElementById("stage1").value);
  const s2 = parseInt(document.getElementById("stage2").value);
  const s3 = parseInt(document.getElementById("stage3").value);
  if (!isNaN(s1) && !isNaN(s2) && !isNaN(s3)) {
    challengeSequence = [s1, s2, s3];
    currentStep = 0;
    updateChallengeButtons();
    updateStepPrompt();
    updateSequenceProgress();
    updateVisualStepProgress();
    document.getElementById("sequenceEditor").style.display = "none";
  }
}

function updateChallengeButtons() {
  const container = document.getElementById("challengeMode");
  container.innerHTML = `
    <p id="stepPrompt">💡 Current Stage: Please insert ${challengeSequence[currentStep]} PLN</p>
    <button onclick="sendAmount(${challengeSequence[0]})" title="Save ${challengeSequence[0]} PLN to your goal">Insert ${challengeSequence[0]} PLN</button>
    <button onclick="sendAmount(${challengeSequence[1]})" title="Save ${challengeSequence[1]} PLN to your goal">Insert ${challengeSequence[1]} PLN</button>
    <button onclick="sendAmount(${challengeSequence[2]})" title="Save ${challengeSequence[2]} PLN to your goal">Insert ${challengeSequence[2]} PLN</button>
    <button class="edit-sequence-btn" onclick="openSequenceEditor()">Edit Sequence</button>
  `;
  updateStepPrompt();
  updateSequenceProgress();
  updateVisualStepProgress();
}

function updateSequenceProgress() {
  const progress = challengeSequence.map((val, i) => {
    if (i < currentStep) return "✅";
    if (i === currentStep) return "🟡";
    return "⬜️";
  });
  const progressDisplay = document.getElementById("sequenceProgress");
  if (progressDisplay) {
    progressDisplay.textContent = `Progress: ${progress.join(" ")}`;
  }
}

function renderProgressBar() {
  const bar = document.getElementById("customProgressBar");
  if (!bar || !goal || goal === 0) return;
  const percentage = Math.min((balance / goal) * 100, 100);
  bar.style.width = `${percentage}%`;
}

function updateVisualStepProgress() {
  ["step1", "step2", "step3"].forEach((id, i) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("active", "completed");
    if (i < currentStep) {
      el.classList.add("completed");
    } else if (i === currentStep) {
      el.classList.add("active");
    }
  });
}
