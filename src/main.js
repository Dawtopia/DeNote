// Imports
const { invoke } = window.__TAURI__.core;
const { open, save, message, ask } = window.__TAURI__.dialog;

let isAiEnabled = false;
// apiKey removed - stored in keyring only
let conversationHistory = [];
let currentFilePath = null;
let isDirty = false;
let quill; // Quill instance
let tabs = [];
let activeTabId = null;

// DOM Elements
const wordCountEl = document.getElementById('word-count');
const charCountEl = document.getElementById('char-count');
const aiToggleBtn = document.getElementById('ai-toggle');
const windowTitle = document.getElementById('window-title');

// Sidebar Elements
const aiSidebar = document.getElementById('ai-sidebar');
const chatHistoryEl = document.getElementById('chat-history');
const chatInput = document.getElementById('chat-input');
const btnSendChat = document.getElementById('btn-send-chat');
const resizeHandle = document.getElementById('resize-handle');

// Resize functionality
let isResizing = false;
let startX = 0;
let startWidth = 0;

resizeHandle.addEventListener('mousedown', (e) => {
  isResizing = true;
  startX = e.clientX;
  startWidth = aiSidebar.offsetWidth;
  resizeHandle.classList.add('resizing');
  aiSidebar.classList.add('resizing'); // Add class to disable transition
  document.body.style.cursor = 'col-resize';
  document.body.style.userSelect = 'none';
});

document.addEventListener('mousemove', (e) => {
  if (!isResizing) return;
  
  const diff = startX - e.clientX;
  const newWidth = startWidth + diff;
  
  // Enforce min and max width
  if (newWidth >= 250 && newWidth <= 600) {
    aiSidebar.style.width = newWidth + 'px';
  }
});

document.addEventListener('mouseup', () => {
  if (isResizing) {
    isResizing = false;
    resizeHandle.classList.remove('resizing');
    aiSidebar.classList.remove('resizing'); // Re-enable transition
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  }
});

// Initialize
window.addEventListener('DOMContentLoaded', () => {
  // Initialize Quill
  quill = new Quill('#editor-container', {
    theme: 'snow',
    modules: {
      toolbar: false, // We use custom toolbar
      history: {
        delay: 1000,
        maxStack: 500,
        userOnly: true
      }
    },
    placeholder: 'Start typing...'
  });

  // Custom Keyboard Shortcuts (Alignment)
  quill.keyboard.addBinding({ key: 'l', shortKey: true }, () => {
    quill.format('align', false, 'user');
  });
  quill.keyboard.addBinding({ key: 'e', shortKey: true }, () => {
    quill.format('align', 'center', 'user');
  });
  quill.keyboard.addBinding({ key: 'r', shortKey: true }, () => {
    quill.format('align', 'right', 'user');
  });
  quill.keyboard.addBinding({ key: 'j', shortKey: true }, () => {
    quill.format('align', 'justify', 'user');
  });

  // Quill Events
  quill.on('text-change', (delta, oldDelta, source) => {
    updateCounts();
    if (source === 'user') {
      const tab = tabs.find(t => t.id === activeTabId);
      if (tab) {
        tab.content = quill.root.innerHTML;
        if (!isDirty) {
          isDirty = true;
          tab.isDirty = true;
          renderTabs();
          updateWindowTitle();
        }
        saveTabsToStorage();
      }
    }
    // Update format state on ANY change (user or api/undo) to ensure UI is in sync
    updateFormatState();
  });

  quill.on('selection-change', (range, oldRange, source) => {
    if (range) {
      updateFormatState();
    }
  });

  // Initial setup
  updateCounts();
  quill.focus();
  updateTitle();
  
  // Keyboard bindings for custom actions
  // Note: Quill handles basic shortcuts (Ctrl+B, I, U) automatically.
  // We need to handle File operations and Zoom.
  
  document.addEventListener('keydown', async (e) => {
    // Don't intercept shortcuts if user is typing in input fields or contenteditable areas
    const activeElement = document.activeElement;
    const isInputField = activeElement.tagName === 'INPUT' || 
                         activeElement.tagName === 'TEXTAREA' ||
                         activeElement.contentEditable === 'true';
    
    // Only handle shortcuts if not in an input field (except for basic text inputs like search)
    if (isInputField && activeElement.id !== 'search-input') {
      return;
    }
    
    if (e.ctrlKey) {
      switch (e.key.toLowerCase()) {
        case 'n': e.preventDefault(); await newFile(); break;
        case 'o': e.preventDefault(); await openFile(); break;
        case 's': 
          e.preventDefault(); 
          if (e.shiftKey) {
            await saveAsFile();
          } else {
            await saveFile(); 
          }
          break;
        case 'p': e.preventDefault(); window.print(); break;
        case 'w': 
          e.preventDefault(); 
          if (activeTabId) closeTab(activeTabId); 
          break;
        case '+': 
        case '=': 
          e.preventDefault(); 
          zoomIn(); 
          break;
        case '-': 
        case '_': 
          e.preventDefault(); 
          zoomOut(); 
          break;
        case '0': 
          e.preventDefault(); 
          resetZoom(); 
          break;
      }
    }
  });

  // Initialize tabs after Quill is ready
  loadTabsFromStorage();
});

// Zoom Functionality
let currentZoom = 100; // percentage
const minZoom = 50;
const maxZoom = 200;
const zoomStep = 10;

function zoomIn() {
  if (currentZoom < maxZoom) {
    currentZoom += zoomStep;
    applyZoom();
  }
}

function zoomOut() {
  if (currentZoom > minZoom) {
    currentZoom -= zoomStep;
    applyZoom();
  }
}

function resetZoom() {
  currentZoom = 100;
  applyZoom();
}

function applyZoom() {
  const scaleFactor = currentZoom / 100;
  // Apply zoom to Quill editor container
  const editorEl = document.querySelector('.ql-editor');
  if (editorEl) {
    editorEl.style.fontSize = `${16 * scaleFactor}px`;
  }
  console.log('Zoom level:', currentZoom + '%');
}

