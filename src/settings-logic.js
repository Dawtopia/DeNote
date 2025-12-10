
const { invoke } = window.__TAURI__.core;

/* -------------------------------------------------------------------------- */
/*                               SETTINGS LOGIC                               */
/* -------------------------------------------------------------------------- */

const settingsModal = document.getElementById('settings-modal');
const btnSettings = document.getElementById('menu-settings');
const btnCloseSettings = document.getElementById('btn-close-settings');
const settingsTabs = document.querySelectorAll('.settings-tab');
const settingsPanels = document.querySelectorAll('.settings-panel');

// Settings Fields
const settingTheme = document.getElementById('setting-theme');
const settingFontFamily = document.getElementById('setting-font-family');
const settingFontSizeRange = document.getElementById('setting-font-size-range');
const settingFontSizeValue = document.getElementById('setting-font-size-value');
const settingApiKey = document.getElementById('setting-api-key');
const settingAiModel = document.getElementById('setting-ai-model');
const settingAiProvider = document.getElementById('setting-ai-provider');
const getKeyLink = document.getElementById('get-key-link');
const apiKeyDesc = document.getElementById('api-key-desc');

// Provider Configuration
const PROVIDERS = {
  groq: {
    name: 'Groq',
    keyUrl: 'https://console.groq.com/keys',
    keyPrefix: 'gsk_',
    keyName: 'groq_api_key'
  },
  gemini: {
    name: 'Google Gemini',
    keyUrl: 'https://aistudio.google.com/app/apikey',
    keyPrefix: 'AIza',
    keyName: 'gemini_api_key'
  },
  claude: {
    name: 'Anthropic Claude',
    keyUrl: 'https://console.anthropic.com/settings/keys',
    keyPrefix: 'sk-ant-',
    keyName: 'claude_api_key'
  },
  openai: {
    name: 'OpenAI',
    keyUrl: 'https://platform.openai.com/api-keys',
    keyPrefix: 'sk-',
    keyName: 'openai_api_key'
  }
};

// Secure API Key Logic
const apiKeyStatusEl = document.getElementById('api-key-status');
const statusIcon = apiKeyStatusEl ? apiKeyStatusEl.querySelector('.status-icon') : null;
const statusText = apiKeyStatusEl ? apiKeyStatusEl.querySelector('.status-text') : null;
const btnSaveKeyManual = document.getElementById('btn-save-key-manual');
const btnTestKey = document.getElementById('btn-test-key');

/* -------------------------------------------------------------------------- */
/*                               SETTINGS LOGIC                               */
/* -------------------------------------------------------------------------- */

// Open Settings
if (btnSettings) {
  btnSettings.addEventListener('click', async () => {
    // Load current state
    await loadSettingsToUI();
    settingsModal.classList.remove('hidden');
  });
}

// Close Settings
if (btnCloseSettings) {
  btnCloseSettings.addEventListener('click', () => {
    settingsModal.classList.add('hidden');
  });
}

// Tab Switching
settingsTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    // Remove active class from all
    settingsTabs.forEach(t => t.classList.remove('active'));
    settingsPanels.forEach(p => p.classList.remove('active'));
    
    // Activate clicked
    tab.classList.add('active');
    const tabId = tab.getAttribute('data-tab');
    document.getElementById(`tab-${tabId}`).classList.add('active');
  });
});

// Provider Change Handler
if (settingAiProvider) {
  settingAiProvider.addEventListener('change', () => {
    const provider = settingAiProvider.value;
    localStorage.setItem('preference_ai_provider', provider);
    updateProviderUI(provider);
    updateKeyStatus();
    loadAvailableModels();
  });
}

function updateProviderUI(provider) {
  const config = PROVIDERS[provider];
  if (!config) return;
  
  // Update "Get API Key" link
  if (getKeyLink) {
    getKeyLink.href = config.keyUrl;
    getKeyLink.textContent = `Get ${config.name} Key`;
  }
  
  // Update placeholder
  if (settingApiKey) {
    settingApiKey.placeholder = `Paste ${config.name} API key...`;
  }
}

