"use strict";

const API_BASE = location.protocol === "https:"
  ? "https://csn-da24ttc-nguyenhoaikhang-chatbot.onrender.com"
  : `http://${location.hostname || "127.0.0.1"}:8000`;
const FIRST_RESPONSE_TIMEOUT = 90000;
const STREAM_IDLE_TIMEOUT = 60000;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const FILE_TYPES = {
  txt: "text/plain",
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};
const MODES = {
  chat: { label: "Hỏi đáp", placeholder: "Nhập câu hỏi của bạn…" },
  summarize: {
    label: "Tóm tắt",
    placeholder: "Dán nội dung cần tóm tắt…",
    filePrompt: "Tóm tắt nội dung tài liệu.",
  },
  explain: { label: "Giải thích", placeholder: "Nhập khái niệm cần giải thích…" },
  quiz: {
    label: "Trắc nghiệm",
    placeholder: "Nhập chủ đề ôn tập…",
    filePrompt: "Tạo câu hỏi trắc nghiệm từ nội dung tài liệu.",
  },
};

const THREAD_PREFIX = "tvu-study-chat:v1:thread:";
const ACTIVE_KEY = "tvu-study-chat:v1:active";
const getElement = (id) => document.getElementById(id);
const elements = {
  chat: getElement("chat"),
  log: getElement("log"),
  empty: getElement("empty"),
  messages: getElement("messages"),
  desktopTitle: getElement("chat-title"),
  mobileTitle: getElement("mobile-title"),
  history: getElement("history-list"),
  historyEmpty: getElement("history-empty"),
  historyToggle: getElement("history-toggle"),
  historyBackdrop: getElement("history-backdrop"),
  newDesktop: getElement("new-chat-desktop"),
  newMobile: getElement("new-chat-mobile"),
  mode: getElement("mode-select"),
  form: getElement("composer-form"),
  input: getElement("input"),
  send: getElement("send-btn"),
  sendLabel: getElement("send-label"),
  attach: getElement("attach-btn"),
  fileInput: getElement("file-input"),
  fileChip: getElement("file-chip"),
  fileExt: getElement("file-ext"),
  fileName: getElement("file-name"),
  fileSize: getElement("file-state"),
  fileRemove: getElement("file-remove"),
  fileStatus: getElement("file-status"),
  storageStatus: getElement("storage-status"),
};

const shortcuts = document.querySelectorAll("[data-mode]");
const threads = new Map();
const retryFiles = new Map();
let activeId = null;
let pendingFile = null;
let activeRequest = null;
let dragDepth = 0;

function createElement(tag, className = "", text = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function createButton(className, text, onClick) {
  const element = createElement("button", className, text);
  element.type = "button";
  element.addEventListener("click", onClick);
  return element;
}

function newId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)))
    .map((value) => value.toString(16).padStart(8, "0")).join("");
}

function storageWarning() {
  elements.storageStatus.textContent = "Trình duyệt không lưu được lịch sử. Tin nhắn hiện có sẽ còn trong trang này.";
  elements.storageStatus.hidden = false;
}

function parseThread(raw, key) {
  try {
    const saved = JSON.parse(raw);
    if (!saved || THREAD_PREFIX + saved.id !== key || typeof saved.title !== "string" ||
        typeof saved.updatedAt !== "number" || !Array.isArray(saved.turns)) return null;
    saved.mode = Object.hasOwn(MODES, saved.mode) ? saved.mode : "chat";
    saved.sessionId = typeof saved.sessionId === "string" ? saved.sessionId : null;
    saved.turns = saved.turns.filter((turn) =>
      turn && typeof turn.id === "string" && typeof turn.message === "string" &&
      typeof turn.reply === "string" && Object.hasOwn(MODES, turn.task)
    );
    for (const turn of saved.turns) {
      if (turn.status === "pending") turn.status = "interrupted";
    }
    return saved;
  } catch {
    return null;
  }
}

