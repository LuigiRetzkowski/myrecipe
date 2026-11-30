// Shopping list categories ordered to match a typical German supermarket walk:
// fresh perimeter first → dry center → drinks last. Names are German since that's
// the user's primary language, but the keyword sets cover both DE and EN ingredient
// terms so the classifier works for AI-imported English/translated recipes too.

export type ShoppingCategory =
  | 'produce'
  | 'bakery'
  | 'meat'
  | 'dairy'
  | 'frozen'
  | 'pasta_grains'
  | 'canned'
  | 'sauces_oils'
  | 'snacks'
  | 'drinks'
  | 'pantry_staples'
  | 'other'

// Display order — entrance to checkout, then pantry-staples last because
// they're "you probably already have these" items the user can quickly verify.
export const CATEGORY_ORDER: ShoppingCategory[] = [
  'produce',
  'bakery',
  'meat',
  'dairy',
  'frozen',
  'pasta_grains',
  'canned',
  'sauces_oils',
  'snacks',
  'drinks',
  'pantry_staples',
  'other',
]

export const CATEGORY_LABELS: Record<ShoppingCategory, { de: string; en: string }> = {
  produce:        { de: 'Obst & Gemüse',                en: 'Produce' },
  bakery:         { de: 'Brot & Backwaren',             en: 'Bakery' },
  meat:           { de: 'Fleisch, Wurst & Fisch',       en: 'Meat, Deli & Fish' },
  dairy:          { de: 'Milch, Käse & Eier',           en: 'Dairy & Eggs' },
  frozen:         { de: 'Tiefkühl',                     en: 'Frozen' },
  pasta_grains:   { de: 'Nudeln, Reis & Hülsenfrüchte', en: 'Pasta, Rice & Legumes' },
  canned:         { de: 'Konserven',                    en: 'Canned & Jarred' },
  sauces_oils:    { de: 'Saucen, Öle & Süßes',          en: 'Sauces, Oils & Sweeteners' },
  snacks:         { de: 'Süßes & Snacks',               en: 'Sweets & Snacks' },
  drinks:         { de: 'Getränke',                     en: 'Drinks' },
  pantry_staples: { de: 'Oft bereits zuhause',          en: 'Pantry staples' },
  other:          { de: 'Sonstiges',                    en: 'Other' },
}

