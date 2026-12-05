import { readFileSync } from 'node:fs';
import { atomic, firestore, get, put } from '../../server/firestore.js';

const categories = JSON.parse(readFileSync(new URL('./categories.json', import.meta.url)));
await atomic(async context => {
  for (const category of categories) {
    const existing = await get('categories', category.id, context);
    if (existing && existing.slug !== category.slug) throw new Error('Existing category identifier conflicts with the category seed.');
    if (!existing) {
      await put('categories', category.id, category, context);
      await put('categoryKeys', category.slug, { id: category.id }, context);
    }
  }
  const counter = await get('counters', 'categories', context);
  await put('counters', 'categories', { value: Math.max(counter?.value || 0, ...categories.map(category => category.id)) }, context);
});
console.log('Category initialization complete.');
await firestore().terminate();
