/* =========================================
   SIRI - Personal Assistant
   Demo Mode (No Firebase Required)
   ========================================= */

// ==================== GLOBAL STATE ====================
const demoState = {
    demoName: '',
    isDemo: true,
};

const state = {
    isListening: false,
    isSpeaking: false,
    isSupported: false,
    currentLang: 'en-US',
    voices: [],
    isThinking: false,
    recognition: null,
};

// Cache elements that exist outside auth overlay
const dom = {
    app: document.getElementById('app'),
    authOverlay: document.getElementById('auth-overlay'),
    chatMessages: document.getElementById('chat-messages'),
    userInput: document.getElementById('user-input'),
    sendBtn: document.getElementById('send-btn'),
    micBtn: document.getElementById('mic-btn'),
    statusDot: document.getElementById('status-dot'),
    statusText: document.getElementById('status-text'),
    sphere: document.getElementById('sphere'),
    languageSelect: document.getElementById('language-select'),
    toast: document.getElementById('toast'),
    userDisplay: document.getElementById('user-display'),
    signoutBtn: document.getElementById('btn-signout'),
};

// ==================== INITIALIZATION ====================
function init() {
    // Check localStorage for saved demo user
    const savedUser = localStorage.getItem('siri_demo_user');
    if (savedUser) {
        demoState.demoName = savedUser;
        hideAuthOverlay();
        updateUserDisplay();
    } else {
        showAuthOverlay();
    }

    // Set up authentication after a brief delay to ensure elements exist
    setTimeout(setupAuth, 100);
}

function setupAuth() {
    // Select elements that are inside the auth overlay
    const authName = document.getElementById('auth-name');
    const authEmail = document.getElementById('auth-email');
    const authPassword = document.getElementById('auth-password');
    const authForm = document.getElementById('auth-form');
    const authTabs = document.querySelectorAll('.auth-tab');

    if (!authForm) return; // Auth overlay not visible or elements missing

    // Handle auth form submission
    authForm.addEventListener('submit', (e) => {
        e.preventDefault();

        const name = (authName.value || '').trim();
        if (!name) {
            showToast('Please enter your name', 'error');
            return;
        }

        // Save demo user to localStorage
        demoState.demoName = name;
        localStorage.setItem('siri_demo_user', name);

        hideAuthOverlay();
        updateUserDisplay();
        showToast(`Welcome back, ${name}!`, 'success');
    });

    // Tab switching
    authTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            authTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
        });
    });

    // Auto-focus name input
    setTimeout(() => {
        const firstInput = authForm.querySelector('input');
        if (firstInput) firstInput.focus();
    }, 100);
}

// ==================== USER DISPLAY ====================
function updateUserDisplay() {
    if (dom.userDisplay) {
        dom.userDisplay.textContent = demoState.demoName || 'Guest';
    }
    if (dom.appVersion) {
        dom.appVersion.textContent = 'v2.0 Demo';
    }
}

// ==================== SHOW/HIDE OVERLAY ====================
function showAuthOverlay() {
    if (dom.app) dom.app.style.display = 'none';
    if (dom.authOverlay) {
        dom.authOverlay.style.display = 'flex';
        const firstInput = dom.authOverlay.querySelector('input');
        if (firstInput) firstInput.focus();
    }
}

function hideAuthOverlay() {
    if (dom.authOverlay) dom.authOverlay.style.display = 'none';
    if (dom.app) dom.app.style.display = 'flex';
    // Save user name persistently
    const nameInput = document.getElementById('auth-name');
    if (nameInput) {
        const name = nameInput.value.trim();
        if (name) {
            demoState.demoName = name;
            localStorage.setItem('siri_demo_user', name);
        }
    }
}

// ==================== SPEECH API ====================
function setupSpeechAPI() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (SpeechRecognition) {
        state.isSupported = true;
        state.recognition = new SpeechRecognition();
        configureRecognition();
        showToast('Siri is ready. Hold the mic button to speak.', 'success');
    } else {
        state.isSupported = false;
        showToast('Voice recognition not supported in this browser', 'error');
    }
}

