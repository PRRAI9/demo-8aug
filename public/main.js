"use strict";

const currentEl = document.getElementById("current");
const expressionEl = document.getElementById("expression");
const displayEl = document.getElementById("display");
const keysEl = document.querySelector(".keys");
const historyListEl = document.getElementById("history-list");
const historyEmptyEl = document.getElementById("history-empty");
const clearHistoryBtn = document.getElementById("clear-history");

const MAX_INPUT_LENGTH = 15;
const DIVIDE_BY_ZERO_MESSAGE = "Cannot divide by zero";

const state = {
  current: "0",
  previous: null,
  operator: null,
  justEvaluated: false,
  error: false,
};

/* ---------- Formatting & math ---------- */

function formatNumber(value) {
  if (!Number.isFinite(value)) {
    return "Error";
  }
  // Trim float noise (e.g. 0.1 + 0.2) without breaking large/small numbers.
  const rounded = Number.parseFloat(value.toPrecision(12));
  const text = String(rounded);
  return text.length > 18 ? rounded.toExponential(8) : text;
}

function compute(a, operator, b) {
  switch (operator) {
    case "+":
      return a + b;
    case "−":
      return a - b;
    case "×":
      return a * b;
    case "÷":
      return b === 0 ? null : a / b;
    default:
      return b;
  }
}

/* ---------- Rendering ---------- */

function render() {
  currentEl.textContent = state.error ? DIVIDE_BY_ZERO_MESSAGE : state.current;
  currentEl.classList.toggle("is-error", state.error);

  expressionEl.textContent =
    state.previous !== null && state.operator !== null
      ? `${formatNumber(state.previous)} ${state.operator}`
      : "";

  for (const key of keysEl.querySelectorAll("[data-operator]")) {
    key.setAttribute(
      "aria-pressed",
      String(key.dataset.operator === state.operator && !state.justEvaluated),
    );
  }

  // Re-trigger the pop animation on the result line.
  currentEl.style.animation = "none";
  void currentEl.offsetHeight;
  currentEl.style.animation = "";
}

function shakeDisplay() {
  displayEl.classList.remove("shake");
  void displayEl.offsetHeight;
  displayEl.classList.add("shake");
}

/* ---------- State transitions ---------- */

function clearAll() {
  state.current = "0";
  state.previous = null;
  state.operator = null;
  state.justEvaluated = false;
  state.error = false;
}

function recoverFromError() {
  if (state.error) {
    clearAll();
  }
}

function inputDigit(digit) {
  recoverFromError();
  if (state.justEvaluated) {
    state.current = digit;
    state.previous = null;
    state.operator = null;
    state.justEvaluated = false;
    return;
  }
  if (state.current.replace("-", "").length >= MAX_INPUT_LENGTH) {
    return;
  }
  state.current = state.current === "0" ? digit : state.current + digit;
}

function inputDecimal() {
  recoverFromError();
  if (state.justEvaluated) {
    state.current = "0.";
    state.previous = null;
    state.operator = null;
    state.justEvaluated = false;
    return;
  }
  if (!state.current.includes(".")) {
    state.current += ".";
  }
}

function setOperator(operator) {
  recoverFromError();
  state.justEvaluated = false;

  // Chained operations: 2 + 3 + … evaluates the pending pair first.
  if (state.previous !== null && state.operator !== null) {
    const result = compute(state.previous, state.operator, Number(state.current));
    if (result === null) {
      enterErrorState();
      return;
    }
    state.previous = result;
  } else {
    state.previous = Number(state.current);
  }

  state.operator = operator;
  state.current = "0";
}

function evaluate() {
  recoverFromError();
  if (state.previous === null || state.operator === null) {
    return;
  }

  const a = state.previous;
  const b = Number(state.current);
  const result = compute(a, state.operator, b);

  if (result === null) {
    enterErrorState();
    return;
  }

  addHistoryEntry(`${formatNumber(a)} ${state.operator} ${formatNumber(b)}`, formatNumber(result));

  state.current = formatNumber(result);
  state.previous = null;
  state.operator = null;
  state.justEvaluated = true;
}

