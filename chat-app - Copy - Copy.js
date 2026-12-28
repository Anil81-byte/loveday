"use strict";

const STORAGE_KEY = "siri_workspace_conversations_v1";
const SPEECH_KEY = "siri_workspace_speech_v1";
const elements = {
    list: document.getElementById("conversation-list"),
    messages: document.getElementById("message-list"),
    welcome: document.getElementById("welcome"),
    input: document.getElementById("user-input"),
    form: document.getElementById("chat-form"),
    send: document.getElementById("send-btn"),
    search: document.getElementById("history-search"),
    toast: document.getElementById("toast"),
    sidebar: document.getElementById("sidebar"),
    scrim: document.getElementById("sidebar-scrim"),
    voiceStatus: document.getElementById("voice-status"),
    voiceOutput: document.getElementById("voice-output"),
};

function loadSpeechPreference() {
    try {
        return localStorage.getItem(SPEECH_KEY) === "true";
    } catch {
        return false;
    }
}

const state = {
    conversations: loadConversations(),
    currentId: null,
    waiting: false,
    speechOutput: loadSpeechPreference(),
    recognition: null,
    toastTimer: null,
};
state.currentId = state.conversations[0]?.id || null;

function loadConversations() {
    try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
        if (!Array.isArray(parsed)) return [];
        return parsed
            .filter((item) => item && typeof item.id === "string" && Array.isArray(item.messages))
            .slice(0, 60)
            .map((item) => ({
                id: item.id.slice(0, 80),
                title: typeof item.title === "string" ? item.title.slice(0, 90) : "New conversation",
                updatedAt: Number(item.updatedAt) || Date.now(),
                messages: item.messages
                    .filter((message) => message && ["user", "assistant"].includes(message.role) && typeof message.text === "string")
                    .slice(-80)
                    .map((message) => ({ role: message.role, text: message.text.slice(0, 6000), time: Number(message.time) || Date.now() })),
            }));
    } catch {
        return [];
    }
}

function saveConversations() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state.conversations.slice(0, 60)));
    } catch {
        showToast("Could not save locally. Browser storage may be full.");
    }
}

function currentConversation() {
    return state.conversations.find((conversation) => conversation.id === state.currentId) || null;
}

function makeId() {
    return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function startConversation() {
    const conversation = { id: makeId(), title: "New conversation", updatedAt: Date.now(), messages: [] };
    state.conversations.unshift(conversation);
    state.currentId = conversation.id;
    saveConversations();
    render();
    elements.input.focus();
    closeSidebar();
}

function showConversation(id) {
    state.currentId = id;
    render();
    closeSidebar();
}

function render() {
    const conversation = currentConversation();
    renderHistory();
    elements.messages.replaceChildren();
    const messages = conversation?.messages || [];
    elements.welcome.hidden = messages.length > 0;
    elements.messages.hidden = messages.length === 0;
    for (const message of messages) elements.messages.append(createMessageElement(message));
    elements.send.disabled = !elements.input.value.trim() || state.waiting;
    requestAnimationFrame(() => {
        const panel = document.getElementById("conversation");
        panel.scrollTop = panel.scrollHeight;
    });
}

function renderHistory() {
    const query = elements.search.value.trim().toLocaleLowerCase();
    const fragment = document.createDocumentFragment();
    const filtered = state.conversations.filter((conversation) =>
        `${conversation.title} ${conversation.messages.map((message) => message.text).join(" ")}`.toLocaleLowerCase().includes(query)
    );

    for (const conversation of filtered) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `history-item${conversation.id === state.currentId ? " active" : ""}`;
        button.title = conversation.title;
        button.textContent = conversation.title;
        button.addEventListener("click", () => showConversation(conversation.id));
        fragment.append(button);
    }

    if (filtered.length === 0) {
        const empty = document.createElement("p");
        empty.className = "history-empty";
        empty.textContent = query ? "No matching conversations" : "Your chats will appear here";
        fragment.append(empty);
    }
    elements.list.replaceChildren(fragment);
}

