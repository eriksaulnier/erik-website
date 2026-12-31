import { AnimatePresence, motion } from 'framer-motion';
import Image from 'next/image';
import { useId, useState } from 'react';
import { useAllowsMotion } from '@/lib/motion-preference';
import { boxesToImageRects, orderHotspots } from '@/lib/uses.mjs';
import styles from './desk-block.module.scss';

const percent = (value) => `${value}%`;

export default function DeskBlock({ data: { title, intro, image, items } }) {
  const [selected, setSelected] = useState(0);
  const allowsMotion = useAllowsMotion();
  const current = items[selected];
  const maskId = `spotlight${useId().replace(/:/g, '')}`;
  // The image's own units keep the cut-out corners round at any width.
  const width = image?.width ?? 100;
  const height = image?.height ?? 100;

  return (
    <section className={styles.deskBlock}>
      {/* Without a visible title the outline would jump from the page h1 to the card's h3. */}
      {title ? <h2>{title}</h2> : <h2 className="sr-only">Desk</h2>}
      {intro && <p className={styles.intro}>{intro}</p>}

      <div className={styles.stage}>
        {image?.src && (
          <Image
            {...image}
            sizes="(min-width: 75em) 1136px, 100vw"
            style={{ width: '100%', height: 'auto' }}
          />
        )}
        {/* One mask with a hole per box, so every box of the selected item stays lit. */}
        <svg
          className={styles.spotlight}
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <mask id={maskId}>
            <rect width={width} height={height} fill="white" />
            {boxesToImageRects(current.boxes, width, height).map((rect) => (
              <rect
                key={`${rect.x}-${rect.y}`}
                {...rect}
                rx={width * 0.007}
                fill="black"
              />
            ))}
          </mask>
          <rect
            width={width}
            height={height}
            fill="black"
            fillOpacity="0.55"
            mask={`url(#${maskId})`}
          />
        </svg>
        {orderHotspots(items).map(({ item, index, box, first, layer }) => {
          const isSelected = index === selected;
          return (
            <button
              key={`${index}-${box.x}-${box.y}`}
              type="button"
              className={[styles.hotspot, isSelected && styles.selected]
                .filter(Boolean)
                .join(' ')}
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
              tabIndex={first ? undefined : -1}
              aria-hidden={first ? undefined : true}
              onClick={() => setSelected(index)}
            >
              {first && !isSelected && (
                <span className={styles.dot} aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      <div className={styles.card} aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={selected}
            className={styles.cardInner}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: allowsMotion ? 0.15 : 0 }}
          >
            <div className={styles.summary}>
              {current.category && (
                <div className={styles.category}>{current.category}</div>
              )}
              <h3 className={styles.name}>{current.name}</h3>
              {current.description && (
                <p className={styles.description}>{current.description}</p>
              )}
              {current.link && (
                <a
                  className={styles.link}
                  href={current.link}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Product page <span aria-hidden="true">→</span>
                </a>
              )}
            </div>
            {current.specs?.length > 0 && (
              <dl className={styles.specs}>
                {current.specs.map(({ label, value }) => (
                  <div key={label} className={styles.spec}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className={styles.chips}>
        {items.map((item, index) => (
          <button
            key={item.name}
            type="button"
            className={styles.chip}
            aria-pressed={index === selected}
            onClick={() => setSelected(index)}
          >
            {item.name}
          </button>
        ))}
      </div>
    </section>
  );
}
