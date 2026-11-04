const CTR_MODEL_URL = (process.env.CTR_MODEL_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
const CTR_RECOMMEND_URL = new URL('/recommend', `${CTR_MODEL_URL}/`).toString();
const CTR_MODEL_TIMEOUT_MS = Number(process.env.CTR_MODEL_TIMEOUT_MS || 30000);

async function requestCTRRecommendation(payload) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CTR_MODEL_TIMEOUT_MS);

  try {
    const response = await fetch(CTR_RECOMMEND_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.CTR_MODEL_API_KEY && {
          'X-API-Key': process.env.CTR_MODEL_API_KEY
        })
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = typeof body.detail === 'string' ? body.detail : 'CTR model request failed';
      throw new Error(`POST /recommend returned ${response.status}: ${detail}`);
    }
    if (!Array.isArray(body.platforms) || !body.best_overall) {
      throw new Error('CTR model returned an invalid response');
    }
    return body;
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { requestCTRRecommendation };
