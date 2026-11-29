import axios from 'axios';
import settingsModel from '../models/settings.js';

/**
 * Generate content using the active AI provider
 * @param {string} prompt - The prompt to send to AI
 * @param {Object} options - Additional options like max tokens, temperature
 * @returns {Promise<string>} - The generated text
 */
export const generateAIContent = async (prompt, options = {}) => {
    try {
        const keys = [
            'ai_gemini_api_key',
            'ai_openai_api_key',
            'ai_active_provider'
        ];
        
        const settings = await settingsModel.get_settings_by_keys(keys);
        const provider = settings['ai_active_provider'] || 'gemini';
        const geminiKey = settings['ai_gemini_api_key'];
        const openaiKey = settings['ai_openai_api_key'];

        if (provider === 'gemini') {
            if (!geminiKey) throw new Error("Gemini API key not configured");
            return await generateWithGemini(prompt, geminiKey, options);
        } else if (provider === 'openai') {
            if (!openaiKey) throw new Error("OpenAI API key not configured");
            return await generateWithOpenAI(prompt, openaiKey, options);
        } else {
            throw new Error(`Unsupported AI provider: ${provider}`);
        }
    } catch (error) {
        console.error("AI Generation Error:", error.message);
        throw error;
    }
};

/**
 * Generate using Google Gemini API
 */
const generateWithGemini = async (prompt, apiKey, options) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
    
    try {
        const response = await axios.post(url, {
            contents: [{
                parts: [{ text: prompt }]
            }],
            generationConfig: {
                maxOutputTokens: options.max_tokens || 500,
                temperature: options.temperature || 0.7,
            }
        });

        if (response.data && response.data.candidates && response.data.candidates[0].content) {
            return response.data.candidates[0].content.parts[0].text.trim();
        }
        throw new Error("Invalid response from Gemini API");
    } catch (error) {
        if (error.response && error.response.data) {
            console.error("Gemini API Error Response:", JSON.stringify(error.response.data, null, 2));
        }
        throw error;
    }
};

/**
 * Generate using OpenAI API
 */
const generateWithOpenAI = async (prompt, apiKey, options) => {
    const url = 'https://api.openai.com/v1/chat/completions';
    
    const response = await axios.post(url, {
        model: options.model || "gpt-3.5-turbo",
        messages: [{ role: "user", content: prompt }],
        max_tokens: options.max_tokens || 500,
        temperature: options.temperature || 0.7,
    }, {
        headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
        }
    });

    if (response.data && response.data.choices && response.data.choices[0].message) {
        return response.data.choices[0].message.content.trim();
    }
    
    throw new Error("Invalid response from OpenAI API");
};
