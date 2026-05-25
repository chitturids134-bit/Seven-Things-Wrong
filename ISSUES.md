# TutorBot — AI Integration Audit

Complete all 7 entries before making any code changes. Commit this file first.

## Issue 1 — Full conversation history on every request

**File:** backend/routes/chat.js
**Line:** 19-22

**What is wrong:**
The code sends the entire conversation history (`...history`) to the LLM API on every request without any windowing or truncation. As the conversation grows, the token count increases linearly - message 1 might send 10 tokens, but message 50 sends 2,000+ tokens for the same question.

**Production impact:**
Cost. A long chat session costs 50x more per message than a short one, silently draining the API budget without any visibility into the growing expense.

## Issue 2 — No max_tokens limit

**File:** backend/routes/chat.js
**Line:** 31-36

**What is wrong:**
The API request body does not include a max_tokens parameter, allowing the model to return unbounded response lengths. The model can choose to return a 3000-token essay even when a short answer is requested.

**Production impact:**
Cost and latency. Unbounded responses drive up both the API bill and response time, with no ceiling on what a single request can consume.

## Issue 3 — Prompt hardcoded in the route handler

**File:** backend/routes/chat.js
**Line:** 11

**What is wrong:**
The system prompt is a string literal hardcoded inside the Express route handler. Changing the prompt requires touching routing logic, and testing different prompts means editing production code. Prompt engineering is coupled with routing when they should be completely separate.

**Production impact:**
Maintainability. Every prompt iteration requires a deployment, and prompt engineers cannot work without touching backend code, slowing down iteration cycles.

## Issue 4 — No try/catch around the LLM call

**File:** backend/routes/chat.js
**Line:** 25

**What is wrong:**
The LLM API fetch call is not wrapped in a try/catch block. If the provider returns an error, hits a rate limit, or times out, it causes an unhandled promise rejection that crashes the entire Express server process.

**Production impact:**
Reliability. One bad API response takes down the entire server for all users, not just the one who hit the error, causing complete service outage.

## Issue 5 — No timeout on the LLM request

**File:** backend/routes/chat.js
**Line:** 25

**What is wrong:**
The fetch request has no timeout or AbortController signal. If the model provider is slow or overloaded, the request hangs indefinitely, holding the Express server connection open and consuming a worker thread.

**Production impact:**
Reliability. Slow provider responses create a thread pile-up that starves the server, preventing other requests from being served until the TCP connection dies.

## Issue 6 — No rate limiting on the AI route

**File:** backend/routes/chat.js
**Line:** 6

**What is wrong:**
The POST /api/chat endpoint has no throttle or rate limiter. Unlimited requests are accepted from any IP per second with no circuit breaker or protection.

**Production impact:**
Cost and availability. One user running a test loop for 20 minutes can exhaust the entire monthly free-tier quota, making the AI feature unavailable for all other users for the rest of the month.

## Issue 7 — Token usage never logged

**File:** backend/routes/chat.js
**Line:** 8, 42

**What is wrong:**
The API response includes a usage object with prompt_tokens, completion_tokens, and total_tokens, but this data is completely ignored. The code only logs a generic "Chat request received" message without any cost or consumption tracking.

**Production impact:**
Observability. Without token logging, cost spikes are invisible until the invoice arrives, making it impossible to detect runaway consumption or debug billing issues in real-time.

## Verification
[Add screenshots here after fixes are applied]
