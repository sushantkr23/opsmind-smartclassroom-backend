const axios = require('axios');

const AI_CONFIG = {
  model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  temperature: 0.7,
  maxOutputTokens: 2000,
  systemPrompt: `You are OPSMIND AI, an intelligent educational assistant for university students and faculty. 
You help with concept explanations, generating notes, creating quizzes, summarizing lectures, 
and providing personalized learning recommendations. Always be accurate, educational, and helpful.`,
};

const generateContent = async (userPrompt, systemPrompt = AI_CONFIG.systemPrompt, config = {}) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Add it to opsmind-backend/.env');
  }

  const model = config.model || AI_CONFIG.model;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const body = {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature: config.temperature ?? AI_CONFIG.temperature,
      maxOutputTokens: config.maxOutputTokens ?? AI_CONFIG.maxOutputTokens,
    },
  };

  try {
    const response = await axios.post(url, body, {
      headers: { 'Content-Type': 'application/json' },
      timeout: config.timeout || 60000,
    });

    const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      const blockReason = response.data?.candidates?.[0]?.finishReason || 'unknown';
      throw new Error(`AI returned empty response (${blockReason})`);
    }
    return text;
  } catch (error) {
    const msg = error.response?.data?.error?.message || error.message;
    console.error('Gemini AI Error:', msg);
    throw new Error(`AI generation failed: ${msg}`);
  }
};

module.exports = { AI_CONFIG, generateContent };
