import { CATEGORIES, Category } from '../models/Transaction';

// Deterministic, zero-cost fallback classifier.
// Used when the Gemini API is unavailable (rate-limited, invalid key, network).
// Returns the first category whose keyword list has a match in the description.

interface Rule {
  category: Exclude<Category, 'Income'>;
  keywords: string[];
}

const RULES: Rule[] = [
  {
    category: 'Food',
    keywords: [
      'food', 'meal', 'meals', 'lunch', 'dinner', 'breakfast', 'snack', 'snacks',
      'restaurant', 'cafe', 'coffee', 'tea', 'burger', 'pizza', 'biryani', 'khichuri',
      'mess', 'tiffin', 'grocer', 'grocery', 'groceries', 'vegetable', 'vegetables',
      'fruit', 'fruits', 'fish', 'meat', 'chicken', 'beef', 'rice', 'bread', 'milk',
      'sugar', 'oil', 'spice',
    ],
  },
  {
    category: 'Transport',
    keywords: [
      'uber', 'lyft', 'pathao', 'cng', 'rickshaw', 'taxi', 'cab', 'car', 'bus',
      'train', 'metro', 'flight', 'air', 'airline', 'ticket', 'fare', 'petrol',
      'gas', 'fuel', 'parking', 'toll',
    ],
  },
  {
    category: 'Bills',
    keywords: [
      'bill', 'bills', 'rent', 'utility', 'utilities', 'electricity', 'electric',
      'water', 'gas bill', 'internet', 'wifi', 'broadband', 'mobile', 'phone',
      'recharge', 'topup', 'top-up', 'subscription', 'netflix', 'spotify',
      'insurance', 'tax', 'taxes',
    ],
  },
  {
    category: 'Shopping',
    keywords: [
      'shopping', 'shop', 'store', 'mall', 'amazon', 'daraz', 'flipkart', 'ebay',
      'clothes', 'clothing', 'shirt', 'pant', 'shoe', 'shoes', 'dress', 't-shirt',
      'gadget', 'phone case', 'bag', 'watch', 'jewelry', 'cosmetics', 'makeup',
    ],
  },
  {
    category: 'Entertainment',
    keywords: [
      'movie', 'movies', 'cinema', 'theater', 'theatre', 'concert', 'show',
      'game', 'games', 'playstation', 'xbox', 'steam', 'party', 'outing',
      'club', 'bar', 'pub', 'drinks', 'beer',
    ],
  },
  {
    category: 'Health',
    keywords: [
      'health', 'doctor', 'dr.', 'hospital', 'clinic', 'pharmacy', 'medicine',
      'medicines', 'drug', 'drugs', 'prescription', 'checkup', 'check-up', 'test',
      'lab', 'dentist', 'dental', 'eye', 'optical', 'glasses', 'gym', 'fitness',
      'yoga', 'therapy',
    ],
  },
  {
    category: 'Education',
    keywords: [
      'education', 'school', 'college', 'university', 'tuition', 'course', 'courses',
      'class', 'classes', 'book', 'books', 'stationery', 'pen', 'notebook',
      'udemy', 'coursera', 'edx', 'skill', 'training', 'workshop', 'seminar',
      'exam', 'fee', 'fees',
    ],
  },
];

export interface LocalClassification {
  category: Category;
  tags: string[];
  confidence: number;
  fromAi: false;
}

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'or', 'the', 'to', 'for', 'of', 'on', 'in', 'at', 'by',
  'with', 'from', 'i', 'we', 'my', 'our', 'you', 'your', 'paid', 'pay', 'got',
  'received', 'spend', 'spent', 'bought', 'purchase', 'transaction',
]);

const tokenize = (s: string): string[] =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

export const classifyLocally = (description: string): LocalClassification => {
  const tokens = tokenize(description);
  if (tokens.length === 0) {
    return { category: 'Others', tags: [], confidence: 0, fromAi: false };
  }

  const tokenSet = new Set(tokens);
  let bestCategory: Exclude<Category, 'Income'> = 'Others';
  let bestMatches: string[] = [];
  let bestScore = 0;

  for (const rule of RULES) {
    const matched = rule.keywords.filter((kw) => {
      const kwTokens = kw.toLowerCase().split(/\s+/);
      if (kwTokens.length === 1) return tokenSet.has(kwTokens[0]);
      // Multi-word keyword: require all tokens present in description
      return kwTokens.every((t) => tokenSet.has(t));
    });
    if (matched.length === 0) continue;
    const score = matched.length;
    if (score > bestScore) {
      bestScore = score;
      bestCategory = rule.category;
      bestMatches = matched;
    }
  }

  // Tags: pick the top 2-3 matched keywords that aren't already the category name
  const tags = bestMatches
    .filter((m) => m.toLowerCase() !== bestCategory.toLowerCase())
    .slice(0, 3);

  return {
    category: bestScore > 0 ? bestCategory : 'Others',
    tags,
    confidence: bestScore > 0 ? Math.min(0.6, 0.3 + bestScore * 0.15) : 0,
    fromAi: false,
  };
};

// Re-export so callers can see what's available
export { CATEGORIES };
