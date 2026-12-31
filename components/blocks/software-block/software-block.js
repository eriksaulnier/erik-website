import { useState } from 'react';
import Icon from '@/components/icon';
import { filterSoftware } from '@/lib/uses.mjs';
import styles from './software-block.module.scss';

const PLATFORMS = [
  { value: 'both', label: 'Both' },
  { value: 'macos', label: 'macOS' },
  { value: 'windows', label: 'Windows' },
];

// Each color holds at least 4.5:1 against the white monogram.
const TILE_COLORS = [
  '#1971c2',
  '#0b7f92',
  '#298539',
  '#c94c0a',
  '#ae3ec9',
  '#c2255c',
  '#4263eb',
  '#6c757d',
];

const initials = (name) => name.replace(/[^A-Za-z]/g, '').slice(0, 2);

// The tile repeats the name's link for pointer users, so Tab and screen readers skip it.
function Tile({ link, color, icon, logo, name }) {
  let content = initials(name);
  if (logo) {
    const mask = `url(${JSON.stringify(logo)})`;
    content = (
      <span
        className={styles.logo}
        style={{ maskImage: mask, WebkitMaskImage: mask }}
      />
    );
  } else if (icon) {
    content = <Icon name={icon} fallback={initials(name)} />;
  }
  const style = { backgroundColor: color };
  if (!link) {
    return (
      <span className={styles.tile} style={style} aria-hidden="true">
        {content}
      </span>
    );
  }
  return (
    <span className={styles.tileSlot} aria-hidden="true">
      <a
        className={styles.tile}
        style={style}
        href={link}
        target="_blank"
        rel="noopener noreferrer"
        tabIndex={-1}
      >
        {content}
      </a>
    </span>
  );
}

export default function SoftwareBlock({ data: { title, categories } }) {
  const [platform, setPlatform] = useState('both');
  // Empty until the first filter change, so the page load announces nothing.
  const [status, setStatus] = useState('');
  const pick = (value) => {
    setPlatform(value);
    const count = filterSoftware(categories, value).flatMap(
      (category) => category.items,
    ).length;
    // The label keeps every switch a new message, even when two filters show the same count.
    const { label } = PLATFORMS.find((option) => option.value === value);
    setStatus(`${label}: ${count} ${count === 1 ? 'item' : 'items'}`);
  };
  // Colors follow each item's place in the full list, so a filter does not recolor the tiles.
  const colors = new Map(
    categories
      .flatMap((category) => category.items)
      .map((item, i) => [item, TILE_COLORS[i % TILE_COLORS.length]]),
  );

  return (
    <section className={styles.softwareBlock}>
      <div className={styles.header}>
        {title && <h2>{title}</h2>}
        <fieldset className={styles.filter}>
          <legend className={styles.srOnly}>Filter by platform</legend>
          {PLATFORMS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              className={styles.pill}
              aria-pressed={platform === value}
              onClick={() => pick(value)}
            >
              {label}
            </button>
          ))}
        </fieldset>
        <p className={styles.srOnly} role="status">
          {status}
        </p>
      </div>

      <div className={styles.grid}>
        {filterSoftware(categories, platform).map((category) => (
          <div key={category.label} className={styles.category}>
            <h3>{category.label}</h3>
            <ul>
              {category.items.map((item) => (
                <li key={item.name} className={styles.item}>
                  <Tile
                    link={item.link}
                    color={colors.get(item)}
                    icon={item.icon}
                    logo={item.logo}
                    name={item.name}
                  />
                  <div className={styles.text}>
                    <div className={styles.nameRow}>
                      {item.link ? (
                        <a
                          className={styles.name}
                          href={item.link}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {item.name}
                        </a>
                      ) : (
                        <span className={styles.name}>{item.name}</span>
                      )}
                      {item.platforms?.includes('macos') && (
                        <span className={styles.badge}>macOS</span>
                      )}
                      {item.platforms?.includes('windows') && (
                        <span className={styles.badge}>Windows</span>
                      )}
                    </div>
                    {item.note && <p className={styles.note}>{item.note}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
