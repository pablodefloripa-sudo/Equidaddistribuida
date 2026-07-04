import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AgentEliteCarousel } from '@/components/landing/AgentEliteCarousel';
import { LanguageFloater, type LandingLang } from '@/components/landing/LanguageFloater';
import { IntroSequence } from '@/components/landing/IntroSequence';

const agentsBg = '/slides/base.jpg';

function detectLang(): LandingLang {
  const nav = navigator.language?.slice(0, 2).toLowerCase();
  const supported: LandingLang[] = ['en', 'es', 'it', 'pt', 'fr', 'de', 'pl', 'nl'];
  return supported.includes(nav as LandingLang) ? (nav as LandingLang) : 'en';
}

const Landing = () => {
  const [lang, setLang] = useState<LandingLang>(detectLang);
  const [introDone, setIntroDone] = useState(false);

  const carouselAudioRef = useRef<HTMLAudioElement | null>(null);

  // Single soundtrack: the slide/carousel loop. No intro video, no intro audio.
  useEffect(() => {
    const carousel = carouselAudioRef.current;
    if (!carousel) return;

    const fadeTo = (el: HTMLAudioElement, target: number, ms = 600) => {
      const start = el.volume;
      const t0 = performance.now();
      const step = (t: number) => {
        const k = Math.min(1, (t - t0) / ms);
        el.volume = Math.max(0, Math.min(1, start + (target - start) * k));
        if (k < 1) requestAnimationFrame(step);
        else if (target === 0) el.pause();
      };
      requestAnimationFrame(step);
    };

    const start = () => {
      carousel.volume = 0;
      carousel.play().then(() => fadeTo(carousel, 0.5, 600)).catch(() => {});
    };

    start();

    const onInteract = () => start();
    window.addEventListener('pointerdown', onInteract, { once: true });
    window.addEventListener('keydown', onInteract, { once: true });

    const onSlide = () => {
      if (carousel.paused) {
        carousel.volume = 0;
        carousel.play().then(() => fadeTo(carousel, 0.5, 400)).catch(() => {});
        return;
      }
      fadeTo(carousel, 0.18, 180);
      window.setTimeout(() => fadeTo(carousel, 0.5, 420), 200);
    };
    window.addEventListener('carousel-slide-change', onSlide as EventListener);

    return () => {
      window.removeEventListener('pointerdown', onInteract);
      window.removeEventListener('keydown', onInteract);
      window.removeEventListener('carousel-slide-change', onSlide as EventListener);
    };
  }, []);

  return (
    <div className="min-h-screen bg-black relative overflow-hidden">
      <audio ref={carouselAudioRef} src="/audio/carousel-loop.wav" loop preload="auto" />

      {/* Persistent base background, behind everything */}
      <div className="fixed inset-0 z-0">
        <img
          src={agentsBg}
          alt=""
          aria-hidden
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover"
        />
      </div>

      <LanguageFloater lang={lang} onChange={setLang} />

      {/* Slides first */}
      {!introDone && (
        <IntroSequence lang={lang} onComplete={() => setIntroDone(true)} />
      )}

      {/* Carousel fades in once the slides complete */}
      <AnimatePresence>
        {introDone && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.0 }}
            className="relative z-10"
          >
            <AgentEliteCarousel lang={lang} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Landing;