async function updateKeyStatus() {
  if (!apiKeyStatusEl) return;
  
  statusText.textContent = 'Checking...';
  statusIcon.textContent = '○';
  apiKeyStatusEl.className = 'api-status';
  
  const provider = settingAiProvider ? settingAiProvider.value : 'groq';
  
  try {
    const exists = await invoke('check_api_key', { provider });
    if (exists) {
      // Key exists in keychain, now validate if it's actually valid
      statusText.textContent = 'Validating...';
      
      try {
        // Try to fetch models to validate the key
        // For now, only Groq supports fetch_available_models
        if (provider === 'groq') {
          await invoke('fetch_available_models');
        }
        
        // If successful, key is valid
        statusText.textContent = 'Configured';
        statusIcon.textContent = '✓';
        apiKeyStatusEl.classList.add('configured');
      } catch (validationErr) {
        // Key exists but is invalid/expired
        statusText.textContent = 'Invalid or Expired';
        statusIcon.textContent = '✗';
        apiKeyStatusEl.classList.add('missing');
        console.error('API Key validation failed:', validationErr);
      }
    } else {
      statusText.textContent = 'Not set';
      statusIcon.textContent = '✗';
      apiKeyStatusEl.classList.add('missing');
    }
  } catch (err) {
    console.error('Failed to check API key:', err);
    statusText.textContent = 'Error checking status';
    statusIcon.textContent = '!';
  }
}

async function loadAvailableModels() {
  if (!settingAiModel) return;
  
  const provider = settingAiProvider ? settingAiProvider.value : 'groq';
  
  // Check if API key exists for this provider
  try {
    const keyExists = await invoke('check_api_key', { provider });
    
    if (!keyExists) {
      // No API key set for this provider
      settingAiModel.innerHTML = '<option value="">Set API Key first</option>';
      settingAiModel.disabled = true;
      return;
    }
  } catch (err) {
    console.error('Failed to check API key:', err);
    settingAiModel.innerHTML = '<option value="">Error checking key</option>';
    settingAiModel.disabled = true;
    return;
  }
  
  // Load models based on provider
  settingAiModel.innerHTML = '<option>Loading models...</option>';
  settingAiModel.disabled = true;
  
  const savedModel = localStorage.getItem('preference_ai_model') || '';
  
  try {
    let models = [];
    
    // Provider-specific models (hardcoded for now, can be dynamic later)
    switch(provider) {
      case 'groq':
        // Try to fetch from API
        try {
          const apiModels = await invoke('fetch_available_models');
          models = apiModels;
        } catch (e) {
          // Fallback to hardcoded
          models = [
            { id: 'llama-3.3-70b-versatile' },
            { id: 'llama-3.1-70b-versatile' },
            { id: 'llama3-70b-8192' },
            { id: 'llama3-8b-8192' },
            { id: 'mixtral-8x7b-32768' },
            { id: 'gemma2-9b-it' }
          ];
        }
        break;
        
      case 'gemini':
        models = [
          { id: 'gemini-1.5-pro' },
          { id: 'gemini-1.5-flash' },
          { id: 'gemini-1.5-flash-8b' }
        ];
        break;
        
      case 'claude':
        models = [
          { id: 'claude-3-5-sonnet-20241022' },
          { id: 'claude-3-5-haiku-20241022' },
          { id: 'claude-3-opus-20240229' }
        ];
        break;
        
      case 'openai':
        models = [
          { id: 'gpt-4o' },
          { id: 'gpt-4o-mini' },
          { id: 'gpt-4-turbo' },
          { id: 'gpt-3.5-turbo' }
        ];
        break;
        
      default:
        models = [];
    }
    
    // Clear and populate
    settingAiModel.innerHTML = '';
    
    if (models && models.length > 0) {
      models.forEach(model => {
        const option = document.createElement('option');
        option.value = model.id;
        
        // Create friendly display names
        let displayName = model.id;
        
        // Groq models
        if (model.id.includes('llama-3.3-70b')) {
          displayName = 'Llama 3.3 70B (Recommended)';
        } else if (model.id.includes('llama-3.1-70b')) {
          displayName = 'Llama 3.1 70B (Versatile)';
        } else if (model.id.includes('llama3-70b-8192')) {
          displayName = 'Llama 3 70B (Smart)';
        } else if (model.id.includes('llama3-8b-8192')) {
          displayName = 'Llama 3 8B (Fast)';
        } else if (model.id.includes('mixtral-8x7b')) {
          displayName = 'Mixtral 8x7B (Balanced)';
        } else if (model.id.includes('gemma2-9b')) {
          displayName = 'Gemma 2 9B (Efficient)';
        }
        // Gemini models
        else if (model.id.includes('gemini-1.5-pro')) {
          displayName = 'Gemini 1.5 Pro (Best)';
        } else if (model.id.includes('gemini-1.5-flash-8b')) {
          displayName = 'Gemini 1.5 Flash 8B (Fastest)';
        } else if (model.id.includes('gemini-1.5-flash')) {
          displayName = 'Gemini 1.5 Flash (Fast)';
        }
        // Claude models
        else if (model.id.includes('claude-3-5-sonnet')) {
          displayName = 'Claude 3.5 Sonnet (Best)';
        } else if (model.id.includes('claude-3-5-haiku')) {
          displayName = 'Claude 3.5 Haiku (Fast)';
        } else if (model.id.includes('claude-3-opus')) {
          displayName = 'Claude 3 Opus (Premium)';
        }
        // OpenAI models
        else if (model.id.includes('gpt-4o-mini')) {
          displayName = 'GPT-4o Mini (Fast & Cheap)';
        } else if (model.id.includes('gpt-4o')) {
          displayName = 'GPT-4o (Best)';
        } else if (model.id.includes('gpt-4-turbo')) {
          displayName = 'GPT-4 Turbo';
        } else if (model.id.includes('gpt-3.5-turbo')) {
          displayName = 'GPT-3.5 Turbo (Cheapest)';
        }
        
        option.textContent = displayName;
        
        // Select saved model or default to first
        if (savedModel && model.id === savedModel) {
          option.selected = true;
        } else if (!savedModel && models.indexOf(model) === 0) {
          option.selected = true;
          localStorage.setItem('preference_ai_model', model.id);
        }
        
        settingAiModel.appendChild(option);
      });
      
      settingAiModel.disabled = false;
    } else {
      // Fallback if no models
      settingAiModel.innerHTML = '<option>No models available</option>';
    }
    
  } catch (err) {
    console.error('Failed to load models:', err);
    settingAiModel.innerHTML = '<option>Failed to load models</option>';
    settingAiModel.disabled = true;
  }
}

