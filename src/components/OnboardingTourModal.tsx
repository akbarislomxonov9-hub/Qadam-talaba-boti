import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Bot,
  CheckCircle2,
  Layers,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

interface OnboardingTourModalProps {
  open: boolean;
  initialDeepMode?: boolean;
  onReachedEndStandardPrompt?: () => void;
  onFinish: (modeCompleted: 'standard' | 'deep') => void;
  onFocusStepTarget: (targetElementId: string, surfaceTarget?: 'web' | 'bot') => void;
  onJumpToSection?: (target: 'web' | 'bot' | 'link') => void;
}

interface TourStep {
  id: string;
  targetElementId: string;
  surfaceTarget: 'web' | 'bot';
  badgeLabel: string;
  title: string;
  description: string;
  details?: string[];
  tip?: string;
  actionLabel?: string;
  jumpTarget?: 'web' | 'bot' | 'link';
}

const STANDARD_TOUR_STEPS: TourStep[] = [
  {
    id: 'std-kpi',
    targetElementId: 'hero-kpi-card',
    surfaceTarget: 'web',
    badgeLabel: '1 · Asosiy Ko‘rsatkichlar',
    title: 'Talaba kartasi va jonli ko‘rsatkichlar',
    description:
      'Haftalik darslar soni, faol uyga vazifalar, yaqin imtihonlar va GPA hamda XP reytingingiz shu yerda real vaqtda yangilanadi.',
  },
  {
    id: 'std-schedule',
    targetElementId: 'jadval-bolimi',
    surfaceTarget: 'web',
    badgeLabel: '2 · Aqlli Dars Jadvali',
    title: 'Rasm / PDF import va kunlik qo‘lda kiritish',
    description:
      'Yuqoridan jadval rasmi yoki PDF yuklang — fan («Ona tili», «Matematika»), kun, o‘qituvchi va uyga vazifa avtomatik ajratiladi yoki kunni tanlab qo‘lda qo‘shing.',
  },
  {
    id: 'std-tasks',
    targetElementId: 'vazifalar-bolimi',
    surfaceTarget: 'web',
    badgeLabel: '3 · Vazifa va Imtihon',
    title: 'Uyga vazifalar va imtihon eslatmalari',
    description:
      'Vazifani bajarib +25 XP oling, imtihon kunlarini saqlang va bitta bosish bilan Telegram botingizga stikerli eslatma yuboring.',
  },
  {
    id: 'std-grades',
    targetElementId: 'reyting',
    surfaceTarget: 'web',
    badgeLabel: '4 · Baholar & Reyting',
    title: 'GPA kalkulyatori va peshqadamlar jadvali',
    description:
      'Har bir fan bahosini va kreditini kiriting — GPA avtomatik hisoblanadi hamda guruh va umumiy kursdoshlar reytingidagi o‘rningiz ko‘rinadi.',
  },
  {
    id: 'std-pro',
    targetElementId: 'pro-boyqush-bolimi',
    surfaceTarget: 'web',
    badgeLabel: '5 · Boyqush AI & Pro',
    title: 'Yordamchi Boyqush va o‘qish vositalari',
    description:
      'AI Boyqushdan shaxsiy maslahat so‘rang, Pomodoro taymer (+15 XP), konspektlar, fleshkartalar va GPA maqsad kalkulyatoridan foydalaning.',
  },
  {
    id: 'std-quiz',
    targetElementId: 'viktorina-bolimi',
    surfaceTarget: 'web',
    badgeLabel: '6 · Viktorina Arenasi',
    title: 'Yakka va Telegram Kanal/Guruh bellashuvi',
    description:
      'Dumaloq soniyacha taymer, savol turi (A/B/C/D, Ha/Yo‘q, Mantiq) va 1–30 savol limitini tanlab o‘ynang yoki o‘zingiz savol tuzing — oxirida kim nechta topganini bot kanal/guruhga yuboradi.',
  },
  {
    id: 'std-food',
    targetElementId: 'ovqat-bolimi',
    surfaceTarget: 'web',
    badgeLabel: '7 · Talaba Ovqat',
    title: 'Arzon retseptlar va Jonli Oshxona Studiyasi',
    description:
      'Kunlik byudjetingizga mos 7–14 ming so‘mlik talaba taomlarini tanlang va qozon, gaz olovi, bug‘ hamda masalliqlar animatsiyasi bilan o‘zingiz pishirib +15 XP oling.',
  },
  {
    id: 'std-extra',
    targetElementId: 'goyalar-bolimi',
    surfaceTarget: 'web',
    badgeLabel: '8 · G‘ayritabiiy Studiya',
    title: 'Guruh Ruletkasi, REM Uyqu, Najot va Kapsula',
    description:
      'Navbat tanlash uchun adolatli Guruh Ruletkasi, 90 daqiqalik REM Uyqu hisoblagichi, 4-4-4 nafas Imtihon Najoti va Telegram Vaqt Kapsulasidan foydalaning.',
  },
  {
    id: 'std-bot',
    targetElementId: 'telegram-bot-bolimi',
    surfaceTarget: 'web',
    badgeLabel: '9 · 24/7 Telegram Bot',
    title: '10 tilda tezkor bot va Media/QR himoyasi',
    description:
      'Botda birinchi /start da 10 ta tildan birini tanlang, /profil bilan akkauntingizni ulang — rasm, video, audio, fayl va QR kodlarni xavfsizlik tahlili bilan darhol ko‘rasiz.',
    actionLabel: 'Profilni ulash',
    jumpTarget: 'link',
  },
];

