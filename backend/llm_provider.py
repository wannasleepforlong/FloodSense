from __future__ import annotations

import os
import re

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