// Keyword sets: lowercase substrings. Ordered by specificity within each
// category so longer phrases match before shorter ones (handled in matcher).
// "Frozen" wins over the underlying food when "tiefkühl"/"frozen" appears.
const KEYWORDS: Record<ShoppingCategory, string[]> = {
  frozen: [
    'tiefkühl', 'tiefgekühlt', 'tk-', 'tk ', 'frozen',
  ],
  produce: [
    // Fruits
    'apfel', 'äpfel', 'birne', 'banane', 'orange', 'zitrone', 'limette', 'mandarine',
    'erdbeere', 'himbeere', 'blaubeere', 'heidelbeere', 'brombeere', 'beeren',
    'trauben', 'pfirsich', 'pflaume', 'aprikose', 'kirsche', 'kiwi', 'ananas',
    'mango', 'melone', 'wassermelone', 'granatapfel', 'feige', 'datteln',
    'apple', 'pear', 'banana', 'lemon', 'lime', 'strawberr', 'raspberr', 'blueberr',
    'grape', 'peach', 'plum', 'apricot', 'cherry', 'pineapple', 'watermelon', 'fig',
    // Vegetables & herbs
    'tomate', 'gurke', 'zwiebel', 'knoblauch', 'schalotte', 'lauch', 'porree',
    'paprika', 'chili', 'aubergine', 'zucchini', 'kürbis', 'kartoffel', 'süßkartoffel',
    'karotte', 'möhre', 'sellerie', 'fenchel', 'rote bete', 'rettich', 'radieschen',
    'rucola', 'spinat', 'salat', 'kopfsalat', 'feldsalat', 'eisbergsalat',
    'kohl', 'weißkohl', 'rotkohl', 'grünkohl', 'wirsing', 'rosenkohl', 'blumenkohl',
    'brokkoli', 'spargel', 'champignon', 'pilz', 'pilze', 'avocado', 'ingwer',
    'petersilie', 'schnittlauch', 'basilikum', 'koriander', 'minze', 'dill',
    'kräuter', 'frische kräuter', 'limetten', 'zitronen', 'mais',
    'tomato', 'cucumber', 'onion', 'garlic', 'shallot', 'leek', 'pepper', 'eggplant',
    'aubergine', 'zucchini', 'pumpkin', 'squash', 'potato', 'carrot', 'celery',
    'lettuce', 'spinach', 'cabbage', 'cauliflower', 'broccoli', 'asparagus',
    'mushroom', 'avocado', 'ginger', 'parsley', 'chive', 'basil', 'cilantro',
    'mint', 'corn',
  ],
  bakery: [
    'brot', 'brötchen', 'baguette', 'toast', 'toastbrot', 'ciabatta', 'pita',
    'fladenbrot', 'tortilla', 'wrap', 'wraps', 'bagel', 'croissant', 'brezel',
    'piadina', 'naan',
    'bread', 'bun', 'roll', 'flatbread',
  ],
  meat: [
    'hähnchen', 'huhn', 'hühner', 'pute', 'truthahn', 'rind', 'rinder', 'schwein',
    'schweine', 'lamm', 'kalb', 'wild', 'hack', 'hackfleisch', 'gulasch', 'steak',
    'kotelett', 'schnitzel', 'filet', 'speck', 'bacon', 'schinken', 'salami',
    'wurst', 'würstchen', 'bratwurst', 'mettwurst', 'leberwurst', 'mortadella',
    'aufschnitt', 'metzgerei',
    'fisch', 'lachs', 'thunfisch', 'kabeljau', 'forelle', 'hering', 'makrele',
    'garnele', 'shrimp', 'krabben', 'tintenfisch', 'meeresfrüchte',
    'chicken', 'turkey', 'beef', 'pork', 'lamb', 'veal', 'mince', 'ground beef',
    'ham', 'sausage', 'salmon', 'tuna', 'cod', 'trout', 'shrimp', 'seafood',
  ],
  dairy: [
    'milch', 'kuhmilch', 'hafermilch', 'mandelmilch', 'sojamilch',
    'joghurt', 'jogurt', 'quark', 'sahne', 'schlagsahne', 'crème fraîche',
    'creme fraiche', 'schmand', 'frischkäse', 'hüttenkäse', 'käse', 'gouda',
    'edamer', 'parmesan', 'mozzarella', 'feta', 'ricotta', 'mascarpone',
    'butter', 'margarine', 'ei', 'eier',
    'milk', 'yogurt', 'yoghurt', 'cream', 'sour cream', 'cheese', 'cottage cheese',
    'egg', 'eggs',
  ],
  pasta_grains: [
    'nudel', 'nudeln', 'pasta', 'spaghetti', 'penne', 'fusilli', 'tagliatelle',
    'lasagne', 'lasagneplatten', 'tortellini', 'gnocchi', 'reis', 'basmati',
    'jasmin', 'risotto', 'couscous', 'quinoa', 'bulgur', 'haferflocken', 'müsli',
    'mehl', 'grieß', 'polenta', 'linsen', 'kichererbsen', 'bohnen', 'kidneybohnen',
    'weiße bohnen', 'schwarze bohnen', 'erbsen', 'cornflakes',
    'rice', 'oats', 'flour', 'lentil', 'chickpea', 'beans', 'pasta',
  ],
  canned: [
    'dose', 'dosen', 'konserve', 'konserven', 'eingelegt', 'glas',
    'tomatensauce', 'passierte tomaten', 'gehackte tomaten', 'stückige tomaten',
    'tomatenmark', 'tomatenpassata', 'passata',
    'mais dose', 'zuckermais', 'maiskolben dose', 'erbsen dose',
    'oliven', 'kapern', 'gurken eingelegt', 'gewürzgurken',
    'thunfisch dose', 'sardinen', 'antipasti',
    'canned', 'jarred', 'pickle', 'pickles', 'olives', 'capers', 'tomato sauce',
    'tomato paste', 'tomato puree', 'crushed tomato',
  ],
  sauces_oils: [
    'olivenöl', 'rapsöl', 'sonnenblumenöl', 'sesamöl', 'kokosöl', 'öl',
    'essig', 'balsamico', 'apfelessig', 'weißweinessig',
    'sojasauce', 'sojasoße', 'fischsauce', 'austernsauce', 'worcester',
    'ketchup', 'mayo', 'mayonnaise', 'senf', 'meerrettich', 'pesto',
    'curry paste', 'currypaste', 'tahin', 'tahini', 'hummus', 'sriracha',
    // Sweet liquids / sweeteners that you do typically buy
    'sugar', 'zucker', 'honig', 'honey', 'sirup', 'ahornsirup', 'agavendicksaft',
    'oil', 'olive oil', 'vinegar', 'soy sauce', 'fish sauce', 'mustard',
    'mayonnaise', 'pesto',
  ],
  snacks: [
    'schokolade', 'schokoriegel', 'pralinen', 'gummibärchen', 'bonbon',
    'kekse', 'plätzchen', 'waffel', 'waffeln', 'eis', 'eiscreme', 'pudding',
    'chips', 'cracker', 'salzstangen', 'erdnüsse', 'cashew', 'mandeln',
    'walnüsse', 'haselnüsse', 'nüsse', 'rosinen', 'studentenfutter',
    'chocolate', 'candy', 'cookie', 'cookies', 'biscuit', 'crackers',
    'chips', 'nuts', 'almonds', 'walnuts', 'peanuts', 'raisins', 'ice cream',
  ],
  drinks: [
    // Plain "wasser"/"water" routes to pantry_staples; only branded/specific
    // beverages count as drink-aisle purchases.
    'mineralwasser', 'sprudel', 'cola', 'limo', 'limonade', 'fanta',
    'sprite', 'eistee', 'saft', 'orangensaft', 'apfelsaft', 'multivitamin',
    'kaffee', 'espresso', 'tee', 'kakao',
    'bier', 'wein', 'rotwein', 'weißwein', 'sekt', 'prosecco', 'champagner',
    'cocktail', 'spirituosen', 'wodka', 'rum', 'whisky', 'gin',
    'soda', 'juice', 'coffee', 'tea', 'cocoa', 'beer', 'wine',
  ],
  // Things you typically already have at home — salt, pepper, dried spices,
  // baking essentials, plain water. Surfaced at the very bottom of the list
  // as a "verify before shopping" nudge instead of being silently dropped.
  pantry_staples: [
    // Salt + pepper variants
    'salz', 'meersalz', 'kochsalz', 'salt', 'sea salt', 'kosher salt',
    'pfeffer', 'schwarzer pfeffer', 'weißer pfeffer', 'black pepper', 'white pepper',
    // Dried spices / herbs (DE)
    'gewürz', 'gewürze', 'gewürzmischung', 'kräuter', 'paprikapulver', 'paprika edelsüß',
    'kreuzkümmel', 'currypulver', 'curry', 'kurkuma', 'zimt', 'muskat', 'muskatnuss',
    'cayennepfeffer', 'ingwerpulver', 'knoblauchpulver', 'zwiebelpulver',
    'kardamom', 'nelken', 'nelke', 'piment', 'anis', 'sternanis',
    'fenchelsamen', 'senfsamen', 'safran', 'vanille', 'vanillin', 'vanillezucker',
    'majoran', 'salbei', 'estragon', 'bockshornklee', 'kümmel', 'selleriesamen',
    'lorbeer', 'lorbeerblatt', 'lorbeerblätter', 'chiliflocken', 'chilipulver',
    'thymian', 'rosmarin', 'oregano getrocknet',
    // Dried spices / herbs (EN)
    'cumin', 'turmeric', 'cinnamon', 'nutmeg', 'cardamom', 'allspice', 'saffron',
    'vanilla', 'thyme dried', 'rosemary dried', 'oregano dried', 'bay leaf', 'bay leaves',
    'cayenne', 'cloves', 'star anise', 'fennel seed', 'fennel seeds',
    'mustard seed', 'mustard seeds', 'celery seed', 'celery seeds',
    'red pepper flakes', 'chili flakes', 'chili powder', 'dried herbs', 'mixed herbs',
    'italian seasoning', 'seasoning', 'spice', 'spices', 'herb', 'herbs',
    // Plain water
    'wasser', 'water',
    // Baking essentials usually in the pantry
    'backpulver', 'natron', 'hefe', 'trockenhefe', 'baking powder', 'baking soda', 'yeast',
  ],
  other: [],
}

