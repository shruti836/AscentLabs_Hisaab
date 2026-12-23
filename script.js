const STORAGE_KEY = "hisaab_club_teen_v3";

const AVATARS = ["🦊", "🐼", "🐸", "🐯", "🦄", "🐙", "🐨", "🦁"];

const NUDGES = [
  "Send that UPI before the next momo run 👀",
  "Don't make them send a 'bro pls' text 💀",
  "Clear this & earn instant squad karma ✨",
  "Friendships stay alive when UPI pings arrive 💸"
];

// Integer paise helpers (100 paise = ₹1)
function toPaise(rupees) {
  const num = Number(rupees);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
}

function formatRupees(paise, showDecimals = true) {
  const abs = Math.abs(Math.round(paise));
  const rupees = Math.floor(abs / 100);
  const rem = String(abs % 100).padStart(2, "0");
  if (!showDecimals && abs % 100 === 0) return `₹${rupees}`;
  return `₹${rupees}.${rem}`;
}

// Distributes remainder paise fairly so sum(shares) === totalPaise always holds
function splitPaiseEvenly(totalPaise, count) {
  if (count <= 0) return [];
  const baseShare = Math.floor(totalPaise / count);
  const remainder = totalPaise % count;
  return Array.from({ length: count }, (_, idx) =>
    idx < remainder ? baseShare + 1 : baseShare
  );
}

const defaultState = {
  members: [
    { name: "Shruti", avatar: "🦊" },
    { name: "Aarav", avatar: "🐸" },
    { name: "Diya", avatar: "🦄" },
    { name: "Kabir", avatar: "🐼" }
  ],
  expenses: [
    {
      id: 101,
      emoji: "🍕",
      desc: "Loaded Nachos & Pizza",
      amountPaise: 64000,
      paidBy: "Shruti",
      splitAmong: ["Shruti", "Aarav", "Diya", "Kabir"],
      isSettlement: false
    },
    {
      id: 102,
      emoji: "🚕",
      desc: "Auto to Metro Station",
      amountPaise: 15000,
      paidBy: "Aarav",
      splitAmong: ["Shruti", "Aarav", "Diya"],
      isSettlement: false
    }
  ]
};

function loadInitialState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || !Array.isArray(saved.members) || !Array.isArray(saved.expenses)) {
      return structuredClone(defaultState);
    }
    // Migrate any older rupee-based expenses in localStorage to integer paise
    saved.expenses = saved.expenses.map((exp) => ({
      ...exp,
      amountPaise:
        typeof exp.amountPaise === "number"
          ? Math.round(exp.amountPaise)
          : toPaise(exp.amount)
    }));
    return saved;
  } catch {
    return structuredClone(defaultState);
  }
}

let state = loadInitialState();
let selectedEmoji = "🍕";

function playPopSound(freq = 587.33) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  const ctx = new AudioCtx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(freq * 1.35, ctx.currentTime + 0.12);

  gain.gain.setValueAtTime(0.08, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.17);
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getAvatar(name) {
  const found = state.members.find((m) => m.name === name);
  return found ? found.avatar : "😎";
}

function calculateBalances() {
  const balances = {};
  const paidTotals = {};
  state.members.forEach((m) => {
    balances[m.name] = 0;
    paidTotals[m.name] = 0;
  });

  state.expenses.forEach((exp) => {
    const validSplit = exp.splitAmong.filter((person) => balances[person] !== undefined);
    if (!validSplit.length || !exp.amountPaise) return;

    if (balances[exp.paidBy] !== undefined) {
      balances[exp.paidBy] += exp.amountPaise;
      if (!exp.isSettlement) paidTotals[exp.paidBy] += exp.amountPaise;
    }

    const shares = splitPaiseEvenly(exp.amountPaise, validSplit.length);
    validSplit.forEach((person, idx) => {
      balances[person] -= shares[idx];
    });
  });

  return { balances, paidTotals };
}

function calculateSettlements(balancesPaise) {
  const debtors = [];
  const creditors = [];

  Object.entries(balancesPaise).forEach(([person, paise]) => {
    if (paise < 0) debtors.push({ person, amountPaise: -paise });
    else if (paise > 0) creditors.push({ person, amountPaise: paise });
  });

  const transfers = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const payPaise = Math.min(debtors[i].amountPaise, creditors[j].amountPaise);
    if (payPaise > 0) {
      transfers.push({
        from: debtors[i].person,
        to: creditors[j].person,
        amountPaise: payPaise
      });
    }

    debtors[i].amountPaise -= payPaise;
    creditors[j].amountPaise -= payPaise;

    if (debtors[i].amountPaise === 0) i++;
    if (creditors[j].amountPaise === 0) j++;
  }

  return transfers;
}