// Format Buttons
const btnBold = document.getElementById('btn-bold');
const btnItalic = document.getElementById('btn-italic');
const btnUnderline = document.getElementById('btn-underline');
const btnList = document.getElementById('btn-list');
const btnBulletList = document.getElementById('btn-bullet-list');
const btnNumberedList = document.getElementById('btn-numbered-list');
const listDropdown = document.querySelector('.list-dropdown');
// Heading Dropdown
const btnHeading = document.getElementById('btn-heading');
const headingDropdown = document.querySelector('.heading-dropdown');
const headingButtons = [
  { id: 'btn-head-0', value: false }, // Paragraph (no header)
  { id: 'btn-head-1', value: 1 },
  { id: 'btn-head-2', value: 2 },
  { id: 'btn-head-3', value: 3 }
];
// Alignment Dropdown
const btnAlign = document.getElementById('btn-align');
const alignDropdown = document.querySelector('.align-dropdown');
const alignButtons = [
  { id: 'btn-align-left', value: false }, // Default (left) is false/undefined in Quill
  { id: 'btn-align-center', value: 'center' },
  { id: 'btn-align-right', value: 'right' },
  { id: 'btn-align-justify', value: 'justify' }
];

function toggleFormat(format, value = true) {
  const currentFormat = quill.getFormat();
  // Toggle logic: if already active, turn off (value false), else turn on
  if (currentFormat[format]) {
    quill.format(format, false, 'user');
  } else {
    quill.format(format, value, 'user');
  }
  quill.focus();
}

btnBold.addEventListener('click', () => toggleFormat('bold'));
btnItalic.addEventListener('click', () => toggleFormat('italic'));
btnUnderline.addEventListener('click', () => toggleFormat('underline'));

// List dropdown toggle
btnList.addEventListener('click', (e) => {
  e.stopPropagation();
  listDropdown.classList.toggle('active');
  if (headingDropdown) headingDropdown.classList.remove('active'); // Close other
});

// Heading dropdown toggle
if (btnHeading) {
  btnHeading.addEventListener('click', (e) => {
    e.stopPropagation();
    headingDropdown.classList.toggle('active');
    if (listDropdown) listDropdown.classList.remove('active'); // Close other
    if (alignDropdown) alignDropdown.classList.remove('active');
  });
}

// Align dropdown toggle
if (btnAlign) {
  btnAlign.addEventListener('click', (e) => {
    e.stopPropagation();
    alignDropdown.classList.toggle('active');
    if (listDropdown) listDropdown.classList.remove('active');
    if (headingDropdown) headingDropdown.classList.remove('active');
  });
}

// Heading options
headingButtons.forEach(h => {
  const btn = document.getElementById(h.id);
  if (btn) {
    btn.addEventListener('click', () => {
      quill.format('header', h.value, 'user');
      headingDropdown.classList.remove('active');
      quill.focus();
    });
  }
});

// Align options
alignButtons.forEach(a => {
  const btn = document.getElementById(a.id);
  if (btn) {
    btn.addEventListener('click', () => {
      quill.format('align', a.value, 'user');
      alignDropdown.classList.remove('active');
      quill.focus();
    });
  }
});

// List options
btnBulletList.addEventListener('click', () => {
  // For lists, we pass the value directly ('bullet' or 'ordered')
  // If already that list type, turn it off (false)
  const currentFormat = quill.getFormat();
  if (currentFormat.list === 'bullet') {
    quill.format('list', false, 'user');
  } else {
    quill.format('list', 'bullet', 'user');
  }
  listDropdown.classList.remove('active');
  quill.focus();
});

btnNumberedList.addEventListener('click', () => {
  const currentFormat = quill.getFormat();
  if (currentFormat.list === 'ordered') {
    quill.format('list', false, 'user');
  } else {
    quill.format('list', 'ordered', 'user');
  }
  listDropdown.classList.remove('active');
  quill.focus();
});

const btnCheckList = document.getElementById('btn-check-list');
btnCheckList.addEventListener('click', () => {
  const currentFormat = quill.getFormat();
  // 'checked' is the value for checklist in standard Quill 1.x if supported?
  // Quills standard delta for checklist uses { list: 'checked' } 
  if (currentFormat.list === 'checked') {
    quill.format('list', false, 'user');
  } else {
    quill.format('list', 'checked', 'user');
  }
  listDropdown.classList.remove('active');
  quill.focus();
});

// Menu Dropdown Logic
const menuDropdowns = document.querySelectorAll('.menu-dropdown');

menuDropdowns.forEach(dropdown => {
  const btn = dropdown.querySelector('.menu-item');
  if (!btn) return;

  // Toggle on click
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isActive = dropdown.classList.contains('active');
    
    // Close all other menus and list dropdown
    menuDropdowns.forEach(d => d.classList.remove('active'));
    if (listDropdown) listDropdown.classList.remove('active');
    
    if (!isActive) {
      dropdown.classList.add('active');
    }
  });

  // Hover switch behavior (desktop app style)
  dropdown.addEventListener('mouseenter', () => {
    const isAnyActive = Array.from(menuDropdowns).some(d => d.classList.contains('active'));
    if (isAnyActive) {
      menuDropdowns.forEach(d => d.classList.remove('active'));
      if (listDropdown) listDropdown.classList.remove('active');
      dropdown.classList.add('active');
    }
  });
});

// Close dropdowns when clicking outside
document.addEventListener('click', (e) => {
  if (listDropdown && !listDropdown.contains(e.target)) {
    listDropdown.classList.remove('active');
  }
  if (headingDropdown && !headingDropdown.contains(e.target)) {
    headingDropdown.classList.remove('active');
  }
  if (alignDropdown && !alignDropdown.contains(e.target)) {
    alignDropdown.classList.remove('active');
  }
  
  menuDropdowns.forEach(d => {
    if (!d.contains(e.target)) {
      d.classList.remove('active');
    }
  });
});

