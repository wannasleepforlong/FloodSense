import { runStructuredChat } from "./llm";

const EXTRACTOR_PROMPT = `
You are a flood event extractor for Hong Kong.
Given one or more social media posts, extract each flood event mentioned.
Return JSON only. Prefer an object with an "events" array, but a bare array is also acceptable.
Each event must have:
{
  "event_type": "urban_flooding" | "road_blockage" | "basement_flooding" | "pedestrian_disruption",
  "location": "exact HK place name mentioned",
  "severity": "high" | "medium" | "low",
  "impact": ["impact1", "impact2"],
  "confidence": 0.0,
  "recommended_action": "one actionable instruction"
}
If no flood events are found, return an empty array [] or {"events":[]}.
`;

export async function extractFloodEvents(posts) {
  const parsed = await runStructuredChat({
    systemPrompt: EXTRACTOR_PROMPT,
    userContent: posts,
  });

  return Array.isArray(parsed) ? parsed : parsed.events ?? [];
}