async function loadSettingsToUI() {
  // 0. Load AI Provider preference
  const savedProvider = localStorage.getItem('preference_ai_provider') || 'groq';
  if (settingAiProvider) {
    settingAiProvider.value = savedProvider;
    updateProviderUI(savedProvider);
  }
  
  // 1. Check API Key Status (Never load the key itself)
  await updateKeyStatus();
  
  // Clear input field just in case
  if (settingApiKey) {
    settingApiKey.value = '';
    settingApiKey.placeholder = 'Paste new key here to replace...';
  }

  // 2. Load Available Models (Dynamic from API)
  await loadAvailableModels();

  // 3. Load Editor Preferences (from localStorage or defaults)
  const savedFont = localStorage.getItem('preference_font_family') || "'Inter', sans-serif";
  const savedSize = localStorage.getItem('preference_font_size') || "16";

  if (settingFontFamily) settingFontFamily.value = savedFont;
  if (settingFontSizeRange) {
      settingFontSizeRange.value = savedSize;
      if (settingFontSizeValue) settingFontSizeValue.textContent = `${savedSize}px`;
  }
}

// Save Key Logic
async function saveKeySecurely() {
  const key = settingApiKey.value.trim();
  if (!key) return; // Don't save empty
  
  const provider = settingAiProvider ? settingAiProvider.value : 'groq';
  const config = PROVIDERS[provider];
  
  // Validate key format based on provider
  if (key.length < 10) {
    alert(`Invalid ${config.name} API Key format. Key too short.`);
    return;
  }
  
  if (!key.startsWith(config.keyPrefix)) {
    alert(`Invalid ${config.name} API Key format. Key should start with "${config.keyPrefix}"`);
    return;
  }
  
  try {
    statusText.textContent = 'Saving...';
    const provider = settingAiProvider ? settingAiProvider.value : 'groq';
    await invoke('save_api_key', { key, provider });
    
    // Clear immediately
    settingApiKey.value = '';
    
    // Update status
    await updateKeyStatus();
    alert(`${config.name} API Key saved securely!`);
    
  } catch (err) {
    console.error('Failed to save key:', err);
    alert('Failed to save key: ' + err);
    await updateKeyStatus();
  }
}

