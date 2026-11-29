/// <reference path="../pb_data/types.d.ts" />
// Covers are stored as WebP. Some services cannot show WebP link previews, so the back office also saves a small JPEG.
migrate(
  (app) => {
    const posts = app.findCollectionByNameOrId('posts');
    posts.fields.add(new FileField({ name: 'og_image', maxSelect: 1, maxSize: 2097152, mimeTypes: ['image/jpeg'] }));
    app.save(posts);
  },
  (app) => {
    const posts = app.findCollectionByNameOrId('posts');
    posts.fields.removeByName('og_image');
    app.save(posts);
  },
);