function loadHistory() {
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key?.startsWith(THREAD_PREFIX)) continue;
      const thread = parseThread(localStorage.getItem(key), key);
      if (thread?.turns.length) threads.set(thread.id, thread);
    }
    const savedId = localStorage.getItem(ACTIVE_KEY);
    if (threads.has(savedId)) activeId = savedId;
  } catch {
    storageWarning();
  }
}

function saveThread(thread) {
  try {
    localStorage.setItem(THREAD_PREFIX + thread.id, JSON.stringify(thread));
  } catch {
    storageWarning();
  }
}

function setActiveThread(id) {
  activeId = id;
  try {
    if (id) localStorage.setItem(ACTIVE_KEY, id);
    else localStorage.removeItem(ACTIVE_KEY);
  } catch {
    storageWarning();
  }
}

function renderHistory() {
  elements.history.replaceChildren();
  const sorted = [...threads.values()].sort((first, second) => second.updatedAt - first.updatedAt);
  elements.historyEmpty.hidden = Boolean(sorted.length);
  for (const thread of sorted) {
    const entry = createElement("div", "history-entry");
    const open = createButton("history-open", "", () => openThread(thread.id));
    open.title = thread.title;
    open.setAttribute("aria-current", thread.id === activeId ? "true" : "false");
    open.append(createElement("span", "", thread.title));
    const remove = createButton("history-delete", "×", () => deleteThread(thread.id));
    remove.title = "Xóa cuộc trò chuyện";
    remove.setAttribute("aria-label", `Xóa cuộc trò chuyện: ${thread.title}`);
    entry.append(open, remove);
    elements.history.append(entry);
  }
}

function toggleHistory(open, restoreFocus = false) {
  document.body.classList.toggle("history-visible", open);
  elements.historyBackdrop.hidden = !open;
  elements.historyToggle.setAttribute("aria-expanded", String(open));
  if (open) (elements.history.querySelector(".history-open") ?? elements.historyToggle).focus();
  if (!open && restoreFocus) elements.historyToggle.focus();
}

function openThread(id, focusInput = false) {
  stopReply();
  setActiveThread(id);
  elements.input.value = "";
  clearAttachment();
  const fromDrawer = document.body.classList.contains("history-visible");
  toggleHistory(false, fromDrawer && !focusInput);
  renderThread();
  resizeInput();
  if (focusInput && matchMedia("(pointer: fine)").matches) elements.input.focus();
}

function deleteThread(id) {
  const thread = threads.get(id);
  if (!thread || !window.confirm(`Xóa cuộc trò chuyện “${thread.title}” khỏi lịch sử trên trình duyệt này?`)) return;
  if (id === activeId) stopReply();
  for (const turn of thread.turns) retryFiles.delete(turn.id);
  threads.delete(id);
  try {
    localStorage.removeItem(THREAD_PREFIX + id);
  } catch {
    storageWarning();
  }
  if (thread.sessionId) {
    fetch(`${API_BASE}/chat/${encodeURIComponent(thread.sessionId)}`, { method: "DELETE" }).catch(() => {});
  }
  if (id === activeId) openThread(null);
  else renderHistory();
}

function applyMode(task, persist = true) {
  elements.mode.value = task;
  elements.input.placeholder = MODES[task].placeholder;
  for (const shortcut of shortcuts) {
    shortcut.setAttribute("aria-pressed", String(shortcut.dataset.mode === task));
  }
  const thread = threads.get(activeId);
  if (persist && thread) {
    thread.mode = task;
    saveThread(thread);
  }
}

function scrollToBottom() {
  elements.log.scrollTop = elements.log.scrollHeight;
}

function nearBottom() {
  return elements.log.scrollHeight - elements.log.scrollTop - elements.log.clientHeight < 90;
}

