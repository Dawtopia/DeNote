// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::fs;

#[derive(Serialize, Deserialize)]
struct Message {
    role: String,
    content: String,
}

#[derive(Serialize)]
struct ChatRequest {
    model: String,
    messages: Vec<Message>,
    max_tokens: u32,
    temperature: f32,
}

#[derive(Deserialize)]
struct ChatResponse {
    choices: Vec<Choice>,
}

#[derive(Deserialize)]
struct Choice {
    message: Message,
}

// Structs for Groq Models API
#[derive(Deserialize, Serialize, Clone)]
struct ModelData {
    id: String,
    #[serde(default)]
    owned_by: String,
}

#[derive(Deserialize)]
struct ModelsResponse {
    data: Vec<ModelData>,
}

#[tauri::command]
async fn fetch_available_models() -> Result<Vec<ModelData>, String> {
    use keyring::Entry;

    // Load API key from keyring
    let entry = Entry::new("note-demo-app", "user_api_key").map_err(|e| e.to_string())?;
    let api_key = entry
        .get_password()
        .map_err(|_| "API Key not found. Please set it in Settings.".to_string())?;

    let client = Client::new();

    let response = client
        .get("https://api.groq.com/openai/v1/models")
        .header("Authorization", format!("Bearer {}", api_key))
        .header("Content-Type", "application/json")
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !response.status().is_success() {
        let error_text = response.text().await.unwrap_or_default();
        return Err(format!("Failed to fetch models: {}", error_text));
    }

    let models_response: ModelsResponse = response.json().await.map_err(|e| e.to_string())?;

    // Filter only flagship/best models
    let best_models: Vec<ModelData> = models_response
        .data
        .into_iter()
        .filter(|m| {
            // Only include these specific flagship models
            m.id.contains("llama-3.3-70b") ||      // Latest & best
            m.id.contains("llama-3.1-70b") ||      // Previous flagship
            m.id.contains("llama3-70b-8192") ||    // Llama 3 70B
            m.id.contains("llama3-8b-8192") ||     // Fast option
            m.id.contains("mixtral-8x7b-32768") || // Mixtral flagship
            m.id.contains("gemma2-9b") // Google's best small model
        })
        .collect();

    Ok(best_models)
}

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
fn read_file(path: String) -> Result<String, String> {
    fs::read_to_string(path).map_err(|e| e.to_string())
}

#[tauri::command]
fn write_file(path: String, content: String) -> Result<(), String> {
    fs::write(path, content).map_err(|e| e.to_string())
}