function render() {
  saveState();
  const { balances, paidTotals } = calculateBalances();
  const settlements = calculateSettlements(balances);

  // Top Vibe Stats (all computed in integer paise)
  const realBills = state.expenses.filter((e) => !e.isSettlement);
  const totalSpentPaise = realBills.reduce((acc, e) => acc + e.amountPaise, 0);
  document.getElementById("totalSpend").textContent = formatRupees(totalSpentPaise, false);
  document.getElementById("receiptTotal").textContent = formatRupees(totalSpentPaise, true);

  const vibeCaption = document.getElementById("vibeCaption");
  if (totalSpentPaise === 0) vibeCaption.textContent = "Wallet status: Untouched 🧘";
  else if (totalSpentPaise < 50000) vibeCaption.textContent = "Wallet status: Chill snack run 🍟";
  else if (totalSpentPaise < 150000) vibeCaption.textContent = "Wallet status: Certified hangout 🔥";
  else vibeCaption.textContent = "Wallet status: Going broke together 🚨";

  const sponsorEntry = Object.entries(paidTotals).sort((a, b) => b[1] - a[1])[0];
  document.getElementById("topSponsor").textContent =
    sponsorEntry && sponsorEntry[1] > 0 ? `${getAvatar(sponsorEntry[0])} ${sponsorEntry[0]}` : "Nobody yet";

  document.getElementById("pendingCount").textContent =
    settlements.length === 1 ? "1 Transfer" : `${settlements.length} Transfers`;

  // Squad Roster Chips
  document.getElementById("memberChips").innerHTML = state.members
    .map(
      (m) => `
      <span class="member-pill">
        <span>${m.avatar} ${m.name}</span>
        ${state.members.length > 2 ? `<button type="button" onclick="removeMember('${m.name}')">×</button>` : ""}
      </span>`
    )
    .join("");

  // Paid By Dropdown & Split Toggle Chips
  document.getElementById("paidBySelect").innerHTML = state.members
    .map((m) => `<option value="${m.name}">${m.avatar} ${m.name}</option>`)
    .join("");

  document.getElementById("splitCheckboxes").innerHTML = state.members
    .map(
      (m) => `
      <label class="toggle-chip">
        <input type="checkbox" name="splitMember" value="${m.name}" checked />
        <span>${m.avatar} ${m.name}</span>
      </label>`
    )
    .join("");

  // Settlements
  const settlementList = document.getElementById("settlementList");
  if (!settlements.length) {
    settlementList.innerHTML = `<p class="empty-msg">🎉 Zero beef! Everyone is 100% settled up.</p>`;
  } else {
    settlementList.innerHTML = settlements
      .map(
        (s, idx) => `
        <div class="settle-card">
          <div>
            <strong>${getAvatar(s.from)} ${s.from}</strong> owes <strong>${getAvatar(s.to)} ${s.to}</strong>
            <div class="settle-nudge">${NUDGES[idx % NUDGES.length]}</div>
          </div>
          <button type="button" class="pay-btn" onclick="settleUp('${s.from}', '${s.to}', ${s.amountPaise})">
            Pay ${formatRupees(s.amountPaise, false)} ✓
          </button>
        </div>`
      )
      .join("");
  }

  // Scoreboard
  document.getElementById("balanceList").innerHTML = Object.entries(balances)
    .map(([name, balPaise]) => {
      const cls = balPaise > 0 ? "badge-plus" : balPaise < 0 ? "badge-minus" : "badge-even";
      const text =
        balPaise > 0
          ? `+${formatRupees(balPaise, false)} (gets back)`
          : balPaise < 0
          ? `-${formatRupees(balPaise, false)} (owes)`
          : "₹0 (chilling)";
      return `
        <div class="score-row">
          <span><strong>${getAvatar(name)} ${name}</strong></span>
          <span class="${cls}">${text}</span>
        </div>`;
    })
    .join("");

  // Past UPI Settlements History
  const settlementHistory = document.getElementById("settlementHistory");
  const pastSettlements = state.expenses.filter((e) => e.isSettlement);

  if (settlementHistory) {
    if (!pastSettlements.length) {
      settlementHistory.innerHTML = `<p class="empty-msg">No settlements recorded yet — hit "Pay ₹..." above when someone clears up.</p>`;
    } else {
      settlementHistory.innerHTML = [...pastSettlements]
        .reverse()
        .map(
          (s) => `
          <div class="history-row">
            <div>
              <strong>✅ ${getAvatar(s.paidBy)} ${s.paidBy} paid ${getAvatar(s.splitAmong[0])} ${s.splitAmong[0]}</strong>
              <div class="history-meta">Cleared on ${s.paidAt || "Today"}</div>
            </div>
            <div class="receipt-right">
              <span class="paid-pill">${formatRupees(s.amountPaise, false)} PAID</span>
              <button type="button" class="del-icon-btn" onclick="deleteExpense(${s.id})" title="Undo settlement" aria-label="Undo settlement">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                  <path d="M10 11v6"></path>
                  <path d="M14 11v6"></path>
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
                </svg>
              </button>
            </div>
          </div>`
        )
        .join("");
    }
  }

  // Thermal Receipt Feed (Hangout Bills Only)
  const expenseFeed = document.getElementById("expenseFeed");
  if (!realBills.length) {
    expenseFeed.innerHTML = `<p style="text-align:center;color:#666;font-size:0.82rem;">No bills printed yet.</p>`;
  } else {
    expenseFeed.innerHTML = [...realBills]
      .reverse()
      .map(
        (exp) => `
        <div class="receipt-line">
          <div>
            <strong>${exp.emoji} ${exp.desc}</strong>
            <div class="receipt-sub">
              Paid by ${exp.paidBy} • Split: ${exp.splitAmong.join(", ")}
            </div>
          </div>
          <div class="receipt-right">
            <strong>${formatRupees(exp.amountPaise, true)}</strong>
            <button type="button" class="del-icon-btn" onclick="deleteExpense(${exp.id})" title="Delete bill" aria-label="Delete bill">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                <path d="M10 11v6"></path>
                <path d="M14 11v6"></path>
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
              </svg>
            </button>
          </div>
        </div>`
      )
      .join("");
  }
}