function createMessageElement(message) {
    const article = document.createElement("article");
    article.className = `chat-message ${message.role}`;
    const avatar = document.createElement("span");
    avatar.className = "message-avatar";
    avatar.textContent = message.role === "assistant" ? "s" : "G";
    const body = document.createElement("div");
    body.className = "message-body";
    const author = document.createElement("div");
    author.className = "message-author";
    author.textContent = message.role === "assistant" ? "Siri" : "You";
    const content = document.createElement("p");
    content.className = "message-text";
    content.textContent = message.text;
    const timestamp = document.createElement("time");
    timestamp.className = "message-time";
    timestamp.dateTime = new Date(message.time).toISOString();
    timestamp.textContent = new Date(message.time).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    body.append(author, content, timestamp);
    article.append(avatar, body);
    return article;
}

function addMessage(role, text) {
    const conversation = currentConversation() || createConversationForMessage();
    const message = { role, text, time: Date.now() };
    conversation.messages.push(message);
    conversation.updatedAt = message.time;
    if (role === "user" && conversation.title === "New conversation") {
        conversation.title = text.replace(/\s+/g, " ").trim().slice(0, 52) || "New conversation";
    }
    state.conversations.sort((first, second) => second.updatedAt - first.updatedAt);
    state.currentId = conversation.id;
    saveConversations();
    render();
    return message;
}

function createConversationForMessage() {
    const conversation = { id: makeId(), title: "New conversation", updatedAt: Date.now(), messages: [] };
    state.conversations.unshift(conversation);
    state.currentId = conversation.id;
    return conversation;
}

function responseFor(prompt) {
    const normalized = prompt.toLocaleLowerCase();
    if (/\b(hi|hello|hey|good morning|good afternoon)\b/.test(normalized)) {
        return "Hello. I’m here to help you think, plan, write, and explore. What would you like to work on?";
    }
    if (/\b(time|what time)\b/.test(normalized)) {
        return `It’s ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} on your device.`;
    }
    if (/\b(date|today|what day)\b/.test(normalized)) {
        return `Today is ${new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}.`;
    }
    if (/\b(joke|make me laugh)\b/.test(normalized)) {
        const jokes = [
            "Why did the developer go broke? They used up all their cache.",
            "A SQL query walks into a bar, walks up to two tables, and asks: ‘May I join you?’",
            "Why do programmers prefer dark mode? Because light attracts bugs.",
        ];
        return jokes[Math.floor(Math.random() * jokes.length)];
    }
    if (/\b(plan|schedule|week)\b/.test(normalized)) {
        return "Here’s a simple starting point:\n\n1. Choose one priority that matters most.\n2. Reserve two focused blocks for it.\n3. Batch small admin tasks together.\n4. Leave a little unscheduled space.\n\nTell me your commitments and I can help shape this around them.";
    }
    if (/\b(email|message|draft|write)\b/.test(normalized)) {
        return "I can help draft it. Share who it’s for, what you need to say, and the tone you want. A useful starting shape is:\n\nSubject: [clear topic]\n\nHi [name],\n\n[One sentence of context, followed by the request or key information.]\n\nThanks,\n[Your name]";
    }
    if (/\b(help|what can you do|capabilities)\b/.test(normalized)) {
        return "I can offer a few local tools: help structure a plan or draft, tell you the date or time, and share a joke. Use Web search for current or factual questions. This demo doesn’t connect to a language model, so I can’t generate researched or open-ended AI answers yet.";
    }
    return "I’m running as a local demo, so I don’t have a connected language model to answer that reliably. Try Web search for current information, or give me a concrete planning or writing task and I’ll offer a template.";
}

function submitMessage(text = elements.input.value) {
    const prompt = text.trim();
    if (!prompt || state.waiting) return;
    elements.input.value = "";
    resizeInput();
    state.waiting = true;
    addMessage("user", prompt);
    elements.send.disabled = true;
    const waitingRow = document.createElement("div");
    waitingRow.className = "thinking-indicator";
    waitingRow.textContent = "Siri is thinking";
    elements.messages.append(waitingRow);
    window.setTimeout(() => {
        waitingRow.remove();
        const answer = responseFor(prompt);
        state.waiting = false;
        addMessage("assistant", answer);
        if (state.speechOutput && "speechSynthesis" in window) {
            window.speechSynthesis.cancel();
            window.speechSynthesis.speak(new SpeechSynthesisUtterance(answer));
        }
    }, 420);
}

function resizeInput() {
    elements.input.style.height = "auto";
    elements.input.style.height = `${Math.min(elements.input.scrollHeight, 180)}px`;
    elements.send.disabled = !elements.input.value.trim() || state.waiting;
}

function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("show");
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => elements.toast.classList.remove("show"), 2400);
}

