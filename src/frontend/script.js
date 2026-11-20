/* ==========================================================
   Trợ lý học tập — logic phía trình duyệt
   Luồng: người dùng nhập -> fetch() gọi FastAPI -> nhận JSON -> hiển thị
   ========================================================== */

"use strict";

/* ---------- 1. CẤU HÌNH (khớp backend/routers/chat.py) ----------
     POST   /chat/stream             JSON: { message, task, session_id }
     POST   /chat-with-file/stream   FormData: message, task, session_id (nếu có), file
                                     cả hai trả về: văn bản thuần, gửi DẦN từng đoạn (streaming);
                                     session_id nằm ở header "X-Session-Id"
     DELETE /chat/{session_id}       xóa phiên chat trên server
   task là một trong: "chat" | "summarize" | "explain" | "quiz" (khớp 4 chức năng ở thanh bên trái).
   Lịch sử hội thoại do SERVER giữ theo session_id, nên trình duyệt chỉ cần
   nhớ session_id mà server trả về ở lần chat đầu tiên.
   Lỗi xảy ra TRƯỚC khi chữ đầu tiên về thì có mã lỗi + { detail }; lỗi giữa chừng thì
   luồng bị cắt, ta giữ phần chữ đã nhận và báo gián đoạn. */
const CONFIG = {
  API_BASE: "http://localhost:8000",
  CHAT_PATH: "/chat/stream",
  CHAT_FILE_PATH: "/chat-with-file/stream",
  RESET_PATH: (sessionId) => `/chat/${encodeURIComponent(sessionId)}`,
  TIMEOUT_MS: 90000,         // chờ tối đa 90 giây để NHẬN chữ đầu tiên (gửi file lâu hơn chat thường)
  IDLE_MS: 60000,            // đang nhận dở mà im lặng quá 60 giây thì coi như treo, dừng lại
  MAX_FILE_MB: 10,
  ALLOWED_EXT: ["txt", "pdf", "png", "jpg", "jpeg", "webp"],
};

/* 4 chức năng ở thanh bên trái. Khóa (chat, summarize, explain, quiz) phải trùng TaskType của backend.
   placeholder để ngắn vì màn hình điện thoại hẹp; mô tả dài nằm ở emptyText. */
const MODES = {
  chat: {
    label: "Hỏi đáp",
    placeholder: "Nhập câu hỏi của bạn",
    emptyText: "Hỏi bài, hoặc đính kèm tài liệu để hỏi theo nội dung đó.",
    defaultMessage: null,
    suggestions: [
      "Giải thích khái niệm con trỏ trong C cho người mới học",
      "Gợi ý cách học thuật toán hiệu quả",
    ],
  },
  summarize: {
    label: "Tóm tắt",
    placeholder: "Dán nội dung ở đây",
    emptyText: "Dán đoạn văn hoặc đính kèm tài liệu, chatbot tóm tắt ngắn gọn kèm các ý chính.",
    defaultMessage: "Tóm tắt nội dung tài liệu.",
    suggestions: ["Tóm tắt tài liệu vừa đính kèm"],
  },
  explain: {
    label: "Giải thích",
    placeholder: "Nhập khái niệm",
    emptyText: "Nhập khái niệm khó, chatbot giải thích đơn giản kèm ví dụ đời thường.",
    defaultMessage: null,
    suggestions: [
      "Giải thích đệ quy bằng ví dụ đời thường",
      "Giải thích sự khác nhau giữa mảng và danh sách liên kết",
    ],
  },
  quiz: {
    label: "Trắc nghiệm",
    placeholder: "Nhập chủ đề ôn tập",
    emptyText: "Chatbot ra đúng 5 câu A, B, C, D kèm đáp án và lời giải thích ngắn.",
    defaultMessage: "Tạo 5 câu hỏi trắc nghiệm từ nội dung tài liệu.",
    suggestions: [
      "Tạo 5 câu hỏi trắc nghiệm từ tài liệu vừa đính kèm",
      "Ra 5 câu trắc nghiệm về vòng lặp trong Python",
    ],
  },
};

/* ---------- 2. TRẠNG THÁI (lưu tạm trong biến, tải lại trang là mất) ---------- */
const state = {
  task: "chat",           // chức năng đang chọn ở thanh bên trái
  sessionId: null,        // server tạo và trả về sau tin nhắn đầu tiên
  pendingFile: null,      // tệp đã chọn, sẽ gửi cùng tin nhắn kế tiếp
  busy: false,            // đang chờ AI trả lời
};

