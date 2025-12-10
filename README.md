# 📝 NoteAI - AI-Powered Desktop Note Editor

> A fast, beautiful, and intelligent desktop note-taking application built with Tauri, featuring multi-provider AI assistance.

![Tauri](https://img.shields.io/badge/Tauri-2.0-blue?logo=tauri)
![Rust](https://img.shields.io/badge/Rust-2021-orange?logo=rust)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-yellow?logo=javascript)
![License](https://img.shields.io/badge/license-MIT-green)

## ✨ Features

### 📄 Rich Text Editor

- **Full WYSIWYG editing** powered by Quill.js
- **Text formatting**: Bold, Italic, Underline
- **Heading levels**: H1, H2, H3, Paragraph
- **Text alignment**: Left, Center, Right, Justify
- **Lists**: Bullet points, Numbered lists, Checklists
- **Multi-tab support** with persistent state
- **Search & Replace** functionality
- **Zoom controls** (50% - 200%)
- **Print support** with optimized print styles

### 🤖 AI Assistant

- **Multi-provider support**:
  - ⚡ **Groq** (Fast & Free) - Llama 3.3 70B
  - 🔮 **Google Gemini** - Gemini 1.5 Flash
  - 🧠 **Anthropic Claude** - Claude 3.5 Sonnet
  - 🌟 **OpenAI** - GPT-4o Mini
- **Context-aware chat** - AI reads your current note
- **Conversation history** per tab
- **Resizable AI sidebar**
- **Dynamic model selection** based on provider

### 🔒 Security

- **Secure API key storage** using OS system keychain
- **No keys in localStorage** or code
- **Keys passed via headers** (not URL parameters)
- **Zero logging** of sensitive data

### 🎨 Design

- **Deep Cosmos AMOLED** dark theme
- **Modern, premium UI** with smooth animations
- **Responsive layout** with resizable panels
- **Google Fonts** (Inter, JetBrains Mono)

## 🚀 Tech Stack

| Layer           | Technology                          |
| --------------- | ----------------------------------- |
| **Framework**   | Tauri 2.0                           |
| **Backend**     | Rust (2021 edition)                 |
| **Frontend**    | Vanilla HTML/CSS/JavaScript         |
| **Editor**      | Quill.js 1.3.6                      |
| **HTTP Client** | reqwest 0.12                        |
| **Security**    | keyring 2.0 (OS credential manager) |
| **Dialogs**     | tauri-plugin-dialog                 |

## 📦 Installation

### Prerequisites

- **Node.js** (v16+)
- **Rust** (latest stable)
- **Tauri CLI**

### Setup

1. **Clone the repository**

   ```bash
   git clone https://github.com/yourusername/noteai.git
   cd noteai
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Run in development mode**

   ```bash
   npm run tauri dev
   ```

4. **Build for production**
   ```bash
   npm run tauri build
   ```

## 🔑 AI Setup

1. **Open Settings** (File → Settings or `Ctrl+,`)
2. **Navigate to AI Assistant tab**
3. **Select your preferred provider**:
   - **Groq**: Get free API key at [console.groq.com](https://console.groq.com/keys)
   - **Gemini**: Get key at [ai.google.dev](https://ai.google.dev/)
   - **Claude**: Get key at [console.anthropic.com](https://console.anthropic.com/)
   - **OpenAI**: Get key at [platform.openai.com](https://platform.openai.com/)
4. **Paste your API key** and click Save
5. **Test connection** to verify

> 🔒 **Your API key is stored securely in your system's credential manager** (Windows Credential Manager, macOS Keychain, or Linux Secret Service)

## ⌨️ Keyboard Shortcuts

### File Operations

- `Ctrl+N` - New file
- `Ctrl+O` - Open file
- `Ctrl+S` - Save
- `Ctrl+Shift+S` - Save As
- `Ctrl+P` - Print
- `Ctrl+W` - Close tab

### Editing

- `Ctrl+B` - Bold
- `Ctrl+I` - Italic
- `Ctrl+U` - Underline
- `Ctrl+Z` - Undo
- `Ctrl+Y` - Redo

### Text Alignment

- `Ctrl+L` - Align Left
- `Ctrl+E` - Align Center
- `Ctrl+R` - Align Right
- `Ctrl+J` - Justify

### View

- `Ctrl++` - Zoom In
- `Ctrl+-` - Zoom Out
- `Ctrl+0` - Reset Zoom

## 🏗️ Project Structure

```
NOTE DEMO/
├── src/                          # Frontend
│   ├── index.html               # Main UI
│   ├── main.js                  # Core application logic
│   ├── settings-logic.js        # Settings functionality
│   ├── styles.css               # Main styles
│   ├── settings-*.css           # Settings styles
│   ├── print.css                # Print-specific styles
│   └── assets/                  # Static assets
│
├── src-tauri/                   # Backend (Rust)
│   ├── src/
│   │   └── lib.rs              # Tauri commands & AI API handlers
│   ├── Cargo.toml              # Rust dependencies
│   ├── tauri.conf.json         # Tauri configuration
│   └── icons/                  # Application icons
│
├── .gitignore                   # Git ignore rules
├── package.json                 # Node.js dependencies
└── README.md                    # This file
```

## 🛠️ Development

### Adding a New AI Provider

1. **Add provider to settings** (`src/index.html`):

   ```html
   <option value="newprovider">New Provider</option>
   ```

2. **Implement API handler** (`src-tauri/src/lib.rs`):

   ```rust
   async fn call_newprovider(
       client: &Client,
       api_key: &str,
       messages: Vec<Message>,
       model: Option<String>,
   ) -> Result<String, String> {
       // Implementation
   }
   ```

3. **Add to router** in `call_ai_api()`:
   ```rust
   "newprovider" => call_newprovider(&client, &api_key, messages, model).await,
   ```

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [Tauri](https://tauri.app/) - Desktop app framework
- [Quill.js](https://quilljs.com/) - Rich text editor
- [Groq](https://groq.com/) - Fast AI inference
- [Google Fonts](https://fonts.google.com/) - Typography

## 📧 Contact

Your Name - [@yourtwitter](https://twitter.com/yourtwitter)

Project Link: [https://github.com/yourusername/noteai](https://github.com/yourusername/noteai)

---

**Made with ❤️ using Tauri & Rust**
