import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  Send,
  Sparkles,
  Utensils,
  Wallet,
} from 'lucide-react';

export interface StudentMealRecipe {
  id: string;
  key: string;
  name: string;
  subtitle: string;
  priceUzs: number;
  prepMinutes: number;
  calories: number;
  category: 'budget10k' | 'quick15' | 'brain';
  imageSrc?: string;
  accentGradient: string;
  ingredients: Array<{ id: string; label: string; emoji: string; color: string }>;
  steps: string[];
}

export const STUDENT_MEALS: StudentMealRecipe[] = [
  {
    id: 'meal_osh',
    key: 'osh',
    name: 'Talaba Tushlik Osh',
    subtitle: 'Yotoqxona sharoitida to‘yimli minutka palov',
    priceUzs: 12000,
    prepMinutes: 25,
    calories: 590,
    category: 'brain',
    imageSrc: '/src/assets/images/food_talaba_osh_1797589113156.jpg',
    accentGradient: 'from-amber-400/30 via-orange-300/20 to-yellow-200/30',
    ingredients: [
      { id: 'oil', label: 'Yog‘ & Piyoz', emoji: '🧅', color: '#f59e0b' },
      { id: 'carrot', label: 'Sabzi', emoji: '🥕', color: '#ea580c' },
      { id: 'meat', label: 'Tovuq/Go‘sht', emoji: '🍗', color: '#b45309' },
      { id: 'rice', label: 'Guruch & Zira', emoji: '🍚', color: '#fef3c7' },
    ],
    steps: [
      'Qizigan yog‘da piyoz va sabzini tillarang bo‘lguncha qovuring.',
      'Tovuq yoki go‘sht bo‘laklari va ozgina suv solib 10 daqiqa qaynating.',
      'Yuvilgan guruch va zirani solib past olovda 12 daqiqa damlang.',
    ],
  },
  {
    id: 'meal_makaron',
    key: 'makaron',
    name: 'Tuxumli Makaron & Pishloq',
    subtitle: 'Eng arzon va tez tayyor bo‘ladigan kechki ovqat',
    priceUzs: 8500,
    prepMinutes: 12,
    calories: 470,
    category: 'budget10k',
    imageSrc: '/src/assets/images/food_tuxum_makaron_1797589112689.jpg',
    accentGradient: 'from-yellow-300/30 via-amber-200/25 to-emerald-200/20',
    ingredients: [
      { id: 'pasta', label: 'Makaron', emoji: '🍝', color: '#fbbf24' },
      { id: 'egg', label: '2 ta Tuxum', emoji: '🥚', color: '#fef08a' },
      { id: 'cheese', label: 'Pishloq', emoji: '🧀', color: '#f59e0b' },
      { id: 'herbs', label: 'Ko‘kat & Tuz', emoji: '🌿', color: '#22c55e' },
    ],
    steps: [
      'Makaronni tuzli suvda 8 daqiqa qaynatib suzib oling.',
      'Skovorodkada tuxumni qovurib issiq makaron bilan aralashtiring.',
      'Pishloq va ko‘kat sepib qopqog‘ini 1 daqiqa yopib turing.',
    ],
  },
  {
    id: 'meal_lavash',
    key: 'lavash',
    name: 'Uy Sharoitida Talaba Lavash',
    subtitle: 'Tashqaridan 2 barobar arzon, mazali va toza',
    priceUzs: 14000,
    prepMinutes: 15,
    calories: 520,
    category: 'quick15',
    imageSrc: '/src/assets/images/food_talaba_lavash_1797589115055.jpg',
    accentGradient: 'from-emerald-300/25 via-lime-200/20 to-amber-200/25',
    ingredients: [
      { id: 'chicken', label: 'Tovuq filesi', emoji: '🥩', color: '#d97706' },
      { id: 'tomato', label: 'Pomidor', emoji: '🍅', color: '#ef4444' },
      { id: 'cucumber', label: 'Bodring', emoji: '🥒', color: '#16a34a' },
      { id: 'lavash', label: 'Lavash & Sous', emoji: '🌯', color: '#fde68a' },
    ],
    steps: [
      'Tovuq bo‘laklarini ziravor bilan 7 daqiqa qizartiring.',
      'Lavash xamiriga sous surtib tovuq, pomidor va bodringni tering.',
      'Quruq skovorodkada ikki tomonini 2 daqiqa qizdirib torting.',
    ],
  },
  {
    id: 'meal_ovsiyanka',
    key: 'ovsiyanka',
    name: 'Nonushta Ovsiyanka & Banan',
    subtitle: 'Imtihon oldi miya quvvati uchun 7 daqiqalik nonushta',
    priceUzs: 7000,
    prepMinutes: 7,
    calories: 360,
    category: 'budget10k',
    imageSrc: '/src/assets/images/food_nonushta_ovsiyanka_1797589114139.jpg',
    accentGradient: 'from-sky-300/25 via-amber-200/20 to-orange-200/25',
    ingredients: [
      { id: 'oats', label: 'Suli yormasi', emoji: '🥣', color: '#f3e8d2' },
      { id: 'milk', label: 'Sut / Suv', emoji: '🥛', color: '#f8fafc' },
      { id: 'banana', label: 'Banan', emoji: '🍌', color: '#facc15' },
      { id: 'honey', label: 'Asal', emoji: '🍯', color: '#d97706' },
    ],
    steps: [
      'Sut yoki suvni qaynatib 80g suli yormasini soling.',
      'Past olovda 4-5 daqiqa quyulguncha aralashtiring.',
      'Banan bo‘laklari va bir qoshiq asal bilan bezating.',
    ],
  },
  {
    id: 'meal_grechka',
    key: 'grechka',
    name: 'Grechka & Tovuq Qovurma',
    subtitle: 'Kechgacha to‘q tutadigan oqsilga boy talaba taomi',
    priceUzs: 10000,
    prepMinutes: 15,
    calories: 490,
    category: 'budget10k',
    accentGradient: 'from-amber-500/25 via-orange-300/20 to-emerald-300/20',
    ingredients: [
      { id: 'buckwheat', label: 'Grechka', emoji: '🌾', color: '#92400e' },
      { id: 'onion', label: 'Piyoz', emoji: '🧅', color: '#fbbf24' },
      { id: 'fillet', label: 'Tovuq', emoji: '🍗', color: '#ea580c' },
      { id: 'butter', label: 'Sariyog‘', emoji: '🧈', color: '#fde047' },
    ],
    steps: [
      'Grechkani 1:2 suv nisbatida 12 daqiqa qaynatib pishiring.',
      'Skovorodkada piyoz va tovuqni 6 daqiqa qovuring.',
      'Bir bo‘lak sariyog‘ bilan aralashtirib issiq torting.',
    ],
  },
  {
    id: 'meal_shorva',
    key: 'shorva',
    name: 'Qatiqli Kartoshka Sho‘rva',
    subtitle: 'Sovuq kunlarda tez isiydigan yengil sho‘rva',
    priceUzs: 8000,
    prepMinutes: 15,
    calories: 340,
    category: 'quick15',
    accentGradient: 'from-emerald-400/25 via-teal-300/20 to-sky-200/20',
    ingredients: [
      { id: 'potato', label: '2 ta Kartoshka', emoji: '🥔', color: '#d6b27e' },
      { id: 'carrot2', label: 'Sabzi & Piyoz', emoji: '🥕', color: '#f97316' },
      { id: 'greens', label: 'Rayhon & Ko‘kat', emoji: '🌿', color: '#16a34a' },
      { id: 'yogurt', label: 'Qatiq', emoji: '🥛', color: '#f1f5f9' },
    ],
    steps: [
      'Mayda to‘g‘ralgan kartoshka, sabzi va piyozni suvda 12 daqiqa qaynating.',
      'Tuz va murch solib past olovda yumshating.',
      'Kosaga suzib qatiq va ko‘kat qo‘shing.',
    ],
  },
];

