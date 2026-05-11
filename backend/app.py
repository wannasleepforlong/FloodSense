import json
import logging
import os
import re
from typing import Any

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, Response, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [FloodSense] %(message)s",
)
logger = logging.getLogger("floodsense")

app = FastAPI(title="FloodSense LLM Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class StructuredChatRequest(BaseModel):
    systemPrompt: str
    userContent: str
    history: list[dict[str, Any]] = Field(default_factory=list)


PROVIDER_PRESETS = [
    {
        "id": "openai",
        "env_key": "VITE_OPENAI_API_KEY",
        "env_base_url_key": "VITE_OPENAI_BASE_URL",
        "env_model_key": "VITE_OPENAI_MODEL",
        "default_base_url": "https://api.openai.com/v1",
        "default_model": "gpt-4o-mini",
    },
    {
        "id": "mistral",
        "env_key": "VITE_MISTRAL_API_KEY",
        "env_base_url_key": "VITE_MISTRAL_BASE_URL",
        "env_model_key": "VITE_MISTRAL_MODEL",
        "default_base_url": "https://api.mistral.ai/v1",
        "default_model": "mistral-small-latest",
    },
    {
        "id": "groq",
        "env_key": "VITE_GROQ_API_KEY",
        "env_base_url_key": "VITE_GROQ_BASE_URL",
        "env_model_key": "VITE_GROQ_MODEL",
        "default_base_url": "https://api.groq.com/openai/v1",
        "default_model": "llama-3.1-8b-instant",
    },
    {
        "id": "openrouter",
        "env_key": "VITE_OPENROUTER_API_KEY",
        "env_base_url_key": "VITE_OPENROUTER_BASE_URL",
        "env_model_key": "VITE_OPENROUTER_MODEL",
        "default_base_url": "https://openrouter.ai/api/v1",
        "default_model": "openai/gpt-4o-mini",
    },
    {
        "id": "together",
        "env_key": "VITE_TOGETHER_API_KEY",
        "env_base_url_key": "VITE_TOGETHER_BASE_URL",
        "env_model_key": "VITE_TOGETHER_MODEL",
        "default_base_url": "https://api.together.xyz/v1",
        "default_model": "meta-llama/Llama-3.3-70B-Instruct-Turbo",
    },
    {
        "id": "custom",
        "env_key": "VITE_CUSTOM_LLM_API_KEY",
        "env_base_url_key": "VITE_CUSTOM_LLM_BASE_URL",
        "env_model_key": "VITE_CUSTOM_LLM_MODEL",
        "default_base_url": "",
        "default_model": "",
    },
]


def mask_api_key(api_key: str | None) -> str:
    if not api_key:
        return "missing"
    if len(api_key) <= 8:
        return f"{api_key[:2]}...{api_key[-2:]}"
    return f"{api_key[:4]}...{api_key[-4:]}"


def get_configured_provider() -> dict[str, str]:
    for preset in PROVIDER_PRESETS:
        api_key = os.getenv(preset["env_key"], "").strip()
        if api_key:
            return {
                "provider": preset["id"],
                "api_key": api_key,
                "base_url": os.getenv(
                    preset["env_base_url_key"], preset["default_base_url"]
                ).strip(),
                "model": os.getenv(
                    preset["env_model_key"], preset["default_model"]
                ).strip(),
            }

    return {
        "provider": "openai",
        "api_key": "",
        "base_url": os.getenv("VITE_OPENAI_BASE_URL", "https://api.openai.com/v1").strip(),
        "model": os.getenv("VITE_OPENAI_MODEL", "gpt-4o-mini").strip(),
    }


def extract_json_block(text: str) -> str:
    trimmed = (text or "").strip()
    if not trimmed:
        raise ValueError("The model returned an empty response.")

    fenced_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", trimmed, re.IGNORECASE)
    if fenced_match and fenced_match.group(1):
        return fenced_match.group(1).strip()

    object_start = trimmed.find("{")
    object_end = trimmed.rfind("}")
    if object_start != -1 and object_end > object_start:
        return trimmed[object_start : object_end + 1]

    array_start = trimmed.find("[")
    array_end = trimmed.rfind("]")
    if array_start != -1 and array_end > array_start:
        return trimmed[array_start : array_end + 1]

    return trimmed


def error_payload(
    *,
    provider: str,
    model: str,
    base_url: str,
    error: str,
    status_code: int,
    hint: str | None = None,
) -> dict[str, Any]:
    return {
        "provider": provider,
        "model": model,
        "base_url": base_url,
        "status_code": status_code,
        "error": error,
        "hint": hint,
    }


@app.get("/api/health")
async def health() -> dict[str, Any]:
    config = get_configured_provider()
    return {
        "ok": True,
        "provider": config["provider"],
        "model": config["model"],
        "base_url": config["base_url"],
        "api_key_preview": mask_api_key(config["api_key"]),
    }


@app.post("/api/llm/structured-chat")
async def structured_chat(payload: StructuredChatRequest, response: Response) -> dict[str, Any]:
    config = get_configured_provider()
    provider = config["provider"]
    model = config["model"]
    base_url = config["base_url"]
    api_key = config["api_key"]

    if not api_key:
        response.status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
        return error_payload(
            provider=provider,
            model=model,
            base_url=base_url,
            status_code=response.status_code,
            error="No API key is configured in .env for any supported provider.",
        )

    if not model:
        response.status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
        return error_payload(
            provider=provider,
            model=model,
            base_url=base_url,
            status_code=response.status_code,
            error=f"No model configured in .env for provider '{provider}'.",
        )

    url = f"{base_url.rstrip('/')}/chat/completions"
    messages = [
        {"role": "system", "content": payload.systemPrompt},
        *payload.history,
        {"role": "user", "content": payload.userContent},
    ]

    logger.info(
        "Sending provider request provider=%s model=%s base_url=%s api_key=%s history=%s prompt=%s",
        provider,
        model,
        base_url,
        mask_api_key(api_key),
        len(payload.history),
        payload.userContent[:180],
    )

    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            provider_response = await client.post(
                url,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": model,
                    "messages": messages,
                    "temperature": 0.2,
                },
            )

        if provider_response.status_code >= 400:
            logger.error(
                "Provider error status=%s body=%s",
                provider_response.status_code,
                provider_response.text[:800],
            )
            response.status_code = provider_response.status_code
            return error_payload(
                provider=provider,
                model=model,
                base_url=base_url,
                status_code=response.status_code,
                error=provider_response.text[:800],
            )

        body = provider_response.json()
        content = body.get("choices", [{}])[0].get("message", {}).get("content", "")
        parsed = json.loads(extract_json_block(content))

        logger.info(
          "Provider response ok provider=%s response_id=%s",
          provider,
          body.get("id"),
        )
        return {
            "provider": provider,
            "model": model,
            "base_url": base_url,
            "data": parsed,
        }
    except httpx.RequestError as exc:
        logger.exception("Provider request failed")
        response.status_code = status.HTTP_502_BAD_GATEWAY
        return error_payload(
            provider=provider,
            model=model,
            base_url=base_url,
            status_code=response.status_code,
            error=str(exc),
            hint="The backend could not reach the provider. Check internet access, DNS, firewall rules, or the base URL.",
        )
    except json.JSONDecodeError as exc:
        logger.exception("Model returned invalid JSON")
        response.status_code = status.HTTP_502_BAD_GATEWAY
        return error_payload(
            provider=provider,
            model=model,
            base_url=base_url,
            status_code=response.status_code,
            error=f"Invalid JSON returned by model: {exc}",
            hint="The provider responded, but the model did not return valid JSON in the expected format.",
        )
    except Exception as exc:
        logger.exception("Unexpected backend error")
        response.status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
        return error_payload(
            provider=provider,
            model=model,
            base_url=base_url,
            status_code=response.status_code,
            error=str(exc),
        )
