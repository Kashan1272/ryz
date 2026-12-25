import { useEffect, useRef, useState } from 'react';

/**
 * Visible while the element is on screen. It resets once the element has left the screen
 * completely, so the entrance animation plays again every time you scroll back to it
 * (up or down) — without the flicker you'd get from resetting at the edge.
 */
export default function useReveal(threshold = 0.15) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        // Tall sections (e.g. the form on a small phone) may never reach `threshold`,
        // so filling a quarter of the screen also counts as "in view".
        const enough =
          entry.intersectionRatio >= threshold || entry.intersectionRect.height >= window.innerHeight * 0.25;
        if (entry.isIntersecting && enough) setVisible(true);
        else if (!entry.isIntersecting) setVisible(false);
      },
      { threshold: [0, 0.02, 0.05, 0.1, threshold], rootMargin: '0px 0px -6% 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold]);

  return [ref, visible];
}
