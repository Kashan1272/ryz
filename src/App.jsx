import { useEffect, useRef, useState } from 'react';
import Starfield from './components/Starfield.jsx';
import NewsBanner from './components/NewsBanner.jsx';
import Header from './components/Header.jsx';
import Hero from './components/Hero.jsx';
import News from './components/News.jsx';
import Marquee from './components/Marquee.jsx';
import Identity from './components/Identity.jsx';
import Pillars from './components/Pillars.jsx';
import Feature27 from './components/Feature27.jsx';
import Vision from './components/Vision.jsx';
import Faq from './components/Faq.jsx';
import Register from './components/Register.jsx';
import Footer from './components/Footer.jsx';
import useAsync from './hooks/useAsync.js';
import { publicApi } from './lib/api.js';
import './App.css';

export default function App() {
  // One request feeds both the top banner and the News section.
  const news = useAsync(() => publicApi.news(), []);
  const posts = news.error ? [] : news.data || [];
  const [focus, setFocus] = useState(null);

  // Links like /#join (or the /register short link) land on that section once the page,
  // including the news above it, has rendered, so nothing pushes the section down afterwards.
  const landed = useRef(false);
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id || news.loading || landed.current) return undefined;
    landed.current = true;
    let userMoved = false;
    const stop = () => (userMoved = true);
    const go = () => !userMoved && document.getElementById(id)?.scrollIntoView({ behavior: 'instant' });
    window.addEventListener('wheel', stop, { passive: true, once: true });
    window.addEventListener('touchstart', stop, { passive: true, once: true });
    // Jump once fonts are in, then correct once more after late layout shifts (unless the visitor scrolled).
    const timers = [setTimeout(go, 50)];
    (document.fonts?.ready || Promise.resolve()).then(() => {
      go();
      timers.push(setTimeout(go, 700));
    });
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchstart', stop);
    };
  }, [news.loading]);

  return (
    <div id="top" className="app">
      <Starfield />
      <NewsBanner posts={posts} onOpen={(id) => setFocus({ id, at: Date.now() })} />
      <Header hasNews={posts.length > 0} />
      <main>
        <Hero />
        <News posts={posts} loading={news.loading} focus={focus} />
        <Marquee />
        <Identity />
        <Pillars />
        <Feature27 />
        <Vision />
        <Faq />
        <Register />
      </main>
      <Footer hasNews={posts.length > 0} />
    </div>
  );
}