function configureRecognition() {
    const rec = state.recognition;
    if (!rec) return;
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = state.currentLang;
    rec.maxAlternatives = 1;

    rec.onstart = () => setListeningUI(true);

    rec.onresult = (event) => {
        try {
            const transcript = event.results[0][0].transcript.trim();
            handleUserInput(transcript, 'voice');
        } catch (e) {
            // Ignore errors from corrupted event
        }
    };

    rec.onerror = (event) => {
        setListeningUI(false);
        let msg = 'Voice error';
        if (event.error === 'not-allowed') msg = 'Microphone permission denied';
        else if (event.error === 'no-speech') msg = 'No speech detected';
        else if (event.error === 'audio-capture') msg = 'No microphone found';
        showToast(msg, 'error');
        setStatus('error', msg);
        setTimeout(() => setStatus('ready', 'Ready'), 2000);
    };

    rec.onend = () => setListeningUI(false);
}

// ==================== UI STATE ====================
function setStatus(type, text) {
    if (!dom.statusDot || !dom.statusText) return;
    dom.statusDot.className = 'status-dot';
    dom.statusDot.classList.add(type);
    dom.statusText.textContent = text;
}

function setListeningUI(listening) {
    state.isListening = listening;
    if (dom.micBtn) dom.micBtn.classList.toggle('listening', listening);
    if (dom.sphere) dom.sphere.classList.toggle('listening', listening);
    if (dom.sphere) dom.sphere.classList.toggle('speaking', false);

    if (listening) {
        if (dom.statusDot) setStatus('listening', 'Listening...');
        if (dom.micHint) dom.micHint.textContent = 'Release to stop';
        startVisualizer();
    } else {
        if (dom.statusDot) setStatus('ready', 'Ready');
        if (dom.micHint) dom.micHint.textContent = 'Hold to speak';
        stopVisualizer();
    }
}

function setSpeakingUI(speaking) {
    state.isSpeaking = speaking;
    if (dom.sphere) dom.sphere.classList.toggle('speaking', speaking);
    if (dom.statusDot) {
        if (speaking) dom.statusDot.classList.add('speaking');
        else dom.statusDot.classList.remove('speaking');
    }
    if (speaking) {
        if (dom.statusDot) setStatus('speaking', 'Speaking...');
        startVisualizer();
    } else if (!state.isListening) {
        stopVisualizer();
        if (dom.statusDot) setStatus('ready', 'Ready');
    }
}

// ==================== VISUALIZER ====================
let animationFrame;
let audioCtx;
let analyser;

function initAudioContext() {
    if (audioCtx) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) {
        audioCtx = new AudioContext();
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        const barsContainer = document.getElementById('visualizer-bars');
        if (barsContainer) {
            for (let i = 0; i < 16; i++) {
                const bar = document.createElement('div');
                bar.className = 'bar';
                bar.style.height = '20%';
                barsContainer.appendChild(bar);
            }
        }
    }
}

function startVisualizer() {
    initAudioContext();
    if (!analyser) return;
    const bars = document.querySelectorAll('.bar');
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    function render() {
        if (!state.isListening && !state.isSpeaking) {
            if (bars.length) bars.forEach((b) => (b.style.height = '20%'));
            return;
        }
        try {
            analyser.getByteFrequencyData(dataArray);
            for (let i = 0; i < bars.length; i++) {
                const value = dataArray[i] || 20;
                bars[i].style.height = Math.max(10, value / 2.5) + '%';
            }
        } catch (e) {
            // Ignize analyzer errors
        }
        animationFrame = requestAnimationFrame(render);
    }
    render();
}