function renderThread() {
  const thread = threads.get(activeId);
  elements.desktopTitle.textContent = thread?.title ?? "Cuộc trò chuyện mới";
  elements.mobileTitle.textContent = thread?.title ?? "Trợ lý học tập";
  elements.mobileTitle.title = elements.mobileTitle.textContent;
  applyMode(thread?.mode ?? "chat", false);
  elements.messages.replaceChildren();
  for (const turn of thread?.turns ?? []) elements.messages.append(renderTurn(thread, turn));
  elements.empty.hidden = Boolean(thread?.turns.length);
  renderHistory();
  scrollToBottom();
}

function appendInline(parent, text) {
  const tokens = /(`([^`\n]+)`|\*\*([^*\n]+)\*\*|__([^_\n]+)__|\*([^*\n]+)\*)/g;
  let offset = 0;
  for (const match of text.matchAll(tokens)) {
    parent.append(text.slice(offset, match.index));
    const tag = match[2] ? "code" : match[5] ? "em" : "strong";
    parent.append(createElement(tag, "", match[2] ?? match[3] ?? match[4] ?? match[5]));
    offset = match.index + match[0].length;
  }
  parent.append(text.slice(offset));
}

function codeBlock(language, source) {
  const block = createElement("div", "code-block");
  const header = createElement("div", "code-header");
  const label = language.toLowerCase() === "python" ? "Python" : language;
  const copy = createButton("copy-code", "Sao chép mã", async () => {
    try {
      await navigator.clipboard.writeText(source);
      copy.textContent = "Đã sao chép";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copy.textContent = "Đã chọn mã";
    }
  });
  const pre = createElement("pre");
  const code = createElement("code", "", source);
  pre.append(code);
  header.append(createElement("span", "", label || "Mã"), copy);
  block.append(header, pre);
  return block;
}

function formatReply(text) {
  const fragment = document.createDocumentFragment();
  let paragraph;
  let list;
  let code = null;

  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    const fence = /^(\x60{3,}|~{3,})(.*)$/.exec(trimmed);
    if (code) {
      if (fence?.[1][0] === code.marker[0] && fence[1].length >= code.marker.length && !fence[2].trim()) {
        fragment.append(codeBlock(code.language, code.lines.join("\n")));
        code = null;
      } else {
        code.lines.push(line);
      }
      continue;
    }
    if (fence) {
      code = { marker: fence[1], language: fence[2].trim(), lines: [] };
      paragraph = list = null;
      continue;
    }
    if (!trimmed) {
      paragraph = list = null;
      continue;
    }
    const heading = /^(#{1,6})\s+(.+)$/.exec(trimmed);
    if (heading) {
      const element = createElement(`h${Math.min(6, heading[1].length + 2)}`);
      appendInline(element, heading[2]);
      fragment.append(element);
      paragraph = list = null;
      continue;
    }
    const item = /^(?:([-+*])|(\d+)[.)])\s+(.+)$/.exec(trimmed);
    if (item) {
      const tag = item[2] ? "ol" : "ul";
      if (list?.localName !== tag) {
        list = createElement(tag);
        if (item[2]) list.start = Number(item[2]);
        fragment.append(list);
      }
      const entry = createElement("li");
      appendInline(entry, item[3]);
      list.append(entry);
      paragraph = null;
      continue;
    }
    list = null;
    if (!paragraph) {
      paragraph = createElement("p");
      fragment.append(paragraph);
    } else {
      paragraph.append(createElement("br"));
    }
    appendInline(paragraph, trimmed);
  }

  if (code?.lines.length) fragment.append(codeBlock(code.language, code.lines.join("\n")));
  return fragment;
}

function renderTurn(thread, turn) {
  const group = createElement("div", "turn");
  const user = createElement("div", "msg user");
  const userBubble = createElement("div", "bubble");
  if (turn.task !== "chat" || turn.fileName) {
    const tags = createElement("div", "tags");
    if (turn.task !== "chat") tags.append(createElement("span", "task-tag", MODES[turn.task].label));
    if (turn.fileName) tags.append(createElement("span", "file-tag", turn.fileName));
    userBubble.append(tags);
  }
  userBubble.append(createElement("div", "user-text", turn.message));
  user.append(userBubble);
  group.append(user, renderAnswer(thread, turn));
  return group;
}

function renderAnswer(thread, turn) {
  const answer = createElement("div", turn.status === "error" ? "msg bot error" : "msg bot");
  const bubble = createElement("div", "bubble");
  if (turn.reply.trim()) bubble.append(formatReply(turn.reply));
  if (!turn.reply.trim() && turn.status === "pending") {
    const typing = createElement("div", "typing");
    typing.setAttribute("role", "status");
    typing.setAttribute("aria-label", "Đang chờ phản hồi");
    typing.append(createElement("span"), createElement("span"), createElement("span"));
    bubble.append(typing);
  }
  if (turn.status === "stopped") bubble.append(createElement("p", "reply-status", "Đã dừng phản hồi."));
  if (turn.status === "interrupted") bubble.append(createElement("p", "reply-status", "Phản hồi chưa hoàn tất."));
  if (turn.status === "error") {
    bubble.append(createElement("p", "reply-status", turn.error || "Không nhận được phản hồi."));
    if (turn.fileName && !retryFiles.has(turn.id)) {
      bubble.append(createElement("p", "reply-status", "Hãy đính kèm lại tệp để gửi lại câu hỏi."));
    } else if (thread.turns.at(-1) === turn) {
      bubble.append(createButton("retry-btn", "Thử lại", () => {
        if (activeRequest || activeId !== thread.id || thread.turns.at(-1) !== turn) return;
        requestReply(thread, turn, retryFiles.get(turn.id), answer.parentElement);
      }));
    }
  }
  answer.append(bubble);
  return answer;
}

function updateBusy(busy) {
  elements.input.disabled = busy;
  elements.attach.disabled = busy;
  elements.mode.disabled = busy;
  elements.send.dataset.state = busy ? "stop" : "send";
  elements.sendLabel.textContent = busy ? "Dừng" : "Gửi";
  elements.send.setAttribute("aria-label", busy ? "Dừng phản hồi" : "Gửi tin nhắn");
}

function replaceAnswer(request) {
  const shouldScroll = nearBottom();
  request.group.lastElementChild.replaceWith(renderAnswer(request.thread, request.turn));
  if (shouldScroll) scrollToBottom();
}

function finishReply(request, status, error = "") {
  if (activeRequest !== request) return;
  cancelAnimationFrame(request.frame);
  activeRequest = null;
  request.turn.status = status;
  request.turn.error = error;
  request.thread.updatedAt = Date.now();
  if (status !== "error") retryFiles.delete(request.turn.id);
  saveThread(request.thread);
  replaceAnswer(request);
  updateBusy(false);
  renderHistory();
}

function stopReply() {
  if (!activeRequest) return;
  const request = activeRequest;
  request.controller.abort();
  finishReply(request, "stopped");
}

async function responseError(response) {
  const data = await response.json().catch(() => null);
  if (typeof data?.detail === "string") return data.detail;
  if (response.status === 413) return "Tệp quá lớn so với giới hạn của máy chủ.";
  if ([415, 422].includes(response.status)) return "Máy chủ không đọc được nội dung này. Hãy kiểm tra lại tệp hoặc tin nhắn.";
  if (response.status >= 500) return "Máy chủ gặp lỗi. Hãy thử lại sau.";
  return `Yêu cầu thất bại (mã lỗi ${response.status}).`;
}

async function readReply(request, file) {
  const { controller, thread, turn } = request;
  const options = { method: "POST", signal: controller.signal };
  const payload = { message: turn.message, task: turn.task, session_id: thread.sessionId };
  let path = "/chat/stream";
  if (file) {
    path = "/chat-with-file/stream";
    options.body = new FormData();
    for (const [key, value] of Object.entries(payload)) {
      if (value !== null) options.body.append(key, value);
    }
    options.body.append("file", file);
  } else {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(payload);
  }

  let timer;
  function armTimer(delay) {
    clearTimeout(timer);
    timer = setTimeout(() => controller.abort(), delay);
  }

  function receive(text) {
    if (!text || activeRequest !== request) return;
    turn.reply += text;
    armTimer(STREAM_IDLE_TIMEOUT);
    if (!request.frame) {
      request.frame = requestAnimationFrame(() => {
        request.frame = 0;
        replaceAnswer(request);
      });
    }
  }

  armTimer(FIRST_RESPONSE_TIMEOUT);
  try {
    let response;
    try {
      response = await fetch(API_BASE + path, options);
    } catch {
      throw new Error(controller.signal.aborted ?
        "Quá thời gian chờ phản hồi. Hãy thử lại." :
        `Không kết nối được máy chủ. Hãy kiểm tra backend ở ${API_BASE}.`);
    }
    if (activeRequest !== request) return;
    if (!response.ok) throw new Error(await responseError(response));
    thread.sessionId = response.headers.get("X-Session-Id") || thread.sessionId;
    try {
      if (response.body?.getReader) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done || activeRequest !== request) break;
          receive(decoder.decode(value, { stream: true }));
        }
        receive(decoder.decode());
      } else {
        receive(await response.text());
      }
    } catch {
      throw new Error(controller.signal.aborted ?
        "Máy chủ ngừng phản hồi. Câu trả lời có thể chưa đầy đủ." :
        "Kết nối bị gián đoạn. Câu trả lời có thể chưa đầy đủ.");
    }
    if (!turn.reply.trim()) throw new Error("Gemini chưa trả về nội dung. Hãy thử diễn đạt lại câu hỏi.");
  } finally {
    clearTimeout(timer);
  }
}

async function requestReply(thread, turn, file, group) {
  const request = { thread, turn, group, controller: new AbortController(), frame: 0 };
  activeRequest = request;
  turn.status = "pending";
  turn.reply = "";
  turn.error = "";
  if (file) retryFiles.set(turn.id, file);
  updateBusy(true);
  replaceAnswer(request);
  saveThread(thread);
  try {
    await readReply(request, file);
    finishReply(request, "done");
  } catch (error) {
    finishReply(request, "error", error.message);
  }
}

function submitMessage() {
  if (activeRequest) {
    stopReply();
    return;
  }
  const task = elements.mode.value;
  const file = pendingFile;
  const message = elements.input.value.trim() || (file && MODES[task].filePrompt);
  if (!message) {
    elements.input.focus();
    return;
  }
  let thread = threads.get(activeId);
  if (!thread) {
    const title = Array.from(message.replace(/\s+/g, " ")).slice(0, 90).join("");
    thread = { id: newId(), title, mode: task, sessionId: null, updatedAt: Date.now(), turns: [] };
    threads.set(thread.id, thread);
    setActiveThread(thread.id);
  }
  const turn = {
    id: newId(), task, message, fileName: file?.name ?? null,
    reply: "", status: "pending", error: "",
  };
  const previousTurn = thread.turns.at(-1);
  if (previousTurn) retryFiles.delete(previousTurn.id);
  elements.messages.querySelectorAll(".retry-btn").forEach((retry) => retry.remove());
  thread.turns.push(turn);
  thread.updatedAt = Date.now();
  elements.input.value = "";
  clearAttachment();
  resizeInput();
  elements.desktopTitle.textContent = elements.mobileTitle.textContent = thread.title;
  elements.mobileTitle.title = thread.title;
  elements.empty.hidden = true;
  const group = renderTurn(thread, turn);
  elements.messages.append(group);
  renderHistory();
  scrollToBottom();
  requestReply(thread, turn, file, group);
}

function resizeInput() {
  elements.input.style.height = "auto";
  elements.input.style.height = `${Math.min(elements.input.scrollHeight, 150)}px`;
}

function resizeForKeyboard() {
  const viewport = window.visualViewport;
  const root = document.documentElement;
  if (viewport.scale === 1 && window.innerHeight - viewport.height > 45) {
    root.style.setProperty("--visible-page-height", `${Math.floor(viewport.height)}px`);
  } else {
    root.style.removeProperty("--visible-page-height");
  }
}

function clearAttachment() {
  pendingFile = null;
  elements.fileInput.value = "";
  elements.fileChip.hidden = true;
  elements.fileStatus.textContent = "";
}

function attachFile(file) {
  elements.fileInput.value = "";
  if (!file || activeRequest) return;
  const ext = /\.([^.]+)$/.exec(file.name)?.[1].toLowerCase();
  if (!Object.hasOwn(FILE_TYPES, ext)) {
    elements.fileStatus.textContent = "Chỉ hỗ trợ tệp TXT, PDF hoặc ảnh (PNG, JPG, WEBP).";
    return;
  }
  if (!file.size || file.size > MAX_FILE_BYTES) {
    elements.fileStatus.textContent = file.size ? "Tệp lớn hơn 10 MB." : "Tệp trống.";
    return;
  }
  pendingFile = file.type && file.type !== "application/octet-stream" ? file :
    new File([file], file.name, { type: FILE_TYPES[ext] });
  elements.fileExt.textContent = ext.toUpperCase();
  elements.fileName.textContent = file.name;
  elements.fileSize.textContent = file.size < 1024 * 1024 ?
    `${Math.max(1, Math.round(file.size / 1024))} KB` : `${(file.size / (1024 * 1024)).toFixed(1)} MB`;
  elements.fileChip.hidden = false;
  elements.fileStatus.textContent = "";
}

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  submitMessage();
});
elements.input.addEventListener("input", resizeInput);
elements.input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
    event.preventDefault();
    submitMessage();
  }
});
elements.mode.addEventListener("change", () => applyMode(elements.mode.value));
for (const shortcut of shortcuts) {
  shortcut.addEventListener("click", () => {
    applyMode(shortcut.dataset.mode);
    elements.input.focus();
  });
}
elements.attach.addEventListener("click", () => elements.fileInput.click());
elements.fileInput.addEventListener("change", () => attachFile(elements.fileInput.files[0]));
elements.fileRemove.addEventListener("click", clearAttachment);
elements.newDesktop.addEventListener("click", () => openThread(null, true));
elements.newMobile.addEventListener("click", () => openThread(null));
elements.historyToggle.addEventListener("click", () => {
  const open = !document.body.classList.contains("history-visible");
  toggleHistory(open, !open);
});
elements.historyBackdrop.addEventListener("click", () => toggleHistory(false, true));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && document.body.classList.contains("history-visible")) {
    toggleHistory(false, true);
  }
});

elements.chat.addEventListener("dragenter", (event) => {
  if (!event.dataTransfer.types.includes("Files") || activeRequest) return;
  event.preventDefault();
  dragDepth++;
  elements.chat.classList.add("is-dragging");
});
elements.chat.addEventListener("dragover", (event) => {
  if (event.dataTransfer.types.includes("Files")) event.preventDefault();
});
elements.chat.addEventListener("dragleave", () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) elements.chat.classList.remove("is-dragging");
});
elements.chat.addEventListener("drop", (event) => {
  if (!event.dataTransfer.files.length) return;
  event.preventDefault();
  dragDepth = 0;
  elements.chat.classList.remove("is-dragging");
  attachFile(event.dataTransfer.files[0]);
});

window.addEventListener("pagehide", () => {
  if (activeRequest) stopReply();
});
window.visualViewport?.addEventListener("resize", resizeForKeyboard);
window.addEventListener("storage", (event) => {
  if (!event.key?.startsWith(THREAD_PREFIX)) return;
  const id = event.key.slice(THREAD_PREFIX.length);
  if (activeRequest?.thread.id === id) return;
  const thread = parseThread(event.newValue, event.key);
  if (thread) threads.set(id, thread);
  else threads.delete(id);
  if (id === activeId) {
    if (!thread) setActiveThread(null);
    renderThread();
  } else {
    renderHistory();
  }
});

loadHistory();
renderThread();
resizeInput();