function updateFormatState() {
  if (!quill) return;
  const format = quill.getFormat();

  if (format.bold) btnBold.classList.add('active'); else btnBold.classList.remove('active');
  if (format.italic) btnItalic.classList.add('active'); else btnItalic.classList.remove('active');
  if (format.underline) btnUnderline.classList.add('active'); else btnUnderline.classList.remove('active');
  
  // Show list button as active if any list is active
  if (format.list) {
    btnList.classList.add('active');
  } else {
    btnList.classList.remove('active');
  }

  // Update Heading State
  // Reset all active classes first
  headingButtons.forEach(h => {
    const btn = document.getElementById(h.id);
    if (btn) btn.classList.remove('active');
  });

  const currentHeader = format.header;
  if (currentHeader) {
    btnHeading.classList.add('active');
    const activeBtnId = `btn-head-${currentHeader}`;
    const activeBtn = document.getElementById(activeBtnId);
    if (activeBtn) activeBtn.classList.add('active');
  } else {
    // Check if it's paragraph (no header)
    btnHeading.classList.remove('active');
    // Ideally we highlight paragraph if it's explicitly 0, but usually we don't highlight H button if normal text.
    // Let's highlight 'Paragraph' in dropdown if no header
    const pBtn = document.getElementById('btn-head-0');
    if (pBtn) pBtn.classList.add('active');
  }

  // Update Align State
  alignButtons.forEach(a => {
    const btn = document.getElementById(a.id);
    if (btn) btn.classList.remove('active');
  });

  const currentAlign = format.align; // 'center', 'right', 'justify' or undefined
  
  // Update main button icon to match current alignment
  // Default (left or undefined) icon
  let iconHtml = document.getElementById('btn-align-left').querySelector('svg').outerHTML;
  let activeBtnId = 'btn-align-left';

  if (currentAlign) {
    btnAlign.classList.add('active');
    activeBtnId = `btn-align-${currentAlign}`;
    const activeBtn = document.getElementById(activeBtnId);
    if (activeBtn) {
       activeBtn.classList.add('active');
       const svg = activeBtn.querySelector('svg');
       if (svg) iconHtml = svg.outerHTML;
    }
  } else {
    // Default is left
    btnAlign.classList.remove('active');
    const leftBtn = document.getElementById('btn-align-left');
    if (leftBtn) leftBtn.classList.add('active');
  }
  
  // Update the main button icon
  btnAlign.innerHTML = iconHtml;
}


// Menu Events
document.getElementById('menu-new').addEventListener('click', newFile);
document.getElementById('menu-open').addEventListener('click', openFile);
document.getElementById('menu-save').addEventListener('click', saveFile);
document.getElementById('menu-save-as').addEventListener('click', saveAsFile);
document.getElementById('menu-export').addEventListener('click', () => {
  window.print();
});
document.getElementById('menu-close-tab').addEventListener('click', () => {
  if (activeTabId) {
    closeTab(activeTabId);
  }
});

document.getElementById('menu-undo').addEventListener('click', () => {
  quill.history.undo();
});

document.getElementById('menu-redo').addEventListener('click', () => {
  quill.history.redo();
});

document.getElementById('menu-cut').addEventListener('click', () => {
  // Quill doesn't have direct cut/copy/paste API due to browser security
  // But we can try to use clipboard API if available or fallback
  // For now, let's focus editor and let user use shortcuts, or try execCommand as fallback
  quill.focus();
  document.execCommand('cut');
});

document.getElementById('menu-copy').addEventListener('click', () => {
  quill.focus();
  document.execCommand('copy');
});

document.getElementById('menu-paste').addEventListener('click', () => {
  quill.focus();
  // Paste is tricky due to security. Usually requires user permission.
  // We can try to read clipboard
  navigator.clipboard.readText().then(text => {
    const range = quill.getSelection(true);
    quill.insertText(range.index, text);
  }).catch(err => {
    console.error('Failed to read clipboard', err);
    // Fallback
    document.execCommand('paste');
  });
});

document.getElementById('menu-toggle-ai').addEventListener('click', async () => {
  await toggleAi();
});

document.getElementById('menu-zoom-in').addEventListener('click', zoomIn);
document.getElementById('menu-zoom-out').addEventListener('click', zoomOut);
document.getElementById('menu-zoom-reset').addEventListener('click', resetZoom);

// File Operations
async function newFile() {
  createNewTab();
}

async function openFile() {
  try {
    const selected = await open({
      multiple: false,
      filters: [{ name: 'All Files', extensions: ['*'] }]
    });

    if (selected) {
      // Check if file is already open in a tab
      const existingTab = tabs.find(t => t.filepath === selected);
      if (existingTab) {
        switchToTab(existingTab.id);
        return;
      }

      const content = await invoke('read_file', { path: selected });
      
      // Create new tab
      const filename = selected.split(/[\\/]/).pop();
      const tab = {
        id: Date.now(),
        filename: filename,
        filepath: selected,
        content: '',
        isDirty: false,
        createdAt: Date.now(),
        conversationHistory: [] // New tab has fresh AI chat
      };
      
      tabs.push(tab);
      
      // Switch to new tab (sets activeTabId)
      activeTabId = tab.id;
      currentFilePath = selected;
      isDirty = false;
      
      // Load content into Quill
      if (selected.toLowerCase().endsWith('.html')) {
        quill.clipboard.dangerouslyPasteHTML(content);
      } else {
        quill.setText(content);
      }
      
      // Update tab content from Quill
      tab.content = quill.root.innerHTML;
      
      // Reset AI conversation for new file
      conversationHistory = [];
      clearChatHistory();
      
      saveTabsToStorage();
      renderTabs();
      updateWindowTitle();
      updateCounts();
    }
  } catch (err) {
    await message(err.toString(), { title: 'Error', kind: 'error' });
  }
}