function stopVisualizer() {
    if (animationFrame) cancelAnimationFrame(animationFrame);
    const bars = document.querySelectorAll('.bar');
    if (bars.length) bars.forEach((b) => (b.style.height = '20%'));
}

// ==================== CORE LOGIC ====================
function addMessage(text, sender) {
    if (!dom.chatMessages) return;
    const msg = document.createElement('div');
    msg.className = `message message-${sender}`;
    const avatar = sender === 'assistant' ? 'S' : 'U';
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    let bubbleHTML = `<p>${escapeHtml(text)}</p>`;

    msg.innerHTML = `
        <div class="message-avatar">${avatar}</div>
        <div class="message-bubble">
            ${bubbleHTML}
            <span class="message-time">${time}</span>
        </div>
    `;

    dom.chatMessages.appendChild(msg);
    scrollToBottom();

    // Auto-speak assistant responses (only if voice supported)
    if (sender === 'assistant' && state.isSupported && !state.isSpeaking && !dom.authOverlay.classList.contains('flex')) {
        speak(text);
    }

    return msg;
}

function addThinkingMessage() {
    if (!dom.chatMessages) return;
    const msg = document.createElement('div');
    msg.className = 'message message-assistant thinking-msg';
    msg.id = 'thinking-msg';
    msg.innerHTML = `
        <div class="message-avatar">S</div>
        <div class="message-bubble">
            <p style="color:var(--text-muted);font-style:italic">Siri is thinking...</p>
            <div class="typing-dots"><span></span><span></span><span></span></div>
        </div>
    `;
    dom.chatMessages.appendChild(msg);
    scrollToBottom();
    return msg;
}

function removeThinkingMessage() {
    const msg = document.getElementById('thinking-msg');
    if (msg) msg.remove();
}

function scrollToBottom() {
    if (dom.chatMessages) dom.chatMessages.scrollTop = dom.chatMessages.scrollHeight;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ==================== CHATGPT-STYLE RESPONSE ENGINE ====================
function getAIResponse(text) {
    if (!text) return '';
    const lower = text.toLowerCase().trim();

    // Greetings
    if (/^(hi|hello|hey|good (morning|afternoon|evening))/.test(lower)) {
        return `Hello! I'm Siri, your personal AI assistant. I can help you answer questions, search for information, or just chat. What's on your mind today?`;
    }

    // Identity
    if (/who are you|what is your name|your name|what are you/.test(lower)) {
        return `I'm Siri, your personal web assistant. I'm designed to be helpful, conversational, and easy to talk to. You can ask me questions, search for things, or just say hello!`;
    }

    // Help / capabilities
    if (/help|what can you do|capabilities/.test(lower)) {
        return `Here's what I can do for you:

• Answer questions on almost any topic
• Search the web for information
• Tell you the time and date
• Share jokes and fun facts
• Open websites like Google, YouTube, or GitHub
• Speak and listen in many languages

Just type or say what you need, and I'll do my best to help!`;
    }

    // Time
    if (/time/.test(lower)) {
        return `The current time is ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`;
    }

    // Date
    if (/date|today|what day/.test(lower)) {
        return `Today is ${new Date().toLocaleDateString()}.`;
    }

    // Joke
    if (/joke|funny/.test(lower)) {
        const jokes = [
            'Why do programmers prefer dark mode? Because light attracts bugs.',
            "I told my computer I needed a break, and now it won't stop sending me Kit-Kats.",
            'There are 10 types of people: those who understand binary, and those who dont.',
            'Why did the developer go broke? Because he used up all his cache.',
        ];
        return jokes[Math.floor(Math.random() * jokes.length)];
    }

    // Weather
    if (/weather/.test(lower)) {
        return "I don't have access to live weather data right now, but I hope it's a beautiful day where you are! You can ask me to search for your local weather forecast.";
    }

    // Open websites
    const siteMatch = lower.match(/open (google|youtube|github|gmail|facebook|twitter|instagram|netflix|spotify)/);
    if (siteMatch) {
        const site = siteMatch[1];
        const urls = {
            google: 'https://google.com', youtube: 'https://youtube.com', github: 'https://github.com',
            gmail: 'https://gmail.com', facebook: 'https://facebook.com', twitter: 'https://twitter.com',
            instagram: 'https://instagram.com', netflix: 'https://netflix.com', spotify: 'https://spotify.com',
        };
        window.open(urls[site], '_blank');
        return `Opening ${site.charAt(0).toUpperCase() + site.slice(1)} for you in a new tab.`;
    }

    // Search anything
    const searchTriggers = /^(search|look up|find|search for|google|what is|who is|where is|how to|why|when|can you tell me about|search anything)/;
    if (searchTriggers.test(lower)) {
        let query = lower
            .replace(/^(search|look up|find|search for|google)/i, '')
            .replace(/^(what is|who is|where is|how to|why|when)/i, '')
            .replace(/^(can you tell me about)/i, '')
            .trim();

        if (!query) query = text;

        window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, '_blank');

        return `🔎 I've searched for "${query}" on Google. I've opened the results in a new tab so you can explore them. Is there anything specific you'd like me to help you with from those results?`;
    }

    // Clear chat
    if (/clear|reset|new chat/.test(lower)) {
        if (dom.chatMessages) {
            dom.chatMessages.innerHTML = '';
            addMessage("Chat cleared. I'm here and ready to help. What would you like to talk about?", 'assistant');
        }
        return '';
    }

    // General conversational fallback
    return generateConversationalResponse(text);
}

