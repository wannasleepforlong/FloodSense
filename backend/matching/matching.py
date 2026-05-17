from __future__ import annotations

import argparse
import asyncio
import json
import re
from pathlib import Path
from typing import Any

import ahocorasick

KEYWORD_FILE = Path(__file__).with_name("flood.txt")

DISTRICT_MATCHES = [
    {
        "name": "Central & Western",
        "aliases": [
            "Central & Western",
            "Central and Western",
            "Central & Western District",
            "Central and Western District",
            "Hong Kong Park",
        ],
    },
    {
        # GeoJSON: "Eastern"  |  HKO API: "Eastern District"
        "name": "Eastern",
        "aliases": ["Eastern", "Eastern District", "Shau Kei Wan", "Sai Wan Ho"],
    },
    {
        # GeoJSON: "Southern"  |  HKO API: "Southern District"
        "name": "Southern",
        "aliases": ["Southern", "Southern District", "Wong Chuk Hang", "Stanley"],
    },
    {
        # GeoJSON: "Islands"  |  HKO API: "Islands District"
        "name": "Islands",
        "aliases": [
            "Islands", "Islands District", "Cheung Chau", "Chek Lap Kok", 
            "Waglan Island", "Peng Chau", "Ngong Ping", "Hong Kong International Airport"
        ],
    },
    {
        # GeoJSON: "North"  |  HKO API: "North District"
        "name": "North",
        "aliases": ["North", "North District", "Ta Kwu Ling", "Sheung Shui", "Tai Lung"],
    },
    # --- Districts whose GeoJSON name already matches the HKO API place name ---
    {"name": "Wan Chai",      "aliases": ["Wan Chai",      "Wan Chai District", "Happy Valley"]},
    {"name": "Yau Tsim Mong", "aliases": ["Yau Tsim Mong", "Yau Tsim Mong District", "King's Park", "Hong Kong Observatory"]},
    {"name": "Sham Shui Po",  "aliases": ["Sham Shui Po",  "Sham Shui Po District"]},
    {"name": "Kowloon City",  "aliases": ["Kowloon City",  "Kowloon City District", "Kai Tak Runway Park"]},
    {"name": "Wong Tai Sin",  "aliases": ["Wong Tai Sin",  "Wong Tai Sin District"]},
    {"name": "Kwun Tong",     "aliases": ["Kwun Tong",     "Kwun Tong District"]},
    {"name": "Kwai Tsing",    "aliases": ["Kwai Tsing",    "Kwai Tsing District", "Tsing Yi", "Cheung Ching"]},
    {"name": "Tsuen Wan",     "aliases": ["Tsuen Wan",     "Tsuen Wan District", "Tsuen Wan Ho Koon", "Tsuen Wan Shing Mun Valley"]},
    {"name": "Tuen Mun",      "aliases": ["Tuen Mun",      "Tuen Mun District"]},
    {"name": "Yuen Long",     "aliases": ["Yuen Long",     "Yuen Long District", "Lau Fau Shan", "Shek Kong", "Yuen Long Park", "Wetland Park", "Shui Pin Wai"]},
    {"name": "Tai Po",        "aliases": ["Tai Po",        "Tai Po District", "Tai Mei Tuk", "Tai Po Market"]},
    {"name": "Sha Tin",       "aliases": ["Sha Tin",       "Sha Tin District"]},
    {"name": "Sai Kung",      "aliases": ["Sai Kung",      "Sai Kung District", "Tseung Kwan O", "Pak Tam Chung", "Kau Sai Chau", "Clear Water Bay"]},
]


def normalize_phrase(text: str) -> str:
    lowered = text.casefold()
    lowered = re.sub(r"[^a-z0-9\s]+", " ", lowered)
    return re.sub(r"\s+", " ", lowered).strip()


def normalize_district_name(text: str) -> str:
    normalized = normalize_phrase(text)
    return re.sub(r"\bdistrict\b", "", normalized).strip()


DISTRICT_LOOKUP = [
    {
        "name": entry["name"],
        "aliases": sorted(
            {
                normalize_district_name(entry["name"]),
                *(
                    normalize_district_name(alias)
                    for alias in entry.get("aliases", [])
                    if normalize_district_name(alias)
                ),
            },
            key=len,
            reverse=True,
        ),
    }
    for entry in DISTRICT_MATCHES
]


def load_keywords(path: Path = KEYWORD_FILE) -> list[str]:
    raw = path.read_text(encoding="utf-8")
    return [normalize_phrase(part) for part in raw.split(",") if normalize_phrase(part)]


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


def best_district_match(text: str) -> str | None:
    normalized_text = normalize_district_name(text)
    if not normalized_text:
        return None

    for district in DISTRICT_LOOKUP:
        for alias in district["aliases"]:
            pattern = rf"\b{re.escape(alias)}\b"
            if re.search(pattern, normalized_text):
                return str(district["name"])
    return None


def extract_districts_from_post(post: dict[str, Any]) -> list[str]:
    sources = [
        str(post.get("post_content", "")),
        str(post.get("profile_location", "")),
    ]

    for source in sources:
        direct_match = best_district_match(source)
        if direct_match:
            return [direct_match]

    return []


def build_post_extraction(post: dict[str, Any]) -> dict[str, Any]:
    matched_keywords = post.get("matched_keywords", [])
    districts = extract_districts_from_post(post)

    return {
        "flood_detected": bool(matched_keywords),
        "districts": districts,
        "areas": [],
        "times": [],
        "severity": None,
        "hazards": matched_keywords,
        "confidence": 1.0 if districts else 0.9,
    }


async def process_posts(posts: list[dict[str, Any]]) -> dict[str, Any]:
    keywords = load_keywords()
    automaton = build_automaton(keywords)
    matched_posts = filter_posts(posts, automaton)

    results = [
        {
            "post_id": post.get("id"),
            "username": post.get("username"),
            "profile_location": post.get("profile_location"),
            "post_content": post.get("post_content"),
            "matched_keywords": post.get("matched_keywords", []),
            "extraction": build_post_extraction(post),
        }
        for post in matched_posts
    ]

    return {
        "total_posts": len(posts),
        "matched_posts": len(matched_posts),
        "results": results,
    }


def load_posts_from_path(path: Path) -> list[dict[str, Any]]:
    payload = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(payload, list):
        raise ValueError(f"{path} must contain a JSON array of posts.")
    return payload


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Filter likely flood posts and match them to a Hong Kong district."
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