/* ---------- 3. LẤY CÁC PHẦN TỬ TRÊN TRANG ---------- */
const $ = (id) => document.getElementById(id);
const els = {
  chat: $("chat"),
  log: $("log"),
  empty: $("empty"),
  title: $("chat-title"),
  emptyText: $("empty-text"),
  suggestions: $("suggestions"),
  input: $("input"),
  send: $("send-btn"),
  attach: $("attach-btn"),
  fileInput: $("file-input"),
  fileChip: $("file-chip"),
  fileExt: $("file-ext"),
  fileName: $("file-name"),
  fileState: $("file-state"),
  fileRemove: $("file-remove"),
  fileStatus: $("file-status"),
  resets: [$("reset-btn"), $("reset-btn-mobile")],   // nút ở thanh bên và dấu + trên điện thoại
};

/* ---------- 4. HIỂN THỊ TIN NHẮN ---------- */

/* Mọi chữ do AI hoặc người dùng tạo ra phải "thoát" ký tự HTML trước khi chèn
   vào trang, nếu không có thể bị chèn mã độc (XSS). */
function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/* Chỉ hỗ trợ **in đậm** — đủ để hiển thị câu trả lời và đáp án trắc nghiệm */
function formatText(text) {
  return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}

function addMessage(role, text, extraClass = "", meta = {}) {
  els.empty.hidden = true;

  const wrap = document.createElement("div");
  wrap.className = `msg ${role} ${extraClass}`.trim();

  const bubble = document.createElement("div");
  bubble.className = "bubble";

  // Hàng nhãn phía trên nội dung tin của người dùng: chức năng (trừ Hỏi đáp) + tên tệp đính kèm
  if (meta.label || meta.fileName) {
    const tags = document.createElement("div");
    tags.className = "tags";
    if (meta.label) {
      const t = document.createElement("span");
      t.className = "task-tag";
      t.textContent = meta.label;
      tags.appendChild(t);
    }
    if (meta.fileName) {
      const f = document.createElement("span");
      f.className = "file-tag";
      f.textContent = meta.fileName;
      tags.appendChild(f);
    }
    bubble.appendChild(tags);
  }

  const body = document.createElement("span");
  if (role === "bot") body.innerHTML = formatText(text);
  else body.textContent = text;         // tin của người dùng: chỉ chèn dạng chữ thuần
  bubble.appendChild(body);

  wrap.appendChild(bubble);
  els.log.appendChild(wrap);
  scrollToBottom();
  return wrap;
}

function addTyping() {
  const wrap = addMessage("bot", "");
  wrap.querySelector(".bubble").innerHTML =
    '<span class="typing" aria-label="Đang trả lời"><i></i><i></i><i></i></span>';
  return wrap;
}

function scrollToBottom() {
  els.log.scrollTop = els.log.scrollHeight;
}

/* ---------- 5. GỌI API ---------- */

async function fetchWithTimeout(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CONFIG.TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/* Backend trả lỗi dạng { detail: "câu tiếng Việt" } (xem convert_gemini_error).
   Ưu tiên câu đó; nếu không có thì dùng câu dự phòng theo mã lỗi. */
async function describeResponseError(res) {
  let detail = null;
  try {
    const data = await res.json();
    if (typeof data.detail === "string") detail = data.detail;   // lỗi 422 của FastAPI là danh sách -> bỏ qua
  } catch (_) { /* không phải JSON */ }
  if (detail) return detail;

  const status = res.status;
  if (status === 413) return "Tệp quá lớn so với giới hạn của máy chủ.";
  if (status === 415 || status === 422) return "Máy chủ không đọc được nội dung này. Hãy kiểm tra lại tệp hoặc tin nhắn.";
  if (status >= 500) return "Máy chủ gặp lỗi. Hãy thử lại sau.";
  return `Yêu cầu thất bại (mã lỗi ${status}).`;
}

function describeNetworkError(err) {
  if (err && err.name === "AbortError") return "Quá thời gian chờ. Hãy thử lại sau ít phút.";
  return "Không kết nối được máy chủ. Hãy kiểm tra backend đã chạy ở " + CONFIG.API_BASE + " chưa.";
}

/* Gửi tin nhắn. Có tệp -> /chat-with-file/stream (FormData); không có -> /chat/stream (JSON).
   onChunk(textĐãNhậnĐếnNay) được gọi mỗi khi có thêm chữ để giao diện hiện dần. */
async function callChatApi(message, file, task, onChunk) {
  let url, options;

  if (file) {
    const form = new FormData();
    form.append("message", message);
    form.append("task", task);
    if (state.sessionId) form.append("session_id", state.sessionId);   // đừng gửi chữ "null"
    form.append("file", file);
    url = CONFIG.API_BASE + CONFIG.CHAT_FILE_PATH;
    options = { method: "POST", body: form };   // KHÔNG tự đặt Content-Type, trình duyệt tự thêm boundary
  } else {
    url = CONFIG.API_BASE + CONFIG.CHAT_PATH;
    options = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message,
        task,
        session_id: state.sessionId,            // null ở lần đầu: server sẽ tự tạo
      }),
    };
  }

  // Một bộ hẹn giờ duy nhất: lúc đầu chờ chữ đầu tiên (TIMEOUT_MS), sau đó mỗi lần nhận
  // thêm chữ thì hẹn lại IDLE_MS. Hết giờ -> hủy yêu cầu để giao diện không bị khóa mãi.
  const controller = new AbortController();
  let timer = setTimeout(() => controller.abort(), CONFIG.TIMEOUT_MS);
  const rearm = () => {
    clearTimeout(timer);
    timer = setTimeout(() => controller.abort(), CONFIG.IDLE_MS);
  };

  try {
    return await readReply(url, options, controller, rearm, onChunk);
  } finally {
    clearTimeout(timer);
  }
}