function generateConversationalResponse(text) {
    const lower = text.toLowerCase().trim();

    if (lower.includes('?') || /^(can|could|would|should|do|does|did|is|are|was|were|will|can you|could you)/.test(lower)) {
        const responses = [
            `That's a great question about "${text}". I'd be happy to help you think through it. Would you like me to search the web for more details?`,
            `I'm not entirely sure about the specifics of "${text}", but I can help you find out. Want me to search Google for that?`,
            `"${text}" is an interesting topic. I'd love to help you research it. Shall I look it up for you?`,
            `I want to give you a good answer, but I'd be happy to search for it, or tell me more about what you're looking for and I'll do my best to help.`,
        ];
        return responses[Math.floor(Math.random() * responses.length)];
    }

    const chatResponses = [
        `That's interesting! Tell me more about "${text}". I'm listening.`,
        `Thanks for sharing that. What would you like to know or discuss about "${text}"?`,
        `I appreciate you telling me that. Is there something specific you'd like help with related to "${text}"?`,
        `"${text}" — got it. How can I help you with that?`,
    ];
    return chatResponses[Math.floor(Math.random() * chatResponses.length)];
}

// ==================== HANDLE INPUT ====================
function handleUserInput(input, source) {
    if (!input || !input.trim()) return;
    const clean = input.trim();

    addMessage(clean, 'user');

    state.isThinking = true;
    addThinkingMessage();

    setTimeout(() => {
        removeThinkingMessage();
        state.isThinking = false;
        const response = getAIResponse(clean);
        if (response) addMessage(response, 'assistant');
    }, 900);
}

// ==================== SPEECH SYNTHESIS ====================
function speak(text) {
    if (!state.isSupported || !text) return;
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = state.currentLang;
    utterance.rate = 0.95;
    utterance.pitch = 1;
    utterance.volume = 1;

    // Try to find a matching voice
    if (state.voices && state.voices.length > 0) {
        const voice = state.voices.find(v => v.lang === utterance.lang);
        if (voice) utterance.voice = voice;
    }

    utterance.onstart = () => {
        state.isSpeaking = true;
        if (dom.statusDot) dom.statusDot.classList.add('speaking');
        if (dom.micHint) dom.micHint.textContent = 'Speaking...';
    };

    utterance.onend = () => {
        state.isSpeaking = false;
        if (dom.statusDot) dom.statusDot.classList.remove('speaking');
        if (dom.micHint) dom.micHint.textContent = 'Hold to speak';
        stopVisualizer();
    };

    utterance.onerror = () => {
        state.isSpeaking = false;
        if (dom.statusDot) dom.statusDot.classList.remove('speaking');
        if (dom.micHint) dom.micHint.textContent = 'Hold to speak';
    };

    window.speechSynthesis.speak(utterance);
}