#[tauri::command]
fn save_api_key(
    _app_handle: tauri::AppHandle,
    key: String,
    provider: Option<String>,
) -> Result<(), String> {
    use keyring::Entry;
    let provider_name = provider.unwrap_or_else(|| "groq".to_string());
    let key_name = format!("{}_api_key", provider_name);

    // SECURITY: Never log the actual key value
    println!("Saving {} API key to keyring...", provider_name);
    let entry = Entry::new("note-demo-app", &key_name).map_err(|e| e.to_string())?;
    entry.set_password(&key).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn load_api_key(_app_handle: tauri::AppHandle, provider: Option<String>) -> Result<String, String> {
    use keyring::Entry;
    let provider_name = provider.unwrap_or_else(|| "groq".to_string());
    let key_name = format!("{}_api_key", provider_name);

    println!("Loading {} API key from keyring...", provider_name);

    let entry = Entry::new("note-demo-app", &key_name).map_err(|e| e.to_string())?;

    match entry.get_password() {
        Ok(key) => {
            println!("Loaded {} API key from secure keyring", provider_name);
            Ok(key)
        }
        Err(e) => {
            println!("No {} API key found in keyring: {}", provider_name, e);
            Ok("".to_string())
        }
    }
}

#[tauri::command]
fn check_api_key(_app_handle: tauri::AppHandle, provider: Option<String>) -> bool {
    use keyring::Entry;
    let provider_name = provider.unwrap_or_else(|| "groq".to_string());
    let key_name = format!("{}_api_key", provider_name);

    if let Ok(entry) = Entry::new("note-demo-app", &key_name) {
        return entry.get_password().is_ok();
    }
    false
}

#[tauri::command]
async fn call_grok_api(
    messages: Vec<Message>,
    model: Option<String>,
    provider: Option<String>,
) -> Result<String, String> {
    // Wrapper for backward compatibility - calls the new universal API
    call_ai_api(messages, model, provider).await
}

#[tauri::command]
async fn call_ai_api(
    messages: Vec<Message>,
    model: Option<String>,
    provider: Option<String>,
) -> Result<String, String> {
    use keyring::Entry;

    let provider_name = provider.unwrap_or_else(|| "groq".to_string());
    let key_name = format!("{}_api_key", provider_name);

    // Read API key from keyring
    let entry = Entry::new("note-demo-app", &key_name).map_err(|e| e.to_string())?;
    let api_key = entry.get_password().map_err(|_| {
        format!(
            "{} API Key not found. Please set it in Settings.",
            provider_name
        )
    })?;

    let client = Client::new();

    match provider_name.as_str() {
        "groq" => call_groq(&client, &api_key, messages, model).await,
        "gemini" => call_gemini(&client, &api_key, messages, model).await,
        "claude" => call_claude(&client, &api_key, messages, model).await,
        "openai" => call_openai(&client, &api_key, messages, model).await,
        _ => Err(format!("Unsupported provider: {}", provider_name)),
    }
}

// Groq API Handler
async fn call_groq(
    client: &Client,
    api_key: &str,
    messages: Vec<Message>,
    model: Option<String>,
) -> Result<String, String> {
    let selected_model = model.unwrap_or_else(|| "llama-3.3-70b-versatile".to_string());

    let request = ChatRequest {
        model: selected_model,
        messages,
        max_tokens: 1024,
        temperature: 1.0,
    };

    let response = client
        .post("https://api.groq.com/openai/v1/chat/completions")
        .header("Authorization", format!("Bearer {}", api_key))
        .header("Content-Type", "application/json")
        .json(&request)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !response.status().is_success() {
        let error_text = response.text().await.unwrap_or_default();
        return Err(format!("Groq API Error: {}", error_text));
    }

    let chat_response: ChatResponse = response.json().await.map_err(|e| e.to_string())?;

    if let Some(choice) = chat_response.choices.first() {
        Ok(choice.message.content.clone())
    } else {
        Err("No response from Groq AI".to_string())
    }
}

// Gemini API Handler (Simplified - uses similar OpenAI-compatible format)
async fn call_gemini(
    client: &Client,
    api_key: &str,
    messages: Vec<Message>,
    model: Option<String>,
) -> Result<String, String> {
    let selected_model = model.unwrap_or_else(|| "gemini-1.5-flash".to_string());

    // Convert messages to Gemini format
    let contents: Vec<serde_json::Value> = messages
        .iter()
        .map(|msg| {
            serde_json::json!({
                "role": if msg.role == "assistant" { "model" } else { &msg.role },
                "parts": [{ "text": &msg.content }]
            })
        })
        .collect();

    let request_body = serde_json::json!({
        "contents": contents,
        "generationConfig": {
            "temperature": 1.0,
            "maxOutputTokens": 1024
        }
    });

    // SECURITY: Key in header, NOT URL to prevent logging
    let url = format!(
        "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent",
        selected_model
    );

    let response = client
        .post(&url)
        .header("Content-Type", "application/json")
        .header("x-goog-api-key", api_key) // SECURE: Key in header
        .json(&request_body)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !response.status().is_success() {
        let error_text = response.text().await.unwrap_or_default();
        return Err(format!("Gemini API Error: {}", error_text));
    }

    let response_json: serde_json::Value = response.json().await.map_err(|e| e.to_string())?;

    // Extract text from Gemini response
    if let Some(text) = response_json["candidates"][0]["content"]["parts"][0]["text"].as_str() {
        Ok(text.to_string())
    } else {
        Err("No response from Gemini AI".to_string())
    }
}

// Claude API Handler
async fn call_claude(
    client: &Client,
    api_key: &str,
    messages: Vec<Message>,
    model: Option<String>,
) -> Result<String, String> {
    let selected_model = model.unwrap_or_else(|| "claude-3-5-sonnet-20241022".to_string());

    let request_body = serde_json::json!({
        "model": selected_model,
        "messages": messages,
        "max_tokens": 1024,
        "temperature": 1.0
    });

    let response = client
        .post("https://api.anthropic.com/v1/messages")
        .header("x-api-key", api_key)
        .header("anthropic-version", "2023-06-01")
        .header("Content-Type", "application/json")
        .json(&request_body)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !response.status().is_success() {
        let error_text = response.text().await.unwrap_or_default();
        return Err(format!("Claude API Error: {}", error_text));
    }

    let response_json: serde_json::Value = response.json().await.map_err(|e| e.to_string())?;

    // Extract text from Claude response
    if let Some(text) = response_json["content"][0]["text"].as_str() {
        Ok(text.to_string())
    } else {
        Err("No response from Claude AI".to_string())
    }
}

// OpenAI API Handler
async fn call_openai(
    client: &Client,
    api_key: &str,
    messages: Vec<Message>,
    model: Option<String>,
) -> Result<String, String> {
    let selected_model = model.unwrap_or_else(|| "gpt-4o-mini".to_string());

    let request = ChatRequest {
        model: selected_model,
        messages,
        max_tokens: 1024,
        temperature: 1.0,
    };

    let response = client
        .post("https://api.openai.com/v1/chat/completions")
        .header("Authorization", format!("Bearer {}", api_key))
        .header("Content-Type", "application/json")
        .json(&request)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !response.status().is_success() {
        let error_text = response.text().await.unwrap_or_default();
        return Err(format!("OpenAI API Error: {}", error_text));
    }

    let chat_response: ChatResponse = response.json().await.map_err(|e| e.to_string())?;

    if let Some(choice) = chat_response.choices.first() {
        Ok(choice.message.content.clone())
    } else {
        Err("No response from OpenAI".to_string())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            greet,
            read_file,
            write_file,
            call_grok_api,
            call_ai_api,
            save_api_key,
            load_api_key,
            check_api_key,
            fetch_available_models
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