const DEEP_TOUR_STEPS: TourStep[] = [
  {
    id: 'deep-1-header',
    targetElementId: 'header-nav-strip',
    surfaceTarget: 'web',
    badgeLabel: '1 / 16 · Boshqaruv Paneli',
    title: 'Yuqori navigatsiya va tezkor kirish tugmalari',
    description:
      'Saytning eng yuqori qismida barcha bo‘limlar bir qatorda joylashgan — telefonda ham chap-o‘ngga surib istalgan sahifaga darhol o‘tasiz.',
    details: [
      '• «open» logosi bosilsa har doim eng tepaga — Bosh sahifaga qaytasiz.',
      '• Navigatsiya lentasi: Bosh sahifa, Dars jadvali, Vazifalar, Viktorina, Talaba Ovqat, Baholar, Boyqush & Pro va Telegram Bot.',
      '• «Telegram bilan kirish» tugmasi @username va 6/8 xonali bot kodi orqali profilingizni tez ulaydi.',
    ],
    tip: 'Ilovani telefonga o‘rnatish («Yuklab olish») tugmasi panelning pastki qatorida joylashgan va oflaynda ham ishlaydi.',
  },
  {
    id: 'deep-2-kpi',
    targetElementId: 'hero-kpi-card',
    surfaceTarget: 'web',
    badgeLabel: '2 / 16 · Jonli Statistika',
    title: '4 ta asosiy ko‘rsatkich va XP yig‘ish formulasi',
    description:
      'Ushbu 4 ta oyna barcha kiritgan darslaringiz, bajargan vazifalaringiz va baholaringizni avtomatik jamlab ko‘rsatadi.',
    details: [
      '• Haftalik darslar: 6 kunlik jadvaldagi jami darslaringiz soni.',
      '• Faol vazifalar: Hali yopilmagan topshiriqlar va nechta bajarilgani.',
      '• Yaqin imtihonlar: Belgilangan imtihonlar soni va Telegram eslatma holati.',
      '• GPA va Reyting: Baholaringiz asosida 5.0 tizimidagi GPA hamda yig‘ilgan XP ballaringiz.',
    ],
    tip: 'Har bir bajarilgan vazifa +25 XP, fokus yoki taom pishirish +15 XP, viktorina/eslatma +10 XP qo‘shadi.',
  },
  {
    id: 'deep-3-import',
    targetElementId: 'jadval-import-panel',
    surfaceTarget: 'web',
    badgeLabel: '3 / 16 · Aqlli Import',
    title: 'Rasm / PDF / Fayldan avtomatik dars va vazifa o‘qish',
    description:
      'Qo‘lda yozib o‘tirmasdan jadvalingiz rasmi, PDF hujjati yoki matnini yuklang — tizim hamma narsani o‘zi tahlil qiladi.',
    details: [
      '• «Rasm / Fayl / PDF yuklash» tugmasini bosib surat yoki PDF fayl tanlang.',
      '• Tizim fan nomini (masalan, «Ona tili», «Algoritmlar»), hafta kunini, o‘qituvchini va uyga vazifani avtomatik ajratib ko‘rsatadi.',
      '• Ro‘yxatni tekshirib «Hammasini jadvalga qo‘shish» tugmasini bosing.',
    ],
    tip: 'Agar faylda kun yozilmagan bo‘lsa, tanlangan kun yoki joriy hafta kuni avtomatik biriktiriladi.',
  },
  {
    id: 'deep-4-schedule',
    targetElementId: 'jadval-kunlik-panel',
    surfaceTarget: 'web',
    badgeLabel: '4 / 16 · Kunlik Jadval',
    title: 'Hafta kunlari bo‘yicha darslar va qo‘lda dars qo‘shish',
    description:
      'Dushanbadan Shanbagacha har bir kunning darslarini alohida tartibli ko‘ring va tahrirlang.',
    details: [
      '• Kun tugmalarini (Dushanba ... Shanba) bosib o‘sha kun darslarini oching.',
      '• «+ Dars qo‘shish» orqali Fan, O‘qituvchi, Xona, Boshlanish/Tugash soati va Dars turini (Ma’ruza, Amaliyot, Laboratoriya, Seminar) kiriting.',
      '• Har bir dars kartasidagi o‘chirish belgisi bilan eskirgan darsni olib tashlash mumkin.',
    ],
    tip: 'Pastdagi «Keyingi dars» kartasi hozirgi vaqtga eng yaqin darsni va qancha qolganini ko‘rsatadi.',
  },
  {
    id: 'deep-5-tasks',
    targetElementId: 'vazifalar-bolimi',
    surfaceTarget: 'web',
    badgeLabel: '5 / 16 · Vazifa & Imtihon',
    title: 'Uyga vazifalar, imtihon kunlari va Telegram eslatma',
    description:
      'Ikki ichki bo‘lim orqali barcha topshiriqlaringiz va imtihonlaringizni nazorat qiling.',
    details: [
      '• «Uyga vazifalar» tabida chapdagi doirachani bossangiz vazifa bajarilgan deb belgilanadi va darhol +25 XP beriladi.',
      '• «Telegramga yuborish» tugmasi topshiriqni chiroyli stikerli post qilib botingizga jo‘natadi.',
      '• «Imtihon kunlari» tabiga o‘tib imtihon sanasi, soati, auditoriyasi va formatini (Test/Yozma/Og‘zaki) saqlang.',
    ],
    tip: 'Internet o‘chib qolganida ham yuborilgan harakatlar saqlanadi va internet yoqilishi bilan avtomatik Telegramga ketadi.',
  },
  {
    id: 'deep-6-grades',
    targetElementId: 'reyting',
    surfaceTarget: 'web',
    badgeLabel: '6 / 16 · Baholar & Reyting',
    title: 'Baholar jurnali, GPA hisoblash va peshqadamlar',
    description:
      'O‘zlashtirishingizni fan va kreditlar kesimida kuzating hamda guruhdoshlar bilan bellashing.',
    details: [
      '• «+ Baho qo‘shish» orqali fan nomi, nazorat turi (Oraliq/Yakuniy/Joriy), ball (0–100) va kredit sonini kiriting.',
      '• Tizim barcha baholardan og‘irlikli o‘rtacha GPA (5.0 shkala) ni darhol qayta hisoblaydi.',
      '• O‘ngdagi «Peshqadamlar» jadvalida guruhingiz va umumiy reytingdagi o‘rningiz jonli ko‘rinadi.',
    ],
    tip: 'Ko‘proq vazifa va viktorina bajarish XP ballingizni oshirib reytingda 1-o‘ringa chiqaradi.',
  },
  {
    id: 'deep-7-owl',
    targetElementId: 'owl-assistant-panel',
    surfaceTarget: 'web',
    badgeLabel: '7 / 16 · Boyqush AI Ustoz',
    title: 'Sizning darslaringizni biladigan AI Yordamchi Boyqush',
    description:
      'Boyqush oddiy chat emas — u sizning dars jadvalingiz, uyga vazifalaringiz, imtihonlaringiz va baholaringizni ko‘rib turadi.',
    details: [
      '• Tezkor tugmalarni bosing yoki o‘z savolingizni yozing (masalan: «Imtihonga 3 kunlik reja tuz»).',
      '• Matematik misollar, tarjima va tushunarsiz mavzularni ham sodda o‘zbek tilida tushuntirib beradi.',
      '• Javoblar bilan birga mos Boyqush stikerlari ham chiqadi.',
    ],
    tip: 'Telegram botning o‘zida ham «/boyqush savol» yozib xuddi shu ustozdan javob olishingiz mumkin.',
  },
  {
    id: 'deep-8-pro',
    targetElementId: 'pro-tools-panel',
    surfaceTarget: 'web',
    badgeLabel: '8 / 16 · Pro O‘quv Studiyasi',
    title: 'Pomodoro taymer, Konspekt, Fleshkarta va Maqsad GPA',
    description:
      'Samarali o‘qish uchun 4 ta kuchli vosita bitta oynada jamlangan.',
    details: [
      '• Fokus taymer: 25 yoki 50 daqiqa chalg‘imasdan o‘qing — sessiya tugagach +15 XP olasiz.',
      '• Konspektlar: Har bir fan bo‘yicha qisqa qaydlar saqlang.',
      '• Fleshkartalar: Savolni o‘qib kartani aylantiring va «Yodladim» deb belgilang.',
      '• GPA Kalkulyator: Maqsadli GPA ni kiritsangiz keyingi imtihonlarda necha ball olish kerakligini hisoblaydi.',
    ],
    tip: 'Fleshkartalarni Telegram botda ham «/flashcard» buyrug‘i bilan mashq qilish mumkin.',
  },
  {
    id: 'deep-9-quiz-cfg',
    targetElementId: 'viktorina-bolimi',
    surfaceTarget: 'web',
    badgeLabel: '9 / 16 · Viktorina Sozlamalari',
    title: 'Yakka, Kanal/Guruh rejimi, savol turi va limiti',
    description:
      'Viktorinani o‘zingiz yolg‘iz o‘ynashingiz yoki Telegram guruh va kanalingizga jonli musobaqa qilib tashlashingiz mumkin.',
    details: [
      '• Yuqoridan rejimni tanlang: «Yakka o‘ynash», «Kanal / Guruh bilan» yoki «O‘zim savol tuzish».',
      '• Savol turi: «Aralash», «A / B / C / D», «Ha / Yo‘q» yoki «Tezkor Mantiq» misollari.',
      '• Savol limiti: 3, 5, 10, 15, 20 tugmalarini tanlang yoki katakchaga 1 dan 30 gacha istalgan son yozing.',
      '• Dumaloq soniyacha vaqti: Har bir savolga 10s, 15s, 20s yoki 30s bering.',
    ],
    tip: 'Telegram guruh yoki kanalingizda (@kanal_nomi) bellashish uchun botni o‘sha guruh/kanalga admin qilib qo‘ying.',
  },
  {
    id: 'deep-10-quiz-play',
    targetElementId: 'viktorina-bolimi',
    surfaceTarget: 'web',
    badgeLabel: '10 / 16 · Savol Tuzish & Natija',
    title: 'Dumaloq soniyacha, muallif savollari va «Kim nechta topdi?»',
    description:
      'Bellashuv boshlangach har bir qatnashuvchining natijasi soniyasigacha aniq hisoblanadi.',
    details: [
      '• «O‘zim savol tuzish»da 2 talik (Ha/Yo‘q) yoki 4 talik (A/B/C/D) savollar yozib shaxsiy bank yarating.',
      '• O‘yin vaqtida o‘ng tomondagi dumaloq taymer yashil → sariq → qizil rangga o‘tib vaqt tugashi bilan keyingi savolga o‘tadi.',
      '• Barcha savollar tugaganda «Kim nechta topdi?» reytingi avtomatik shakllanadi va guruh/kanalingizga yuboriladi.',
    ],
    tip: 'Tezroq to‘g‘ri javob bergan ishtirokchi qo‘shimcha tezlik ballini qo‘lga kiritadi.',
  },
  {
    id: 'deep-11-food-menu',
    targetElementId: 'ovqat-bolimi',
    surfaceTarget: 'web',
    badgeLabel: '11 / 16 · Talaba Ovqat (30 xil)',
    title: '30 ta talaba taomi, byudjet kiritish va do‘kon savati',
    description:
      'Yotoqxona va ijarada yashovchi talabalar uchun 30 xil haqiqiy o‘zbek va talaba taomlari jamlangan.',
    details: [
      '• «Kunlik byudjet» katagiga o‘zingizdagi pulni (masalan, 30 000 so‘m) kiriting — har bir xarid qolgan pulingizni jonli hisoblaydi.',
      '• Qidiruv va filtr tugmalari («Barchasi», «Go‘shtli», «Tezkor», «Sho‘rva», «Arzon») bilan 30 ta taomdan xohlaganingizni tanlang.',
      '• Har bir taomga qarab do‘kondagi kerakli masalliqlar ro‘yxati, tavsiya etilgan pichoq va suv me’yori avtomatik o‘zgaradi.',
    ],
    tip: 'Istalgan taom kartasini bossangiz, yuqoridagi 3D Oshxona Studiyasi o‘sha taom retsepti bilan darhol qayta yuklanadi.',
  },
  {
    id: 'deep-12-food-studio',
    targetElementId: 'ovqat-bolimi',
    surfaceTarget: 'web',
    badgeLabel: '12 / 16 · 3D Oshxona Studiyasi',
    title: 'Pichoq, to‘g‘rash, rakovina idishidan suv, ziravor va erib aralashish',
    description:
      'Haqiqiy bosqichma-bosqich pishirish studiyasi — barcha harakatlar animatsiya va ovoz bilan ishlaydi.',
    details: [
      '• 1-qadam: 4 xil pichoqdan (Chef, Qassob, Santoku, Tishli) birini tanlang va mahsulotni taxtada asta-sekin bo‘laklab to‘g‘rang (5 bosqich).',
      '• 2-qadam: To‘g‘ralgan mahsulotni bosib/surib qozonga soling. Go‘shtlar ham haqiqiy teksturasi bilan tushadi.',
      '• 3-qadam: O‘ng tomondagi alohida rakovinadan kran orqali shisha SUV IDISHIni to‘ldiring, so‘ng «Qozonga quyish» bilan qozonga olib quying.',
      '• 4-qadam: 8 xil ziravor javonidan (Zira, Tuz, Murch, Paprika, Sarimsoq, Koriandr...) seping va «Aralashtirish» ni bosing — mahsulotlar markazga yig‘ilib, to‘liq erib bir xil quyuq massa bo‘ladi.',
      '• 5-qadam: Taom tayyor bo‘lgach «Suzish» ni bosing — cho‘michda animatsiya bilan o‘zbekcha laganga suziladi (+15 XP).',
    ],
    tip: 'Telegram botning o‘zida ham «/ovqat» yozsangiz xuddi shu arzon retseptlar menyusi ochiladi.',
  },
  {
    id: 'deep-13-wheel-sleep',
    targetElementId: 'goyalar-bolimi',
    surfaceTarget: 'web',
    badgeLabel: '13 / 16 · Ruletka va REM Uyqu',
    title: 'Adolatli Guruh Ruletkasi va 90 daqiqalik REM Uyqu ritmi',
    description:
      'Guruh ishlari va sog‘lom uyqu uchun ikkita noodatiy va juda foydali vosita.',
    details: [
      '• «🎡 Guruh Ruletkasi»: Doskaga kim chiqishini yoki navbatni tanlash uchun ismlarni qo‘shing, g‘ildirakni aylantiring va g‘olibni Telegram guruhga yuboring.',
      '• «😴 REM Uyqu»: Ertalab soat nechada turishingizni kiriting — miya 90 daqiqalik sikl oxirida tetik uyg‘onishi uchun aniq uxlash soatlarini hisoblaydi.',
    ],
    tip: 'REM Uyqu bo‘limidagi «Telegramga eslatma qo‘yish» tugmasi uxlash vaqti haqida xabar beradi.',
  },
  {
    id: 'deep-14-panic-capsule',
    targetElementId: 'goyalar-bolimi',
    surfaceTarget: 'web',
    badgeLabel: '14 / 16 · Imtihon Najoti & Kapsula',
    title: 'Imtihon omon qolish rejimi va Talaba Vaqt Kapsulasi',
    description:
      'Imtihon oldi hayajonini tushirish va kelajakdagi o‘zingizga eslatma-xat muhrlash.',
    details: [
      '• «🆘 Imtihon Najoti»: 4 soniya nafas olish — 4 soniya ushlash — 4 soniya chiqarish animatsiyasi bilan stressni tushirib, 20 daqiqalik tezkor reja chek-listini bajaring.',
      '• «⏳ Vaqt Kapsulasi»: O‘zingizga xat yozib daqiqani belgilang (1 daq – 12 soat) — vaqt kelganda 24/7 Telegram bot o‘sha xatni qaytarib yuboradi.',
    ],
    tip: 'Botda «/ruletka Ali, Vali», «/uyqu 07:30», «/najot Fizika» va «/kapsula 60 Xat» buyruqlari ham ishlaydi.',
  },
  {
    id: 'deep-15-bot-chat',
    targetElementId: 'telegram-bot-bolimi',
    surfaceTarget: 'web',
    badgeLabel: '15 / 16 · 10 Tilli Bot Studio',
    title: 'Birinchi /start da til tanlash, 10 ta til va 15 ta stiker',
    description:
      'Sayt ichidagi Telegram Bot oynasi orqali bot bilan jonli muloqot qiling.',
    details: [
      '• Tepada 10 ta til bayrog‘i (🇺🇿 O‘zbek, 🇷🇺 Rus, 🇬🇧 Ingliz, 🇹🇷 Turk, 🇰🇿 Qozoq, 🇰🇬 Qirg‘iz, 🇹🇯 Tojik, 🇸🇦 Arab, 🇩🇪 Nemis, 🇰🇷 Koreys) bor — bot birinchi /start da ham til tanlashni so‘raydi.',
      '• Pastdagi buyruqlar (/viktorina, /ovqat, /ruletka, /uyqu, /najot, /stikerlar, /yordam) botning barcha funksiyalarini ishga tushiradi.',
      '• O‘ngdagi 15 ta stiker galereyasidan istalgan stikerni Telegramga yuborishingiz mumkin.',
    ],
    tip: 'Chat ID maydoniga o‘z raqamli Telegram ID ingizni (botda /id deb bilib olasiz) kiritsangiz hamma post jonli Telegramingizga boradi.',
  },
  {
    id: 'deep-16-bot-full',
    targetElementId: 'bot-full-studio-view',
    surfaceTarget: 'bot',
    badgeLabel: '16 / 16 · To‘liq Bot & Himoya',
    title: 'Mustaqil Telegram Bot oynasi, Profil Ulash va 24/7 Xavfsizlik',
    description:
      'Eng yuqori «Telegram Bot» tabiga o‘tganingizda to‘liq ekranli Bot Studio va Xavfsizlik Markazi ochiladi.',
    details: [
      '• «Xavfsizlik» bo‘limi: Shubhali linklar, QR kod rasmlari va .apk/.exe fayllarni tekshiradi; zararli bo‘lsa «Ochmang, xavfli!» deb ogohlantiradi.',
      '• «/profil» orqali telefon raqam + kod + 2FA ulasangiz, sizga kimdir rasm, video, audio, fayl yoki QR yuborsa server 24/7 avtomatik o‘zini ko‘rsatib xabar beradi.',
      '• «Admin & Kanallar» bo‘limida majburiy obuna kanallarini qo‘shish va nazorat qilish mumkin.',
    ],
    tip: 'Endi hamma bo‘limlar bo‘yicha to‘liq bilimga egasiz! Yuqoridan «Bosh sahifa» ni tanlab bemalol ishlashni boshlang.',
  },
];

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const OnboardingTourModal: React.FC<OnboardingTourModalProps> = ({
  open,
  initialDeepMode = false,
  onReachedEndStandardPrompt,
  onFinish,
  onFocusStepTarget,
  onJumpToSection,
}) => {
  const [tourMode, setTourMode] = useState<'standard' | 'deep'>(
    initialDeepMode ? 'deep' : 'standard'
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<HighlightRect | null>(null);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    if (open) {
      setTourMode(initialDeepMode ? 'deep' : 'standard');
      setStepIndex(0);
    }
  }, [open, initialDeepMode]);

  const activeSteps = tourMode === 'deep' ? DEEP_TOUR_STEPS : STANDARD_TOUR_STEPS;
  const safeIndex = Math.min(stepIndex, activeSteps.length - 1);
  const step = activeSteps[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === activeSteps.length - 1;

  // Remember once user reaches the final step in standard mode ("Agar tushunmagan bo'lsangiz meni yana bosing")
  useEffect(() => {
    if (open && tourMode === 'standard' && isLast) {
      onReachedEndStandardPrompt?.();
    }
  }, [open, tourMode, isLast, onReachedEndStandardPrompt]);

  const getHeaderHeight = () => {
    const header = document.querySelector('header');
    return header ? Math.ceil(header.getBoundingClientRect().height) : 108;
  };

  const measureTarget = useCallback((elementId: string) => {
    const mobile = window.innerWidth < 640;
    setIsMobileViewport(mobile);

    const el = document.getElementById(elementId);
    if (!el) {
      setRect(null);
      return;
    }

    const r = el.getBoundingClientRect();
    const headerH = elementId === 'header-nav-strip' ? 4 : getHeaderHeight();
    const pad = mobile ? 5 : 8;
    const minTop = elementId === 'header-nav-strip' ? 4 : headerH + 6;
    const rawTop = r.top - pad;
    const clampedTop = Math.max(minTop, Math.min(rawTop, window.innerHeight - 280));
    const clampedLeft = Math.max(8, r.left - pad);
    const maxWidth = Math.min(window.innerWidth - 16, r.width + pad * 2);

    const maxAllowedHeight = mobile
      ? Math.max(100, Math.min(220, window.innerHeight - clampedTop - 300))
      : Math.max(110, Math.min(window.innerHeight * 0.44, window.innerHeight - clampedTop - 32));

    const targetHeight = Math.max(72, Math.min(r.height + pad * 2, maxAllowedHeight));

    setRect({
      top: clampedTop,
      left: clampedLeft,
      width: Math.max(140, maxWidth),
      height: targetHeight,
    });
  }, []);

  useEffect(() => {
    if (!open || !step) return;
    onFocusStepTarget(step.targetElementId, step.surfaceTarget);

    let rafId = 0;
    let stopRafAt = 0;

    const trackFrames = () => {
      measureTarget(step.targetElementId);
      if (performance.now() < stopRafAt) {
        rafId = requestAnimationFrame(trackFrames);
      }
    };

    const scrollToTarget = () => {
      const el = document.getElementById(step.targetElementId);
      if (el) {
        if (step.targetElementId === 'header-nav-strip') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          const headerH = getHeaderHeight();
          const r = el.getBoundingClientRect();
          const targetScrollY = Math.max(0, window.scrollY + r.top - headerH - 12);
          window.scrollTo({ top: targetScrollY, behavior: 'smooth' });
        }
      }
      stopRafAt = performance.now() + 900;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(trackFrames);
    };

    const t1 = setTimeout(scrollToTarget, 110);
    const onViewportChange = () => measureTarget(step.targetElementId);

    window.addEventListener('scroll', onViewportChange, { passive: true });
    window.addEventListener('resize', onViewportChange);

    let observer: ResizeObserver | null = null;
    const el = document.getElementById(step.targetElementId);
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(onViewportChange);
      observer.observe(el);
    }

    return () => {
      clearTimeout(t1);
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onViewportChange);
      window.removeEventListener('resize', onViewportChange);
      observer?.disconnect();
    };
  }, [open, step, onFocusStepTarget, measureTarget]);

  if (!open || !step) return null;

  const handlePrev = () => {
    setStepIndex((i) => Math.max(0, i - 1));
  };

  const handleNext = () => {
    if (isLast) {
      setStepIndex(0);
      onFinish(tourMode);
    } else {
      setStepIndex((i) => Math.min(activeSteps.length - 1, i + 1));
    }
  };

  const handleEnterDeepMode = () => {
    setTourMode('deep');
    setStepIndex(0);
  };

  const handleSwitchMode = (mode: 'standard' | 'deep') => {
    setTourMode(mode);
    setStepIndex(0);
  };

  const handleSkip = () => {
    setStepIndex(0);
    onFinish(tourMode);
  };

  const placeSheetAtTop =
    !isMobileViewport && rect
      ? step.targetElementId === 'header-nav-strip'
        ? false
        : rect.top > window.innerHeight * 0.48
      : false;

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="open platforma bo‘yicha to‘liq tanishtiruv"
    >
      {/* Interactive Spotlight Cutout Ring around the real DOM element */}
      {rect ? (
        <motion.div
          animate={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          }}
          transition={{ type: 'spring', stiffness: 360, damping: 32 }}
          className={`fixed rounded-[26px] border-2 ${
            tourMode === 'deep' ? 'border-amber-400' : 'border-blue-500'
          } shadow-[0_0_0_9999px_rgba(15,23,42,0.58)] pointer-events-none`}
        >
          <motion.div
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className={`absolute -top-3.5 left-4 px-3 py-1 rounded-full text-white text-[11px] font-semibold shadow-lg inline-flex items-center gap-1.5 border ${
              tourMode === 'deep'
                ? 'bg-amber-600 border-amber-300/50'
                : 'bg-blue-600 border-blue-400/50'
            }`}
          >
            {tourMode === 'deep' ? (
              <Layers className="w-3 h-3" />
            ) : (
              <Sparkles className="w-3 h-3" />
            )}
            <span>{step.badgeLabel}</span>
            <ArrowDown className="w-3 h-3" />
          </motion.div>
        </motion.div>
      ) : (
        <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-[2px] pointer-events-none" />
      )}

      {/* Floating Guide Card Anchored Away from Highlighted Target */}
      <div
        className={`fixed inset-x-0 px-3 sm:px-6 flex justify-center pointer-events-none ${
          placeSheetAtTop ? 'top-4 sm:top-6' : 'bottom-3 sm:bottom-6'
        }`}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          className={`pointer-events-auto w-full ${
            tourMode === 'deep' ? 'max-w-[520px]' : 'max-w-[460px]'
          } rounded-[26px] bg-white/95 dark:bg-slate-900/95 border border-white/80 dark:border-slate-700/80 shadow-2xl p-4 sm:p-5 space-y-3 backdrop-blur-xl max-h-[68vh] flex flex-col`}
        >
          {/* Mode Switcher Bar: Tezkor (9) vs Chuqur Batafsil (16) */}
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-100 dark:border-slate-800 shrink-0">
            <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => handleSwitchMode('standard')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-all ${
                  tourMode === 'standard'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Tezkor ({STANDARD_TOUR_STEPS.length})
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('deep')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-all ${
                  tourMode === 'deep'
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <BookOpenCheck className="w-3 h-3" />
                Chuqur batafsil ({DEEP_TOUR_STEPS.length})
              </button>
            </div>

            <span className="text-xs font-mono font-bold tabular-nums text-slate-500 dark:text-slate-400">
              {safeIndex + 1} / {activeSteps.length}
            </span>
          </div>

          {/* Scrollable Step Body */}
          <div className="overflow-y-auto pr-1 space-y-2.5">
            <AnimatePresence mode="wait">
              <motion.div
                key={`body_${tourMode}_${step.id}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="space-y-2"
              >
                <p
                  className={`text-[11px] font-semibold ${
                    tourMode === 'deep'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-blue-600 dark:text-blue-400'
                  }`}
                >
                  {step.badgeLabel}
                </p>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                  {step.title}
                </h3>
                <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {step.description}
                </p>

                {/* Deep-mode bullet-by-bullet detailed guide */}
                {step.details && step.details.length > 0 && (
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-white/10 space-y-1.5">
                    {step.details.map((line, i) => (
                      <p
                        key={i}
                        className="text-[12px] text-slate-700 dark:text-slate-200 leading-relaxed"
                      >
                        {line}
                      </p>
                    ))}
                  </div>
                )}

                {step.tip && (
                  <div className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200/70 dark:border-amber-500/25 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                    <strong>Maslahat:</strong> {step.tip}
                  </div>
                )}

                {/* Standard Tour Prompt: Explicitly instruct pressing Qo'llanma again for deep explanation */}
                {tourMode === 'standard' && isLast && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="p-3.5 rounded-2xl bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-50 dark:from-amber-950/45 dark:to-orange-950/35 border border-amber-300/80 dark:border-amber-500/40 space-y-2.5"
                  >
                    <p className="text-xs sm:text-[13px] font-bold text-amber-950 dark:text-amber-100 leading-snug">
                      Chuqur batafsil o‘rgatishni olish uchun «Qo‘llanma» tugmasini yana bosing!
                    </p>
                    <p className="text-[11px] text-amber-800 dark:text-amber-200 leading-relaxed">
                      «Qo‘llanma» ni yana bossangiz (yoki quyidagi tugmani tanlasangiz), har bir sahifa, har bir tugma va barcha yashirin funksiyagacha ({DEEP_TOUR_STEPS.length} qadamda) chuqur birma-bir detaligacha tushuntirib beraman.
                    </p>
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      type="button"
                      onClick={handleEnterDeepMode}
                      className="w-full min-h-[44px] px-4 py-2 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-md shadow-amber-500/25 inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Qo‘llanmani yana bosish — Chuqur batafsil o‘rgatish
                    </motion.button>
                  </motion.div>
                )}

                {tourMode === 'standard' && !isLast && (
                  <div className="px-3 py-2 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-500/25 flex items-center justify-between gap-2 text-[11px] text-amber-900 dark:text-amber-200">
                    <span>Chuqur batafsil o‘rgatishni olish uchun <strong>«Qo‘llanma»</strong> ni yana bosing.</span>
                    <button
                      type="button"
                      onClick={handleEnterDeepMode}
                      className="shrink-0 font-bold underline decoration-amber-500 cursor-pointer hover:text-amber-700 dark:hover:text-amber-100"
                    >
                      Chuqur
                    </button>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Animated Step Indicator Dots */}
          <div className="flex items-center gap-1 overflow-x-auto py-0.5 shrink-0">
            {activeSteps.map((item, idx) => {
              const active = idx === safeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStepIndex(idx)}
                  aria-label={`${idx + 1}-qadamga o‘tish`}
                  className="py-1 cursor-pointer focus:outline-none shrink-0"
                >
                  <motion.div
                    animate={{
                      width: active ? 20 : 6,
                      backgroundColor: active
                        ? tourMode === 'deep'
                          ? '#d97706'
                          : '#1d4ed8'
                        : 'rgba(148, 163, 184, 0.45)',
                    }}
                    transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                    className="h-[6px] rounded-full"
                  />
                </button>
              );
            })}
          </div>

          {/* Primary Navigation Actions Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 shrink-0">
            <div className="flex items-center gap-2">
              {!isFirst && (
                <button
                  type="button"
                  onClick={handlePrev}
                  className="pro-btn px-3 min-h-[42px] rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Orqaga
                </button>
              )}
              <button
                type="button"
                onClick={handleNext}
                className="pro-btn px-4 min-h-[42px] rounded-2xl bg-slate-900 dark:bg-blue-600 text-white text-xs sm:text-sm font-semibold shadow-lg shadow-slate-900/20 dark:shadow-blue-600/30 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isLast ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{tourMode === 'deep' ? 'Tushundim, yakunlash' : 'Tushundim'}</span>
                  </>
                ) : (
                  <>
                    <span>Keyingi</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
              {step.jumpTarget && onJumpToSection && (
                <button
                  type="button"
                  onClick={() => {
                    onFinish(tourMode);
                    onJumpToSection(step.jumpTarget!);
                  }}
                  className="pro-btn px-3 min-h-[42px] rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5" />
                  {step.actionLabel}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={handleSkip}
              className="min-h-[38px] px-2 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer liquid-transition"
            >
              Yopish
            </button>
          </div>

          <div className="pt-1 border-t border-slate-100 dark:border-slate-800 text-center text-[11px] font-semibold text-slate-400 dark:text-slate-500 shrink-0">
            Talaba | Xavfsizlik bot · open ilova · {tourMode === 'deep' ? 'Chuqur Batafsil Yo‘riqnoma' : 'Tezkor Tanishtiruv'}
          </div>
        </motion.div>
      </div>
    </div>
  );
};
