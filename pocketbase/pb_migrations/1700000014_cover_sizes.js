/// <reference path="../pb_data/types.d.ts" />
// Smaller copies of each cover (640 / 1200 / 1600 wide), made by the back office at upload and used by cards.
migrate(
  (app) => {
    for (const name of ['posts', 'projects']) {
      const collection = app.findCollectionByNameOrId(name);
      collection.fields.add(new FileField({ name: 'cover_sizes', maxSelect: 6, maxSize: 10485760, mimeTypes: ['image/webp'] }));
      app.save(collection);
    }
  },
  (app) => {
    for (const name of ['posts', 'projects']) {
      const collection = app.findCollectionByNameOrId(name);
      collection.fields.removeByName('cover_sizes');
      app.save(collection);
    }
  },
);
