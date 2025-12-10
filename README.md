# 📝 DeNote - AI-Powered Desktop Note Editor

> A modern, intelligent desktop note-taking application with multi-provider AI assistance. Built as a portfolio project showcasing Tauri, Rust, and modern web technologies.

![Tauri](https://img.shields.io/badge/Tauri-2.0-blue?logo=tauri)
![Rust](https://img.shields.io/badge/Rust-2021-orange?logo=rust)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-yellow?logo=javascript)

## 🎯 Project Overview

**DeNote** is a desktop application that combines the power of a rich text editor with AI assistance from multiple providers. This project demonstrates proficiency in:

- **Cross-platform desktop development** using Tauri
- **Systems programming** with Rust
- **Frontend development** with vanilla JavaScript
- **API integration** with multiple AI providers
- **Security best practices** for credential management
- **UI/UX design** with modern aesthetics

## ✨ Key Features

### 📄 Rich Text Editor

- Full WYSIWYG editing powered by Quill.js
- Text formatting (Bold, Italic, Underline)
- Heading levels (H1, H2, H3, Paragraph)
- Text alignment (Left, Center, Right, Justify)
- Lists (Bullet points, Numbered, Checklists)
- Multi-tab support with persistent state
- Search & Replace functionality
- Zoom controls (50% - 200%)
- Print-optimized output

### 🤖 AI Assistant

**Multi-provider support** with unified interface:

- ⚡ **Groq** - Llama 3.3 70B (Fast & Free)
- 🔮 **Google Gemini** - Gemini 1.5 Flash
- 🧠 **Anthropic Claude** - Claude 3.5 Sonnet
- 🌟 **OpenAI** - GPT-4o Mini

**AI Features:**

- Context-aware chat (AI reads your current note)
- Conversation history per tab
- Resizable AI sidebar
- Dynamic model selection based on provider
- Smart model loading

### 🔒 Security Implementation

- **Secure API key storage** using OS system keychain
  - Windows: Credential Manager
  - macOS: Keychain
  - Linux: Secret Service
- **No keys in localStorage** or source code
- **Keys passed via headers** (not URL parameters)
- **Zero logging** of sensitive data

### 🎨 Design & UX

- **Deep Cosmos AMOLED** dark theme
- Modern, premium UI with smooth animations
- Responsive layout with resizable panels
- Custom typography (Inter, JetBrains Mono)
- Glassmorphism effects
- Micro-animations for better UX

## 🛠️ Tech Stack

### Frontend

- **HTML5** - Semantic structure
- **CSS3** - Custom styling with CSS variables
- **JavaScript (ES6+)** - Modular architecture
- **Quill.js 1.3.6** - Rich text editor

### Backend

- **Rust (2021 edition)** - Core logic
- **Tauri 2.0** - Desktop framework
- **reqwest 0.12** - HTTP client
- **serde/serde_json** - JSON serialization
- **keyring 2.0** - Secure credential storage

### Architecture

```
Frontend (HTML/CSS/JS)
        ↕
Tauri Bridge (IPC)
        ↕
Rust Backend (Commands)
        ↕
External APIs (AI Providers)
```

## 📦 Installation & Setup

### Prerequisites

- Node.js (v16+)
- Rust (latest stable)
- Tauri CLI

### Quick Start

```bash
# Clone repository
git clone https://github.com/Dawtopia/DeNote.git
cd DeNote

# Install dependencies
npm install

# Run in development mode
npm run tauri dev

# Build for production
npm run tauri build
```

### AI Configuration

1. Open Settings (`File → Settings`)
2. Navigate to **AI Assistant** tab
3. Select your preferred provider
4. Get API key:
   - **Groq**: [console.groq.com/keys](https://console.groq.com/keys) (Free)
   - **Gemini**: [ai.google.dev](https://ai.google.dev/)
   - **Claude**: [console.anthropic.com](https://console.anthropic.com/)
   - **OpenAI**: [platform.openai.com](https://platform.openai.com/)
5. Paste API key and test connection

## ⌨️ Keyboard Shortcuts

| Action              | Shortcut       |
| ------------------- | -------------- |
| **File Operations** |
| New file            | `Ctrl+N`       |
| Open file           | `Ctrl+O`       |
| Save                | `Ctrl+S`       |
| Save As             | `Ctrl+Shift+S` |
| Print               | `Ctrl+P`       |
| Close tab           | `Ctrl+W`       |
| **Editing**         |
| Bold                | `Ctrl+B`       |
| Italic              | `Ctrl+I`       |
| Underline           | `Ctrl+U`       |
| Undo                | `Ctrl+Z`       |
| Redo                | `Ctrl+Y`       |
| **Alignment**       |
| Align Left          | `Ctrl+L`       |
| Align Center        | `Ctrl+E`       |
| Align Right         | `Ctrl+R`       |
| Justify             | `Ctrl+J`       |
| **View**            |
| Zoom In             | `Ctrl++`       |
| Zoom Out            | `Ctrl+-`       |
| Reset Zoom          | `Ctrl+0`       |

## 🏗️ Project Structure

```
DeNote/
├── src/                          # Frontend
│   ├── index.html               # Main UI (363 lines)
│   ├── main.js                  # Core logic (1589 lines)
│   ├── settings-logic.js        # Settings functionality
│   ├── styles.css               # Main styles (28KB)
│   ├── settings-*.css           # Settings styles
│   ├── print.css                # Print-specific styles
│   └── assets/                  # Static assets
│
├── src-tauri/                   # Backend (Rust)
│   ├── src/
│   │   └── lib.rs              # Tauri commands & AI handlers (391 lines)
│   ├── Cargo.toml              # Rust dependencies
│   ├── tauri.conf.json         # Tauri configuration
│   └── icons/                  # Application icons
│
├── .gitignore                   # Git ignore rules
├── .gitattributes              # Line ending normalization
├── package.json                 # Node.js dependencies
└── README.md                    # This file
```

## 🎓 Learning Outcomes

This project demonstrates:

1. **Cross-platform Development**

   - Building native desktop apps with web technologies
   - Platform-specific integrations (keychain, dialogs)

2. **Systems Programming**

   - Rust for performance-critical operations
   - Memory-safe concurrent programming
   - FFI between JavaScript and Rust

3. **API Integration**

   - RESTful API consumption
   - Error handling and retry logic
   - Multi-provider abstraction layer

4. **Security Best Practices**

   - Secure credential storage
   - API key management
   - Input sanitization

5. **Modern Frontend**
   - Vanilla JavaScript (no framework bloat)
   - CSS custom properties and animations
   - Responsive design patterns

## 🚀 Future Enhancements

- [ ] Cloud sync functionality
- [ ] Markdown export
- [ ] Collaborative editing
- [ ] Plugin system
- [ ] Custom themes
- [ ] Mobile companion app

## 📸 Screenshots

> _Coming soon - Add screenshots of your app here_

## 👨‍💻 About

This project was built as part of my portfolio to showcase full-stack development skills, particularly in:

- Desktop application development
- Rust programming
- API integration
- Security implementation
- UI/UX design

**Built by:** [Dawtopia](https://github.com/Dawtopia)  
**Repository:** [github.com/Dawtopia/DeNote](https://github.com/Dawtopia/DeNote)

---

**© 2025 Dawtopia. All rights reserved.**  
_This is a portfolio project. Not licensed for commercial use._
