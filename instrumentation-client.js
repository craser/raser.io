// ABOUTME: Client instrumentation that tells Vercel BotID which routes to attach its challenge to.
// ABOUTME: Next runs this before the app becomes interactive; the server half is checkBotId in the route.
import { initBotId } from 'botid/client/core';

initBotId({
    protect: [{ path: '/api/rag/ask', method: 'POST' }]
});
