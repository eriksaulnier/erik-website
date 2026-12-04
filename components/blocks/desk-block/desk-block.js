import { AnimatePresence, motion } from 'framer-motion';
import Image from 'next/image';
import { useState } from 'react';
import { useAllowsMotion } from '@/lib/motion-preference';
import { sortBoxesByArea } from '@/lib/uses.mjs';
import styles from './desk-block.module.scss';

const percent = (value) => `${value}%`;

export default function DeskBlock({ data: { title, intro, image, items } }) {
  const [selected, setSelected] = useState(0);
  const allowsMotion = useAllowsMotion();
  const current = items[selected];

  return (
    <section className={styles.deskBlock}>
      {title && <h2>{title}</h2>}
      {intro && <p className={styles.intro}>{intro}</p>}

      <div className={styles.stage}>
        {image?.src && (
          <Image
            {...image}
            sizes="(min-width: 75em) 1136px, 100vw"
            style={{ width: '100%', height: 'auto' }}
          />
        )}
        {sortBoxesByArea(items).map(({ item, index, box, first }) => {
          const isSelected = index === selected;
          return (
            <button
              key={`${index}-${box.x}-${box.y}`}
              type="button"
              className={[
                styles.hotspot,
                isSelected && styles.selected,
                isSelected && first && styles.spotlight,
              ]
                .filter(Boolean)
                .join(' ')}
              style={{
                left: percent(box.x),
                top: percent(box.y),
                width: percent(box.width),
                height: percent(box.height),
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
                  Product page →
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
