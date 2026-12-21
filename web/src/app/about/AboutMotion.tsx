'use client';

import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

const NO_REDUCE = '(prefers-reduced-motion: no-preference)';

/** 標題拆成一個詞一個詞進場。拆開的字對讀屏隱藏，完整句子放在 aria-label；revert 還原成原本的文字。
 *  這裡直接改 React 畫出來的 DOM，所以標了 data-split 的標題只能是不會變的純文字（不能有連結、變數或其他標籤） */
function splitWords(el: HTMLElement) {
  const text = (el.textContent ?? '').trim();
  const raw = 'Segmenter' in Intl
    ? Array.from(new Intl.Segmenter('zh-Hant', { granularity: 'word' }).segment(text), (s) => s.segment)
    : Array.from(text);
  const parts: string[] = [];
  for (const part of raw) {
    // 標點和空白黏在前一個詞後面，免得換行後一行的開頭是逗號
    if (parts.length && /^[\p{P}\s]+$/u.test(part)) parts[parts.length - 1] += part;
    else parts.push(part);
  }
  el.setAttribute('aria-label', text);
  el.textContent = '';
  const inners = parts.map((part) => {
    const word = document.createElement('span');
    word.className = 'ab-w';
    word.setAttribute('aria-hidden', 'true');
    const inner = document.createElement('span');
    inner.className = 'ab-wi';
    inner.textContent = part;
    word.append(inner);
    el.append(word);
    return inner;
  });
  return {
    inners,
    revert() {
      el.textContent = text;
      el.removeAttribute('aria-label');
    },
  };
}