function deleteCurrentConversation() {
    if (!state.currentId) {
        showToast("There is no conversation to delete.");
        return;
    }
    state.conversations = state.conversations.filter((conversation) => conversation.id !== state.currentId);
    state.currentId = null;
    saveConversations();
    render();
    showToast("Conversation deleted.");
}

function exportCurrentConversation() {
    const conversation = currentConversation();
    if (!conversation || conversation.messages.length === 0) {
        showToast("Start a conversation before exporting.");
        return;
    }
    const text = conversation.messages.map((message) => `${message.role === "user" ? "You" : "Siri"}:\n${message.text}`).join("\n\n");
    const link = document.createElement("a");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    link.href = url;
    link.download = `${conversation.title.replace(/[^\w-]+/g, "-").slice(0, 40) || "conversation"}.txt`;
    link.click();
    URL.revokeObjectURL(url);
}

function openSidebar() {
    elements.sidebar.classList.add("open");
    elements.scrim.classList.add("visible");
}

function closeSidebar() {
    elements.sidebar.classList.remove("open");
    elements.scrim.classList.remove("visible");
}

function startVoiceInput() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
        showToast("Voice input is not supported in this browser.");
        return;
    }
    if (!state.recognition) {
        state.recognition = new Recognition();
        state.recognition.lang = navigator.language || "en-US";
        state.recognition.interimResults = false;
        state.recognition.onresult = (event) => {
            elements.input.value = `${elements.input.value}${elements.input.value ? " " : ""}${event.results[0][0].transcript}`;
            resizeInput();
            elements.input.focus();
        };
        state.recognition.onerror = () => {
            elements.voiceStatus.textContent = "Voice input";
            showToast("Could not access voice input. Check microphone permission.");
        };
        state.recognition.onend = () => { elements.voiceStatus.textContent = "Voice input"; };
    }
    elements.voiceStatus.textContent = "Listening…";
    try {
        state.recognition.start();
    } catch {
        elements.voiceStatus.textContent = "Voice input";
        showToast("Voice input is already active.");
    }
}

document.getElementById("new-chat").addEventListener("click", startConversation);
document.getElementById("open-sidebar").addEventListener("click", openSidebar);
document.getElementById("close-sidebar").addEventListener("click", closeSidebar);
elements.scrim.addEventListener("click", closeSidebar);
document.getElementById("delete-chat").addEventListener("click", deleteCurrentConversation);
document.getElementById("export-chat").addEventListener("click", exportCurrentConversation);
document.getElementById("voice-input").addEventListener("click", startVoiceInput);
document.getElementById("web-search").addEventListener("click", () => {
    const query = elements.input.value.trim();
    if (!query) {
        elements.input.focus();
        showToast("Type a search query first.");
        return;
    }
    window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, "_blank", "noopener,noreferrer");
});
document.getElementById("clear-history").addEventListener("click", () => {
    if (!state.conversations.length || !window.confirm("Delete all conversations saved in this browser?")) return;
    state.conversations = [];
    state.currentId = null;
    saveConversations();
    render();
    showToast("Local conversation history cleared.");
});
elements.voiceOutput.addEventListener("click", () => {
    state.speechOutput = !state.speechOutput;
    try {
        localStorage.setItem(SPEECH_KEY, String(state.speechOutput));
    } catch {
        showToast("Speech preference could not be saved in this browser.");
    }
    elements.voiceOutput.setAttribute("aria-pressed", String(state.speechOutput));
    elements.voiceOutput.classList.toggle("selected", state.speechOutput);
    showToast(state.speechOutput ? "Spoken replies enabled." : "Spoken replies disabled.");
});
elements.form.addEventListener("submit", (event) => {
    event.preventDefault();
    submitMessage();
});
elements.input.addEventListener("input", resizeInput);
elements.input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        elements.form.requestSubmit();
    }
});
elements.search.addEventListener("input", renderHistory);
document.querySelectorAll(".prompt-card").forEach((button) => {
    button.addEventListener("click", () => submitMessage(button.dataset.prompt || ""));
});
document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === "k") {
        event.preventDefault();
        startConversation();
    }
    if (event.key === "Escape") closeSidebar();
});

elements.voiceOutput.setAttribute("aria-pressed", String(state.speechOutput));
elements.voiceOutput.classList.toggle("selected", state.speechOutput);
render();