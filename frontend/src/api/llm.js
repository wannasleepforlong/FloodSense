const BACKEND_URL = (
  import.meta.env.VITE_LLM_BACKEND_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

function buildPayload({ systemPrompt, userContent, history = [] }) {
  return {
    systemPrompt,
    userContent,
    history,
  };
}

function formatBackendError(payload, fallbackMessage) {
  const lines = [];

  if (payload?.provider) {
    lines.push(`Provider: ${payload.provider}`);
  }
  if (payload?.model) {
    lines.push(`Model: ${payload.model}`);
  }
  if (payload?.base_url) {
    lines.push(`Base URL: ${payload.base_url}`);
  }
  if (payload?.status_code) {
    lines.push(`HTTP status: ${payload.status_code}`);
  }
  if (payload?.error) {
    lines.push(`Error: ${payload.error}`);
  }
  if (payload?.hint) {
    lines.push(payload.hint);
  }

  const error = new Error(lines.join("\n") || fallbackMessage);
  error.details = payload ?? null;
  return error;
}

export async function runStructuredChat({ systemPrompt, userContent, history = [] }) {
  const response = await fetch(`${BACKEND_URL}/api/llm/structured-chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(buildPayload({ systemPrompt, userContent, history })),
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw formatBackendError(payload, "Backend request failed.");
  }

  return payload?.data;
}
