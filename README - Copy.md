# Siri Personal Assistant

A local-first chat workspace inspired by conversational AI products. This is a static demo, not a connected language model or authentication system.

## Features

- Multiple conversations saved in this browser, with history search
- Prompt starters, web search, plain-text export, and delete controls
- Optional browser speech input and spoken replies
- Responsive desktop and mobile layout
- Starter Firestore rules in `firestore.rules`; Firebase is not wired into the client

---

## 📁 Project Structure

```
siri-assistant/
├── index.html           # Chat workspace
├── style.css            # UI styling
├── chat-app.js          # Local chat and browser features
├── firestore.rules      # User-scoped starter rules
├── qr-generator.html    # QR code generator
└── README.md            # This guide
```

---

## Quick Start

1. Open folder `siri-assistant`
2. Open `index.html` in a current browser.
3. Start a conversation or select a prompt starter.
4. Use Web search for live information. Voice input requires browser support and microphone permission.

Conversations are stored in this browser's `localStorage`. They are not encrypted, synced, or protected by an account. Avoid entering sensitive information on a shared device.

---

## Firebase Security

Firebase is not initialized by this static app. `firestore.rules` is a deny-by-default starter policy that permits access only to a signed-in user under `/users/{their uid}/...`; deploy and test rules in the Firebase Emulator before using them. It does not create authentication, persist chats remotely, or secure this browser's local storage.

Firebase web configuration is not a server-side secret. Never put service-account credentials or private AI-provider keys in frontend code. For a production app, add Firebase Authentication, validate data and rate limits on trusted server code, enable App Check, and keep provider keys on that server. Do not deploy permissive Firestore rules.

---

## 📱 Generate QR Code for Mobile

1. **Host your site** (see deployment section below)
2. Open **`qr-generator.html`** on your computer
3. Paste your live HTTPS link (e.g., `https://siri-assistant-2026.web.app`)
4. Click **Generate QR Code**
5. Click **Download QR Code** → save PNG
6. **Scan with phone camera** → Siri opens instantly

### For Local Use
- Use any HTTP or HTTPS link
- QR opens the app in the browser on that device

The QR generator only opens the URL you provide; it does not add authentication or data protection.

---

## 🌐 Deployment (Free Hosting Options)

### Option 1: Netlify Drop (Easiest - No Firebase)
1. Go to [netlify.com](https://www.netlify.com) → sign up (free)
2. Drag-drop the entire `siri-assistant` folder
3. Site live instantly: `https://<random-name>.netlify.app`
- **Works as a local chat demo immediately**
- No Firebase config needed

### Option 2: GitHub Pages
1. Upload `index.html`, `style.css`, and `chat-app.js` to a GitHub repo
2. Settings → Pages → select branch `main` → Save
3. Live link: `https://<username>.github.io/siri-assistant/`

### Option 3: Firebase Hosting
- Hosting serves the static demo only. Authentication and Firestore require separate client integration and correctly deployed rules.

---

## What Works

- Typed chat, local conversation history, history search, and prompt starters
- Date/time and a few canned local responses; other requests are clearly identified as unsupported without an AI service
- Explicit Google web search, conversation export/delete, and optional speech features

### Common Issues
| Problem | Solution |
|---------|----------|
| Conversations not saved | Allow site storage in the browser; private modes may restrict it |
| Microphone blocked | Allow microphone access for this page |
| Voice input unavailable | Use a browser that supports Web Speech API; typing still works |
| App looks broken | Refresh page (F5) |

---

## Example Prompts

- `"Hello Siri"` → Greeting response
- `"What time is it?"` → Current time
- `"Tell me a joke"` → Tells a joke
- Use the **Web search** button to look up a question or topic
- Use the delete icon to remove the current chat, or the guest menu to clear local history

---

## 📄 License

MIT — Free to use for personal and commercial projects.

---

## 🆘 Need Help?

- **Chats not appearing**: Check that the page is opened from the same browser and site address
- **Microphone issues**: Click "Allow" when browser prompts; use Chrome/Safari
- **QR code problems**: Use HTTPS link; ensure site is hosted online
- **App errors**: Press `F12` → Console → Check for red error messages

---

Open the page and start a local conversation. Firebase authentication and a connected AI service require separate implementation.