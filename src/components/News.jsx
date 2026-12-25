import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Reveal from './Reveal.jsx';
import SectionHeading from './SectionHeading.jsx';
import Linkify from './ui/Linkify.jsx';
import { formatDate } from '../lib/format.js';
import { news as copy } from '../data/content.js';

const VISIBLE = 6;

/** True when the clamped preview hides part of the text. Re-checked on resize. */
function useOverflow(ref, deps) {
  const [overflowing, setOverflowing] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const check = () => setOverflowing(el.scrollHeight - el.clientHeight > 2);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return overflowing;
}

function NewsCard({ post, delay, featured, focused, onRead }) {
  const bodyRef = useRef(null);
  const overflowing = useOverflow(bodyRef, [post.body]);

  return (
    <Reveal
      as="article"
      id={`news-${post.id}`}
      className={`news-card ${featured ? 'is-featured' : ''} ${focused ? 'is-focused' : ''}`}
      delay={delay}
    >
      <div className="news-card-meta">
        {featured && <span className="news-card-badge">Latest</span>}
        <time dateTime={post.created_at}>{formatDate(post.created_at)}</time>
      </div>
      <h3 title={post.title}>{post.title}</h3>
      <p ref={bodyRef} className="news-card-body">
        <Linkify text={post.body} />
      </p>
      <button
        type="button"
        className={`link-btn ${overflowing ? '' : 'is-quiet'}`}
        onClick={() => onRead(post)}
        aria-haspopup="dialog"
      >
        {overflowing ? 'Read more' : 'Open'}
      </button>
    </Reveal>
  );
}

/** Full post in a modal, so cards in the grid all keep the same size. */
function NewsReader({ post, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (post && !dlg.open) dlg.showModal();
    if (!post && dlg.open) dlg.close();
  }, [post]);

  return (
    <dialog
      ref={ref}
      className="news-reader"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="news-reader-title"
    >
      {post && (
        <div className="news-reader-inner">
          <div className="news-card-meta">
            <time dateTime={post.created_at}>{formatDate(post.created_at)}</time>
          </div>
          <h3 id="news-reader-title">{post.title}</h3>
          <p className="news-reader-body">
            <Linkify text={post.body} />
          </p>
          <button type="button" className="news-reader-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
      )}
    </dialog>
  );
}

/** Sits right under the hero; hidden entirely until there is something to announce. */
export default function News({ posts, loading, focus }) {
  const focusId = focus?.id;
  const [showAll, setShowAll] = useState(false);
  const [reading, setReading] = useState(null);
  const focusIndex = posts?.findIndex((p) => p.id === focusId) ?? -1;
  const shown = showAll || focusIndex >= VISIBLE ? posts : posts?.slice(0, VISIBLE);

  // A headline clicked in the top banner: scroll to its card and open it.
  useEffect(() => {
    if (!focus) return;
    const post = posts?.find((p) => p.id === focus.id);
    document.getElementById(`news-${focus.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (post) setReading(post);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  if (!loading && !posts?.length) return null;

  return (
    <section id="news" className="section section-news">
      <div className="container">
        <Reveal>
          <SectionHeading eyebrow={copy.eyebrow} title={copy.title} />
        </Reveal>

        <div className="news-grid" aria-busy={loading}>
          {loading
            ? [0, 1, 2].map((i) => (
                <div className="news-card is-skeleton" key={i} aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
              ))
            : shown.map((post, i) => (
                <NewsCard
                  key={post.id}
                  post={post}
                  featured={i === 0}
                  focused={focusId === post.id}
                  delay={Math.min(i, 3) * 120}
                  onRead={setReading}
                />
              ))}
        </div>

        {!loading && posts.length > VISIBLE && shown.length < posts.length && (
          <div className="news-more">
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setShowAll(true)}>
              Show all {posts.length} announcements
            </button>
          </div>
        )}
      </div>

      <NewsReader post={reading} onClose={() => setReading(null)} />
    </section>
  );
}