function enterErrorState() {
  clearAll();
  state.error = true;
  shakeDisplay();
}

function backspace() {
  recoverFromError();
  if (state.justEvaluated) {
    return;
  }
  state.current = state.current.length > 1 ? state.current.slice(0, -1) : "0";
  if (state.current === "-") {
    state.current = "0";
  }
}

function negate() {
  recoverFromError();
  if (state.current !== "0") {
    state.current = state.current.startsWith("-")
      ? state.current.slice(1)
      : `-${state.current}`;
  }
}

function percent() {
  recoverFromError();
  state.current = formatNumber(Number(state.current) / 100);
}

/* ---------- History ---------- */

function addHistoryEntry(expression, result) {
  const item = document.createElement("li");
  item.className = "history-item";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "history-entry";
  button.setAttribute("aria-label", `Reuse result ${result} from ${expression}`);

  const expressionLine = document.createElement("span");
  expressionLine.className = "entry-expression";
  expressionLine.textContent = `${expression} =`;

  const resultLine = document.createElement("span");
  resultLine.className = "entry-result";
  resultLine.textContent = result;

  button.append(expressionLine, resultLine);
  button.addEventListener("click", () => {
    clearAll();
    state.current = result;
    state.justEvaluated = true;
    render();
  });

  item.appendChild(button);
  historyListEl.prepend(item);

  historyEmptyEl.hidden = true;
  clearHistoryBtn.hidden = false;
}

clearHistoryBtn.addEventListener("click", () => {
  historyListEl.replaceChildren();
  historyEmptyEl.hidden = false;
  clearHistoryBtn.hidden = true;
});

/* ---------- Input wiring ---------- */

const actions = {
  clear: clearAll,
  decimal: inputDecimal,
  backspace,
  negate,
  percent,
  equals: evaluate,
};

keysEl.addEventListener("click", (event) => {
  const key = event.target.closest("button.key");
  if (!key) {
    return;
  }
  if (key.dataset.digit !== undefined) {
    inputDigit(key.dataset.digit);
  } else if (key.dataset.action === "operator") {
    setOperator(key.dataset.operator);
  } else if (key.dataset.action in actions) {
    actions[key.dataset.action]();
  }
  render();
});

const keyboardMap = {
  "+": { selector: '[data-operator="+"]', run: () => setOperator("+") },
  "-": { selector: '[data-operator="−"]', run: () => setOperator("−") },
  "*": { selector: '[data-operator="×"]', run: () => setOperator("×") },
  "/": { selector: '[data-operator="÷"]', run: () => setOperator("÷") },
  "%": { selector: '[data-action="percent"]', run: percent },
  ".": { selector: '[data-action="decimal"]', run: inputDecimal },
  Enter: { selector: '[data-action="equals"]', run: evaluate },
  "=": { selector: '[data-action="equals"]', run: evaluate },
  Escape: { selector: '[data-action="clear"]', run: clearAll },
  Backspace: { selector: '[data-action="backspace"]', run: backspace },
  Delete: { selector: '[data-action="clear"]', run: clearAll },
};

function flashKey(selector) {
  const key = keysEl.querySelector(selector);
  if (!key) {
    return;
  }
  key.classList.add("pressed");
  setTimeout(() => key.classList.remove("pressed"), 120);
}

document.addEventListener("keydown", (event) => {
  // Let focused buttons keep native Enter/Space activation.
  const onButton = document.activeElement instanceof HTMLButtonElement;
  if (onButton && (event.key === "Enter" || event.key === " ")) {
    return;
  }

  if (event.key >= "0" && event.key <= "9") {
    inputDigit(event.key);
    flashKey(`[data-digit="${event.key}"]`);
    render();
    event.preventDefault();
    return;
  }

  const mapped = keyboardMap[event.key];
  if (mapped) {
    mapped.run();
    flashKey(mapped.selector);
    render();
    event.preventDefault();
  }
});

render();
