import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  ChefHat,
  Clock,
  Droplets,
  Flame,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Utensils,
  Wallet,
} from 'lucide-react';
import {
  CookingStudio3D,
  type CookingCameraPreset,
  type SpiceBurstEvent,
} from './CookingStudio3D';
import {
  KNIFE_OPTIONS,
  MEAL_CATEGORY_TABS,
  SPICE_OPTIONS,
  STUDENT_MEALS,
  type KnifeType,
  type MealCategory,
  type StudentMealRecipe,
} from '../data/studentMeals';
import {
  playChopSound,
  playSpiceShakeSound,
  playSplashSound,
  playWaterPourSound,
} from '../utils/kitchenAudio';
import { safeFetchJson } from '../utils/safeFetchJson';

export { STUDENT_MEALS, type StudentMealRecipe };

type HeatLevel = 0 | 1 | 2 | 3;

const MAX_CHOP_STAGES = 5;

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
  const initialMeal =
    STUDENT_MEALS.find((m) => m.ingredients.some((i) => i.id === 'tomato')) || STUDENT_MEALS[0];
  const initialBoardIng =
    initialMeal.ingredients.find((i) => i.id === 'tomato') ||
    initialMeal.ingredients.find((i) => i.choppable) ||
    initialMeal.ingredients[0];

  const [filter, setFilter] = useState<'all' | MealCategory>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [budgetInput, setBudgetInput] = useState<string>('30000');
  const [selectedMeal, setSelectedMeal] = useState<StudentMealRecipe>(initialMeal);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Full interactive kitchen pipeline state
  const [boughtIngredients, setBoughtIngredients] = useState<string[]>([initialBoardIng.id]);
  const [choppedIngredients, setChoppedIngredients] = useState<string[]>([]);
  const [addedIngredients, setAddedIngredients] = useState<string[]>([]);
  const [activeBoardIngId, setActiveBoardIngId] = useState<string | null>(initialBoardIng.id);
  const [boardChopStage, setBoardChopStage] = useState<number>(0);
  const [activeKnife, setActiveKnife] = useState<KnifeType>(initialMeal.recommendedKnife);
  const [waterLevel, setWaterLevel] = useState<number>(15);
  const [pitcherWaterLevel, setPitcherWaterLevel] = useState<number>(0);
  const [pitcherPourTrigger, setPitcherPourTrigger] = useState<number>(0);
  const [faucetOn, setFaucetOn] = useState<boolean>(false);
  const [addedSpices, setAddedSpices] = useState<string[]>([]);
  const [spiceBurst, setSpiceBurst] = useState<SpiceBurstEvent | null>(null);
  const [mixProgress, setMixProgress] = useState<number>(0);
  const [heatLevel, setHeatLevel] = useState<HeatLevel>(2);
  const [cookingProgress, setCookingProgress] = useState<number>(0);
  const [stirCount, setStirCount] = useState<number>(0);
  const [chopCount, setChopCount] = useState<number>(0);
  const [servingsCount, setServingsCount] = useState<number>(0);
  const [serveTriggerCount, setServeTriggerCount] = useState<number>(0);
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
    const autoStock = dailyBudget >= firstChoppable.priceUzs;
    setBoughtIngredients(autoStock ? [firstChoppable.id] : []);
    setActiveBoardIngId(autoStock ? firstChoppable.id : null);
    setBoardChopStage(0);
    setActiveKnife(meal.recommendedKnife);
    setWaterLevel(0);
    setPitcherWaterLevel(0);
    setFaucetOn(false);
    setAddedSpices([]);
    setMixProgress(0);
    setChoppedIngredients([]);
    setAddedIngredients([]);
    setCookingProgress(0);
    setStirCount(0);
    setServingsCount(0);
    setServedDishName(null);
    setHeatLevel(2);
    setStudioNotice(
      `${meal.name} tanlandi — tavsiya etilgan pichoq: ${
        KNIFE_OPTIONS.find((k) => k.id === meal.recommendedKnife)?.label
      }, suv: ~${meal.waterRecommended}%.`
    );
    setCameraJump({ preset: 'hero', nonce: Date.now() });
  };

  // Auto-fill glass water pitcher at the separate sink while faucet is running
  useEffect(() => {
    if (!faucetOn) return;
    const id = setInterval(() => {
      setPitcherWaterLevel((prev) => {
        if (prev >= 100) {
          setFaucetOn(false);
          setStudioNotice('Suv idishi to‘ldi (100%) — endi idishni olib qozonga quying!');
          return 100;
        }
        return Math.min(100, prev + 6);
      });
    }, 150);
    return () => clearInterval(id);
  }, [faucetOn]);

  // Real-time cooking progress when ingredients are in pot & burner is on
  useEffect(() => {
    if (heatLevel === 0 || addedIngredients.length === 0 || cookingProgress >= 100) return;
    const ratePerTick =
      heatLevel * 1.45 * (addedIngredients.length / selectedMeal.ingredients.length);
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
      setBoardChopStage(choppedIngredients.includes(ingId) ? MAX_CHOP_STAGES : 0);
      return true;
    }
    if (remainingBudgetUzs < ing.priceUzs) {
      setStudioNotice(
        `Byudjet yetarli emas: ${ing.label} (${ing.priceUzs.toLocaleString('uz-UZ')} so‘m) uchun byudjetingizni oshiring.`
      );
      return false;
    }
    setStudioNotice(
      `${ing.emoji} ${ing.label} 3D Do‘kondan olindi (−${ing.priceUzs.toLocaleString('uz-UZ')} so‘m)!`
    );
    setBoughtIngredients((p) => [...p, ingId]);
    setActiveBoardIngId(ingId);
    setBoardChopStage(0);
    setServedDishName(null);
    setCameraJump({ preset: ing.choppable ? 'chop' : 'hero', nonce: Date.now() });
    return true;
  };

  // Progressive slice-by-slice chopping using selected knife's chopPower
  const chopActiveOrTargetIngredient = (ingId?: string) => {
    const targetId =
      ingId ||
      activeBoardIngId ||
      boughtIngredients.find((id) => {
        const meta = selectedMeal.ingredients.find((m) => m.id === id);
        return meta?.choppable && !choppedIngredients.includes(id);
      });
    if (!targetId) {
      setStudioNotice('Avval Do‘kondan to‘g‘raladigan masalliq oling (pomidor, go‘sht, sabzi).');
      return;
    }
    const meta = selectedMeal.ingredients.find((i) => i.id === targetId);
    const knifeSpec = KNIFE_OPTIONS.find((k) => k.id === activeKnife) || KNIFE_OPTIONS[0];

    playChopSound(activeKnife, Boolean(meta?.isMeat));
    setActiveBoardIngId(targetId);
    setChopCount((c) => c + 1);

    const baseStage = targetId === activeBoardIngId ? boardChopStage : 0;
    const nextStage = Math.min(MAX_CHOP_STAGES, baseStage + knifeSpec.chopPower);
    setBoardChopStage(nextStage);

    if (nextStage >= MAX_CHOP_STAGES) {
      if (!choppedIngredients.includes(targetId)) {
        setChoppedIngredients((p) => [...p, targetId]);
      }
      setStudioNotice(
        `${meta?.emoji || ''} ${meta?.label || 'Masalliq'} ${knifeSpec.label} bilan to‘liq to‘g‘raldi (${MAX_CHOP_STAGES}/${MAX_CHOP_STAGES})! Taxtadan o‘ngga torting yoki "Qozonga solish"ni bosing.`
      );
    } else {
      setStudioNotice(
        `${knifeSpec.label}: ${meta?.label || 'Masalliq'} kesilmoqda (${nextStage}/${MAX_CHOP_STAGES}).`
      );
    }
  };

  const dropIngredientInPot = (ingId: string) => {
    const ing = selectedMeal.ingredients.find((i) => i.id === ingId);
    playSplashSound();
    setServedDishName(null);
    setAddedIngredients((prev) => (prev.includes(ingId) ? prev : [...prev, ingId]));
    setCookingProgress((p) => Math.min(100, p + 14));
    if (activeBoardIngId === ingId) {
      const nextOnBoard = boughtIngredients.find(
        (b) => b !== ingId && !addedIngredients.includes(b)
      );
      setActiveBoardIngId(nextOnBoard || null);
      setBoardChopStage(
        nextOnBoard && choppedIngredients.includes(nextOnBoard) ? MAX_CHOP_STAGES : 0
      );
    }
    setStudioNotice(`${ing?.emoji || ''} ${ing?.label || 'Masalliq'} qozonga tashlandi!`);
    setCameraJump({ preset: 'hero', nonce: Date.now() });
  };

  const handleDropBoardToPot = () => {
    if (!activeBoardIngId) return;
    dropIngredientInPot(activeBoardIngId);
  };

  // Smart pipeline click per ingredient: Buy -> Slice -> Add to Pot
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
    setBoardChopStage(0);
    setStudioNotice(
      `Barcha ${unbought.length} ta masalliq Do‘kondan olindi (−${neededCost.toLocaleString('uz-UZ')} so‘m)!`
    );
    setCameraJump({ preset: 'chop', nonce: Date.now() });
  };

  const handleChopAndCookAll = () => {
    if (boughtIngredients.length === 0) {
      handleBuyAllFromStore();
      return;
    }
    playChopSound(activeKnife, true);
    setChopCount((c) => c + 1);
    setBoardChopStage(MAX_CHOP_STAGES);
    setChoppedIngredients((prev) => Array.from(new Set([...prev, ...boughtIngredients])));
    setAddedIngredients((prev) => Array.from(new Set([...prev, ...boughtIngredients])));
    setCookingProgress((p) => Math.max(p, 52));
    setWaterLevel((w) => Math.max(w, selectedMeal.waterRecommended));
    setCameraJump({ preset: 'hero', nonce: Date.now() });
    setStudioNotice('Masalliqlar to‘g‘raldi, suv qo‘shildi va qozonda pishirilmoqda!');
  };

  const handleToggleFaucet = () => {
    setFaucetOn((prev) => {
      const next = !prev;
      if (next) {
        playWaterPourSound();
        setCameraJump({ preset: 'plate', nonce: Date.now() });
      }
      setStudioNotice(
        next
          ? 'Rakovina krani ochildi — alohida suv idishiga suv to‘lmoqda!'
          : `Kran yopildi (idishda: ${pitcherWaterLevel}% suv).`
      );
      return next;
    });
  };

  const handlePourPitcherToPot = () => {
    if (pitcherWaterLevel < 10) {
      setFaucetOn(true);
      playWaterPourSound();
      setCameraJump({ preset: 'plate', nonce: Date.now() });
      setStudioNotice('Idish bo‘sh — avval rakovina kranidan idishga suv to‘ldiring!');
      return;
    }
    setFaucetOn(false);
    playWaterPourSound();
    const amount = Math.max(25, pitcherWaterLevel);
    setPitcherPourTrigger((c) => c + 1);
    setPitcherWaterLevel(0);
    setCameraJump({ preset: 'hero', nonce: Date.now() });
    setWaterLevel((prev) => {
      const next = Math.min(100, prev + amount);
      setStudioNotice(`Suv idishdan olib qozonga quyildi — qozonda ${next}% suv!`);
      return next;
    });
  };

  const handleSprinkleSpice = (spiceId: string) => {
    const spec = SPICE_OPTIONS.find((s) => s.id === spiceId);
    if (!spec) return;
    playSpiceShakeSound();
    setSpiceBurst({ id: spec.id, color: spec.color, nonce: Date.now() });
    setAddedSpices((prev) => (prev.includes(spec.id) ? prev : [...prev, spec.id]));
    setMixProgress((m) => Math.min(100, m + 6));
    setStudioNotice(`Ziravor sepildi: ${spec.label} (${spec.aroma}).`);
  };

  const handleResetStudio = () => {
    setBoughtIngredients([]);
    setChoppedIngredients([]);
    setAddedIngredients([]);
    setActiveBoardIngId(null);
    setBoardChopStage(0);
    setWaterLevel(0);
    setPitcherWaterLevel(0);
    setFaucetOn(false);
    setAddedSpices([]);
    setMixProgress(0);
    setCookingProgress(0);
    setStirCount(0);
    setServingsCount(0);
    setServedDishName(null);
    setStudioNotice('Qozon tozalandi va sarflangan byudjet qaytarildi.');
  };

  const handleStirPan = () => {
    setStirCount((c) => c + 1);
    if (addedIngredients.length > 0 || waterLevel > 0) {
      setMixProgress((m) => {
        const next = Math.min(100, m + 18);
        if (next >= 94 && m < 94) {
          setStudioNotice(
            'Ajoyib! Barcha mahsulotlar qozonda to‘liq erib-aralashib, bir xil quyuq massa bo‘ldi!'
          );
        } else if (next >= 60 && m < 60) {
          setStudioNotice('Mahsulotlar markazga yig‘ilib, astalashib aralashmoqda...');
        }
        return next;
      });
    }
    if (addedIngredients.length > 0 && heatLevel > 0) {
      setCookingProgress((p) => Math.min(100, p + 14));
    }
  };

  const handleServeDish = () => {
    if (addedIngredients.length === 0 && cookingProgress < 40) return;
    playSplashSound();
    const isFirstServe = servingsCount === 0;
    setServingsCount((c) => c + 1);
    setServeTriggerCount((c) => c + 1);
    setServedDishName(selectedMeal.name);
    setCameraJump({ preset: 'plate', nonce: Date.now() });
    if (isFirstServe) {
      setStudioNotice(`${selectedMeal.name} cho‘michda o‘zbekcha laganga suzildi!`);
      onEarnXp(15, `${selectedMeal.name} 3D laganda tortildi`);
    } else {
      setStudioNotice(`${selectedMeal.name} — yana 1 cho‘mich qo‘shildi (${servingsCount + 1} porsiya)!`);
    }
  };

  const handleSendRecipeToTelegram = async () => {
    setSendingRecipe(true);
    const recipeText = [
      `Narxi: ~${selectedMeal.priceUzs.toLocaleString('uz-UZ')} so‘m · ${selectedMeal.prepMinutes} daq · ${selectedMeal.calories} kkal`,
      `Tavsiya pichoq: ${KNIFE_OPTIONS.find((k) => k.id === selectedMeal.recommendedKnife)?.label}`,
      `Suv: ~${selectedMeal.waterRecommended}% · Ziravorlar: ${selectedMeal.recommendedSpices
        .map((id) => SPICE_OPTIONS.find((s) => s.id === id)?.label || id)
        .join(', ')}`,
      '',
      `Masalliqlar: ${selectedMeal.ingredients
        .map((i) => `${i.emoji} ${i.label} (${i.priceUzs.toLocaleString('uz-UZ')} so‘m)`)
        .join(', ')}`,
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
    const q = searchQuery.trim().toLowerCase();
    return STUDENT_MEALS.filter((m) => {
      if (filter !== 'all' && m.category !== filter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.subtitle.toLowerCase().includes(q) ||
        m.ingredients.some((i) => i.label.toLowerCase().includes(q))
      );
    });
  }, [filter, searchQuery]);

  const budgetFitsMeals = useMemo(
    () => STUDENT_MEALS.filter((m) => m.priceUzs <= dailyBudget).length,
    [dailyBudget]
  );

  const activeStepIndex = cookingProgress >= 80 ? 2 : addedIngredients.length > 0 ? 1 : 0;
  const activeBoardMeta = selectedMeal.ingredients.find((i) => i.id === activeBoardIngId);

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
            Talaba Ovqat · 30 ta Taom & 3D Oshxona
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
            Pichoq tanlang, pomidor va go‘shtni bo‘lakma-bo‘lak to‘g‘rang, qozonga sudrab soling, krandan suv quying, ziravor seping, aralashtirib cho‘michda suzing.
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
              Byudjet (so‘m):
            </label>
            <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
              {budgetFitsMeals}/{STUDENT_MEALS.length} ta taom mos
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
              Sarflandi:{' '}
              <strong className="text-amber-600 dark:text-amber-400">
                {spentUzs.toLocaleString('uz-UZ')}
              </strong>
            </span>
            <span
              className={
                remainingBudgetUzs >= 0
                  ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                  : 'text-rose-500 font-bold'
              }
            >
              Qoldiq: {remainingBudgetUzs.toLocaleString('uz-UZ')} so‘m
            </span>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleBuyAllFromStore}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Hamma masalliqni olish
          </button>
          <button
            type="button"
            onClick={handleChopAndCookAll}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Utensils className="w-3.5 h-3.5" />
            Tez to‘g‘rab qozonga solish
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

        <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
          Tanlangan: <strong className="text-slate-900 dark:text-white">{selectedMeal.name}</strong>
        </span>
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

      {/* HERO CENTERPIECE: Real Three.js 3D Kitchen + 2D Fallback Parity */}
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
        activeKnife={activeKnife}
        boardChopStage={boardChopStage}
        maxBoardChopStages={MAX_CHOP_STAGES}
        waterLevel={waterLevel}
        pitcherWaterLevel={pitcherWaterLevel}
        pitcherPourTrigger={pitcherPourTrigger}
        faucetOn={faucetOn}
        mixProgress={mixProgress}
        addedSpices={addedSpices}
        spiceBurst={spiceBurst}
        servingsCount={servingsCount}
        serveTriggerCount={serveTriggerCount}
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
        onDropBoardToPot={handleDropBoardToPot}
        onToggleFaucet={handleToggleFaucet}
        onPourPitcherToPot={handlePourPitcherToPot}
        onSprinkleSpice={handleSprinkleSpice}
        onSetHeatLevel={setHeatLevel}
        onStirPan={handleStirPan}
        onServeDish={handleServeDish}
        onSendRecipeToTelegram={() => void handleSendRecipeToTelegram()}
      />

      {/* Interactive Pro Kitchen Workstation Deck: Knives, Cutting Board, Faucet, Mixing & 8-Jar Spice Rack */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Knives & Progressive Board Controls */}
        <div className="lg:col-span-5 rounded-2xl bg-white/75 dark:bg-slate-900/65 border border-slate-200/70 dark:border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Pichoq tanlash & To‘g‘rash
            </h3>
            <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400">
              Kesish: {boardChopStage}/{MAX_CHOP_STAGES}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {KNIFE_OPTIONS.map((knife) => {
              const active = activeKnife === knife.id;
              const rec = selectedMeal.recommendedKnife === knife.id;
              return (
                <button
                  key={knife.id}
                  type="button"
                  onClick={() => {
                    setActiveKnife(knife.id);
                    playChopSound(knife.id, false);
                  }}
                  className={`text-left px-2.5 py-2 rounded-xl border text-[11px] transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                      : 'bg-slate-100/80 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 border-transparent hover:border-amber-400/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate">{knife.label}</span>
                    {rec && (
                      <span
                        className={`text-[9px] font-mono px-1 rounded ${
                          active ? 'bg-slate-950/20 text-slate-950' : 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                        }`}
                      >
                        tavsiya
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-[10px] mt-0.5 truncate ${
                      active ? 'text-slate-900' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Kuch: +{knife.chopPower} kesim
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => chopActiveOrTargetIngredient()}
              disabled={!activeBoardMeta}
              className="flex-1 min-h-[38px] px-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 text-xs font-bold cursor-pointer"
            >
              To‘g‘rash ({boardChopStage}/{MAX_CHOP_STAGES})
            </button>
            <button
              type="button"
              onClick={handleDropBoardToPot}
              disabled={!activeBoardMeta}
              className="flex-1 min-h-[38px] px-3 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-45 text-slate-950 text-xs font-bold cursor-pointer"
            >
              Qozonga solish
            </button>
          </div>
        </div>

        {/* Separate Sink Faucet, Water Pitcher & Mixing Blend Meter */}
        <div className="lg:col-span-3 rounded-2xl bg-white/75 dark:bg-slate-900/65 border border-slate-200/70 dark:border-white/10 p-4 space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Droplets className="w-3.5 h-3.5 text-sky-500" />
                Rakovina & Idish
              </h3>
              <span className="text-[10px] font-mono tabular-nums text-cyan-600 dark:text-cyan-400 font-bold">
                Idish: {pitcherWaterLevel}%
              </span>
            </div>
            <div className="relative h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-sky-500 transition-all duration-150"
                style={{ width: `${pitcherWaterLevel}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400">
              <span>Qozondagi suv</span>
              <span className="text-sky-600 dark:text-sky-400 font-bold">
                {waterLevel}% / ~{selectedMeal.waterRecommended}%
              </span>
            </div>
            <div className="relative h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-400 to-blue-500 transition-all duration-200"
                style={{ width: `${waterLevel}%` }}
              />
            </div>
            <div className="flex items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={handleToggleFaucet}
                className={`flex-1 min-h-[34px] px-2 rounded-xl text-[11px] font-bold cursor-pointer transition-colors ${
                  faucetOn
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 hover:bg-sky-500/25'
                }`}
              >
                {faucetOn ? 'Kranni yopish' : 'Idishga to‘ldir'}
              </button>
              <button
                type="button"
                onClick={handlePourPitcherToPot}
                className={`flex-1 min-h-[34px] px-2 rounded-xl text-[11px] font-bold cursor-pointer transition-colors ${
                  pitcherWaterLevel >= 10
                    ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                    : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Qozonga quyish
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200/60 dark:border-white/10 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-slate-700 dark:text-slate-200">
                Pomidor/Massa aralashuvi
              </span>
              <span className="font-mono font-bold text-orange-600 dark:text-orange-400">
                {mixProgress}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 transition-all duration-300"
                style={{ width: `${mixProgress}%` }}
              />
            </div>
            <div className="flex items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={handleStirPan}
                className="flex-1 min-h-[34px] px-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-[11px] font-bold cursor-pointer"
              >
                Aralashtirish
              </button>
              <button
                type="button"
                onClick={handleServeDish}
                disabled={addedIngredients.length === 0 && cookingProgress < 40}
                className="flex-1 min-h-[34px] px-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 text-[11px] font-bold cursor-pointer inline-flex items-center justify-center gap-1"
              >
                <Sparkles className="w-3 h-3" />
                Suzish ({servingsCount})
              </button>
            </div>
          </div>
        </div>

        {/* Full 8-Jar Spice Rack (Zira, Tuz, Paprika, Sarimsoq, Koriandr, ...) */}
        <div className="lg:col-span-4 rounded-2xl bg-white/75 dark:bg-slate-900/65 border border-slate-200/70 dark:border-white/10 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Ziravorlar javoni (8 xil)
            </h3>
            <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
              {addedSpices.length} sepildi
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-1.5">
            {SPICE_OPTIONS.map((sp) => {
              const used = addedSpices.includes(sp.id);
              const rec = selectedMeal.recommendedSpices.includes(sp.id);
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => handleSprinkleSpice(sp.id)}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left text-[11px] cursor-pointer transition-colors ${
                    used
                      ? 'bg-emerald-500/18 border-emerald-500/50 text-emerald-800 dark:text-emerald-200 font-semibold'
                      : rec
                      ? 'bg-amber-500/12 border-amber-500/40 text-slate-900 dark:text-white'
                      : 'bg-slate-100/75 dark:bg-slate-800/75 border-transparent text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-white/20'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                    style={{ backgroundColor: sp.color }}
                  />
                  <span className="truncate flex-1">{sp.label}</span>
                  {used && <Check className="w-3 h-3 text-emerald-500 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Category Filter + Search Bar for all 30 Dishes */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/60 dark:border-white/10">
        <div className="flex flex-wrap items-center gap-1.5">
          {MEAL_CATEGORY_TABS.map((tab) => {
            const count =
              tab.id === 'all'
                ? STUDENT_MEALS.length
                : STUDENT_MEALS.filter((m) => m.category === tab.id).length;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-2xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  filter === tab.id
                    ? 'liquid-glass-azure text-white'
                    : 'bg-white/75 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-white/10 hover:bg-white'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        <label className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Taom yoki masalliq qidirish..."
            className="w-full pl-9 pr-3 py-2 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder:text-slate-400"
          />
        </label>
      </div>

      {/* 30-Dish Gallery + Synchronized Culinary Steps */}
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
          {filteredMeals.length === 0 && (
            <div className="col-span-full py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Qidiruv bo‘yicha taom topilmadi.
            </div>
          )}
        </div>

        {/* Step-by-Step Culinary Guide */}
        <div className="xl:col-span-4 border-t xl:border-t-0 xl:border-l border-slate-200/70 dark:border-white/10 pt-4 xl:pt-0 xl:pl-6 space-y-4 min-w-0 xl:sticky xl:top-24">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Flame className="w-4 h-4 text-orange-500" />
              Tayyorlash bosqichlari
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {boughtIngredients.length}/{selectedMeal.ingredients.length} olindi ·{' '}
              {addedIngredients.length} qozonda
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
            Maslahat: Sahnada taxtani bosing — kesish; o‘ngga torting — qozonga solish; kranni bosing — suv to‘ldirish; ziravor bankasini bosing — sepish.
          </p>
        </div>
      </div>
    </section>
  );
}
