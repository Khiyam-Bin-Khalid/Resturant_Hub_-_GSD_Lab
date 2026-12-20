import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { money } from '../lib/format';

/**
 * The dynamic menu as guests see it: restaurant name, background image, categories, prices.
 * It fills whatever box it is in. The largest text size that fits is measured, in as few columns
 * as needed. A menu too long for readable text is split into pages that change by themselves.
 * Narrow portrait screens (phones) scroll instead.
 *
 * Colors are fixed (not theme tokens): the board is always light text on a dark picture.
 */
const PAGE_MS = 12_000;

function Item({ item }) {
  const off = !item.available;
  return (
    <li className="flex break-inside-avoid items-center gap-[0.75em] pb-[0.75em]">
      {item.imageUrl && (
        // Sized in em: the space is reserved before the photo arrives, so the text fit stays right.
        <img src={item.imageUrl} alt="" className={`size-[3em] shrink-0 rounded-[0.2em] bg-white/10 object-cover ${off ? 'opacity-45 grayscale' : ''}`} />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-[0.5em]">
          <span className={`min-w-0 font-display font-medium uppercase leading-[1.2] tracking-[0.02em] [overflow-wrap:anywhere] ${off ? 'text-white/45' : 'text-white'}`}>
            {item.name}
          </span>
          <span className="min-w-[1em] flex-1 -translate-y-[0.2em] border-b border-dotted border-white/40" />
          {off ? (
            <span className="shrink-0 rounded-[0.25em] bg-white/15 px-[0.5em] py-[0.1em] font-display text-[0.7em] uppercase tracking-[0.06em] text-white/80">
              Sold out
            </span>
          ) : (
            <span key={item.price} className="animate-fade-in shrink-0 whitespace-nowrap font-display font-semibold tabular-nums text-[#ffc05c]">
              {money(item.price)}
            </span>
          )}
        </div>
        {item.description && (
          <p className={`mt-[0.15em] max-w-[92%] text-[0.62em] leading-[1.4] [overflow-wrap:anywhere] ${off ? 'text-white/35' : 'text-white/75'}`}>{item.description}</p>
        )}
      </div>
    </li>
  );
}

export default function MenuBoard({ name, board }) {
  const box = useRef(null);
  const list = useRef(null);
  const [size, setSize] = useState(null);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(0);

  useLayoutEffect(() => {
    const measure = () => setSize({ w: box.current.clientWidth, h: box.current.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box.current);
    let alive = true;
    document.fonts?.ready.then(() => alive && measure()); // text widths change once web fonts arrive
    return () => {
      alive = false;
      observer.disconnect();
    };
  }, []);

  const phone = !!size && size.w < 640 && size.h > size.w;

  useLayoutEffect(() => {
    const el = list.current;
    if (!size?.w || !size?.h) return;
    const set = (font, columns) => {
      el.style.fontSize = `${font}px`;
      el.style.columnCount = columns;
      el.style.maxWidth = `${columns * 27}em`;
    };
    if (phone) {
      set(18, 1);
      setPages(1);
      return;
    }
    const fits = () => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1;
    const short = Math.min(size.w, size.h);
    const min = Math.max(14, Math.round(short / 50));
    const max = Math.max(min, Math.round(short / 24));
    const maxColumns = size.w > size.h * 1.2 ? 3 : size.w >= 640 ? 2 : 1;

    let best = null;
    for (let columns = 1; columns <= maxColumns; columns++) {
      let lo = best ? best.font + 1 : min; // more columns only when they allow larger text
      let hi = max;
      while (lo <= hi) {
        const font = (lo + hi) >> 1;
        set(font, columns);
        if (fits()) {
          best = { font, columns };
          lo = font + 1;
        } else hi = font - 1;
      }
      if (best?.font === max) break;
    }
    if (best) {
      set(best.font, best.columns);
      setPages(1);
      return;
    }
    set(min, maxColumns);
    el.style.maxWidth = 'none';
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    setPages(Math.max(1, Math.ceil((el.scrollWidth + gap - 2) / (el.clientWidth + gap))));
  }, [size, phone, board, name]);

  useEffect(() => {
    if (pages < 2) return undefined;
    const t = setInterval(() => setPage((p) => p + 1), PAGE_MS);
    return () => clearInterval(t);
  }, [pages]);
  const current = page % pages;

  return (
    <div ref={box} className="relative h-full w-full overflow-hidden bg-[#0a0a0a] text-white">
      {board.backgroundUrl ? (
        <>
          <img key={board.backgroundUrl} src={board.backgroundUrl} alt="" className="animate-fade-in absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-black" style={{ opacity: (board.overlay ?? 60) / 100 }} />
        </>
      ) : (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'repeating-linear-gradient(118deg, transparent 0 140px, rgb(255 255 255 / 0.02) 140px 146px, transparent 146px 260px), linear-gradient(118deg, transparent 60%, rgb(251 132 32 / 0.07) 60% 76%, transparent 76%)',
          }}
        />
      )}

      <div
        className={`relative flex flex-col ${phone ? 'h-full overflow-y-auto px-5 py-8' : 'h-full px-[4%] pb-[3.5%] pt-[2.5%]'}`}
        style={{ fontSize: size ? `${Math.min(size.w, size.h) / (phone ? 22 : 40)}px` : undefined }}
      >
        <header className="shrink-0 text-center">
          <p className="font-script text-[1.5em] leading-none text-[#ff9a45]">Menu</p>
          <h1 className="mt-[0.1em] line-clamp-2 pb-[0.05em] font-display text-[2.5em] font-semibold uppercase leading-[1.1] tracking-[0.01em] text-white">{name}</h1>
          <div className="mx-auto mb-[0.9em] mt-[0.5em] h-[0.08em] w-[8em] rounded-full bg-[#f99d15]" />
        </header>

        <div className={`min-h-0 w-full ${phone ? '' : 'flex-1 overflow-hidden'}`}>
          <div
            ref={list}
            className={`mx-auto w-full [column-gap:2.5em] ${phone ? '' : 'h-full transition-transform duration-700 ease-in-out motion-reduce:transition-none'}`}
            style={current ? { transform: `translateX(calc(${-current} * (100% + 2.5em)))` } : undefined}
          >
            {board.categories.map((c) => (
              <section key={c.id} className="pb-[0.8em]">
                <h2 className="mb-[0.6em] break-inside-avoid break-after-avoid font-display text-[1.2em] font-medium uppercase leading-[1.2] tracking-[0.03em] text-[#ffb13b] [overflow-wrap:anywhere]">{c.name}</h2>
                <ul>
                  {c.items.map((i) => (
                    <Item key={i.id} item={i} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>

        {pages > 1 && (
          <div className="mt-[0.8em] flex shrink-0 justify-center gap-[0.5em]" aria-label={`Page ${current + 1} of ${pages}`}>
            {Array.from({ length: pages }, (_, i) => (
              <span key={i} className={`h-[0.3em] rounded-full transition-all duration-500 ${i === current ? 'w-[1.6em] bg-[#f99d15]' : 'w-[0.6em] bg-white/30'}`} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** The board at TV size (1920 × 1080), scaled down to the width available. */
export function BoardPreview({ name, board }) {
  const box = useRef(null);
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const measure = () => setScale(box.current.clientWidth / 1920);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={box} className="relative aspect-video w-full overflow-hidden rounded-lg bg-[#0a0a0a] ring ring-line">
      <div className="absolute left-0 top-0 h-[1080px] w-[1920px] origin-top-left" style={{ transform: `scale(${scale})` }}>
        {board.categories.length ? (
          <MenuBoard name={name} board={board} />
        ) : (
          <div className="grid h-full place-items-center text-[44px] text-white/60">Add menu items to see them here</div>
        )}
      </div>
    </div>
  );
}

/** Builds the public board from the manager's own data, the same way the server does for displays. */
export function toBoard(menu, display, backgroundUrl) {
  return {
    backgroundUrl,
    overlay: display.overlay,
    categories: menu.categories
      .map((c) => ({
        ...c,
        items: menu.items
          .filter((i) => i.categoryId === c.id && (display.soldOut === 'label' || i.available))
          .map((i) => (display.showDescriptions ? i : { ...i, description: '' })),
      }))
      .filter((c) => c.items.length),
  };
}
