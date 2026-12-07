import { useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function useLenisScroll({ active, wrapperRef, contentRef, onScrollProgress }) {
  const lenisRef = useRef(null);
  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const content = contentRef.current;
    if (!active || !wrapper || !content) return undefined;

    const lenis = new Lenis({
      wrapper,
      content,
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.5,
    });

    lenisRef.current = lenis;

    ScrollTrigger.scrollerProxy(wrapper, {
      scrollTop(value) {
        if (arguments.length) {
          lenis.scrollTo(value, { immediate: true });
        }
        return lenis.scroll ?? wrapper.scrollTop;
      },
      getBoundingClientRect() {
        return wrapper.getBoundingClientRect();
      },
      pinType: 'transform',
    });

    const handleScroll = (instance) => {
      ScrollTrigger.update();
      const scrollY = instance?.scroll ?? wrapper.scrollTop;
      setShowBackToTop(scrollY > 300);
      const maxScroll = Math.max(1, wrapper.scrollHeight - wrapper.clientHeight);
      if (onScrollProgress) {
        onScrollProgress(Math.min(1, Math.max(0, scrollY / maxScroll)));
      }
    };

    lenis.on('scroll', handleScroll);

    const tickerFn = (time) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tickerFn);
    gsap.ticker.lagSmoothing(0);

    // Refresh ScrollTrigger after mount layout stabilizes
    const refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 80);

    return () => {
      clearTimeout(refreshTimer);
      gsap.ticker.remove(tickerFn);
      lenis.off('scroll', handleScroll);
      lenis.destroy();
      lenisRef.current = null;
      ScrollTrigger.getAll().forEach((st) => {
        if (st.scroller === wrapper) st.kill();
      });
    };
  }, [active, wrapperRef, contentRef, onScrollProgress]);

  const scrollToTop = useCallback(() => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { duration: 1.0 });
    } else if (wrapperRef.current) {
      wrapperRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [wrapperRef]);

  return { showBackToTop, scrollToTop };
}