// Category Pill Selection
document.querySelectorAll(".cat-pill").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".cat-pill").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    selectedEmoji = btn.dataset.emoji;
    playPopSound(660);
  });
});

// Add Squad Member
document.getElementById("memberForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("memberNameInput");
  const name = input.value.trim();
  if (name && !state.members.some((m) => m.name.toLowerCase() === name.toLowerCase())) {
    const avatar = AVATARS[state.members.length % AVATARS.length];
    state.members.push({ name, avatar });
    input.value = "";
    playPopSound(740);
    render();
  }
});

window.removeMember = (name) => {
  state.members = state.members.filter((m) => m.name !== name);
  render();
};

// Select Everyone Button
document.getElementById("selectAllBtn").addEventListener("click", () => {
  document.querySelectorAll('input[name="splitMember"]').forEach((cb) => (cb.checked = true));
});

// Add New Bill (converts rupee input directly to integer paise)
document.getElementById("expenseForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const desc = document.getElementById("descInput").value.trim();
  const amountPaise = toPaise(document.getElementById("amountInput").value);
  const paidBy = document.getElementById("paidBySelect").value;
  const splitAmong = Array.from(document.querySelectorAll('input[name="splitMember"]:checked')).map(
    (cb) => cb.value
  );

  if (!desc || amountPaise <= 0 || !splitAmong.length) return;

  state.expenses.push({
    id: Date.now(),
    emoji: selectedEmoji,
    desc,
    amountPaise,
    paidBy,
    splitAmong,
    isSettlement: false
  });

  e.target.reset();
  playPopSound(880);
  render();
});

// Mark Settlement Paid with Timestamp (stored in integer paise)
window.settleUp = (from, to, amountPaise) => {
  const time = new Date().toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit"
  });
  const date = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short"
  });

  state.expenses.push({
    id: Date.now(),
    emoji: "💸",
    desc: `${from} paid ${to}`,
    amountPaise: Math.round(amountPaise),
    paidBy: from,
    splitAmong: [to],
    isSettlement: true,
    paidAt: `${date}, ${time}`
  });
  playPopSound(987.77);
  render();
};

window.deleteExpense = (id) => {
  state.expenses = state.expenses.filter((e) => e.id !== id);
  render();
};

