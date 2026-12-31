import dynamic from 'next/dynamic';

// One component per icon name. A new dynamic() on each render remounts the icon
// and blanks it until the import resolves.
const icons = new Map();

function loadIcon(name) {
  if (!icons.has(name)) {
    const family = name.slice(0, 2).toLowerCase();
    const Missing = ({ fallback }) => fallback ?? null;
    icons.set(
      name,
      dynamic(
        () =>
          import(`react-icons/${family}/index.js`)
            .then((mod) => {
              if (!mod[name]) {
                console.error('Failed to load icon:', name);
                return Missing;
              }
              const Found = mod[name];
              return ({ fallback, ...props }) => <Found {...props} />;
            })
            .catch((error) => {
              console.error('Failed to load icon family for:', name, error);
              return Missing;
            }),
        // The server keeps loaded icons between page renders, so rendering them there
        // would not match the client's first render.
        { ssr: false },
      ),
    );
  }
  return icons.get(name);
}

export default function DynamicIcon({ name, fallback = null, ...props }) {
  const Icon = loadIcon(name);
  return <Icon fallback={fallback} {...props} />;
}