async function readReply(url, options, controller, rearm, onChunk) {
  let res;
  try {
    res = await fetch(url, { ...options, signal: controller.signal });   // xong khi header về
  } catch (err) {
    throw new Error(describeNetworkError(err));
  }
  if (!res.ok) throw new Error(await describeResponseError(res));
  rearm();

  // session_id nằm ở header (backend đã bật expose_headers cho X-Session-Id)
  const sid = res.headers.get("X-Session-Id");
  if (sid) state.sessionId = sid;

  // Đọc thân phản hồi từng đoạn một
  let full = "";
  if (res.body && res.body.getReader) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");     // stream:true để không cắt đôi ký tự tiếng Việt
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        rearm();                                    // vừa nhận được chữ: hẹn giờ lại
        full += decoder.decode(value, { stream: true });
        onChunk(full);
      }
      full += decoder.decode();
      onChunk(full);
    } catch (err) {
      // Luồng bị cắt giữa chừng: giữ phần đã nhận, báo cho người dùng biết
      const timedOut = err && err.name === "AbortError";
      const broken = new Error(timedOut
        ? "Máy chủ ngừng phản hồi giữa chừng. Câu trả lời có thể chưa đầy đủ."
        : "Kết nối bị gián đoạn giữa chừng. Câu trả lời có thể chưa đầy đủ.");
      broken.partial = full.trim().length > 0;
      throw broken;
    }
  } else {
    full = await res.text();                      // trình duyệt cũ không hỗ trợ đọc luồng
    onChunk(full);
  }

  if (!full.trim()) {
    throw new Error("Gemini không trả về nội dung (có thể do bộ lọc an toàn). Hãy thử diễn đạt lại.");
  }
  return full;
}

/* ---------- 6. GỬI TIN NHẮN ---------- */

function setBusy(isBusy) {
  state.busy = isBusy;
  els.send.disabled = isBusy;
  els.attach.disabled = isBusy;
  els.input.disabled = isBusy;
  if (!isBusy) els.input.focus();
}

async function sendMessage() {
  if (state.busy) return;

  const file = state.pendingFile;          // tệp đang chờ (nếu có)
  const task = state.task;                 // chốt chức năng tại thời điểm gửi
  const mode = MODES[task];

  let message = els.input.value.trim();
  // Tóm tắt / Trắc nghiệm: nếu đã đính kèm tệp mà để trống thì dùng câu mặc định
  if (!message && file && mode.defaultMessage) message = mode.defaultMessage;
  if (!message) return;

  addMessage("user", message, "", {
    label: task === "chat" ? null : mode.label,
    fileName: file ? file.name : null,
  });

  els.input.value = "";
  autosize();
  clearPendingFile();                      // tệp đã "chuyển" vào tin nhắn, ô nhập trống lại

  await requestReply(message, file, task);
}

async function requestReply(message, file, task) {
  setBusy(true);
  const typing = addTyping();
  let botBubble = null;

  // Lần gọi đầu tiên: thay dấu ba chấm bằng bong bóng trả lời; các lần sau: cập nhật chữ trong bong bóng đó
  const onChunk = (text) => {
    if (!botBubble) {
      typing.remove();
      botBubble = addMessage("bot", text);
      return;
    }
    // Chỉ tự cuộn xuống nếu người dùng đang ở gần cuối, tránh giật khi họ đang cuộn lên đọc
    const nearBottom = els.log.scrollHeight - els.log.scrollTop - els.log.clientHeight < 80;
    botBubble.querySelector(".bubble > span").innerHTML = formatText(text);
    if (nearBottom) scrollToBottom();
  };

  try {
    await callChatApi(message, file, task, onChunk);
  } catch (err) {
    typing.remove();
    const box = addMessage("bot", err.message, "error");
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "retry-btn";
    retry.textContent = "Thử lại";
    retry.addEventListener("click", () => {
      box.remove();
      if (botBubble) botBubble.remove();      // bỏ phần trả lời dang dở trước khi gửi lại
      requestReply(message, file, task);      // gửi lại đúng tin, đúng tệp, đúng chức năng
    });
    box.appendChild(retry);
  } finally {
    setBusy(false);
  }
}