// Copy WhatsApp Group Summary
document.getElementById("copySummaryBtn").addEventListener("click", () => {
  const { balances } = calculateBalances();
  const settlements = calculateSettlements(balances);

  const msg = settlements.length
    ? "🧾 *hisaab.club — Squad Split:*\n" +
      settlements.map((s) => `• ${s.from} pays ${s.to}: ${formatRupees(s.amountPaise, false)}`).join("\n")
    : "🎉 *hisaab.club:* Zero beef! Everyone is settled up.";

  navigator.clipboard.writeText(msg);
  playPopSound(784);
  const toast = document.getElementById("toast");
  toast.hidden = false;
  setTimeout(() => (toast.hidden = true), 2200);
});

// Reset Demo
document.getElementById("resetDemoBtn").addEventListener("click", () => {
  state = structuredClone(defaultState);
  render();
});

// === REAL PIE-SLICE SPIN WHEEL ===
const SLICE_COLORS = ["#D8FF36", "#C4A1FF", "#FF758F", "#67E8F9", "#FDE047", "#FDA4AF"];
const wheelModal = document.getElementById("wheelModal");
const spinCanvas = document.getElementById("spinCanvas");
const wheelResult = document.getElementById("wheelResult");
let currentAngle = 0;
let isSpinning = false;

function drawWheel(rotationAngle = 0) {
  if (!spinCanvas) return;
  const ctx = spinCanvas.getContext("2d");
  const count = state.members.length;
  const cx = spinCanvas.width / 2;
  const cy = spinCanvas.height / 2;
  const radius = cx - 4;

  ctx.clearRect(0, 0, spinCanvas.width, spinCanvas.height);
  if (!count) return;

  const arc = (2 * Math.PI) / count;

  state.members.forEach((member, idx) => {
    const start = rotationAngle + idx * arc;
    const end = start + arc;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, start, end);
    ctx.closePath();
    ctx.fillStyle = SLICE_COLORS[idx % SLICE_COLORS.length];
    ctx.fill();

    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#141413";
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(start + arc / 2);
    ctx.textAlign = "right";
    ctx.fillStyle = "#141413";
    ctx.font = "700 14px 'Space Grotesk', sans-serif";
    ctx.fillText(`${member.avatar} ${member.name}`, radius - 14, 5);
    ctx.restore();
  });

  ctx.beginPath();
  ctx.arc(cx, cy, 18, 0, 2 * Math.PI);
  ctx.fillStyle = "#141413";
  ctx.fill();
}

const openWheelBtn = document.getElementById("openWheelBtn");
if (openWheelBtn) {
  openWheelBtn.addEventListener("click", () => {
    wheelResult.textContent = "Hit Spin to pick a victim 👀";
    drawWheel(currentAngle);
    wheelModal.hidden = false;
  });
}

const closeWheelBtn = document.getElementById("closeWheelBtn");
if (closeWheelBtn) {
  closeWheelBtn.addEventListener("click", () => {
    if (!isSpinning) wheelModal.hidden = true;
  });
}

const spinBtn = document.getElementById("spinBtn");
if (spinBtn) {
  spinBtn.addEventListener("click", () => {
    if (isSpinning || state.members.length < 2) return;
    isSpinning = true;
    wheelResult.textContent = "Spinning... 🥁";

    const startAngle = currentAngle;
    const extraSpins = (5 + Math.random() * 4) * 2 * Math.PI;
    const duration = 3200;
    const startTime = performance.now();
    let lastSliceIndex = -1;

    function animate(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeOut = 1 - Math.pow(1 - progress, 3);
      currentAngle = startAngle + extraSpins * easeOut;

      drawWheel(currentAngle);

      const count = state.members.length;
      const arc = (2 * Math.PI) / count;
      const pointerAngle = ((-Math.PI / 2 - currentAngle) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
      const activeIndex = Math.floor(pointerAngle / arc);

      if (activeIndex !== lastSliceIndex) {
        lastSliceIndex = activeIndex;
        playPopSound(520);
      }

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        isSpinning = false;
        const winner = state.members[activeIndex];
        wheelResult.textContent = `🎉 ${winner.avatar} ${winner.name} is paying this time!`;
        document.getElementById("paidBySelect").value = winner.name;
        playPopSound(880);
      }
    }

    requestAnimationFrame(animate);
  });
}

render();