// Singular form heuristics for grouping. We strip very common German plural
// endings so "Tomaten" + "Tomate" cluster together.
const PLURAL_STRIPS = [
  /(en|er|n|s|e)$/,
]

export function normalizeFoodName(name: string): string {
  let s = name.toLowerCase().trim()
  // Strip quantity prefix if any leaked in
  s = s.replace(/^[\d\s\/\.,½¼¾⅓⅔⅛]+(?:\s*(?:g|kg|ml|l|oz|tbsp|tsp|el|tl|stück|stueck|pcs)\.?)?\s+/i, '')
  // Strip leading articles
  s = s.replace(/^(der|die|das|ein|eine|einen|einem|einer|the|a|an)\s+/i, '')
  // Drop bracketed remarks
  s = s.replace(/\s*\([^)]*\)\s*/g, ' ').trim()
  // Collapse whitespace
  s = s.replace(/\s+/g, ' ').trim()
  return s
}

// Reduce a multi-word ingredient to a clustering key. We keep the LAST word
// (the head noun in German compound naming, e.g. "stückige Tomaten" → "tomaten")
// and apply a plural strip. Returns lowercase.
export function clusterKey(name: string): string {
  const norm = normalizeFoodName(name)
  if (!norm) return ''
  const tokens = norm.split(/\s+/)
  let head = tokens[tokens.length - 1]
  for (const re of PLURAL_STRIPS) {
    const stripped = head.replace(re, '')
    if (stripped.length >= 3) { head = stripped; break }
  }
  return head
}

export function categorize(name: string): ShoppingCategory {
  const lower = name.toLowerCase()
  // Check `frozen` first since it's a modifier on top of any other category.
  for (const cat of CATEGORY_ORDER) {
    const words = KEYWORDS[cat]
    if (!words.length) continue
    for (const w of words) {
      if (lower.includes(w)) return cat
    }
  }
  return 'other'
}