type HeatLevel = 0 | 1 | 2 | 3;

interface StudentFoodSectionProps {
  telegramChatId: string;
  onEarnXp: (points: number, reason: string) => void;
  onRecipeSentToBot?: (title: string, text: string, sentLive: boolean) => void;
}

export function StudentFoodSection({
  telegramChatId,
  onEarnXp,
  onRecipeSentToBot,
}: StudentFoodSectionProps) {
  const [filter, setFilter] = useState<'all' | 'budget10k' | 'quick15' | 'brain'>('all');
  const [dailyBudget, setDailyBudget] = useState<number>(25000);
  const [selectedMeal, setSelectedMeal] = useState<StudentMealRecipe>(STUDENT_MEALS[0]);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Live Interactive Cooking Studio State
  const [heatLevel, setHeatLevel] = useState<HeatLevel>(2);
  const [addedIngredients, setAddedIngredients] = useState<string[]>([]);
  const [cookingProgress, setCookingProgress] = useState<number>(0);
  const [stirCount, setStirCount] = useState<number>(0);
  const [isStirring, setIsStirring] = useState<boolean>(false);
  const [servedDishName, setServedDishName] = useState<string | null>(null);
  const [sendingRecipe, setSendingRecipe] = useState<boolean>(false);

  const selectMealForStudio = (meal: StudentMealRecipe) => {
    setSelectedMeal(meal);
    setAddedIngredients([]);
    setCookingProgress(0);
    setStirCount(0);
    setServedDishName(null);
    setHeatLevel(2);
  };

  // Smooth real-time cooking progress based on stove flame + ingredients + stirring
  useEffect(() => {
    if (heatLevel === 0 || addedIngredients.length === 0 || cookingProgress >= 100) return;
    const ratePerTick =
      heatLevel * 1.4 * (addedIngredients.length / selectedMeal.ingredients.length);
    const id = setInterval(() => {
      setCookingProgress((prev) => {
        if (prev >= 100) return 100;
        return Math.min(100, Number((prev + ratePerTick).toFixed(1)));
      });
    }, 280);
    return () => clearInterval(id);
  }, [heatLevel, addedIngredients.length, selectedMeal.ingredients.length, cookingProgress]);

  const handleAddIngredient = (ingId: string) => {
    setServedDishName(null);
    setAddedIngredients((prev) => (prev.includes(ingId) ? prev : [...prev, ingId]));
    setCookingProgress((p) => Math.min(100, p + 8));
  };

  const handleStirPan = () => {
    setIsStirring(true);
    setStirCount((c) => c + 1);
    if (addedIngredients.length > 0 && heatLevel > 0) {
      setCookingProgress((p) => Math.min(100, p + 12));
    }
    setTimeout(() => setIsStirring(false), 620);
  };

  const handleServeDish = () => {
    if (cookingProgress < 95) return;
    setServedDishName(selectedMeal.name);
    onEarnXp(15, `${selectedMeal.name} pishirildi`);
  };

  const handleSendRecipeToTelegram = async () => {
    setSendingRecipe(true);
    const recipeText = [
      `💰 Narxi: ~${selectedMeal.priceUzs.toLocaleString('uz-UZ')} so‘m · ⏱️ ${selectedMeal.prepMinutes} daq · 🔥 ${selectedMeal.calories} kkal`,
      '',
      `Masalliqlar: ${selectedMeal.ingredients.map((i) => `${i.emoji} ${i.label}`).join(', ')}`,
      '',
      ...selectedMeal.steps.map((st, idx) => `${idx + 1}. ${st}`),
    ].join('\n');

    try {
      const res = await fetch('/api/bot/send-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: selectedMeal.name,
          text: recipeText,
          chatId: telegramChatId.trim() || undefined,
        }),
      });
      const data = await res.json();
      onRecipeSentToBot?.(selectedMeal.name, recipeText, Boolean(data?.post?.sentLive));
    } finally {
      setSendingRecipe(false);
    }
  };

  const filteredMeals = useMemo(() => {
    if (filter === 'all') return STUDENT_MEALS;
    if (filter === 'quick15') return STUDENT_MEALS.filter((m) => m.prepMinutes <= 15);
    return STUDENT_MEALS.filter((m) => m.category === filter);
  }, [filter]);

  const budgetFitsMeals = useMemo(
    () => STUDENT_MEALS.filter((m) => m.priceUzs <= dailyBudget).length,
    [dailyBudget]
  );

  const isSimmering = heatLevel > 0 && addedIngredients.length > 0;
  const heatLabels: Record<HeatLevel, string> = {
    0: 'O‘chirilgan',
    1: 'Past olov',
    2: 'O‘rta olov',
    3: 'Baland olov',
  };

  return (
    <section
      id="ovqat-bolimi"
      className="liquid-glass rounded-[32px] p-5 sm:p-8 space-y-6 scroll-mt-28"
    >
      {/* Header + Daily Budget Calculator */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <ChefHat className="w-6 h-6 text-amber-500 shrink-0" />
            Talaba Ovqat &amp; Jonli Oshxona Studiyasi
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
            Talabalar cho‘ntagiga mos arzon retseptlar va haqiqiy qiziyotgan qozon, bug‘, pufakchalar bilan interaktiv pishirish maydoni.
          </p>
        </div>

        {/* Budget Planner Widget */}
        <div className="liquid-glass-subtle rounded-2xl px-4 py-2.5 flex items-center gap-3">
          <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <div className="text-xs">
            <div className="flex items-center gap-2">
              <span className="text-slate-600 dark:text-slate-300">Kunlik ovqat byudjeti:</span>
              <span className="font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {dailyBudget.toLocaleString('uz-UZ')} so‘m
              </span>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <input
                type="range"
                min={7000}
                max={35000}
                step={1000}
                value={dailyBudget}
                onChange={(e) => setDailyBudget(Number(e.target.value))}
                className="w-28 accent-emerald-600 cursor-pointer"
                aria-label="Kunlik ovqat byudjeti"
              />
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {budgetFitsMeals} ta taom sig‘adi
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ['all', 'Barchasi (6)'],
            ['budget10k', '10 ming so‘mgacha'],
            ['quick15', '15 daq gacha'],
            ['brain', 'Imtihon energiyasi'],
          ] as const
        ).map(([fId, fLabel]) => (
          <button
            key={fId}
            type="button"
            onClick={() => setFilter(fId)}
            className={`min-h-[42px] px-4 py-2 rounded-2xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              filter === fId
                ? 'liquid-glass-azure text-white'
                : 'liquid-glass-subtle text-slate-700 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-slate-800/80'
            }`}
          >
            {fLabel}
          </button>
        ))}
      </div>

      {/* Split Layout: Affordable Recipe Cards + Animated Cooking Stove Studio */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Student Budget Meals Grid */}
        <div className="xl:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filteredMeals.map((meal) => {
            const active = selectedMeal.id === meal.id;
            const imgFailed = failedImages[meal.id];
            const affordable = meal.priceUzs <= dailyBudget;

            return (
              <motion.button
                key={meal.id}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.99 }}
                type="button"
                onClick={() => selectMealForStudio(meal)}
                className={`text-left rounded-3xl overflow-hidden transition-all cursor-pointer flex flex-col ${
                  active
                    ? 'liquid-glass ring-2 ring-amber-500 shadow-lg'
                    : 'liquid-glass-subtle hover:bg-white/80 dark:hover:bg-slate-900/70'
                }`}
              >
                <div
                  className={`relative h-32 w-full overflow-hidden bg-gradient-to-br ${meal.accentGradient}`}
                >
                  {meal.imageSrc && !imgFailed ? (
                    <img
                      src={meal.imageSrc}
                      alt={meal.name}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedImages((p) => ({ ...p, [meal.id]: true }))}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <div className="flex items-center gap-2 text-3xl">
                        {meal.ingredients.slice(0, 3).map((ing) => (
                          <span key={ing.id}>{ing.emoji}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-slate-950/80 to-transparent flex items-end justify-between p-3 text-white">
                    <span className="text-xs font-mono font-bold tabular-nums">
                      ~{meal.priceUzs.toLocaleString('uz-UZ')} so‘m
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-amber-200 inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {meal.prepMinutes} daq
                    </span>
                  </div>
                </div>

                <div className="p-3.5 space-y-1 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {meal.name}
                    </h3>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                      {meal.subtitle}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2 text-[11px]">
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      {meal.calories} kkal
                    </span>
                    <span
                      className={`font-semibold ${
                        affordable
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {active ? '🔥 Pishirilmoqda' : affordable ? 'Byudjetga mos' : 'Qimmatroq'}
                    </span>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Right: Realistic Animated Cooking Studio ("Jonli Oshxona Studiyasi") */}
        <div className="xl:col-span-6 liquid-glass-subtle rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Jonli Oshxona Studiyasi
              </p>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {selectedMeal.name}
              </h3>
            </div>
            <div className="text-right">
              <p className="text-xs font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                Tayyor: {Math.round(cookingProgress)}%
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Aralashtirish: {stirCount} marta
              </p>
            </div>
          </div>

          {/* Animated Pot / Frying Pan Over Gas Flame */}
          <div className="relative h-64 rounded-3xl bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 overflow-hidden border border-white/10 flex flex-col items-center justify-end pb-6 px-4">
            {/* Soft Ambient Stove Glow */}
            <div
              className="pointer-events-none absolute bottom-4 w-56 h-24 rounded-full blur-2xl transition-opacity duration-300"
              style={{
                background:
                  heatLevel === 3
                    ? 'radial-gradient(circle, rgba(251,146,60,0.55), rgba(56,189,248,0.2))'
                    : 'radial-gradient(circle, rgba(56,189,248,0.45), rgba(245,158,11,0.18))',
                opacity: heatLevel === 0 ? 0 : 0.4 + heatLevel * 0.2,
              }}
            />

            {/* Rising Steam Wisps (Composite-only transform + opacity animations) */}
            <div className="pointer-events-none relative w-52 h-24 -mb-4">
              {isSimmering &&
                [0, 1, 2, 3].map((idx) => (
                  <motion.div
                    key={`steam_${idx}_${heatLevel}`}
                    initial={{ opacity: 0, y: 18, scale: 0.7 }}
                    animate={{
                      opacity: [0, 0.45, 0],
                      y: [16, -42],
                      x: [0, idx % 2 === 0 ? -12 : 12, 0],
                      scale: [0.7, 1.35],
                    }}
                    transition={{
                      duration: Math.max(1.2, 2.6 - heatLevel * 0.35),
                      repeat: Infinity,
                      delay: idx * 0.45,
                      ease: 'easeOut',
                    }}
                    className="absolute bottom-0 rounded-full bg-white/25 blur-md"
                    style={{
                      left: `${20 + idx * 20}%`,
                      width: 26,
                      height: 36,
                    }}
                  />
                ))}
            </div>

            {/* Pan + Dropping Ingredients + Wooden Spoon Stir */}
            <div className="relative flex flex-col items-center">
              {/* Wooden Stirring Spoon */}
              <motion.div
                animate={
                  isStirring
                    ? { rotate: [-14, 18, -16, 12, 0], x: [-14, 16, -12, 0] }
                    : { rotate: -14, x: 0 }
                }
                transition={{ duration: 0.58, ease: 'easeInOut' }}
                className="pointer-events-none absolute -top-11 right-4 z-20 origin-bottom"
              >
                <div className="w-3 h-16 rounded-full bg-gradient-to-b from-amber-600 to-amber-800 shadow-lg border border-amber-400/30" />
              </motion.div>

              {/* Cooking Pan Bowl */}
              <motion.div
                animate={
                  isSimmering && heatLevel >= 2
                    ? { y: [0, -1, 0, -0.8, 0] }
                    : { y: 0 }
                }
                transition={{ duration: 0.45, repeat: Infinity }}
                className="relative z-10 flex items-center"
              >
                {/* Left Handle */}
                <div className="w-12 h-3 rounded-l-full bg-gradient-to-r from-slate-700 to-slate-600 border border-white/10 -mr-1" />

                {/* Pan Interior */}
                <div className="relative w-52 h-16 rounded-b-[28px] rounded-t-xl bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 border-2 border-slate-500/70 shadow-2xl overflow-hidden flex items-center justify-center">
                  {/* Sizzling Broth / Oil Layer */}
                  {addedIngredients.length > 0 && (
                    <div
                      className="absolute inset-x-1 bottom-1 top-3 rounded-b-[22px] transition-all duration-500"
                      style={{
                        background:
                          cookingProgress > 75
                            ? 'linear-gradient(180deg, rgba(245,158,11,0.55), rgba(180,83,9,0.85))'
                            : 'linear-gradient(180deg, rgba(251,191,36,0.35), rgba(217,119,6,0.65))',
                      }}
                    />
                  )}

                  {/* Added Ingredients Inside Pan */}
                  <div className="relative z-10 flex items-center justify-center gap-2 px-3">
                    <AnimatePresence>
                      {addedIngredients.map((id) => {
                        const ing = selectedMeal.ingredients.find((x) => x.id === id);
                        if (!ing) return null;
                        return (
                          <motion.span
                            key={id}
                            initial={{ y: -56, scale: 0.5, opacity: 0 }}
                            animate={{
                              y: isSimmering ? [0, -3, 0] : 0,
                              scale: 1,
                              opacity: 1,
                              rotate: isStirring ? [0, 180, 360] : 0,
                            }}
                            transition={{
                              y: isSimmering
                                ? { duration: 0.7, repeat: Infinity, ease: 'easeInOut' }
                                : { type: 'spring', stiffness: 320, damping: 18 },
                              rotate: { duration: 0.5 },
                            }}
                            className="text-2xl drop-shadow"
                          >
                            {ing.emoji}
                          </motion.span>
                        );
                      })}
                    </AnimatePresence>
                    {addedIngredients.length === 0 && (
                      <span className="text-[11px] text-slate-300 font-medium">
                        Pastdagi masalliqlarni qozonga tashlang
                      </span>
                    )}
                  </div>

                  {/* Sizzling Bubbles */}
                  {isSimmering &&
                    [0, 1, 2, 3, 4].map((b) => (
                      <motion.span
                        key={`bub_${b}_${heatLevel}`}
                        animate={{
                          y: [8, -14],
                          opacity: [0.8, 0],
                          scale: [0.6, 1.2],
                        }}
                        transition={{
                          duration: Math.max(0.45, 1.1 - heatLevel * 0.2),
                          repeat: Infinity,
                          delay: b * 0.18,
                        }}
                        className="absolute bottom-2 w-2 h-2 rounded-full bg-amber-200/80"
                        style={{ left: `${16 + b * 17}%` }}
                      />
                    ))}
                </div>

                {/* Right Handle */}
                <div className="w-5 h-3 rounded-r-full bg-slate-600 border border-white/10 -ml-1" />
              </motion.div>

              {/* Gas Burner Flames */}
              <div className="mt-1.5 flex items-center justify-center gap-2 h-6">
                {heatLevel > 0 ? (
                  [0, 1, 2, 3, 4, 5, 6].map((f) => (
                    <motion.div
                      key={`flame_${f}_${heatLevel}`}
                      animate={{
                        scaleY: [0.82, 1.18, 0.9],
                        scaleX: [1, 0.92, 1.05],
                        opacity: [0.85, 1, 0.85],
                      }}
                      transition={{
                        duration: 0.32 + (f % 3) * 0.08,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="origin-bottom rounded-t-full"
                      style={{
                        width: heatLevel === 3 ? 12 : 9,
                        height: 8 + heatLevel * 5,
                        background:
                          heatLevel === 3
                            ? 'linear-gradient(to top, #38bdf8, #fb923c, #fef08a)'
                            : 'linear-gradient(to top, #2563eb, #38bdf8, #bae6fd)',
                      }}
                    />
                  ))
                ) : (
                  <span className="text-[11px] text-slate-500">Gaz o‘chirilgan</span>
                )}
              </div>

              {/* Stove Grate Base */}
              <div className="w-56 h-2.5 rounded-full bg-slate-800 border border-slate-600/60" />
            </div>

            {servedDishName && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="absolute top-3 inset-x-4 mx-auto max-w-xs px-4 py-2 rounded-2xl bg-emerald-600/95 text-white text-xs font-bold text-center shadow-lg flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {servedDishName} mazali tayyor bo‘ldi! (+15 XP)
              </motion.div>
            )}
          </div>

          {/* Step 1: Clickable Ingredients to Drop Into Pan */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              1. Masalliqlarni bosib qozonga soling ({addedIngredients.length}/{selectedMeal.ingredients.length}):
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {selectedMeal.ingredients.map((ing) => {
                const added = addedIngredients.includes(ing.id);
                return (
                  <motion.button
                    key={ing.id}
                    whileTap={{ scale: 0.95 }}
                    type="button"
                    onClick={() => handleAddIngredient(ing.id)}
                    className={`min-h-[44px] px-2.5 py-2 rounded-2xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      added
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-white/85 dark:bg-slate-900/70 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-white/10 hover:border-amber-400'
                    }`}
                  >
                    <span>{ing.emoji}</span>
                    <span className="truncate">{ing.label}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Flame Regulator + Stir + Readiness Bar */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-orange-500" />
                Olov darajasi: <strong className="text-orange-600 dark:text-orange-400">{heatLabels[heatLevel]}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                {([0, 1, 2, 3] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setHeatLevel(lvl)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                      heatLevel === lvl
                        ? 'bg-orange-500 text-white shadow-sm'
                        : 'bg-white/80 dark:bg-slate-900/65 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-white/10'
                    }`}
                  >
                    {lvl === 0 ? 'O‘chir' : lvl === 1 ? 'Past' : lvl === 2 ? 'O‘rta' : 'Baland'}
                  </button>
                ))}
              </div>
            </div>

            <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-emerald-500 transition-all duration-300"
                style={{ width: `${cookingProgress}%` }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleStirPan}
                className="min-h-[44px] px-4 py-2 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Utensils className="w-4 h-4" />
                Aralashtirish (+12%)
              </button>
              <button
                type="button"
                disabled={cookingProgress < 95}
                onClick={handleServeDish}
                className="min-h-[44px] px-4 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Tortish (+15 XP)
              </button>
              <button
                type="button"
                disabled={sendingRecipe}
                onClick={() => void handleSendRecipeToTelegram()}
                className="pro-btn liquid-glass-azure min-h-[44px] px-4 py-2 rounded-2xl text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                {sendingRecipe ? 'Yuborilmoqda...' : 'Telegramga retsept'}
              </button>
            </div>
          </div>

          {/* Recipe Steps */}
          <div className="p-3.5 rounded-2xl bg-white/60 dark:bg-slate-900/50 space-y-1.5">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
              Tayyorlash bosqichlari:
            </p>
            {selectedMeal.steps.map((s, idx) => (
              <p key={idx} className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {idx + 1}. {s}
              </p>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
