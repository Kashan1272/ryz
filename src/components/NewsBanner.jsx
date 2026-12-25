import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { formatDate } from '../lib/format.js';
import { news as copy } from '../data/content.js';

const ROTATE_MS = 6000;
const DISMISS_KEY = 'ryz_banner_dismissed';

function readDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY);
  } catch {
    return null;
  }
}

export default function NewsBanner({ posts, onOpen }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dismissed, setDismissed] = useState(readDismissed);
  const ref = useRef(null);

  const latestId = posts?.[0]?.id;
  // A newer post brings the banner back even if an older one was dismissed.
  const visible = !!latestId && dismissed !== latestId;

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (!visible || !ref.current) {
      root.style.setProperty('--banner-h', '0px');
      return undefined;
    }
    const sync = () => root.style.setProperty('--banner-h', `${ref.current.offsetHeight}px`);
    sync();
    window.addEventListener('resize', sync);
    return () => {
      window.removeEventListener('resize', sync);
      root.style.setProperty('--banner-h', '0px');
    };
  }, [visible]);

  useEffect(() => {
    if (!visible || paused || posts.length < 2) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => setIndex((i) => (i + 1) % posts.length), ROTATE_MS);
    return () => clearInterval(t);
  }, [visible, paused, posts]);

  if (!visible) return null;

  const post = posts[index % posts.length];
  const step = (d) => setIndex((i) => (i + d + posts.length) % posts.length);

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, latestId);
    } catch {
      /* storage blocked: hide for this visit only */
    }
    setDismissed(latestId);
  };

  return (
    <div
      ref={ref}
      className="news-banner"
      role="region"
      aria-label="Latest news"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="container news-banner-inner">
        <span className="news-banner-label">
          <span className="news-banner-dot" aria-hidden="true" />
          {copy.bannerLabel}
        </span>

        <button type="button" className="news-banner-headline" onClick={() => onOpen(post.id)} aria-live="polite">
          <span key={post.id} className="news-banner-text">
            <time dateTime={post.created_at}>{formatDate(post.created_at)}</time>
            <span className="news-banner-title">{post.title}</span>
          </span>
          <span className="news-banner-read" aria-hidden="true">
            Read &rarr;
          </span>
        </button>

        {posts.length > 1 && (
          <div className="news-banner-nav">
            <button type="button" onClick={() => step(-1)} aria-label="Previous announcement">
              &#8249;
            </button>
            <span className="news-banner-count">
              {(index % posts.length) + 1}/{posts.length}
            </span>
            <button type="button" onClick={() => step(1)} aria-label="Next announcement">
              &#8250;
            </button>
          </div>
        )}

        <button type="button" className="news-banner-close" onClick={dismiss} aria-label="Hide announcements">
          &times;
        </button>
      </div>
    </div>
  );
}