/** 把動畫掛到介紹頁上：GSAP 進場與捲動動畫、Lenis 平滑捲動、首屏貼紙跟著滑鼠飄。不畫任何東西 */
export function AboutMotion() {
  // 同步的外部系統：GSAP／ScrollTrigger、Lenis，以及它們直接操作的 DOM（都在 React 管不到的地方）。
  // 只在掛載時建立一次，卸載時 mm.revert() 會停掉所有動畫、ScrollTrigger、Lenis 並還原 DOM。
  useEffect(() => {
    const root = document.getElementById('ab-root');
    if (!root) return;
    const $$ = <T extends HTMLElement = HTMLElement>(selector: string, scope: ParentNode = root) => Array.from(scope.querySelectorAll<T>(selector));

    gsap.registerPlugin(ScrollTrigger);

    // 手機選單：點連結或按 Esc 就收起來
    const menu = root.querySelector<HTMLDetailsElement>('.ab-nav-menu');
    const onMenuClick = (event: MouseEvent) => {
      if (menu && (event.target as HTMLElement).closest('a')) menu.open = false;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !menu?.open) return;
      menu.open = false;
      menu.querySelector('summary')?.focus();
    };
    menu?.addEventListener('click', onMenuClick);
    document.addEventListener('keydown', onKeyDown);

    const mm = gsap.matchMedia();

    // 橫向翻畫面：寬螢幕才把整段釘住，其他情況是一般的左右捲動。
    // 釘住會把下面的段落往下推，所以要排在最前面建立，並用 refreshPriority 讓它先算位置，
    // 下面段落的進場時機才會把這段多出來的捲動距離算進去。
    mm.add(`${NO_REDUCE} and (min-width: 900px) and (min-height: 700px)`, () => {
      const section = root.querySelector<HTMLElement>('[data-day]');
      const viewport = section?.querySelector<HTMLElement>('[data-day-viewport]');
      const track = section?.querySelector<HTMLElement>('[data-day-track]');
      if (!section || !viewport || !track) return;
      const distance = () => Math.max(0, track.scrollWidth - document.documentElement.clientWidth);

      section.classList.add('ab-is-pinned');
      viewport.removeAttribute('tabindex');
      gsap.to(track, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: { trigger: section, start: 'top top', end: () => `+=${distance()}`, pin: true, scrub: 0.6, invalidateOnRefresh: true, refreshPriority: 1 },
      });

      return () => {
        section.classList.remove('ab-is-pinned');
        viewport.setAttribute('tabindex', '0');
        gsap.set(track, { clearProps: 'all' });
      };
    });

    // 有動畫的版本：使用者沒有要求減少動態時才跑
    mm.add(NO_REDUCE, () => {
      root.setAttribute('data-motion', 'on');

      // 平滑捲動只用 Lenis 一套，交給 GSAP 的計時器驅動，ScrollTrigger 跟著它更新
      const lenis = new Lenis({ anchors: true, autoRaf: false });
      lenis.on('scroll', ScrollTrigger.update);
      const tick = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);

      const splits = new Map($$('[data-split]').map((el) => [el, splitWords(el)]));
      const hero = root.querySelector<HTMLElement>('.ab-hero');
      const outsideHero = (el: HTMLElement) => !hero?.contains(el);

      // 首屏：標題一個詞一個詞升上來，手機落下，貼紙一張一張貼上去
      const heroTitle = hero?.querySelector<HTMLElement>('[data-split]');
      if (hero && heroTitle) {
        gsap.timeline({ defaults: { ease: 'power3.out' } })
          .set(heroTitle, { autoAlpha: 1 })
          .from(splits.get(heroTitle)!.inners, { yPercent: 115, duration: 0.7, stagger: 0.07 })
          .from(hero.querySelector('[data-phone]'), { autoAlpha: 0, yPercent: 14, rotation: '-=9', duration: 0.8, ease: 'back.out(1.4)' }, 0.15)
          .from($$('[data-slap]', hero), { autoAlpha: 0, scale: 1.7, rotation: '+=16', duration: 0.42, stagger: 0.11, ease: 'back.out(2.2)' }, 0.6);
      }

      // 其他段落的標題
      for (const [el, split] of splits) {
        if (el === heroTitle) continue;
        gsap.set(el, { autoAlpha: 1 });
        gsap.from(split.inners, {
          yPercent: 115, duration: 0.65, stagger: 0.05, ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 86%', once: true },
        });
      }

      // 說明文字和卡片：淡入往上
      ScrollTrigger.batch($$('[data-reveal]').filter(outsideHero), {
        start: 'top 88%',
        once: true,
        onEnter: (batch) => gsap.fromTo(batch, { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.08, ease: 'power3.out', overwrite: true }),
      });

      // 戰隊隊員：像貼紙一樣貼上去
      ScrollTrigger.batch($$('[data-slap]').filter(outsideHero), {
        start: 'top 88%',
        once: true,
        onEnter: (batch) => gsap.fromTo(batch, { autoAlpha: 0, scale: 1.6, rotation: -14 }, { autoAlpha: 1, scale: 1, rotation: 0, duration: 0.42, stagger: 0.09, ease: 'back.out(2.2)', overwrite: true }),
      });

      // 標語帶：兩行往相反方向，跟著捲動走（不是一直自己跑）
      for (const line of $$('[data-band]')) {
        const left = Number(line.dataset.band) < 0;
        gsap.fromTo(line, { xPercent: left ? 0 : -14 }, {
          xPercent: left ? -14 : 0,
          ease: 'none',
          scrollTrigger: { trigger: line.parentElement, start: 'top bottom', end: 'bottom top', scrub: 0.4 },
        });
      }

      // 亂花錢蟲：跟著捲動從左邊爬到右邊
      const bug = root.querySelector<HTMLElement>('[data-bug]');
      const lane = bug?.parentElement;
      if (bug && lane) {
        gsap.to(bug, {
          x: () => Math.max(0, lane.clientWidth - bug.offsetWidth),
          ease: 'none',
          scrollTrigger: { trigger: lane, start: 'top 92%', end: 'bottom 35%', scrub: 0.5, invalidateOnRefresh: true },
        });
      }

      // 字體和圖片載完後版面高度會變，重新量一次
      let cancelled = false;
      const refresh = () => {
        if (!cancelled) ScrollTrigger.refresh();
      };
      document.fonts?.ready.then(refresh);
      window.addEventListener('load', refresh);

      return () => {
        cancelled = true;
        window.removeEventListener('load', refresh);
        gsap.ticker.remove(tick);
        gsap.ticker.lagSmoothing(500, 33); // 還原成 GSAP 的預設值，免得影響之後其他頁面
        lenis.destroy();
        for (const split of splits.values()) split.revert();
        gsap.set($$('[data-reveal], [data-slap], [data-split], [data-band], [data-bug], [data-phone]'), { clearProps: 'all' });
        root.removeAttribute('data-motion');
      };
    });

    // 首屏貼紙跟著滑鼠輕輕飄：只給有滑鼠的裝置，是加分效果
    mm.add(`${NO_REDUCE} and (hover: hover) and (pointer: fine)`, () => {
      const hero = root.querySelector<HTMLElement>('.ab-hero');
      if (!hero) return;
      const layers = $$('[data-depth]', hero).map((el) => ({
        depth: Number(el.dataset.depth),
        x: gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3.out' }),
        y: gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3.out' }),
      }));
      const move = (nx: number, ny: number) => {
        for (const layer of layers) {
          layer.x(nx * layer.depth);
          layer.y(ny * layer.depth);
        }
      };
      const onMove = (event: PointerEvent) => {
        const rect = hero.getBoundingClientRect();
        move((event.clientX - rect.left) / rect.width - 0.5, (event.clientY - rect.top) / rect.height - 0.5);
      };
      const reset = () => move(0, 0);
      const onVisibility = () => {
        if (document.hidden) reset();
      };

      hero.addEventListener('pointermove', onMove);
      hero.addEventListener('pointerleave', reset);
      window.addEventListener('blur', reset);
      document.addEventListener('visibilitychange', onVisibility);

      return () => {
        hero.removeEventListener('pointermove', onMove);
        hero.removeEventListener('pointerleave', reset);
        window.removeEventListener('blur', reset);
        document.removeEventListener('visibilitychange', onVisibility);
      };
    });

    return () => {
      mm.revert();
      menu?.removeEventListener('click', onMenuClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return null;
}
