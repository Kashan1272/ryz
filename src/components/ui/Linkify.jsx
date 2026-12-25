import { Fragment } from 'react';

// Matches http(s) links, bare www. links and email addresses inside plain text.
const PATTERN = /(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)/gi;
// Punctuation that usually ends a sentence rather than belonging to the link.
const TRAILING = /[.,;:!?)\]}'"]+$/;

/** Only ever produce http(s) or mailto hrefs, so a post can never inject javascript: links. */
function toHref(raw) {
  if (raw.includes('@') && !/^https?:|^www\./i.test(raw)) {
    return /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(raw) ? `mailto:${raw}` : null;
  }
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

/** Renders plain text with any links / emails turned into safe, clickable anchors. */
export default function Linkify({ text }) {
  if (!text) return null;
  const out = [];
  let last = 0;

  for (const match of text.matchAll(PATTERN)) {
    let raw = match[0];
    const trail = raw.match(TRAILING)?.[0] || '';
    if (trail) raw = raw.slice(0, -trail.length);
    const href = toHref(raw);
    if (!href) continue;

    if (match.index > last) out.push(text.slice(last, match.index));
    const external = !href.startsWith('mailto:');
    out.push(
      <a
        key={match.index}
        href={href}
        className="text-link"
        {...(external ? { target: '_blank', rel: 'noopener noreferrer nofollow' } : {})}
        onClick={(e) => e.stopPropagation()}
      >
        {raw}
      </a>
    );
    last = match.index + raw.length;
  }
  if (last < text.length) out.push(text.slice(last));

  return out.map((part, i) => (typeof part === 'string' ? <Fragment key={`t${i}`}>{part}</Fragment> : part));
}