/* ---------- 7. ĐÍNH KÈM TÀI LIỆU ---------- */

function setFileStatus(text) {
  els.fileStatus.textContent = text;
}

function validateFile(file) {
  const ext = file.name.split(".").pop().toLowerCase();
  if (!CONFIG.ALLOWED_EXT.includes(ext)) return "Chỉ hỗ trợ tệp TXT, PDF hoặc ảnh (PNG, JPG, WEBP).";
  if (file.size > CONFIG.MAX_FILE_MB * 1024 * 1024) return `Tệp lớn hơn ${CONFIG.MAX_FILE_MB} MB.`;
  if (file.size === 0) return "Tệp trống.";
  return null;
}

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function attachFile(file) {
  if (!file || state.busy) return;
  setFileStatus("");

  const problem = validateFile(file);
  if (problem) { setFileStatus(problem); return; }

  state.pendingFile = file;                // chưa gửi đi đâu cả, chỉ giữ trong bộ nhớ
  els.fileExt.textContent = file.name.split(".").pop().toUpperCase();
  els.fileName.textContent = file.name;
  els.fileState.textContent = formatSize(file.size);
  els.fileChip.hidden = false;
  els.fileInput.value = "";                // cho phép chọn lại cùng một tệp
  els.input.focus();
}

function clearPendingFile() {
  state.pendingFile = null;
  els.fileChip.hidden = true;
  setFileStatus("");
}

/* ---------- 8. GỢI Ý, ĐẶT LẠI ---------- */

/* Đổi chức năng: cập nhật tiêu đề khung, chữ trong ô nhập, mô tả và câu gợi ý */
function applyTask(taskKey) {
  state.task = taskKey;
  const mode = MODES[taskKey];

  const radio = document.querySelector(`input[name="task"][value="${taskKey}"]`);
  if (radio) radio.checked = true;

  els.title.textContent = mode.label;
  els.input.placeholder = mode.placeholder;
  els.emptyText.textContent = mode.emptyText;

  els.suggestions.innerHTML = "";
  mode.suggestions.forEach((text) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "suggestion";
    btn.textContent = text;
    btn.addEventListener("click", () => {
      els.input.value = text;
      autosize();
      els.input.focus();
    });
    els.suggestions.appendChild(btn);
  });
}

function resetConversation() {
  if (state.sessionId) {
    // Báo server xóa phiên. Lỗi (kể cả 404) cũng bỏ qua vì ta đã bắt đầu phiên mới.
    fetchWithTimeout(CONFIG.API_BASE + CONFIG.RESET_PATH(state.sessionId), { method: "DELETE" })
      .catch(() => {});
  }
  state.sessionId = null;
  applyTask("chat");                       // quay về Hỏi đáp
  clearPendingFile();
  els.log.querySelectorAll(".msg").forEach((node) => node.remove());
  els.empty.hidden = false;
  els.input.value = "";
  autosize();
  els.input.focus();
}

/* Ô nhập tự cao lên theo số dòng */
function autosize() {
  els.input.style.height = "auto";
  els.input.style.height = Math.min(els.input.scrollHeight, 180) + "px";
}

/* ---------- 9. GẮN SỰ KIỆN ---------- */

els.send.addEventListener("click", sendMessage);

els.input.addEventListener("keydown", (event) => {
  // Enter gửi, Shift+Enter xuống dòng; bỏ qua khi đang gõ tiếng Việt bằng bộ gõ (IME)
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    sendMessage();
  }
});
els.input.addEventListener("input", autosize);

// Nút "+" mở hộp chọn tệp
els.attach.addEventListener("click", () => els.fileInput.click());
els.fileInput.addEventListener("change", () => attachFile(els.fileInput.files[0]));
els.fileRemove.addEventListener("click", clearPendingFile);
els.resets.forEach((btn) => btn.addEventListener("click", resetConversation));

// Chọn chức năng ở thanh bên trái
document.querySelectorAll('input[name="task"]').forEach((radio) => {
  radio.addEventListener("change", () => applyTask(radio.value));
});

// Kéo thả tệp vào bất kỳ chỗ nào của khung chat (giống Gemini)
let dragDepth = 0;   // đếm vào/ra các phần tử con để hiệu ứng không bị chớp
els.chat.addEventListener("dragenter", (e) => {
  e.preventDefault();
  dragDepth++;
  els.chat.classList.add("is-dragging");
});
els.chat.addEventListener("dragover", (e) => e.preventDefault());
els.chat.addEventListener("dragleave", () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) els.chat.classList.remove("is-dragging");
});
els.chat.addEventListener("drop", (e) => {
  e.preventDefault();
  dragDepth = 0;
  els.chat.classList.remove("is-dragging");
  attachFile(e.dataTransfer.files[0]);
});

applyTask("chat");