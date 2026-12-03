import { useEffect, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

export function useAtlasScrollMotion(rootRef: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let lenis: Lenis | null = null;
    let tickerFn: ((time: number) => void) | null = null;

    if (!prefersReduced) {
      lenis = new Lenis({
        duration: 1.15,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
      });

      lenis.on('scroll', ScrollTrigger.update);

      tickerFn = (time: number) => {
        lenis?.raf(time * 1000);
      };
      gsap.ticker.add(tickerFn);
      gsap.ticker.lagSmoothing(0);
    }

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // 1. Hero staggered masked typography + tier pills reveal
        gsap.from('.atlas-hero-line-inner', {
          yPercent: 110,
          opacity: 0,
          duration: 0.85,
          stagger: 0.1,
          ease: 'power4.out',
          clearProps: 'transform',
        });

        gsap.from('.atlas-tier-pill', {
          y: 18,
          opacity: 0,
          duration: 0.6,
          stagger: 0.08,
          delay: 0.25,
          ease: 'power3.out',
          clearProps: 'transform',
        });

        // Magnetic CTA interactions
        const magneticEls = gsap.utils.toArray<HTMLElement>('[data-magnetic]', root);
        const cleanups: (() => void)[] = [];
        magneticEls.forEach((el) => {
          const xTo = gsap.quickTo(el, 'x', { duration: 0.35, ease: 'power3.out' });
          const yTo = gsap.quickTo(el, 'y', { duration: 0.35, ease: 'power3.out' });

          const onMove = (e: MouseEvent) => {
            const rect = el.getBoundingClientRect();
            const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 10;
            const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 10;
            xTo(dx);
            yTo(dy);
          };
          const onLeave = () => {
            xTo(0);
            yTo(0);
          };

          el.addEventListener('mousemove', onMove);
          el.addEventListener('mouseleave', onLeave);
          cleanups.push(() => {
            el.removeEventListener('mousemove', onMove);
            el.removeEventListener('mouseleave', onLeave);
          });
        });

        return () => {
          cleanups.forEach((fn) => fn());
        };
      });

      // Desktop choreography (>= 960px)
      mm.add('(min-width: 960px) and (prefers-reduced-motion: no-preference)', () => {
        // Hero scroll-linked depth & scale
        gsap.to('.atlas-hero-copy', {
          y: -36,
          opacity: 0.45,
          ease: 'none',
          scrollTrigger: {
            trigger: '.atlas-hero-stage',
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });

        gsap.to('.atlas-rack-slot', {
          scale: 0.96,
          y: 20,
          ease: 'none',
          scrollTrigger: {
            trigger: '.atlas-hero-stage',
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });

        // 2. Pinned Storytelling (01 // WHO WE ARE)
        const whoPin = root.querySelector<HTMLElement>('.atlas-who-pin');
        const whoSection = root.querySelector<HTMLElement>('.atlas-who-section');
        if (whoPin && whoSection) {
          ScrollTrigger.create({
            trigger: whoSection,
            start: 'top 110px',
            end: 'bottom 70%',
            pin: whoPin,
            pinSpacing: false,
          });
        }

        // Scrubbed stat counters & Why Atlas clip-path reveal
        gsap.from('.atlas-why-card', {
          clipPath: 'inset(12% 0% 0% 0%)',
          y: 36,
          opacity: 0,
          stagger: 0.14,
          duration: 0.75,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.atlas-why-grid',
            start: 'top 78%',
            end: 'bottom 60%',
            scrub: 0.6,
          },
        });

        // 3. Horizontal Scroll Track for Workspaces + Workflow
        const track = root.querySelector<HTMLElement>('.atlas-horizontal-track');
        const viewport = root.querySelector<HTMLElement>('.atlas-horizontal-viewport');
        if (track && viewport) {
          const getScrollDist = () => Math.max(track.scrollWidth - viewport.clientWidth, 0);

          const skewSetter = gsap.quickSetter('.atlas-h-card', 'skewX', 'deg');
          const clampSkew = gsap.utils.clamp(-1.8, 1.8);

          gsap.to(track, {
            x: () => -getScrollDist(),
            ease: 'none',
            scrollTrigger: {
              trigger: viewport,
              pin: true,
              scrub: 0.85,
              invalidateOnRefresh: true,
              end: () => `+=${getScrollDist() + 200}`,
              onUpdate: (self) => {
                const v = clampSkew(self.getVelocity() / -350);
                skewSetter(v);
              },
              onScrubComplete: () => {
                skewSetter(0);
              },
            },
          });
        }

        // 4. Curtain-reveal Footer
        gsap.from('.atlas-footer-inner', {
          y: 40,
          opacity: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: '.atlas-footer',
            start: 'top 95%',
            end: 'top 55%',
            scrub: true,
          },
        });
      });

      // Mobile graceful fallback (< 960px)
      mm.add('(max-width: 959px) and (prefers-reduced-motion: no-preference)', () => {
        gsap.utils.toArray<HTMLElement>('.atlas-why-card, .atlas-h-card').forEach((card) => {
          gsap.from(card, {
            y: 22,
            opacity: 0,
            duration: 0.55,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: card,
              start: 'top 85%',
              once: true,
            },
          });
        });
      });
    }, root);

    return () => {
      ctx.revert();
      if (tickerFn) gsap.ticker.remove(tickerFn);
      lenis?.destroy();
    };
  }, [rootRef]);
}