// Manual Save Button
if (btnSaveKeyManual) {
  btnSaveKeyManual.addEventListener('click', saveKeySecurely);
}

// Input Enter Key
if (settingApiKey) {
  settingApiKey.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      saveKeySecurely();
    }
  });
  
  // Auto-save on blur if value exists?
  // User requested: "Validation -> Save -> Clear field immediately" on Blur/Enter
  // But strictly says "User blur/enter". 
  settingApiKey.addEventListener('blur', () => {
    if (settingApiKey.value.trim().length > 0) {
      saveKeySecurely();
    }
  });
}

// Test Connection
if (btnTestKey) {
  btnTestKey.addEventListener('click', async () => {
    const originalText = btnTestKey.textContent;
    btnTestKey.textContent = 'Testing...';
    btnTestKey.disabled = true;
    
    try {
      // Test by sending a dummy message context
      const testMsg = [{ role: 'user', content: 'Hello, this is a connectivity test. Reply with "OK".' }];
      const selectedModel = localStorage.getItem('preference_ai_model') || null;
      const selectedProvider = settingAiProvider ? settingAiProvider.value : 'groq';
      await invoke('call_grok_api', { messages: testMsg, model: selectedModel, provider: selectedProvider });
      
      alert('Connection Successful! AI is ready.');
    } catch (err) {
      alert('Connection Failed: ' + err + '\nCheck your internet or API key.');
    } finally {
      btnTestKey.textContent = originalText;
      btnTestKey.disabled = false;
    }
  });
}

// Live Updates for other settings
if (settingFontFamily) {
  settingFontFamily.addEventListener('change', () => {
    const font = settingFontFamily.value;
    applyFontFamily(font);
    localStorage.setItem('preference_font_family', font);
  });
}


if (settingFontSizeRange) {
  settingFontSizeRange.addEventListener('input', () => {
    const size = settingFontSizeRange.value;
    settingFontSizeValue.textContent = `${size}px`;
    applyFontSize(size);
    localStorage.setItem('preference_font_size', size);
  });
}

if (settingAiModel) {
  settingAiModel.addEventListener('change', () => {
    localStorage.setItem('preference_ai_model', settingAiModel.value);
  });
}

// API Key Save on Blur duplicate logic removed

/* Application Functions */

function applyFontFamily(font) {
  const root = document.documentElement;
  // If user selects code font, apply to editor
  // We actually want to apply to .ql-editor
  const editorEl = document.querySelector('.ql-editor');
  if (editorEl) {
    if (font.includes('monospace')) {
      editorEl.style.fontFamily = '"JetBrains Mono", monospace';
    } else if (font.includes('serif')) {
      editorEl.style.fontFamily = '"Times New Roman", serif';
    } else {
      editorEl.style.fontFamily = '"Inter", sans-serif';
    }
  }
}

function applyFontSize(size) {
  const editorEl = document.querySelector('.ql-editor');
  if (editorEl) {
    editorEl.style.fontSize = `${size}px`;
  }
}

// Initialize settings on app start
window.addEventListener('DOMContentLoaded', () => {
  // Apply saved settings
  setTimeout(() => {
    const savedFont = localStorage.getItem('preference_font_family');
    const savedSize = localStorage.getItem('preference_font_size');
    
    if (savedFont) applyFontFamily(savedFont);
    if (savedSize) applyFontSize(savedSize);
  }, 500); // Small delay to ensure Quill is loaded
});
