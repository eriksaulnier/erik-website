import { AnimatePresence, motion } from 'framer-motion';
import Image from 'next/image';
import { useEffect, useId, useRef, useState } from 'react';
import { useAllowsMotion, useMediaQuery } from '@/lib/motion-preference';
import { boxesToImageRects, orderHotspots, outlinePath } from '@/lib/uses.mjs';
import styles from './desk-block.module.scss';

const percent = (value) => `${value}%`;

// The inverse of the rules that hide .chips in desk-block.module.scss, so the two stay in step.
const CHIPS_SHOWN =
  'not all and (min-width: 35em) and (hover: hover) and (pointer: fine), (any-pointer: coarse)';

export default function DeskBlock({ data: { title, intro, image, items } }) {
  const [selected, setSelected] = useState(null);
  const [hovered, setHovered] = useState(null);
  const allowsMotion = useAllowsMotion();
  // While the chips show, the hotspots would repeat every control, so only the chips stay reachable.
  const chipsShown = useMediaQuery(CHIPS_SHOWN);
  const sectionRef = useRef(null);
  // The dim fades out after a reset, so the mask keeps the last item's hole until it is gone.
  const lastLit = useRef(null);
  if (selected !== null) lastLit.current = selected;
  const lit = items[selected ?? lastLit.current];
  const current = selected === null ? null : items[selected];
  const maskId = `spotlight${useId().replace(/:/g, '')}`;
  // The image's own units keep the cut-out corners round at any width.
  const width = image?.width ?? 100;
  const height = image?.height ?? 100;
  const radius = width * 0.007;
  const ring = (item) =>
    outlinePath(boxesToImageRects(item.boxes, width, height), {
      pad: width * 0.0025,
      radius: radius * 1.3,
    });
  const toggle = (index) =>
    setSelected((value) => (value === index ? null : index));

  useEffect(() => {
    if (selected === null) return;
    const reset = (event) => {
      if (!sectionRef.current?.contains(event.target)) setSelected(null);
    };
    // The card's link unmounts on reset, so focus moves to the item's control instead of the page top.
    const onEscape = (event) => {
      if (event.key !== 'Escape') return;
      const section = sectionRef.current;
      if (section?.contains(document.activeElement)) {
        const control = chipsShown ? 'data-chip' : 'data-hotspot';
        section.querySelector(`[${control}="${selected}"]`)?.focus();
      }
      setSelected(null);
    };
    document.addEventListener('pointerdown', reset);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('pointerdown', reset);
      document.removeEventListener('keydown', onEscape);
    };
  }, [selected, chipsShown]);

  return (
    <section ref={sectionRef} className={styles.deskBlock}>
      {/* Without a visible title the outline would jump from the page h1 to the card's h3. */}
      {title ? <h2>{title}</h2> : <h2 className="sr-only">Desk</h2>}
      {intro && <p className={styles.intro}>{intro}</p>}

      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Escape is the keyboard reset. */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a click on the art outside every hotspot resets the selection. */}
      <div
        className={styles.stage}
        onClick={(event) => {
          if (!event.target.closest('button')) setSelected(null);
        }}
      >
        {image?.src && (
          <Image
            {...image}
            sizes="(min-width: 75em) 1136px, 100vw"
            style={{ width: '100%', height: 'auto' }}
          />
        )}
        <svg
          className={styles.spotlight}
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {lit && (
            <>
              {/* One hole for the item's merged boxes, so every part stays lit as one shape. */}
              <mask id={maskId}>
                <rect width={width} height={height} fill="white" />
                <path
                  d={outlinePath(boxesToImageRects(lit.boxes, width, height), {
                    radius,
                  })}
                  fill="black"
                />
              </mask>
              <motion.rect
                width={width}
                height={height}
                fill="black"
                mask={`url(#${maskId})`}
                initial={{ fillOpacity: 0 }}
                animate={{ fillOpacity: current ? 0.55 : 0 }}
                transition={{ duration: allowsMotion ? 0.25 : 0 }}
              />
            </>
          )}
          {hovered !== null && hovered !== selected && (
            <path className={styles.ring} d={ring(items[hovered])} />
          )}
          {current && (
            <path
              className={[styles.ring, styles.selectedRing].join(' ')}
              d={ring(current)}
            />
          )}
        </svg>
        {orderHotspots(items).map(
          ({ item, index, boxIndex, box, first, layer }) => {
            const isSelected = index === selected;
            const reachable = first && !chipsShown;
            return (
              <button
                key={`${index}-${boxIndex}`}
                data-hotspot={first ? index : undefined}
                type="button"
                className={styles.hotspot}
                style={{
                  left: percent(box.x),
                  top: percent(box.y),
                  width: percent(box.width),
                  height: percent(box.height),
                  zIndex: layer,
                }}
                aria-label={item.name}
                aria-pressed={isSelected}
                // Extra boxes repeat the first, so screen readers and Tab skip them.
                tabIndex={reachable ? undefined : -1}
                aria-hidden={reachable ? undefined : true}
                onClick={() => toggle(index)}
                onPointerEnter={(event) => {
                  if (event.pointerType === 'mouse') setHovered(index);
                }}
                onPointerLeave={() =>
                  setHovered((value) => (value === index ? null : value))
                }
              >
                {first && !isSelected && (
                  <span className={styles.dot} aria-hidden="true" />
                )}
              </button>
            );
          },
        )}
      </div>

      <div className={styles.card} aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={selected ?? 'none'}
            className={styles.cardInner}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: allowsMotion ? 0.15 : 0 }}
          >
            {current ? (
              <ItemDetails item={current} />
            ) : (
              <p className={styles.hint}>
                Pick anything on the desk to see what it is.
              </p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className={styles.chips}>
        {items.map((item, index) => (
          <button
            key={item.name}
            type="button"
            data-chip={index}
            className={styles.chip}
            aria-pressed={index === selected}
            onClick={() => toggle(index)}
          >
            {item.name}
          </button>
        ))}
      </div>
    </section>
  );
}

function ItemDetails({ item }) {
  return (
    <>
      <div className={styles.summary}>
        {item.category && (
          <div className={styles.category}>{item.category}</div>
        )}
        <h3 className={styles.name}>{item.name}</h3>
        {item.description && (
          <p className={styles.description}>{item.description}</p>
        )}
        {item.link && (
          <a
            className={styles.link}
            href={item.link}
            target="_blank"
            rel="noopener noreferrer"
          >
            Product page <span aria-hidden="true">→</span>
          </a>
        )}
      </div>
      {item.specs?.length > 0 && (
        <dl className={styles.specs}>
          {item.specs.map(({ label, value }) => (
            <div key={label} className={styles.spec}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}
