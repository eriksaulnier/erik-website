import dynamic from 'next/dynamic';

export default function DynamicIcon({ name, fallback = null, ...props }) {
  const family = name.slice(0, 2).toLowerCase();
  const Icon = dynamic(() =>
    import(`react-icons/${family}/index.js`)
      .then((mod) => {
        if (!mod[name]) {
          console.error('Failed to load icon:', name);
          return () => fallback;
        }
        return mod[name];
      })
      .catch((error) => {
        console.error('Failed to load icon family for:', name, error);
        return () => fallback;
      }),
  );

  return <Icon {...props} />;
}
