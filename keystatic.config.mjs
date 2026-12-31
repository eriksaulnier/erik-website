import { collection, config, fields, singleton } from '@keystatic/core';
import { block } from '@keystatic/core/content-components';

const imageSource = (area) =>
  fields.image({
    label: 'Image',
    directory: `public/images/${area}`,
    publicPath: `/images/${area}/`,
  });

const image = (label, area) =>
  fields.object(
    {
      src: imageSource(area),
      alt: fields.text({ label: 'Alt text' }),
    },
    { label },
  );

const percent = (label) =>
  fields.number({
    label,
    step: 0.01,
    validation: { isRequired: true, min: 0, max: 100 },
  });

const technologies = fields.array(
  fields.object({
    label: fields.text({ label: 'Label', validation: { isRequired: true } }),
    icon: fields.text({
      label: 'Icon',
      description: 'react-icons name, for example SiReact',
    }),
  }),
  { label: 'Technologies', itemLabel: (props) => props.fields.label.value },
);

export default config({
  storage: { kind: 'local' },
  singletons: {
    home: singleton({
      label: 'Home',
      path: 'content/home',
      format: { data: 'yaml' },
      schema: {
        title: fields.text({ label: 'Title' }),
        heading: fields.text({ label: 'Heading' }),
        subheading: fields.text({
          label: 'Subheading',
          description: '|| marks where the typed words go',
        }),
        typed_words: fields.array(fields.text({ label: 'Word' }), {
          label: 'Typed words',
          itemLabel: (props) => props.value,
        }),
        shuffle_words: fields.checkbox({ label: 'Shuffle words' }),
      },
    }),
    global: singleton({
      label: 'Global',
      path: 'content/global',
      format: { data: 'json' },
      schema: {
        title: fields.text({ label: 'Site title' }),
        description: fields.text({ label: 'Description', multiline: true }),
        thumbnail: image('Social thumbnail', 'site'),
        header: fields.object(
          {
            navigation: fields.array(
              fields.object({
                title: fields.text({ label: 'Title' }),
                path: fields.text({ label: 'Path' }),
              }),
              {
                label: 'Navigation',
                itemLabel: (props) => props.fields.title.value,
              },
            ),
            social: fields.array(
              fields.object({
                title: fields.text({ label: 'Title' }),
                icon: fields.text({ label: 'Icon' }),
                link: fields.url({ label: 'Link' }),
              }),
              {
                label: 'Social links',
                itemLabel: (props) => props.fields.title.value,
              },
            ),
          },
          { label: 'Header' },
        ),
        footer: fields.object(
          {
            email: fields.text({
              label: 'Email',
              validation: {
                isRequired: true,
                pattern: {
                  regex: /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/,
                  message: 'Must be an ASCII email address',
                },
              },
            }),
            copyright: fields.object(
              {
                year: fields.text({ label: 'Year' }),
                text: fields.text({ label: 'Text' }),
              },
              { label: 'Copyright' },
            ),
          },
          { label: 'Footer' },
        ),
      },
    }),
  },
  collections: {
    pages: collection({
      label: 'Pages',
      slugField: 'title',
      path: 'content/pages/**',
      format: { data: 'yaml' },
      schema: {
        title: fields.slug({ name: { label: 'Title' } }),
        heading: fields.text({ label: 'Heading' }),
        seo_description: fields.text({
          label: 'SEO description',
          multiline: true,
        }),
        draft: fields.checkbox({ label: 'Draft' }),
        blocks: fields.blocks(
          {
            content: {
              label: 'Content',
              itemLabel: (props) => props.fields.title.value || 'Content',
              schema: fields.object({
                title: fields.text({ label: 'Title' }),
                body: fields.markdoc.inline({
                  label: 'Body',
                  options: { image: false },
                  components: {
                    image: block({
                      label: 'Image',
                      schema: {
                        src: imageSource('pages'),
                        alt: fields.text({
                          label: 'Alt text',
                          validation: { isRequired: true },
                        }),
                      },
                    }),
                  },
                }),
                aside_image: image('Aside image', 'pages'),
              }),
            },
            technology: {
              label: 'Technology',
              itemLabel: (props) => props.fields.title.value || 'Technology',
              schema: fields.object({
                title: fields.text({ label: 'Title' }),
                categories: fields.array(
                  fields.object({
                    label: fields.text({ label: 'Label' }),
                    technologies,
                  }),
                  {
                    label: 'Categories',
                    itemLabel: (props) => props.fields.label.value,
                  },
                ),
              }),
            },
            experience: {
              label: 'Experience',
              itemLabel: (props) => props.fields.title.value || 'Experience',
              schema: fields.object({
                title: fields.text({ label: 'Title' }),
                companies: fields.array(
                  fields.object({
                    name: fields.text({
                      label: 'Name',
                      validation: { isRequired: true },
                    }),
                    url: fields.url({ label: 'URL' }),
                    roles: fields.array(
                      fields.object({
                        title: fields.text({
                          label: 'Title',
                          validation: { isRequired: true },
                        }),
                        start: fields.integer({
                          label: 'Start year',
                          validation: { isRequired: true },
                        }),
                        end: fields.integer({
                          label: 'End year',
                          description: 'Leave empty for a current role',
                        }),
                        note: fields.text({
                          label: 'Note',
                          description: 'Optional, for example while at RPI',
                        }),
                      }),
                      {
                        label: 'Roles',
                        itemLabel: (props) => props.fields.title.value,
                        validation: { length: { min: 1 } },
                      },
                    ),
                  }),
                  {
                    label: 'Companies',
                    itemLabel: (props) => props.fields.name.value,
                  },
                ),
              }),
            },
            callout: {
              label: 'Callout',
              itemLabel: (props) => props.fields.title.value || 'Callout',
              schema: fields.object({
                eyebrow: fields.text({ label: 'Eyebrow' }),
                title: fields.text({
                  label: 'Title',
                  validation: { isRequired: true },
                }),
                body: fields.text({ label: 'Body', multiline: true }),
                link: fields.text({
                  label: 'Link',
                  description: 'A path on this site, for example /about/uses',
                  validation: { isRequired: true },
                }),
                link_label: fields.text({ label: 'Link label' }),
                image: image('Image', 'pages'),
              }),
            },
            desk: {
              label: 'Desk',
              itemLabel: (props) => props.fields.title.value || 'Desk',
              schema: fields.object({
                title: fields.text({ label: 'Title' }),
                intro: fields.text({ label: 'Intro' }),
                image: image('Image', 'pages'),
                items: fields.array(
                  fields.object({
                    name: fields.text({
                      label: 'Name',
                      validation: { isRequired: true },
                    }),
                    category: fields.text({ label: 'Category' }),
                    description: fields.text({
                      label: 'Description',
                      multiline: true,
                    }),
                    link: fields.url({ label: 'Link' }),
                    boxes: fields.array(
                      fields.object({
                        x: percent('X'),
                        y: percent('Y'),
                        width: percent('Width'),
                        height: percent('Height'),
                      }),
                      {
                        label: 'Click boxes',
                        description:
                          'Percent of the image, from its top left corner',
                        itemLabel: (props) =>
                          `${props.fields.x.value}, ${props.fields.y.value}`,
                        validation: { length: { min: 1 } },
                      },
                    ),
                    specs: fields.array(
                      fields.object({
                        label: fields.text({ label: 'Label' }),
                        value: fields.text({ label: 'Value' }),
                      }),
                      {
                        label: 'Specs',
                        itemLabel: (props) => props.fields.label.value,
                      },
                    ),
                  }),
                  {
                    label: 'Items',
                    itemLabel: (props) => props.fields.name.value,
                    validation: { length: { min: 1 } },
                  },
                ),
              }),
            },
            software: {
              label: 'Software',
              itemLabel: (props) => props.fields.title.value || 'Software',
              schema: fields.object({
                title: fields.text({ label: 'Title' }),
                categories: fields.array(
                  fields.object({
                    label: fields.text({ label: 'Label' }),
                    items: fields.array(
                      fields.object({
                        name: fields.text({
                          label: 'Name',
                          validation: { isRequired: true },
                        }),
                        note: fields.text({ label: 'Note' }),
                        icon: fields.text({
                          label: 'Icon',
                          description:
                            'react-icons name, for example SiDocker; blank shows initials',
                        }),
                        logo: fields.image({
                          label: 'Logo',
                          description:
                            'One-color SVG with a transparent background. It shows in white on the tile and wins over Icon.',
                          directory: 'public/images/pages',
                          publicPath: '/images/pages/',
                        }),
                        link: fields.url({ label: 'Link' }),
                        platforms: fields.multiselect({
                          label: 'Platforms',
                          options: [
                            { label: 'macOS', value: 'macos' },
                            { label: 'Windows', value: 'windows' },
                          ],
                          defaultValue: ['macos', 'windows'],
                        }),
                      }),
                      {
                        label: 'Items',
                        itemLabel: (props) => props.fields.name.value,
                      },
                    ),
                  }),
                  {
                    label: 'Categories',
                    itemLabel: (props) => props.fields.label.value,
                  },
                ),
              }),
            },
          },
          { label: 'Blocks' },
        ),
      },
    }),
    projects: collection({
      label: 'Projects',
      slugField: 'name',
      path: 'content/projects/*',
      format: { data: 'yaml' },
      schema: {
        name: fields.slug({ name: { label: 'Name' } }),
        draft: fields.checkbox({ label: 'Draft' }),
        featured: fields.checkbox({ label: 'Featured' }),
        publish_date: fields.date({
          label: 'Publish date',
          validation: { isRequired: true },
        }),
        description: fields.text({ label: 'Description', multiline: true }),
        technologies,
        links: fields.array(
          fields.object({
            title: fields.text({ label: 'Title' }),
            href: fields.url({ label: 'URL' }),
            icon: fields.text({ label: 'Icon' }),
          }),
          { label: 'Links', itemLabel: (props) => props.fields.title.value },
        ),
        thumbnail: image('Thumbnail', 'projects'),
      },
    }),
  },
});
