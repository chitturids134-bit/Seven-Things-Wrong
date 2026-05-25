import express from 'express';
import fetch from 'node-fetch';
import rateLimit from 'express-rate-limit';
import { SYSTEM_PROMPT } from '../prompts/systemPrompt.js';

const router = express.Router();

// Fix 6: Add rate limiting - 10 requests per minute per IP
const aiLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 10, // 10 requests per minute
    message: { error: 'Too many requests. Please try again later.' }
});

router.post('/chat', aiLimiter, async (req, res) => {
    console.log('[TutorBot] Chat request received');

    const { history } = req.body;
    const apiKey = process.env.API_KEY;
    const baseUrl = process.env.LLM_BASE_URL;
    const model = process.env.LLM_MODEL;

    // Fix 1: Sliding window - keep last 6 messages (3 exchanges) to cap token cost
    const messages = [
        { role: 'system', content: SYSTEM_PROMPT },
        ...history.slice(-6)
    ];

    // Fix 5: Add AbortController for 10 second timeout
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
        // Fix 4: Wrap LLM call in try/catch to prevent server crashes
        const response = await fetch(`${baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: model,
                messages: messages,
                // Fix 2: Add max_tokens cap to bound response length
                max_tokens: 500,
                temperature: 0.7
            }),
            signal: controller.signal
        });

        clearTimeout(timeout);

        if (!response.ok) {
            throw new Error(`API request failed: ${response.status}`);
        }

        const data = await response.json();
        
        // Fix 7: Log token usage on every call for observability
        const { choices, usage } = data;
        console.log(`[AI] tokens: ${usage.prompt_tokens} in / ${usage.completion_tokens} out / ${usage.total_tokens} total`);
        
        const content = choices[0].message.content;

        res.json({ reply: content });
    } catch (error) {
        clearTimeout(timeout);
        
        if (error.name === 'AbortError') {
            console.error('[TutorBot] Request timeout');
            return res.status(504).json({ error: 'Request timed out. The AI took too long to respond.' });
        }
        
        console.error('[TutorBot] LLM API error:', error.message);
        return res.status(503).json({ error: 'AI service temporarily unavailable. Please try again.' });
    }
});

export default router;
