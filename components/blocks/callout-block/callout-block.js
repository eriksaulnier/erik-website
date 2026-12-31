import Image from 'next/image';
import Link from 'next/link';
import styles from './callout-block.module.scss';

export default function CalloutBlock({
  data: { eyebrow, title, body, link, link_label, image },
}) {
  return (
    <section className={styles.calloutBlock}>
      <div className={styles.card}>
        {image?.src && (
          <div className={styles.media}>
            <Image
              {...image}
              sizes="(min-width: 50em) 520px, 100vw"
              style={{ width: '100%', height: 'auto' }}
            />
          </div>
        )}
        <div className={styles.text}>
          {eyebrow && <div className={styles.eyebrow}>{eyebrow}</div>}
          <h2 className={styles.title}>
            <Link href={link} className={styles.link}>
              {title}
            </Link>
          </h2>
          {body && <p className={styles.body}>{body}</p>}
          <span className={styles.cta}>
            {link_label || 'Read more'}
            <span className={styles.arrow} aria-hidden="true">
              →
            </span>
          </span>
        </div>
      </div>
    </section>
  );
}
