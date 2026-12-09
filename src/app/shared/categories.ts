// Categorías de comida de la pantalla de inicio.
// `types` son tipos de Google Places (API New); `pattern` se prueba contra el
// nombre y el tipo principal del lugar cuando el tipo no alcanza.
export interface FoodCategory {
  id: string;
  label: string;
  emoji: string;
  /** Color de fondo del ícono (tono suave) */
  tint: string;
  types: string[];
  pattern: RegExp;
}

export const FOOD_CATEGORIES: FoodCategory[] = [
  {
    id: 'rapida',
    label: 'Comida rápida',
    emoji: '🍔',
    tint: '#fde3cf',
    types: ['fast_food_restaurant', 'hamburger_restaurant', 'meal_takeaway', 'sandwich_shop'],
    pattern: /burger|hamburgues|fast|pancho|hot ?dog|lomit|sandwich|empanad/i,
  },
  {
    id: 'saludable',
    label: 'Saludable',
    emoji: '🥗',
    tint: '#dcefd9',
    types: ['vegan_restaurant', 'vegetarian_restaurant', 'acai_shop', 'juice_shop'],
    pattern: /salad|ensalad|vegan|vegetari|veggie|green|natural|healthy|salud|bowl/i,
  },
  {
    id: 'sushi',
    label: 'Sushi',
    emoji: '🍣',
    tint: '#fbdada',
    types: ['sushi_restaurant', 'japanese_restaurant'],
    pattern: /sushi|japon|japan|nikkei|ramen/i,
  },
  {
    id: 'pizza',
    label: 'Pizza',
    emoji: '🍕',
    tint: '#fbefd3',
    types: ['pizza_restaurant'],
    pattern: /pizz/i,
  },
  {
    id: 'italiana',
    label: 'Italiana',
    emoji: '🍝',
    tint: '#e3e9f7',
    types: ['italian_restaurant'],
    pattern: /ital|trattoria|pasta|cucina|osteria/i,
  },
  {
    id: 'cafe',
    label: 'Cafés',
    emoji: '☕',
    tint: '#eee2d6',
    types: ['cafe', 'coffee_shop', 'bakery', 'cafeteria'],
    pattern: /caf[eé]|coffee|panader|bakery/i,
  },
];

export function findCategory(id: string | null | undefined): FoodCategory | undefined {
  return FOOD_CATEGORIES.find((c) => c.id === id);
}

export function matchesCategory(place: any, category: FoodCategory): boolean {
  const types: string[] = place.types || [];
  if (types.some((t) => category.types.includes(t))) return true;
  // Dato directo de Google, más confiable que adivinar por el nombre
  if (category.id === 'saludable' && place.servesVegetarianFood === true) return true;
  const text = `${place.displayName?.text || ''} ${place.primaryType || ''}`;
  return category.pattern.test(text);
}
