import { useEffect, useMemo, useState } from "react";

const POST_PLAYBACK_MS = 1400;
const MAX_VISIBLE_POSTS = 4;
const FLOOD_TERMS = [
  "flood",
  "flooded",
  "flooding",
  "waterlogging",
  "waterlogged",
  "rain",
  "drainage",
  "overflow",
  "submerged",
];

function isFloodRelevant(post) {
  const content = post.post_content.toLowerCase();
  return FLOOD_TERMS.some((term) => content.includes(term));
}

function formatFollowers(count) {
  if (count >= 1000) {
    return `${Math.round(count / 100) / 10}k`;
  }

  return `${count}`;
}

export default function LiveFeed({ batches }) {
  const [visiblePosts, setVisiblePosts] = useState([]);
  const [playbackComplete, setPlaybackComplete] = useState(false);

  const timeline = useMemo(
    () =>
      batches.flatMap((batch, batchIndex) =>
        batch.map((post, postIndex) => ({
          ...post,
          batchIndex,
          minuteOffset: batchIndex * 2,
          orderKey: `${batchIndex}-${postIndex}-${post.id}`,
          floodRelevant: isFloodRelevant(post),
        })),
      ),
    [batches],
  );

  useEffect(() => {
    setVisiblePosts(timeline[0] ? [timeline[0]] : []);
    setPlaybackComplete(timeline.length <= 1);

    if (timeline.length <= 1) {
      return undefined;
    }

    let nextPostIndex = 1;
    const timer = window.setInterval(() => {
      const nextPost = timeline[nextPostIndex];

      if (!nextPost) {
        setPlaybackComplete(true);
        window.clearInterval(timer);
        return;
      }

      setVisiblePosts((current) => [nextPost, ...current].slice(0, MAX_VISIBLE_POSTS));
      nextPostIndex += 1;

      if (nextPostIndex >= timeline.length) {
        setPlaybackComplete(true);
        window.clearInterval(timer);
      }
    }, POST_PLAYBACK_MS);

    return () => window.clearInterval(timer);
  }, [timeline]);

  return (
    <div className="absolute left-5 top-5 z-[500] w-[min(380px,calc(100%-2.5rem))] rounded-3xl border border-slate-200/80 bg-white/82 shadow-panel backdrop-blur">
      <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-700">
            Live Social Feed
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Streaming extracted posts in time order from each 2-minute batch.
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
            playbackComplete
              ? "bg-slate-200 text-slate-700"
              : "bg-emerald-100 text-emerald-700"
          }`}
        >
          {playbackComplete ? "Complete" : "Live"}
        </span>
      </div>

      <div className="h-[22rem] overflow-hidden px-3 py-3">
        {visiblePosts.map((post) => (
          <article
            key={post.orderKey}
            className={`mb-3 rounded-2xl border px-3 py-3 shadow-sm transition ${
              post.floodRelevant
                ? "border-sky-200 bg-sky-50/90"
                : "border-slate-200 bg-white/90"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-slate-900">@{post.username}</p>
                  {post.verified && (
                    <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-700">
                      Verified
                    </span>
                  )}
                  {post.floodRelevant && (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-red-700">
                      Alert
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  {post.profile_location} | {formatFollowers(post.follower_count)} followers
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-600">
                +{post.minuteOffset}m
              </span>
            </div>

            <p className="mt-3 text-sm leading-6 text-slate-700">{post.post_content}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

