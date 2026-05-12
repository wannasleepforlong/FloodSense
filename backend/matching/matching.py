from __future__ import annotations

import argparse
import asyncio
import json
import re
from pathlib import Path
from typing import Any

import ahocorasick
import httpx

from backend.app import extract_json_block, get_configured_provider

KEYWORD_FILE = Path(__file__).with_name("flood.txt")
# SYSTEM_PROMPT = """
# You are a Hong Kong flood-monitoring extraction system.

# Given one social media post, return exactly one JSON object with this schema:
# {
#   "flood_detected": true,
#   "districts": ["Wong Tai Sin"] or [],
#   "areas": ["Lung Cheung Road"] or [],
#   "times": ["evening"] or [],
#   "severity": "high" | "medium" | "low" | null,
#   "hazards": ["road flooding", "traffic disruption"] or [],
#   "confidence": 0.0
# }

# Rules:
# - Return valid JSON only.
# - `flood_detected` must be true only when the post plausibly reports flooding, severe rainfall impact, inundation, drainage overflow, waterlogging, or related public-safety effects.
# - Leave `districts` as [] because district matching is handled deterministically in backend code.
# - `areas` should contain smaller place names such as roads, stations, buildings, neighborhoods, or landmarks. If none are clear, return [].
# - `times` should contain textual time references from the post. If none are present, return [].
# - If the post is not actually about a flood event, set `flood_detected` to false and keep `districts`, `areas`, `times`, `hazards`, and `recommended_actions` as [].
# - Keep `summary` concise and factual.
# - `confidence` must be between 0 and 1.
# """.strip()

HONG_KONG_DISTRICTS = [
    "Central and Western",
    "Wan Chai",
    "Eastern",
    "Southern",
    "Yau Tsim Mong",
    "Sham Shui Po",
    "Kowloon City",
    "Wong Tai Sin",
    "Kwun Tong",
    "Kwai Tsing",
    "Tsuen Wan",
    "Tuen Mun",
    "Yuen Long",
    "North",
    "Tai Po",
    "Sha Tin",
    "Sai Kung",
    "Islands",
]


def load_keywords(path: Path = KEYWORD_FILE) -> list[str]:
    raw = path.read_text(encoding="utf-8")
    return [normalize_phrase(part) for part in raw.split(",") if normalize_phrase(part)]


def normalize_phrase(text: str) -> str:
    lowered = text.casefold()
    lowered = re.sub(r"[^a-z0-9\s]+", " ", lowered)
    return re.sub(r"\s+", " ", lowered).strip()


def normalize_district_name(text: str) -> str:
    normalized = normalize_phrase(text)
    return re.sub(r"\bdistrict\b", "", normalized).strip()


DISTRICT_LOOKUP = {
    normalize_district_name(district): district for district in HONG_KONG_DISTRICTS
}


def find_district_matches(text: str) -> list[str]:
    normalized_text = normalize_district_name(text)
    matched: list[str] = []

    for normalized_district, district in DISTRICT_LOOKUP.items():
        pattern = rf"\b{re.escape(normalized_district)}\b"

        if re.search(pattern, normalized_text):
            matched.append(district)

    return matched


def extract_districts_from_post(post: dict[str, Any]) -> list[str]:
    sources = [
        str(post.get("post_content", "")),
        str(post.get("profile_location", "")),
    ]
    matched: list[str] = []

    for source in sources:
        matched.extend(find_district_matches(source))

    return list(dict.fromkeys(matched))


def build_automaton(keywords: list[str]) -> ahocorasick.Automaton:
    automaton = ahocorasick.Automaton()
    for keyword in keywords:
        automaton.add_word(keyword, keyword)
    automaton.make_automaton()
    return automaton


def is_token_boundary(text: str, index: int) -> bool:
    if index < 0 or index >= len(text):
        return True
    return not text[index].isalnum()


def find_keyword_matches(text: str, automaton: ahocorasick.Automaton) -> list[str]:
    normalized = normalize_phrase(text)
    matches: set[str] = set()

    for end_index, keyword in automaton.iter(normalized):
        start_index = end_index - len(keyword) + 1
        before_index = start_index - 1
        after_index = end_index + 1

        if is_token_boundary(normalized, before_index) and is_token_boundary(normalized, after_index):
            matches.add(keyword)

    return sorted(matches)


def filter_posts(posts: list[dict[str, Any]], automaton: ahocorasick.Automaton) -> list[dict[str, Any]]:
    matched_posts = []
    for post in posts:
        content = str(post.get("post_content", ""))
        matched_keywords = find_keyword_matches(content, automaton)
        if matched_keywords:
            enriched = dict(post)
            enriched["matched_keywords"] = matched_keywords
            matched_posts.append(enriched)
    return matched_posts


async def extract_post_details(post: dict[str, Any]) -> dict[str, Any]:
    config = get_configured_provider()
    api_key = config["api_key"]
    if not api_key:
        raise RuntimeError("No LLM API key is configured in backend/.env.")

    user_content = json.dumps(
        {
            "username": post.get("username"),
            "profile_location": post.get("profile_location"),
            "post_content": post.get("post_content"),
            "matched_keywords": post.get("matched_keywords", []),
        },
        ensure_ascii=False,
    )

    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(
            f"{config['base_url'].rstrip('/')}/chat/completions",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": config["model"],
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": user_content},
                ],
                "temperature": 0.1,
            },
        )

    response.raise_for_status()
    body = response.json()
    content = body.get("choices", [{}])[0].get("message", {}).get("content", "")
    parsed = json.loads(extract_json_block(content))
    llm_districts = parsed.get("districts", [])
    for district in llm_districts:
        if isinstance(district, str) and district.strip():
            normalized = normalize_district_name(district)
            if normalized not in DISTRICT_LOOKUP:
                print(f"[Error] Unmatched district: {district}")

    parsed["districts"] = extract_districts_from_post(post)
    return {
        "post_id": post.get("id"),
        "username": post.get("username"),
        "profile_location": post.get("profile_location"),
        "post_content": post.get("post_content"),
        "matched_keywords": post.get("matched_keywords", []),
        "extraction": parsed,
    }


async def process_posts(posts: list[dict[str, Any]]) -> dict[str, Any]:
    keywords = load_keywords()
    automaton = build_automaton(keywords)
    matched_posts = filter_posts(posts, automaton)

    extractions = []
    for post in matched_posts:
        extractions.append(await extract_post_details(post))

    return {
        "total_posts": len(posts),
        "matched_posts": len(matched_posts),
        "results": extractions,
    }


def load_posts_from_path(path: Path) -> list[dict[str, Any]]:
    payload = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(payload, list):
        raise ValueError(f"{path} must contain a JSON array of posts.")
    return payload


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Filter likely flood tweets with Aho-Corasick and extract structured details with an LLM."
    )
    parser.add_argument("input", type=Path, help="Path to a JSON file containing extracted posts.")
    parser.add_argument(
        "--output",
        type=Path,
        default=None,
        help="Optional path to write the structured matching results as JSON.",
    )
    return parser.parse_args()


async def _main() -> None:
    args = parse_args()
    posts = load_posts_from_path(args.input)
    result = await process_posts(posts)
    rendered = json.dumps(result, ensure_ascii=False, indent=2)

    if args.output:
        args.output.write_text(rendered, encoding="utf-8")
    else:
        print(rendered)


if __name__ == "__main__":
    asyncio.run(_main())

