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


