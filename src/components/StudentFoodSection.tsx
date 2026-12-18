import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  ChefHat,
  Clock,
  Flame,
  RotateCcw,
  ShoppingBag,
  Utensils,
  Wallet,
} from 'lucide-react';
import { CookingStudio3D, type CookingCameraPreset } from './CookingStudio3D';
import { safeFetchJson } from '../utils/safeFetchJson';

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
  ingredients: Array<{
    id: string;
    label: string;
    emoji: string;
    color: string;
    priceUzs: number;
    choppable?: boolean;
  }>;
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
      { id: 'oil', label: 'Yog‘ & Piyoz', emoji: '🧅', color: '#f59e0b', priceUzs: 2500, choppable: true },
      { id: 'carrot', label: 'Sabzi', emoji: '🥕', color: '#ea580c', priceUzs: 2000, choppable: true },
      { id: 'meat', label: 'Tovuq/Go‘sht', emoji: '🥩', color: '#b45309', priceUzs: 5000, choppable: true },
      { id: 'rice', label: 'Guruch & Zira', emoji: '🍚', color: '#fef3c7', priceUzs: 2500, choppable: false },
    ],
    steps: [
      'Do‘kondan piyoz, sabzi, go‘sht va guruchni olib, sabzavotlarni 3D taxtada to‘g‘rang.',
      'Qizigan yog‘da piyoz, sabzi va go‘shtni qovurib cho‘michda aralashtiring.',
      'Guruch va zirani solib pishiring va tayyor oshni cho‘michda laganga suzing.',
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
      { id: 'pasta', label: 'Makaron', emoji: '🍝', color: '#fbbf24', priceUzs: 3000, choppable: false },
      { id: 'egg', label: '2 ta Tuxum', emoji: '🥚', color: '#fef08a', priceUzs: 2500, choppable: false },
      { id: 'cheese', label: 'Pishloq', emoji: '🧀', color: '#f59e0b', priceUzs: 2000, choppable: true },
      { id: 'herbs', label: 'Ko‘kat & Tuz', emoji: '🌿', color: '#22c55e', priceUzs: 1000, choppable: true },
    ],
    steps: [
      'Do‘kondan makaron, tuxum, pishloq va ko‘kat olib, ko‘katlarni taxtada to‘g‘rang.',
      'Makaronni qozonda qaynatib, tuxumni qovuring va cho‘mich bilan aralashtiring.',
      'Pishloq va ko‘kat sepib, laganga cho‘michda torting.',
    ],
  },
  {
    id: 'meal_lavash',
    key: 'lavash',
    name: 'Uy Sharoitida Talaba Lavash',
    subtitle: 'Haqiqiy 3D pomidor, bodring va tovuqli mazali lavash',
    priceUzs: 14000,
    prepMinutes: 15,
    calories: 520,
    category: 'quick15',
    imageSrc: '/src/assets/images/food_talaba_lavash_1797589115055.jpg',
    accentGradient: 'from-emerald-300/25 via-lime-200/20 to-amber-200/25',
    ingredients: [
      { id: 'chicken', label: 'Tovuq filesi', emoji: '🍗', color: '#d97706', priceUzs: 5000, choppable: true },
      { id: 'tomato', label: 'Pomidor', emoji: '🍅', color: '#ef4444', priceUzs: 3000, choppable: true },
      { id: 'cucumber', label: 'Bodring', emoji: '🥒', color: '#16a34a', priceUzs: 2000, choppable: true },
      { id: 'lavash', label: 'Lavash & Sous', emoji: '🌯', color: '#fde68a', priceUzs: 4000, choppable: false },
    ],
    steps: [
      'Do‘kondan pomidor, bodring, tovuq va lavash olib, taxtada pichoq bilan to‘g‘rang.',
      'Tovuq bo‘laklarini ziravor bilan qizartirib, sabzavotlar bilan aralashtiring.',
      'Lavashga o‘rab qizdiring va laganga tortib bering.',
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
      { id: 'oats', label: 'Suli yormasi', emoji: '🥣', color: '#f3e8d2', priceUzs: 2000, choppable: false },
      { id: 'milk', label: 'Sut / Suv', emoji: '🥛', color: '#f8fafc', priceUzs: 1500, choppable: false },
      { id: 'banana', label: 'Banan', emoji: '🍌', color: '#facc15', priceUzs: 2000, choppable: true },
      { id: 'honey', label: 'Asal', emoji: '🍯', color: '#d97706', priceUzs: 1500, choppable: false },
    ],
    steps: [
      'Do‘kondan suli, sut, banan va asal oling; bananni taxtada parrak qilib to‘g‘rang.',
      'Qozonda sut va sulini past olovda quyulguncha cho‘michda aralashtiring.',
      'Banan bo‘laklari va asal bilan laganga suzing.',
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
      { id: 'buckwheat', label: 'Grechka', emoji: '🌾', color: '#92400e', priceUzs: 3000, choppable: false },
      { id: 'onion', label: 'Piyoz', emoji: '🧅', color: '#fbbf24', priceUzs: 1500, choppable: true },
      { id: 'fillet', label: 'Tovuq', emoji: '🍗', color: '#ea580c', priceUzs: 4000, choppable: true },
      { id: 'butter', label: 'Sariyog‘', emoji: '🧈', color: '#fde047', priceUzs: 1500, choppable: false },
    ],
    steps: [
      'Do‘kondan grechka, piyoz, tovuq va sariyog‘ olib, piyoz va tovuqni to‘g‘rang.',
      'Qozonda piyoz va tovuqni qovurib, grechkani solib cho‘michda aralashtiring.',
      'Sariyog‘ qo‘shib pishgach laganga cho‘michda torting.',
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
      { id: 'potato', label: '2 ta Kartoshka', emoji: '🥔', color: '#d6b27e', priceUzs: 2500, choppable: true },
      { id: 'carrot2', label: 'Sabzi & Piyoz', emoji: '🥕', color: '#f97316', priceUzs: 2000, choppable: true },
      { id: 'greens', label: 'Rayhon & Ko‘kat', emoji: '🌿', color: '#16a34a', priceUzs: 1500, choppable: true },
      { id: 'yogurt', label: 'Qatiq', emoji: '🥛', color: '#f1f5f9', priceUzs: 2000, choppable: false },
    ],
    steps: [
      'Do‘kondan kartoshka, sabzi, rayhon va qatiq olib, taxtada kubik qilib to‘g‘rang.',
      'Qozonda barcha sabzavotlarni tuzli suvda qaynatib cho‘michda aralashtiring.',
      'Issiq sho‘rvani cho‘mich bilan laganga suzib qatiq va ko‘kat qo‘shing.',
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
  const [budgetInput, setBudgetInput] = useState<string>('25000');
  const [selectedMeal, setSelectedMeal] = useState<StudentMealRecipe>(STUDENT_MEALS[2]); // Start on Lavash so user immediately sees 3D Tomato or switch anytime!
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Full 3D Store -> Chop -> Cook -> Cho'mich Serve State
  const [boughtIngredients, setBoughtIngredients] = useState<string[]>([
    STUDENT_MEALS[2].ingredients[1].id, // Pre-stock fresh tomato on cutting board so 3D Tomato is immediately visible!
  ]);
  const [choppedIngredients, setChoppedIngredients] = useState<string[]>([]);
  const [addedIngredients, setAddedIngredients] = useState<string[]>([]);
  const [activeBoardIngId, setActiveBoardIngId] = useState<string | null>(
    STUDENT_MEALS[2].ingredients[1].id
  );
  const [heatLevel, setHeatLevel] = useState<HeatLevel>(2);
  const [cookingProgress, setCookingProgress] = useState<number>(0);
  const [stirCount, setStirCount] = useState<number>(0);
  const [chopCount, setChopCount] = useState<number>(0);
  const [servedDishName, setServedDishName] = useState<string | null>(null);
  const [sendingRecipe, setSendingRecipe] = useState<boolean>(false);
  const [studioNotice, setStudioNotice] = useState<string | null>(null);
  const [cameraJump, setCameraJump] = useState<{
    preset: CookingCameraPreset;
    nonce: number;
  } | null>(null);

  const dailyBudget = Math.max(0, Number(budgetInput.replace(/\D/g, '')) || 0);

  const spentUzs = useMemo(() => {
    return boughtIngredients.reduce((sum, id) => {
      const found = selectedMeal.ingredients.find((ing) => ing.id === id);
      return sum + (found ? found.priceUzs : 0);
    }, 0);
  }, [boughtIngredients, selectedMeal.ingredients]);

  const remainingBudgetUzs = dailyBudget - spentUzs;

  const selectMealForStudio = (meal: StudentMealRecipe) => {
    setSelectedMeal(meal);
    const firstChoppable = meal.ingredients.find((i) => i.choppable) || meal.ingredients[0];
    const autoStock = remainingBudgetUzs >= firstChoppable.priceUzs || dailyBudget >= firstChoppable.priceUzs;
    setBoughtIngredients(autoStock ? [firstChoppable.id] : []);
    setActiveBoardIngId(autoStock ? firstChoppable.id : null);
    setChoppedIngredients([]);
    setAddedIngredients([]);
    setCookingProgress(0);
    setStirCount(0);
    setServedDishName(null);
    setHeatLevel(2);
    setStudioNotice(null);
    setCameraJump({ preset: 'hero', nonce: Date.now() });
  };

  // Real-time cooking progress when ingredients are in pot & burner is on
  useEffect(() => {
    if (heatLevel === 0 || addedIngredients.length === 0 || cookingProgress >= 100) return;
    const ratePerTick =
      heatLevel * 1.55 * (addedIngredients.length / selectedMeal.ingredients.length);
    const id = setInterval(() => {
      setCookingProgress((prev) => {
        if (prev >= 100) return 100;
        return Math.min(100, Number((prev + ratePerTick).toFixed(1)));
      });
    }, 280);
    return () => clearInterval(id);
  }, [heatLevel, addedIngredients.length, selectedMeal.ingredients.length, cookingProgress]);

  const buyIngredientFromStore = (ingId: string) => {
    const ing = selectedMeal.ingredients.find((i) => i.id === ingId);
    if (!ing) return false;
    if (boughtIngredients.includes(ingId)) {
      setActiveBoardIngId(ingId);
      return true;
    }
    if (remainingBudgetUzs < ing.priceUzs) {
      setStudioNotice(
        `Byudjet yetarli emas: ${ing.label} (${ing.priceUzs.toLocaleString('uz-UZ')} so‘m) uchun yuqoridan byudjetingizni oshiring.`
      );
      return false;
    }
    setStudioNotice(`${ing.emoji} ${ing.label} 3D Do‘kondan olindi (−${ing.priceUzs.toLocaleString('uz-UZ')} so‘m)!`);
    setBoughtIngredients((p) => [...p, ingId]);
    setActiveBoardIngId(ingId);
    setServedDishName(null);
    setCameraJump({ preset: ing.choppable ? 'chop' : 'hero', nonce: Date.now() });
    return true;
  };

  const chopActiveOrTargetIngredient = (ingId?: string) => {
    const targetId =
      ingId ||
      activeBoardIngId ||
      boughtIngredients.find((id) => {
        const meta = selectedMeal.ingredients.find((m) => m.id === id);
        return meta?.choppable && !choppedIngredients.includes(id);
      });
    if (!targetId) {
      setStudioNotice('Avval 3D Do‘kondan to‘g‘raladigan masalliq oling (masalan Pomidor yoki Sabzi).');
      return;
    }
    const meta = selectedMeal.ingredients.find((i) => i.id === targetId);
    setActiveBoardIngId(targetId);
    setChopCount((c) => c + 1);
    if (!choppedIngredients.includes(targetId)) {
      setChoppedIngredients((p) => [...p, targetId]);
      setStudioNotice(`🔪 ${meta?.emoji || ''} ${meta?.label || 'Masalliq'} 3D taxtada mayda to‘g‘raldi! Endi qozonga soling.`);
    }
  };

  const dropIngredientInPot = (ingId: string) => {
    setServedDishName(null);
    setAddedIngredients((prev) => (prev.includes(ingId) ? prev : [...prev, ingId]));
    setCookingProgress((p) => Math.min(100, p + 12));
    if (activeBoardIngId === ingId) {
      const nextOnBoard = boughtIngredients.find((b) => b !== ingId && !addedIngredients.includes(b));
      setActiveBoardIngId(nextOnBoard || null);
    }
    setCameraJump({ preset: 'hero', nonce: Date.now() });
  };

  // Smart pipeline click per ingredient: Buy -> Chop -> Add to Pot
  const handleIngredientAction = (ingId: string) => {
    const ing = selectedMeal.ingredients.find((i) => i.id === ingId);
    if (!ing) return;
    if (addedIngredients.includes(ingId)) {
      setCameraJump({ preset: 'top', nonce: Date.now() });
      return;
    }
    if (!boughtIngredients.includes(ingId)) {
      buyIngredientFromStore(ingId);
      return;
    }
    if (ing.choppable && !choppedIngredients.includes(ingId)) {
      chopActiveOrTargetIngredient(ingId);
      return;
    }
    dropIngredientInPot(ingId);
  };

  // Quick 3D Market Raycast click (buys matching ingredient or next unbought item in current recipe)
  const handleQuickMarketBuy = (clickedMarketId: string) => {
    const exact = selectedMeal.ingredients.find((i) => i.id === clickedMarketId);
    if (exact && !boughtIngredients.includes(exact.id)) {
      buyIngredientFromStore(exact.id);
      return;
    }
    const nextUnbought = selectedMeal.ingredients.find((i) => !boughtIngredients.includes(i.id));
    if (nextUnbought) {
      buyIngredientFromStore(nextUnbought.id);
    } else {
      setStudioNotice('Bu taom uchun barcha masalliqlar allaqachon do‘kondan olingan!');
    }
  };

  // Buy all remaining ingredients for selected meal
  const handleBuyAllFromStore = () => {
    const unbought = selectedMeal.ingredients.filter((i) => !boughtIngredients.includes(i.id));
    if (unbought.length === 0) {
      setStudioNotice('Barcha kerakli masalliqlar savatingizda tayyor!');
      return;
    }
    const neededCost = unbought.reduce((s, i) => s + i.priceUzs, 0);
    if (remainingBudgetUzs < neededCost) {
      setStudioNotice(
        `Hammasini olish uchun yana ${(neededCost - remainingBudgetUzs).toLocaleString('uz-UZ')} so‘m byudjet yetishmayapti.`
      );
      return;
    }
    setBoughtIngredients(selectedMeal.ingredients.map((i) => i.id));
    const firstChop = unbought.find((i) => i.choppable) || unbought[0];
    setActiveBoardIngId(firstChop.id);
    setStudioNotice(
      `🛒 Barcha ${unbought.length} ta masalliq 3D Do‘kondan olindi (−${neededCost.toLocaleString('uz-UZ')} so‘m)!`
    );
    setCameraJump({ preset: 'chop', nonce: Date.now() });
  };

  // Chop all bought items and drop into pot
  const handleChopAndCookAll = () => {
    if (boughtIngredients.length === 0) {
      handleBuyAllFromStore();
      return;
    }
    setChopCount((c) => c + 1);
    setChoppedIngredients((prev) => Array.from(new Set([...prev, ...boughtIngredients])));
    setAddedIngredients((prev) => Array.from(new Set([...prev, ...boughtIngredients])));
    setCookingProgress((p) => Math.max(p, 52));
    setCameraJump({ preset: 'hero', nonce: Date.now() });
    setStudioNotice('🔪 Masalliqlar to‘g‘raldi va 3D Qozonda pishirilmoqda!');
  };

  const handleResetStudio = () => {
    setBoughtIngredients([]);
    setChoppedIngredients([]);
    setAddedIngredients([]);
    setActiveBoardIngId(null);
    setCookingProgress(0);
    setStirCount(0);
    setServedDishName(null);
    setStudioNotice('Qozon tozalandi va sarflangan byudjet qaytarildi.');
  };

  const handleStirPan = () => {
    setStirCount((c) => c + 1);
    if (addedIngredients.length > 0 && heatLevel > 0) {
      setCookingProgress((p) => Math.min(100, p + 15));
    }
  };

  const handleServeDish = () => {
    if (cookingProgress < 95) return;
    setServedDishName(selectedMeal.name);
    setStudioNotice(`🍽️ ${selectedMeal.name} 3D cho‘michda o‘zbekcha laganga suzildi!`);
    onEarnXp(15, `${selectedMeal.name} 3D laganda tortildi`);
  };

  const handleSendRecipeToTelegram = async () => {
    setSendingRecipe(true);
    const recipeText = [
      `💰 Narxi: ~${selectedMeal.priceUzs.toLocaleString('uz-UZ')} so‘m · ⏱️ ${selectedMeal.prepMinutes} daq · 🔥 ${selectedMeal.calories} kkal`,
      '',
      `Masalliqlar: ${selectedMeal.ingredients.map((i) => `${i.emoji} ${i.label} (${i.priceUzs.toLocaleString('uz-UZ')} so‘m)`).join(', ')}`,
      '',
      ...selectedMeal.steps.map((st, idx) => `${idx + 1}. ${st}`),
    ].join('\n');

    try {
      const result = await safeFetchJson<{ post?: { sentLive?: boolean } }>('/api/bot/send-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: selectedMeal.name,
          text: recipeText,
          chatId: telegramChatId.trim() || undefined,
        }),
      });
      onRecipeSentToBot?.(selectedMeal.name, recipeText, Boolean(result.data?.post?.sentLive));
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

  const activeStepIndex = cookingProgress >= 80 ? 2 : addedIngredients.length > 0 ? 1 : 0;

  return (
    <section
      id="ovqat-bolimi"
      className="liquid-glass rounded-[32px] p-5 sm:p-8 space-y-6 scroll-mt-28 min-w-0 overflow-hidden"
    >
      {/* Header + Numeric Budget Input & Live Balance Tracker */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/60 dark:border-white/10 pb-5">
        <div className="max-w-2xl">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
            <ChefHat className="w-6 h-6 text-amber-500 shrink-0" />
            Talaba Ovqat · 3D Do‘kon & Oshxona Studiyasi
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
            Byudjetingizni kiriting, 3D Do‘kondan haqiqiy masalliqlarni (pomidor, sabzi, go‘sht, tuxum) oling, taxtada pichoq bilan to‘g‘rang va cho‘michda suzing.
          </p>
        </div>

        {/* Real Budget Input Control */}
        <div className="w-full sm:w-auto px-4 py-3 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-white/10 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <label
              htmlFor="student-food-budget"
              className="font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
            >
              <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Byudjet kiriting (so‘m):
            </label>
            <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
              {budgetFitsMeals} ta taom mos
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              id="student-food-budget"
              type="number"
              min={0}
              max={500000}
              step={1000}
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              className="w-36 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-white/15 font-mono font-bold text-sm tabular-nums text-slate-900 dark:text-white"
            />
            {[10000, 20000, 35000, 50000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setBudgetInput(String(preset))}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-mono font-semibold cursor-pointer ${
                  dailyBudget === preset
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                {(preset / 1000).toFixed(0)}k
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums pt-0.5">
            <span className="text-slate-500 dark:text-slate-400">
              Sarflandi: <strong className="text-amber-600 dark:text-amber-400">{spentUzs.toLocaleString('uz-UZ')}</strong>
            </span>
            <span className={remainingBudgetUzs >= 0 ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-rose-500 font-bold'}>
              Qoldiq: {remainingBudgetUzs.toLocaleString('uz-UZ')} so‘m
            </span>
          </div>
        </div>
      </div>

      {/* Category Filter + Quick Market & Chopping Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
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
              className={`min-h-[40px] px-3.5 py-2 rounded-2xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                filter === fId
                  ? 'liquid-glass-azure text-white'
                  : 'bg-white/75 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-white/10 hover:bg-white'
              }`}
            >
              {fLabel}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleBuyAllFromStore}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Do‘kondan hamma masalliqni olish
          </button>
          <button
            type="button"
            onClick={handleChopAndCookAll}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Utensils className="w-3.5 h-3.5" />
            To‘g‘rab Qozonga solish
          </button>
          <button
            type="button"
            onClick={handleResetStudio}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-200/75 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Tozalash
          </button>
        </div>
      </div>

      {studioNotice && (
        <div className="px-4 py-2.5 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
          <span>{studioNotice}</span>
          <button
            type="button"
            onClick={() => setStudioNotice(null)}
            className="text-[11px] opacity-75 hover:opacity-100 cursor-pointer shrink-0"
          >
            Yopish
          </button>
        </div>
      )}

      {/* HERO CENTERPIECE: Real Three.js 3D Market + Cutting Board + Qozon Studio */}
      <CookingStudio3D
        mealKey={selectedMeal.key}
        mealName={selectedMeal.name}
        mealSubtitle={selectedMeal.subtitle}
        priceUzs={selectedMeal.priceUzs}
        remainingBudgetUzs={remainingBudgetUzs}
        prepMinutes={selectedMeal.prepMinutes}
        calories={selectedMeal.calories}
        ingredients={selectedMeal.ingredients}
        boughtIngredients={boughtIngredients}
        choppedIngredients={choppedIngredients}
        addedIngredients={addedIngredients}
        activeBoardIngId={activeBoardIngId}
        heatLevel={heatLevel}
        cookingProgress={cookingProgress}
        stirTriggerCount={stirCount}
        chopTriggerCount={chopCount}
        servedDishName={servedDishName}
        sendingRecipe={sendingRecipe}
        requestedCameraPreset={cameraJump}
        onIngredientAction={handleIngredientAction}
        onQuickMarketBuy={handleQuickMarketBuy}
        onBoardChopClick={() => chopActiveOrTargetIngredient()}
        onSetHeatLevel={setHeatLevel}
        onStirPan={handleStirPan}
        onServeDish={handleServeDish}
        onSendRecipeToTelegram={() => void handleSendRecipeToTelegram()}
      />

      {/* Dish Gallery + Synchronized Culinary Steps */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 min-w-0">
          {filteredMeals.map((meal) => {
            const active = selectedMeal.id === meal.id;
            const imgFailed = failedImages[meal.id];
            const affordable = meal.priceUzs <= dailyBudget;

            return (
              <motion.button
                key={meal.id}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                type="button"
                onClick={() => selectMealForStudio(meal)}
                className={`text-left rounded-2xl overflow-hidden transition-all cursor-pointer flex flex-col min-w-0 ${
                  active
                    ? 'bg-white dark:bg-slate-900 ring-2 ring-amber-500 shadow-lg'
                    : 'bg-white/75 dark:bg-slate-900/60 border border-slate-200/70 dark:border-white/10 hover:bg-white dark:hover:bg-slate-900'
                }`}
              >
                <div
                  className={`relative h-28 w-full overflow-hidden bg-gradient-to-br ${meal.accentGradient}`}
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
                      <div className="flex items-center gap-2 text-2xl">
                        {meal.ingredients.slice(0, 3).map((ing) => (
                          <span key={ing.id}>{ing.emoji}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-slate-950/85 to-transparent flex items-end justify-between p-2.5 text-white">
                    <span className="text-xs font-mono font-bold tabular-nums">
                      ~{meal.priceUzs.toLocaleString('uz-UZ')} so‘m
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-amber-200 inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {meal.prepMinutes} daq
                    </span>
                  </div>
                </div>

                <div className="p-3 space-y-1 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {meal.name}
                    </h3>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                      {meal.subtitle}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2 text-[11px] font-mono tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">{meal.calories} kkal</span>
                    <span
                      className={`font-semibold ${
                        active
                          ? 'text-amber-600 dark:text-amber-400'
                          : affordable
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-500 dark:text-rose-400'
                      }`}
                    >
                      {active ? '3D Studiyada' : affordable ? 'Byudjetga mos' : 'Byudjetdan oshiq'}
                    </span>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Step-by-Step Culinary Guide */}
        <div className="xl:col-span-4 border-t xl:border-t-0 xl:border-l border-slate-200/70 dark:border-white/10 pt-4 xl:pt-0 xl:pl-6 space-y-4 min-w-0">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Flame className="w-4 h-4 text-orange-500" />
              Tayyorlash bosqichlari
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {boughtIngredients.length}/{selectedMeal.ingredients.length} olindi · {addedIngredients.length} qozonda
            </span>
          </div>

          <ol className="space-y-3">
            {selectedMeal.steps.map((stepText, idx) => {
              const done =
                (idx === 0 && boughtIngredients.length >= 2) ||
                (idx === 1 && cookingProgress >= 65) ||
                (idx === 2 && Boolean(servedDishName));
              const active = idx === activeStepIndex && !done;

              return (
                <li
                  key={idx}
                  className={`flex items-start gap-3 text-xs leading-relaxed pb-3 border-b border-slate-200/50 dark:border-white/10 last:border-b-0 last:pb-0 ${
                    done
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : active
                      ? 'text-slate-900 dark:text-white font-semibold'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-lg font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5 ${
                      done
                        ? 'bg-emerald-600 text-white'
                        : active
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                  </span>
                  <span>{stepText}</span>
                </li>
              );
            })}
          </ol>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Maslahat: 3D sahnada chapdagi «TALABA BOZORI» javonidan yoki pastki tugmalardan masalliq oling, taxtani bosib to‘g‘rang va cho‘mich bilan suzing.
          </p>
        </div>
      </div>
    </section>
  );
}