async function saveFile() {
  if (!currentFilePath) {
    return await saveAsFile();
  }

  try {
    let contentToSave;
    if (currentFilePath.toLowerCase().endsWith('.html')) {
      contentToSave = quill.root.innerHTML;
    } else {
      contentToSave = quill.getText();
    }
    
    await invoke('write_file', { path: currentFilePath, content: contentToSave });
    isDirty = false;
    
    // Update tab info
    const filename = currentFilePath.split(/[\\/]/).pop();
    updateActiveTab(filename, currentFilePath);
    
    return true;
  } catch (err) {
    await message(err.toString(), { title: 'Error', kind: 'error' });
    return false;
  }
}

async function saveAsFile() {
  try {
    const selected = await save({
      filters: [
        { name: 'Text File', extensions: ['txt'] }, 
        { name: 'HTML File', extensions: ['html'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    });

    if (selected) {
      currentFilePath = selected;
      
      let contentToSave;
      if (currentFilePath.toLowerCase().endsWith('.html')) {
        contentToSave = quill.root.innerHTML;
      } else {
        contentToSave = quill.getText();
      }
      
      await invoke('write_file', { path: currentFilePath, content: contentToSave });
      isDirty = false;
      
      // Update tab info
      const filename = currentFilePath.split(/[\\/]/).pop();
      updateActiveTab(filename, currentFilePath);
      
      return true;
    }
    return false; // Cancelled
  } catch (err) {
    await message(err.toString(), { title: 'Error', kind: 'error' });
    return false;
  }
}

function updateTitle() {
  updateWindowTitle();
}

// UI Functions
function updateCounts() {
  if (!quill) return;
  const text = quill.getText().trim(); // Quill always adds a newline at the end, trim it
  const charCount = text.length;
  const wordCount = text === '' ? 0 : text.split(/\s+/).length;

  wordCountEl.textContent = `${wordCount} word${wordCount !== 1 ? 's' : ''}`;
  charCountEl.textContent = `${charCount} character${charCount !== 1 ? 's' : ''}`;
}

// AI Toggle Logic
aiToggleBtn.addEventListener('click', async () => {
  await toggleAi();
});

document.getElementById('menu-toggle-ai').addEventListener('click', async () => {
  await toggleAi();
});

async function toggleAi() {
  console.log('Toggling AI. Current state:', isAiEnabled);
  if (isAiEnabled) {
    // Turn OFF
    console.log('Turning AI OFF');
    isAiEnabled = false;
    aiToggleBtn.classList.remove('active');
    aiSidebar.classList.add('hidden');
    resizeHandle.classList.add('hidden');
    // Don't clear history here, let it persist in tab state
  } else {
    // Turn ON
    console.log('Turning AI ON');
    // Check for API Key
    try {
      console.log('Checking API key existence...');
      const exists = await invoke('check_api_key');
      console.log('API key exists:', exists);
      
      if (!exists) {
        console.log('No API key found, showing modal');
        showApiKeyModal();
      } else {
        console.log('API key found, enabling AI');
        enableAi();
      }
    } catch (err) {
      console.error('Failed to check API key:', err);
      await message('Error checking API key: ' + err, { title: 'Error', kind: 'error' });
      showApiKeyModal();
    }
  }
}

function enableAi() {
  isAiEnabled = true;
  aiToggleBtn.classList.add('active');
  aiSidebar.classList.remove('hidden');
  resizeHandle.classList.remove('hidden');
  
  // Restore history for active tab if exists
  const tab = tabs.find(t => t.id === activeTabId);
  if (tab && tab.conversationHistory && tab.conversationHistory.length > 0) {
    clearChatHistory();
    rebuildChatHistory(tab.conversationHistory);
  } else if (conversationHistory.length === 0) {
    // Only show welcome if history is truly empty
    clearChatHistory(); 
  }
  
  // Focus chat input
  setTimeout(() => chatInput.focus(), 100);
}

// API Key Modal Logic
const modalOverlay = document.getElementById('api-key-modal');
const apiKeyInput = document.getElementById('api-key-input');
const btnSaveKey = document.getElementById('btn-save-key');
const btnCancelKey = document.getElementById('btn-cancel-key');

function showApiKeyModal() {
  modalOverlay.classList.remove('hidden');
  apiKeyInput.value = '';
  apiKeyInput.focus();
}

function hideApiKeyModal() {
  modalOverlay.classList.add('hidden');
}

btnCancelKey.addEventListener('click', () => {
  hideApiKeyModal();
  // Ensure AI is off if cancelled
  if (isAiEnabled) {
    toggleAi(); // Will turn it off
  }
});

btnSaveKey.addEventListener('click', async () => {
  const key = apiKeyInput.value.trim();
  if (key) {
    try {
      await invoke('save_api_key', { key });
      // We don't store global key
      hideApiKeyModal();
      enableAi();
    } catch (err) {
      await message('Failed to save API key: ' + err, { title: 'Error', kind: 'error' });
    }
  } else {
    await message('Please enter a valid API key', { title: 'Error', kind: 'warning' });
  }
});

// Chat Logic
chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

btnSendChat.addEventListener('click', sendMessage);

async function sendMessage() {
  const text = chatInput.value.trim();
  if (!text || !isAiEnabled) return;

  // Add user message to UI
  appendMessage('user', text);
  chatInput.value = '';

  // Prepare context
  const editorContent = quill.getText(); // Send plain text context to AI
  const contextMessage = `Current Note Content:\n---\n${editorContent}\n---\nUser Question: ${text}`;
  
  const messageToSend = { role: 'user', content: contextMessage };
  conversationHistory.push(messageToSend);

  // Show thinking
  const thinkingId = appendMessage('ai', 'Thinking...');
  console.log('Created thinking message with ID:', thinkingId);
  
  try {
    console.log('Calling Groq API...');
    // Backend now loads key from keyring directly!
    // Get selected model from settings
    const selectedModel = localStorage.getItem('preference_ai_model') || 'llama-3.3-70b-versatile';
    const selectedProvider = localStorage.getItem('preference_ai_provider') || 'groq';
    const response = await invoke('call_grok_api', { messages: conversationHistory, model: selectedModel, provider: selectedProvider });
    console.log('Got response:', response);
    
    // Update UI with insert button (always show button, no auto-insert)
    updateMessage(thinkingId, response, true);
    console.log('Updated message with ID:', thinkingId);
    
    // Add to history
    conversationHistory.push({ role: 'assistant', content: response });
    
  } catch (err) {
    console.error('API Error:', err);
    updateMessage(thinkingId, 'Error: ' + err);
    conversationHistory.pop(); // Remove failed message
  }
}



function convertMarkdownToQuillDelta(text) {
  // Parse markdown and convert to Quill Delta operations
  const delta = [];
  
  // Split by newlines to handle line by line
  const lines = text.split('\n');
  
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    const segments = [];
    
    // Process the line character by character to find markdown patterns
    let currentPos = 0;
    
    while (currentPos < line.length) {
      let matched = false;
      
      // Check for bold (**text**)
      if (line.substring(currentPos, currentPos + 2) === '**') {
        const endPos = line.indexOf('**', currentPos + 2);
        if (endPos !== -1) {
          const boldText = line.substring(currentPos + 2, endPos);
          segments.push({ text: boldText, format: { bold: true } });
          currentPos = endPos + 2;
          matched = true;
        }
      }
      
      // Check for code (`text`)
      if (!matched && line[currentPos] === '`') {
        const endPos = line.indexOf('`', currentPos + 1);
        if (endPos !== -1) {
          const codeText = line.substring(currentPos + 1, endPos);
          segments.push({ text: codeText, format: { code: true } });
          currentPos = endPos + 1;
          matched = true;
        }
      }
      
      // Check for italic (*text*) - only single asterisk, not double
      if (!matched && line[currentPos] === '*' && line[currentPos + 1] !== '*') {
        const endPos = line.indexOf('*', currentPos + 1);
        if (endPos !== -1 && line[endPos - 1] !== '*') {
          const italicText = line.substring(currentPos + 1, endPos);
          segments.push({ text: italicText, format: { italic: true } });
          currentPos = endPos + 1;
          matched = true;
        }
      }
      
      // If no markdown found, add as plain text
      if (!matched) {
        // Find the next markdown character or end of line
        let nextSpecial = line.length;
        const specialChars = ['*', '`'];
        
        for (const char of specialChars) {
          const pos = line.indexOf(char, currentPos + 1);
          if (pos !== -1 && pos < nextSpecial) {
            nextSpecial = pos;
          }
        }
        
        const plainText = line.substring(currentPos, nextSpecial);
        if (plainText) {
          segments.push({ text: plainText, format: {} });
        }
        currentPos = nextSpecial;
        
        // If we're at the end and no special char found, break
        if (currentPos >= line.length) {
          break;
        }
      }
    }
    
    // If no segments (empty line or no markdown), add the whole line as plain
    if (segments.length === 0 && line.length > 0) {
      segments.push({ text: line, format: {} });
    }
    
    // Add segments to delta
    for (const segment of segments) {
      if (segment.text) {
        delta.push({
          insert: segment.text,
          attributes: segment.format
        });
      }
    }
    
    // Add newline after each line (except last)
    if (i < lines.length - 1) {
      delta.push({ insert: '\n' });
    }
  }
  
  return delta;
}

function insertToNote(text) {
  // Extract only the actual content
  const cleanText = text.replace(/^---.*?---/s, '').trim();
  
  // Focus the editor first
  quill.focus();
  
  // Get current selection
  const range = quill.getSelection(true);
  
  // Add newlines before if not at start
  if (range.index > 0) {
    quill.insertText(range.index, '\n\n');
    range.index += 2;
  }
  
  // Convert markdown to Delta and insert
  const delta = convertMarkdownToQuillDelta(cleanText);
  
  // Insert each delta operation
  let currentIndex = range.index;
  for (const op of delta) {
    if (op.attributes && Object.keys(op.attributes).length > 0) {
      quill.insertText(currentIndex, op.insert, op.attributes);
    } else {
      quill.insertText(currentIndex, op.insert);
    }
    currentIndex += op.insert.length;
  }
  
  // Move cursor to end of inserted text
  quill.setSelection(currentIndex);
  
  // Notification handled by text-change event
  console.log('Inserted to note:', cleanText);
}

let messageCounter = 0;

function appendMessage(role, text) {
  const div = document.createElement('div');
  div.className = `message ${role === 'user' ? 'user-message' : 'ai-message'}`;
  
  // If it's a "thinking" message, create typing indicator
  if (role === 'ai' && (text === 'Thinking...' || text === 'Regenerating...')) {
    const indicator = document.createElement('div');
    indicator.className = 'typing-indicator';
    indicator.innerHTML = '<span></span><span></span><span></span>';
    div.appendChild(indicator);
  } else {
    div.textContent = text;
  }
  
  div.id = `msg-${role}-${Date.now()}-${messageCounter++}`;
  console.log('Creating message:', div.id, 'with class:', div.className);
  chatHistoryEl.appendChild(div);
  chatHistoryEl.scrollTop = chatHistoryEl.scrollHeight;
  return div.id;
}

function updateMessage(id, text, addInsertButton = false) {
  console.log('Attempting to update message with ID:', id);
  const el = document.getElementById(id);
  console.log('Found element:', el);
  if (el) {
    // Clear element first
    el.innerHTML = '';
    
    // Create text bubble
    const textDiv = document.createElement('div');
    textDiv.className = 'message-content';
    el.appendChild(textDiv);
    
    // Typewriter effect
    let charIndex = 0;
    const typeSpeed = 7; // milliseconds per character (faster = lower number)
    
    function typeWriter() {
      if (charIndex < text.length) {
        textDiv.textContent += text.charAt(charIndex);
        charIndex++;
        chatHistoryEl.scrollTop = chatHistoryEl.scrollHeight; // Auto-scroll while typing
        setTimeout(typeWriter, typeSpeed);
      } else {
        // Typing complete
        // Format markdown (bold, italic, etc)
        textDiv.innerHTML = formatText(text);
        
        // Add action buttons if needed
        if (addInsertButton) {
          addActionButtons(el, text);
        }
      }
    }
    
    // Start typewriter animation
    typeWriter();
    
    console.log('Successfully started typewriter animation');
  } else {
    console.error('Could not find element with ID:', id);
    // Fallback: append as new message if element not found
    appendMessage('ai', text);
  }
}

// Separate function to add action buttons
function addActionButtons(el, text) {
  const actionsDiv = document.createElement('div');
  actionsDiv.className = 'message-actions';
  
  // Copy Button
  const copyBtn = document.createElement('button');
  copyBtn.className = 'action-btn copy-btn';
  copyBtn.textContent = 'Copy';
  copyBtn.onclick = async function() {
    try {
      await navigator.clipboard.writeText(text);
      // Visual feedback
      this.textContent = 'Copied!';
      setTimeout(() => {
        this.textContent = 'Copy';
      }, 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };
  actionsDiv.appendChild(copyBtn);
  
  // Regenerate Button
  const regenBtn = document.createElement('button');
  regenBtn.className = 'action-btn regen-btn';
  regenBtn.textContent = 'Regenerate';
  regenBtn.onclick = async function() {
    // Get the last user message from history
    if (conversationHistory.length >= 2) {
      // Remove last AI response from history
      conversationHistory.pop();
      
      // Get text div and actions div
      const textDiv = el.querySelector('.message-content');
      
      // Show thinking state
      textDiv.textContent = 'Regenerating...';
      actionsDiv.style.display = 'none';
      
      try {
        const selectedModel = localStorage.getItem('preference_ai_model') || 'llama-3.3-70b-versatile';
        const selectedProvider = localStorage.getItem('preference_ai_provider') || 'groq';
        const response = await invoke('call_grok_api', { messages: conversationHistory, model: selectedModel, provider: selectedProvider });
        
        // Clear and restart typewriter
        textDiv.textContent = '';
        let charIndex = 0;
        function typeWriter() {
          if (charIndex < response.length) {
            textDiv.textContent += response.charAt(charIndex);
            charIndex++;
            chatHistoryEl.scrollTop = chatHistoryEl.scrollHeight;
            setTimeout(typeWriter, 20);
          } else {
            actionsDiv.style.display = 'flex';
          }
        }
        typeWriter();
        
        // Update history with new response
        conversationHistory.push({ role: 'assistant', content: response });
      } catch (err) {
        console.error('Regenerate error:', err);
        textDiv.textContent = 'Error regenerating: ' + err;
        actionsDiv.style.display = 'flex';
      }
    }
  };
  actionsDiv.appendChild(regenBtn);
  
  // Add to Note Button
  const insertBtn = document.createElement('button');
  insertBtn.className = 'action-btn insert-btn';
  insertBtn.textContent = 'Add to Note';
  insertBtn.setAttribute('data-text', text);
  insertBtn.onclick = function() {
    const textToInsert = this.getAttribute('data-text');
    insertToNote(textToInsert);
  };
  actionsDiv.appendChild(insertBtn);
  
  el.appendChild(actionsDiv);
  chatHistoryEl.scrollTop = chatHistoryEl.scrollHeight;
}

// ============================================
// TAB MANAGEMENT SYSTEM
// ============================================

// tabs and activeTabId are declared at the top of the file

// Load tabs from localStorage on startup
function loadTabsFromStorage() {
  const stored = localStorage.getItem('noteai_tabs');
  if (stored) {
    try {
      tabs = JSON.parse(stored);
      // Clean up tabs older than 1 month (unsaved only)
      const oneMonthAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
      tabs = tabs.filter(tab => tab.filepath || tab.createdAt > oneMonthAgo);
      saveTabsToStorage();
    } catch (e) {
      console.error('Error loading tabs:', e);
      tabs = [];
    }
  }
  
  if (tabs.length === 0) {
    createNewTab();
  } else {
    renderTabs();
    switchToTab(tabs[0].id);
  }
}

// Save tabs to localStorage
function saveTabsToStorage() {
  try {
    localStorage.setItem('noteai_tabs', JSON.stringify(tabs));
  } catch (e) {
    console.error('Error saving tabs:', e);
  }
}

// Create new tab
function createNewTab() {
  const tab = {
    id: Date.now(),
    filename: 'Untitled',
    filepath: null,
    content: '',
    isDirty: false,
    createdAt: Date.now(),
    conversationHistory: [] // Each tab has its own AI chat history
  };
  tabs.push(tab);
  saveTabsToStorage();
  renderTabs();
  switchToTab(tab.id);
}

// Close tab with save confirmation
async function closeTab(tabId, event) {
  if (event) {
    event.stopPropagation();
  }
  
  const tab = tabs.find(t => t.id === tabId);
  if (!tab) return;
  
  // If tab is dirty (unsaved), show confirmation
  if (tab.isDirty) {
    const result = await showSaveConfirmDialog();
    if (result === 'cancel') return;
    if (result === 'save') {
      // Switch to this tab first to save it
      if (activeTabId !== tabId) {
        switchToTab(tabId);
      }
      await saveFile();
    }
  }
  
  // Remove tab
  tabs = tabs.filter(t => t.id !== tabId);
  saveTabsToStorage();
  
  // If no tabs left, create new one
  if (tabs.length === 0) {
    createNewTab();
  } else if (activeTabId === tabId) {
    // Switch to previous tab or first tab
    const index = tabs.findIndex(t => t.id === tabId);
    const nextTab = tabs[Math.max(0, index - 1)] || tabs[0];
    switchToTab(nextTab.id);
  } else {
    renderTabs();
  }
}

// Show save confirmation dialog
function showSaveConfirmDialog() {
  return new Promise((resolve) => {
    const overlay = document.getElementById('save-confirm-overlay');
    overlay.classList.remove('hidden');
    
    const handleSave = () => {
      overlay.classList.add('hidden');
      cleanup();
      resolve('save');
    };
    
    const handleDontSave = () => {
      overlay.classList.add('hidden');
      cleanup();
      resolve('dont-save');
    };
    
    const handleCancel = () => {
      overlay.classList.add('hidden');
      cleanup();
      resolve('cancel');
    };
    
    const cleanup = () => {
      document.getElementById('save-confirm-save').removeEventListener('click', handleSave);
      document.getElementById('save-confirm-dont').removeEventListener('click', handleDontSave);
      document.getElementById('save-confirm-cancel').removeEventListener('click', handleCancel);
    };
    
    document.getElementById('save-confirm-save').addEventListener('click', handleSave);
    document.getElementById('save-confirm-dont').addEventListener('click', handleDontSave);
    document.getElementById('save-confirm-cancel').addEventListener('click', handleCancel);
  });
}

// Render tabs
function renderTabs() {
  const wrapper = document.getElementById('tabs-wrapper');
  wrapper.innerHTML = '';
  
  tabs.forEach(tab => {
    const tabEl = document.createElement('div');
    tabEl.className = `tab ${tab.id === activeTabId ? 'active' : ''} ${tab.isDirty ? 'unsaved' : ''}`;
    
    const nameSpan = document.createElement('span');
    nameSpan.className = 'tab-name';
    nameSpan.textContent = tab.filename;
    
    const closeBtn = document.createElement('button');
    closeBtn.className = 'tab-close';
    closeBtn.textContent = '×';
    closeBtn.onclick = (e) => closeTab(tab.id, e);
    
    tabEl.appendChild(nameSpan);
    tabEl.appendChild(closeBtn);
    
    tabEl.onclick = (e) => {
      if (!e.target.classList.contains('tab-close')) {
        switchToTab(tab.id);
      }
    };
    
    wrapper.appendChild(tabEl);
  });
  
  updateNavButtons();
}

// Switch to tab
function switchToTab(tabId) {
  const tab = tabs.find(t => t.id === tabId);
  if (!tab) return;
  
  // Save current tab content and AI history before switching
  if (activeTabId) {
    const currentTab = tabs.find(t => t.id === activeTabId);
    if (currentTab) {
      currentTab.content = quill.root.innerHTML;
      currentTab.isDirty = isDirty;
      currentTab.conversationHistory = conversationHistory; // Save AI chat
    }
  }
  
  // Switch to new tab
  activeTabId = tabId;
  quill.root.innerHTML = tab.content || '';
  currentFilePath = tab.filepath;
  isDirty = tab.isDirty;
  
  // Restore AI conversation history for this tab
  conversationHistory = tab.conversationHistory || [];
  
  // Clear and rebuild chat UI
  clearChatHistory();
  if (tab.conversationHistory && tab.conversationHistory.length > 0) {
    rebuildChatHistory(tab.conversationHistory);
  }
  
  updateWindowTitle();
  renderTabs();
  saveTabsToStorage();
  
  // Scroll tab into view
  const tabEl = document.querySelector(`.tab.active`);
  if (tabEl) {
    tabEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }
}

// Update window title
function updateWindowTitle() {
  const tab = tabs.find(t => t.id === activeTabId);
  if (!tab) return;
  
  const filename = tab.filename || 'Untitled';
  const dirtyMarker = tab.isDirty ? ' •' : '';
  document.title = `${filename}${dirtyMarker} - NoteAI`;
}

// Update tab when file is opened/saved
function updateActiveTab(filename, filepath) {
  const tab = tabs.find(t => t.id === activeTabId);
  if (tab) {
    tab.filename = filename;
    tab.filepath = filepath;
    tab.isDirty = false;
    tab.content = quill.root.innerHTML;
    renderTabs();
    updateWindowTitle();
    saveTabsToStorage();
  }
}

// Mark active tab as dirty
function markTabDirty() {
  const tab = tabs.find(t => t.id === activeTabId);
  if (tab) {
    tab.isDirty = true;
    renderTabs();
    updateWindowTitle();
    saveTabsToStorage();
  }
}

// Update navigation buttons state
function updateNavButtons() {
  const wrapper = document.getElementById('tabs-wrapper');
  const prevBtn = document.getElementById('tab-prev');
  const nextBtn = document.getElementById('tab-next');
  
  prevBtn.disabled = wrapper.scrollLeft <= 0;
  nextBtn.disabled = wrapper.scrollLeft >= wrapper.scrollWidth - wrapper.clientWidth;
}

// Navigation button handlers
document.getElementById('tab-prev').addEventListener('click', () => {
  const wrapper = document.getElementById('tabs-wrapper');
  wrapper.scrollBy({ left: -150, behavior: 'smooth' });
  setTimeout(updateNavButtons, 300);
});

document.getElementById('tab-next').addEventListener('click', () => {
  const wrapper = document.getElementById('tabs-wrapper');
  wrapper.scrollBy({ left: 150, behavior: 'smooth' });
  setTimeout(updateNavButtons, 300);
});

document.getElementById('tab-new').addEventListener('click', () => {
  createNewTab();
});

// Search functionality
const searchInput = document.getElementById('search-input');
const searchClearBtn = document.getElementById('btn-search-clear');
const searchPrevBtn = document.getElementById('btn-search-prev');
const searchNextBtn = document.getElementById('btn-search-next');
const searchCounter = document.getElementById('search-counter');

searchInput.addEventListener('input', (e) => {
  e.stopPropagation();
  performSearch(e.target.value);
});

searchClearBtn.addEventListener('click', () => {
  searchInput.value = '';
  clearSearch();
});

searchPrevBtn.addEventListener('click', () => {
  if (searchMatches.length > 0) {
    currentSearchIndex = (currentSearchIndex - 1 + searchMatches.length) % searchMatches.length;
    highlightMatch(currentSearchIndex);
  }
});

searchNextBtn.addEventListener('click', () => {
  if (searchMatches.length > 0) {
    currentSearchIndex = (currentSearchIndex + 1) % searchMatches.length;
    highlightMatch(currentSearchIndex);
  }
});

searchInput.addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.key === 'Enter') {
    // Find next match
    findNextMatch();
  }
});

// Update scroll buttons on scroll
document.getElementById('tabs-wrapper').addEventListener('scroll', updateNavButtons);

// loadTabsFromStorage() moved to DOMContentLoaded

// Helper functions for AI chat history per tab
function clearChatHistory() {
  chatHistoryEl.innerHTML = '<div class="system-message">Hi! I can read your note and help you write, edit, summarize, or brainstorm.</div>';
}

function formatText(text) {
  // Simple markdown formatter
  // Bold: **text** -> <strong>text</strong>
  let formatted = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  
  // Italic: *text* -> <em>text</em>
  formatted = formatted.replace(/\*(.*?)\*/g, '<em>$1</em>');
  
  // Code: `text` -> <code>text</code>
  formatted = formatted.replace(/`(.*?)`/g, '<code>$1</code>');
  
  // Newlines to <br>
  formatted = formatted.replace(/\n/g, '<br>');
  
  return formatted;
}

function rebuildChatHistory(history) {
  // Rebuild chat UI from conversation history
  for (let i = 0; i < history.length; i++) {
    const msg = history[i];
    if (msg.role === 'user') {
      // Extract actual user question (remove context)
      const userText = msg.content.split('User Question: ')[1] || msg.content;
      appendMessage('user', userText);
    } else if (msg.role === 'assistant') {
      const msgId = appendMessage('ai', msg.content);
      // Add action buttons to AI messages
      const el = document.getElementById(msgId);
      if (el) {
        // Remove typing indicator if present
        const indicator = el.querySelector('.typing-indicator');
        if (indicator) {
          indicator.remove();
        }
        
        // Use innerHTML with formatting
        el.innerHTML = '';
        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        contentDiv.innerHTML = formatText(msg.content);
        el.appendChild(contentDiv);
        
        // Add action buttons
        const actionsDiv = document.createElement('div');
        actionsDiv.className = 'message-actions';
        
        const copyBtn = document.createElement('button');
        copyBtn.className = 'action-btn copy-btn';
        copyBtn.textContent = 'Copy';
        copyBtn.setAttribute('data-text', msg.content);
        copyBtn.onclick = function() {
          navigator.clipboard.writeText(this.getAttribute('data-text'));
        };
        actionsDiv.appendChild(copyBtn);
        
        const insertBtn = document.createElement('button');
        insertBtn.className = 'action-btn insert-btn';
        insertBtn.textContent = 'Add to Note';
        insertBtn.setAttribute('data-text', msg.content);
        insertBtn.onclick = function() {
          insertToNote(this.getAttribute('data-text'));
        };
        actionsDiv.appendChild(insertBtn);
        
        el.appendChild(actionsDiv);
      }
    }
  }
  chatHistoryEl.scrollTop = chatHistoryEl.scrollHeight;
}

// Search functionality
let currentSearchIndex = 0;
let searchMatches = [];

function performSearch(searchTerm) {
  clearSearch();
  
  if (!searchTerm.trim()) {
    return;
  }
  
  const editorText = quill.getText();
  const regex = new RegExp(searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  let match;
  
  searchMatches = [];
  while ((match = regex.exec(editorText)) !== null) {
    searchMatches.push({
      index: match.index,
      length: match[0].length
    });
  }
  
  if (searchMatches.length > 0) {
    currentSearchIndex = 0;
    highlightMatch(currentSearchIndex);
  }
}

function highlightMatch(index) {
  if (searchMatches.length === 0) {
    return;
  }
  
  // Highlight ALL matches dengan warna redup
  searchMatches.forEach((match, i) => {
    if (i === index) {
      // Current match - warna terang
      quill.formatText(match.index, match.length, { background: 'rgba(99, 102, 241, 0.5)' });
    } else {
      // Other matches - warna redup
      quill.formatText(match.index, match.length, { background: 'rgba(99, 102, 241, 0.2)' });
    }
  });
  
  // Update counter
  searchCounter.textContent = `${index + 1}/${searchMatches.length}`;
  
  // Update button disabled state
  searchPrevBtn.disabled = searchMatches.length === 0;
  searchNextBtn.disabled = searchMatches.length === 0;
  
  // Scroll into view without stealing focus
  const editorEl = document.querySelector('.ql-editor');
  const match = searchMatches[index];
  const lineHeight = 24; // approximate line height
  const scrollPosition = Math.max(0, (match.index / quill.getText().length) * editorEl.scrollHeight);
  editorEl.scrollTop = Math.max(0, scrollPosition - editorEl.clientHeight / 2);
}

function findNextMatch() {
  if (searchMatches.length === 0) {
    return;
  }
  
  currentSearchIndex = (currentSearchIndex + 1) % searchMatches.length;
  highlightMatch(currentSearchIndex);
}

function clearSearch() {
  // Remove all highlights
  searchMatches.forEach(match => {
    quill.formatText(match.index, match.length, { background: false });
  });
  
  searchMatches = [];
  currentSearchIndex = 0;
  
  // Reset counter and buttons
  searchCounter.textContent = '0/0';
  searchPrevBtn.disabled = true;
  searchNextBtn.disabled = true;
}