function stopSpeaking() {
    window.speechSynthesis.cancel();
    state.isSpeaking = false;
    if (dom.statusDot) dom.statusDot.classList.remove('speaking');
    if (dom.micHint) dom.micHint.textContent = 'Hold to speak';
    stopVisualizer();
}

// ==================== EVENT BINDINGS ====================
function bindEvents() {
    // Mic - hold to speak (mouse)
    if (dom.micBtn) {
        dom.micBtn.addEventListener('mousedown', (e) => {
            e.preventDefault();
            if (!state.isSupported || state.isListening || state.isSpeaking) return;
            startListening();
        });
        dom.micBtn.addEventListener('mouseup', stopListening);
        dom.micBtn.addEventListener('mouseleave', stopListening);
    }

    // Mic - hold to speak (touch)
    if (dom.micBtn) {
        dom.micBtn.addEventListener('touchstart', (e) => {
            e.preventDefault();
            if (!state.isSupported) return;
            startListening();
        }, { passive: false });
        dom.micBtn.addEventListener('touchend', stopListening);
    }

    // Send button
    if (dom.sendBtn) {
        dom.sendBtn.addEventListener('click', () => {
            const val = (dom.userInput.value || '').trim();
            if (!val) return;
            dom.userInput.value = '';
            if (dom.sendBtn) dom.sendBtn.disabled = true;
            handleUserInput(val, 'text');
        });
    }

    // Enter key to send
    if (dom.userInput) {
        dom.userInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                if (dom.sendBtn) dom.sendBtn.click();
            }
        });
    }

    // Input state
    if (dom.userInput) {
        dom.userInput.addEventListener('input', () => {
            if (dom.sendBtn) dom.sendBtn.disabled = !dom.userInput.value.trim();
        });
    }

    // Language change
    if (dom.languageSelect) {
        dom.languageSelect.addEventListener('change', (e) => {
            state.currentLang = e.target.value;
            if (state.recognition) {
                state.recognition.lang = e.target.value === 'auto' ? 'en-US' : e.target.value;
            }
        });
    }

    // Quick actions
    if (dom.actionsGrid) {
        dom.actionsGrid.addEventListener('click', (e) => {
            const btn = e.target.closest('.action-btn');
            if (!btn) return;
            const label = btn.textContent.replace(/\(.*\)/, '').trim();
            handleUserInput(label, 'text');
        });
    }
}

// ==================== SIGN OUT ====================
function signOut() {
    demoState.demoName = '';
    localStorage.removeItem('siri_demo_user');
    localStorage.removeItem('siri_demo_pass');
    updateUserDisplay();
    showAuthOverlay();
}

// ==================== QUICK ACTIONS ====================
function renderQuickActions() {
    const html = [
        { label: 'What time is it?', action: 'time' },
        { label: 'Tell me a joke', action: 'joke' },
        { label: 'Search anything', action: 'search' },
        { label: 'Open Google', action: 'google' },
        { label: 'What is the weather?', action: 'weather' },
        { label: 'Clear chat', action: 'clear' },
    ]
        .map(
            (cmd) => `
            <button class="action-btn" title="${cmd.label}">
                <kbd>${cmd.action.charAt(0).toUpperCase()}</kbd>
                ${escapeHtml(cmd.label)}
            </button>
        `
        )
        .join('');
    if (dom.actionsGrid) dom.actionsGrid.innerHTML = html;
}

// ==================== START ====================
init();
setupSpeechAPI();
renderQuickActions();
