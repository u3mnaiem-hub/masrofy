// تعديل الوان 999 — Executive Banking Light Mode Palette (Light Mode ONLY)
export const COLORS = {
  // Brand colors — Refined Private Banking Teal-Emerald
  primary: '#0F766E',         // Deep Banking Teal
  primaryDark: '#115E59',     // Executive Deep Pine-Teal
  primaryLight: '#E6F4F1',    // Soft Whisper Teal
  primaryUltraLight: '#F0FAF8',

  // Semantic financial colors
  expense: '#C81E1E',         // Refined Banking Crimson
  expenseLight: '#FDF2F2',
  expenseDark: '#9B1C1C',

  income: '#047857',          // Classic Banking Forest Green
  incomeLight: '#E6F4F1',
  incomeDark: '#065F46',

  warning: '#B45309',         // Muted Banking Amber
  warningLight: '#FEF9EC',

  info: '#1E3A5F',            // Executive Banking Navy
  infoLight: '#EEF2F6',

  // Neutrals & Surfaces — Calm Banking Mist + Crisp White Cards
  background: '#F2F6F4',
  surface: '#FFFFFF',
  surfaceSecondary: '#EDF2F0',
  border: '#DCE5E1',
  borderLight: '#EBF0EE',

  // Typography
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#8392A5',
  textWhite: '#FFFFFF',

  // Accents
  purple: '#5B4B8A',
  purpleLight: '#F3F1FA',
  pink: '#BE185D',
  pinkLight: '#FDF2F8',
  teal: '#0F766E',
  tealLight: '#E6F4F1',
  indigo: '#1E3A5F',
  indigoLight: '#EEF2F6',
};

export const LIGHT_COLORS = { ...COLORS };

// Softened Dark Mode (50% reduced intensity / low-glare eye-friendly surfaces & muted accents)
export const DARK_COLORS = {
  // Muted, calm sage-emerald & warm-slate accents (50% softer than neon)
  primary: '#6FB894',           // Soft Muted Sage-Mint
  primaryDark: '#4F8F71',
  primaryLight: '#1E2A26',      // Calm muted tinted surface
  primaryUltraLight: '#18211E',

  // Semantic financial colors (50% softer contrast)
  expense: '#C48175',           // Soft Muted Terracotta-Coral
  expenseLight: '#281F1E',
  expenseDark: '#A06257',

  income: '#6FB894',            // Soft Muted Sage-Mint
  incomeLight: '#1E2A26',
  incomeDark: '#4F8F71',

  warning: '#C4A36C',           // Soft Muted Sand-Amber
  warningLight: '#27231B',

  info: '#74AEB4',              // Soft Muted Slate-Teal
  infoLight: '#1B2729',

  // Softened Dark Charcoal-Slate Surfaces (gentle contrast, zero harsh black/neon)
  background: '#151A19',        // Calm Soft Charcoal Canvas
  surface: '#1D2422',           // Soft Elevated Card Surface
  surfaceSecondary: '#242D2A',  // Soft Inner Pill / Input Surface
  border: '#313D3A',            // Subtle Soft Border
  borderLight: '#283330',

  // Gentle Eye-Friendly Typography
  textPrimary: '#CFD9D6',       // Soft Warm Off-White (50% less harsh glare)
  textSecondary: '#8F9E9A',     // Calm Muted Sage-Gray
  textMuted: '#687673',
  textWhite: '#E2E9E7',

  // Harmonized Soft Accents
  purple: '#74AEB4',
  purpleLight: '#1C2729',
  pink: '#C48175',
  pinkLight: '#281F1E',
  teal: '#74AEB4',
  tealLight: '#1B2729',
  indigo: '#74AEB4',
  indigoLight: '#1C2729',
};

// 1980s Olive Monochrome Computer Screen Palette (Optional Dark Mode Style in Settings)
export const DARK_COLORS_OLIVE_80S = {
  primary: '#97A965',           // Classic 80s Soft Olive Phosphor
  primaryDark: '#6D7D43',
  primaryLight: '#212918',
  primaryUltraLight: '#181F11',

  expense: '#839455',           // Medium Olive
  expenseLight: '#1D2415',
  expenseDark: '#62713B',

  income: '#ABB97A',            // Soft Bright Olive
  incomeLight: '#212918',
  incomeDark: '#7C8D4E',

  warning: '#A0B16D',           // Pale Olive
  warningLight: '#222A19',

  info: '#8FA05E',              // Crisp Soft Olive
  infoLight: '#1E2516',

  // 1980s Olive Monochrome CRT Surfaces (gentle low-glare olive tones)
  background: '#11150D',        // Deep Soft Olive-Black CRT
  surface: '#181E12',           // Dark Olive Panel
  surfaceSecondary: '#212918',  // Elevated Olive Panel
  border: '#3D4B2B',            // Retro Olive Border
  borderLight: '#2C371F',

  // Gentle Phosphor Olive Typography
  textPrimary: '#BDCB8F',       // Soft Olive Phosphor Text
  textSecondary: '#87965B',     // Secondary Olive Text
  textMuted: '#606D3F',         // Dimmed Olive Text
  textWhite: '#D2DEA8',

  purple: '#92A460',
  purpleLight: '#1E2616',
  pink: '#839455',
  pinkLight: '#1D2415',
  teal: '#97A965',
  tealLight: '#202817',
  indigo: '#8FA05E',
  indigoLight: '#1E2616',
};

// Top Action Bar Color Presets (Default: Dark Navy Blue with Beige text)
export const TOOLBAR_COLOR_PRESETS = {
  navy: {
    id: 'navy',
    nameAr: 'أزرق غامق (افتراضي)',
    nameEn: 'Dark Navy Blue (Default)',
    bg: '#1E3A5F',
    border: '#2C4E7E',
    text: '#F5E6C8',
  },
  crimson: {
    id: 'crimson',
    nameAr: 'قرمزي غامق',
    nameEn: 'Deep Crimson',
    bg: '#7F1D1D',
    border: '#991B1B',
    text: '#F5E6C8',
  },
  teal: {
    id: 'teal',
    nameAr: 'أخضر بنكي',
    nameEn: 'Banking Teal',
    bg: '#115E59',
    border: '#0F766E',
    text: '#F5E6C8',
  },
  charcoal: {
    id: 'charcoal',
    nameAr: 'رمادي فحمي',
    nameEn: 'Charcoal Slate',
    bg: '#334155',
    border: '#475569',
    text: '#F5E6C8',
  },
  brown: {
    id: 'brown',
    nameAr: 'بني كلاسيكي',
    nameEn: 'Classic Brown',
    bg: '#5C3A21',
    border: '#7C4D2B',
    text: '#F5E6C8',
  },
  purple: {
    id: 'purple',
    nameAr: 'بنفسجي ملكي',
    nameEn: 'Royal Purple',
    bg: '#4C1D95',
    border: '#6D28D9',
    text: '#F5E6C8',
  },
  mutedSlate: {
    id: 'mutedSlate',
    nameAr: 'رمادي أزرق هادئ',
    nameEn: 'Muted Slate',
    bg: '#3B4F63',
    border: '#52687E',
    text: '#E8EDF2',
  },
  softOlive: {
    id: 'softOlive',
    nameAr: 'زيتوني هادئ',
    nameEn: 'Soft Olive',
    bg: '#4B5734',
    border: '#637246',
    text: '#EDF2DF',
  },
  calmSage: {
    id: 'calmSage',
    nameAr: 'أخضر ميرمية هادئ',
    nameEn: 'Calm Sage',
    bg: '#3B5C4E',
    border: '#507867',
    text: '#E6F0EB',
  },
  warmTaupe: {
    id: 'warmTaupe',
    nameAr: 'رملي دافئ هادئ',
    nameEn: 'Warm Taupe',
    bg: '#5E5044',
    border: '#786758',
    text: '#F2ECE6',
  },
  skyPastel: {
    id: 'skyPastel',
    nameAr: 'سماوي فاتح ☁️',
    nameEn: 'Light Sky ☁️',
    bg: '#E0F2FE',
    border: '#7DD3FC',
    text: '#0C4A6E',
  },
  mintPastel: {
    id: 'mintPastel',
    nameAr: 'نعناعي فاتح 🌱',
    nameEn: 'Light Mint 🌱',
    bg: '#D1FAE5',
    border: '#6EE7B7',
    text: '#064E3B',
  },
  lavenderPastel: {
    id: 'lavenderPastel',
    nameAr: 'لافندر فاتح 💜',
    nameEn: 'Light Lavender 💜',
    bg: '#EDE9FE',
    border: '#C4B5FD',
    text: '#4C1D95',
  },
  peachPastel: {
    id: 'peachPastel',
    nameAr: 'خوخي فاتح 🍑',
    nameEn: 'Light Peach 🍑',
    bg: '#FFEDD5',
    border: '#FDBA74',
    text: '#7C2D12',
  },
};

export const NEON_GLOW = {
  subtle: {
    shadowColor: '#6FB894',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 4,
  },
  soft: {
    shadowColor: '#6FB894',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.10,
    shadowRadius: 5,
    elevation: 3,
  },
  cyan: {
    shadowColor: '#74AEB4',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  coral: {
    shadowColor: '#C48175',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
};

export const COLOR_PALETTES = {
  // === Warm Minimalist Cream Theme (inspired by Planora preview) ===
  warmCream: {
    id: 'warmCream',
    nameAr: 'كريمي دافئ 🤍',
    nameEn: 'Warm Cream',
    primary: '#1D3B34',
    primaryDark: '#122722',
    primaryLight: '#ECE6DA',
    primaryUltraLight: '#F3EFE7',
    canvasBg: '#F3EFE7',
    isLightTone: true,
    gradientStops: ['#F7F4EE', '#F3EFE7', '#E9E2D4'],
    cardGradientStops: ['#FCFBF8', '#F7F3EC', '#ECE6DA'],
    heroGradientStops: ['#1D3B34', '#2A4F46', '#917B62'],
    darkPrimary: '#B8A890',
    darkPrimaryDark: '#8E7D65',
    darkPrimaryLight: '#28241E',
    darkCanvasBg: '#161411',
    darkCardBg: '#201D18',
    darkGradientStops: ['#161411', '#1D1A15', '#25211A'],
    darkCardGradientStops: ['#201D18', '#27231C', '#302B22'],
    darkHeroGradientStops: ['#1D3B34', '#2A4F46', '#917B62'],
  },
  // === U3m Alarm Classic / Rich Themes (6) ===
  emerald: {
    id: 'emerald',
    nameAr: 'أخضر زمردي 💎',
    nameEn: 'Emerald',
    primary: '#059669',
    primaryDark: '#064E3B',
    primaryLight: '#D1FAE5',
    primaryUltraLight: '#ECFDF5',
    canvasBg: '#ECFDF5',
    gradientStops: ['#ECFDF5', '#D1FAE5', '#A7F3D0'],
    cardGradientStops: ['#FFFFFF', '#F2FDF8', '#D1FAE5'],
    heroGradientStops: ['#059669', '#0D9488', '#34D399'],
    darkPrimary: '#34D399',
    darkPrimaryDark: '#059669',
    darkPrimaryLight: '#102A23',
    darkCanvasBg: '#071A15',
    darkCardBg: '#102A23',
    darkGradientStops: ['#071A15', '#09231D', '#0B2B25'],
    darkCardGradientStops: ['#102A23', '#0D261F', '#0A4A42'],
    darkHeroGradientStops: ['#062E24', '#0A4A42', '#34D399'],
  },
  royalBlue: {
    id: 'royalBlue',
    nameAr: 'أزرق ملكي 👑',
    nameEn: 'Royal Blue',
    primary: '#1D4ED8',
    primaryDark: '#0F2B66',
    primaryLight: '#DBEAFE',
    primaryUltraLight: '#EFF3F9',
    canvasBg: '#EFF3F9',
    gradientStops: ['#EFF3F9', '#DBEAFE', '#BFDBFE'],
    cardGradientStops: ['#FFFFFF', '#F3F7FD', '#DBEAFE'],
    heroGradientStops: ['#1D4ED8', '#0284C7', '#60A5FA'],
    darkPrimary: '#60A5FA',
    darkPrimaryDark: '#1D4ED8',
    darkPrimaryLight: '#152036',
    darkCanvasBg: '#0A101F',
    darkCardBg: '#152036',
    darkGradientStops: ['#0A101F', '#0E1931', '#112142'],
    darkCardGradientStops: ['#152036', '#142646', '#163566'],
    darkHeroGradientStops: ['#0E1A33', '#163566', '#60A5FA'],
  },
  purple: {
    id: 'purple',
    nameAr: 'بنفسجي ملكي 💜',
    nameEn: 'Purple',
    primary: '#7C3AED',
    primaryDark: '#3B0764',
    primaryLight: '#EDE9FE',
    primaryUltraLight: '#F5F3FF',
    canvasBg: '#F5F3FF',
    gradientStops: ['#F5F3FF', '#EDE9FE', '#DDD6FE'],
    cardGradientStops: ['#FFFFFF', '#F8F5FF', '#EDE9FE'],
    heroGradientStops: ['#7C3AED', '#9333EA', '#A78BFA'],
    darkPrimary: '#A78BFA',
    darkPrimaryDark: '#7C3AED',
    darkPrimaryLight: '#1E1330',
    darkCanvasBg: '#120A1E',
    darkCardBg: '#1E1330',
    darkGradientStops: ['#120A1E', '#190E2B', '#211238'],
    darkCardGradientStops: ['#1E1330', '#2B1648', '#42196E'],
    darkHeroGradientStops: ['#230E3B', '#42196E', '#A78BFA'],
  },
  sunsetOrange: {
    id: 'sunsetOrange',
    nameAr: 'برتقالي غروب 🌅',
    nameEn: 'Sunset',
    primary: '#EA580C',
    primaryDark: '#7C2D12',
    primaryLight: '#FFEDD5',
    primaryUltraLight: '#FFF7ED',
    canvasBg: '#FFF7ED',
    gradientStops: ['#FFF7ED', '#FFEDD5', '#FED7AA'],
    cardGradientStops: ['#FFFFFF', '#FFF9F2', '#FFEDD5'],
    heroGradientStops: ['#EA580C', '#D97706', '#FB923C'],
    darkPrimary: '#FB923C',
    darkPrimaryDark: '#EA580C',
    darkPrimaryLight: '#2A160D',
    darkCanvasBg: '#1A0D07',
    darkCardBg: '#2A160D',
    darkGradientStops: ['#1A0D07', '#241209', '#2D160B'],
    darkCardGradientStops: ['#2A160D', '#3E1C0E', '#6B2810'],
    darkHeroGradientStops: ['#3A1609', '#6B2810', '#FB923C'],
  },
  crimsonRose: {
    id: 'crimsonRose',
    nameAr: 'أحمر ياقوتي 🌹',
    nameEn: 'Crimson',
    primary: '#E11D48',
    primaryDark: '#881337',
    primaryLight: '#FFE4E6',
    primaryUltraLight: '#FFF1F2',
    canvasBg: '#FFF1F2',
    gradientStops: ['#FFF1F2', '#FFE4E6', '#FECDD3'],
    cardGradientStops: ['#FFFFFF', '#FFF5F6', '#FFE4E6'],
    heroGradientStops: ['#E11D48', '#DB2777', '#FB7185'],
    darkPrimary: '#FB7185',
    darkPrimaryDark: '#E11D48',
    darkPrimaryLight: '#2B101A',
    darkCanvasBg: '#1A080E',
    darkCardBg: '#2B101A',
    darkGradientStops: ['#1A080E', '#250A14', '#2F0D1A'],
    darkCardGradientStops: ['#2B101A', '#3F1122', '#691230'],
    darkHeroGradientStops: ['#3B0B1B', '#691230', '#FB7185'],
  },
  oceanTeal: {
    id: 'oceanTeal',
    nameAr: 'فيروزي محيطي 🌊',
    nameEn: 'Ocean Teal',
    primary: '#0D9488',
    primaryDark: '#134E4A',
    primaryLight: '#CCFBF1',
    primaryUltraLight: '#F0FDFA',
    canvasBg: '#F0FDFA',
    gradientStops: ['#F0FDFA', '#CCFBF1', '#99F6E4'],
    cardGradientStops: ['#FFFFFF', '#F3FEFC', '#CCFBF1'],
    heroGradientStops: ['#0D9488', '#0284C7', '#2DD4BF'],
    darkPrimary: '#2DD4BF',
    darkPrimaryDark: '#0D9488',
    darkPrimaryLight: '#112A29',
    darkCanvasBg: '#071A19',
    darkCardBg: '#112A29',
    darkGradientStops: ['#071A19', '#092123', '#0A282D'],
    darkCardGradientStops: ['#112A29', '#0F323B', '#0D3D59'],
    darkHeroGradientStops: ['#0B2E2C', '#0D3D59', '#2DD4BF'],
  },

  // === U3m Alarm 18 Light & Pastel Themes ===
  skyMist: {
    id: 'skyMist',
    isLightTone: true,
    nameAr: 'سماوي فاتح ☁️',
    nameEn: 'Soft Sky',
    primary: '#0284C7',
    primaryDark: '#0C4A6E',
    primaryLight: '#BAE6FD',
    primaryUltraLight: '#F0F9FF',
    canvasBg: '#E0F2FE',
    gradientStops: ['#E0F2FE', '#F0F9FF', '#CCFBF1'],
    cardGradientStops: ['#FFFFFF', '#F0F9FF', '#BAE6FD'],
    heroGradientStops: ['#0284C7', '#0D9488', '#7DD3FC'],
    darkPrimary: '#7DD3FC',
    darkPrimaryDark: '#0284C7',
    darkPrimaryLight: '#102A42',
    darkCanvasBg: '#081929',
    darkCardBg: '#102A42',
    darkGradientStops: ['#081929', '#0B2135', '#0E2942'],
    darkCardGradientStops: ['#102A42', '#113A57', '#134E6F'],
    darkHeroGradientStops: ['#0C2D48', '#134E6F', '#7DD3FC'],
  },
  mintBreeze: {
    id: 'mintBreeze',
    isLightTone: true,
    nameAr: 'نعناعي فاتح 🌱',
    nameEn: 'Mint Light',
    primary: '#059669',
    primaryDark: '#064E3B',
    primaryLight: '#A7F3D0',
    primaryUltraLight: '#ECFDF5',
    canvasBg: '#D1FAE5',
    gradientStops: ['#D1FAE5', '#ECFDF5', '#E0F2FE'],
    cardGradientStops: ['#FFFFFF', '#ECFDF5', '#A7F3D0'],
    heroGradientStops: ['#059669', '#0284C7', '#6EE7B7'],
    darkPrimary: '#6EE7B7',
    darkPrimaryDark: '#059669',
    darkPrimaryLight: '#113127',
    darkCanvasBg: '#071E17',
    darkCardBg: '#113127',
    darkGradientStops: ['#071E17', '#0A271E', '#0D3025'],
    darkCardGradientStops: ['#113127', '#104435', '#105944'],
    darkHeroGradientStops: ['#0B3529', '#105944', '#6EE7B7'],
  },
  lavenderGlow: {
    id: 'lavenderGlow',
    isLightTone: true,
    nameAr: 'لافندر فاتح 💜',
    nameEn: 'Soft Lavender',
    primary: '#7C3AED',
    primaryDark: '#3B0764',
    primaryLight: '#E9D5FF',
    primaryUltraLight: '#FAF5FF',
    canvasBg: '#EDE9FE',
    gradientStops: ['#EDE9FE', '#FAF5FF', '#FCE7F3'],
    cardGradientStops: ['#FFFFFF', '#FAF5FF', '#E9D5FF'],
    heroGradientStops: ['#7C3AED', '#EC4899', '#C4B5FD'],
    darkPrimary: '#C4B5FD',
    darkPrimaryDark: '#7C3AED',
    darkPrimaryLight: '#23133A',
    darkCanvasBg: '#160B26',
    darkCardBg: '#23133A',
    darkGradientStops: ['#160B26', '#1D0E31', '#24123D'],
    darkCardGradientStops: ['#23133A', '#321955', '#47217A'],
    darkHeroGradientStops: ['#2B144A', '#47217A', '#C4B5FD'],
  },
  warmSand: {
    id: 'warmSand',
    isLightTone: true,
    nameAr: 'ذهبي فاتح ☀️',
    nameEn: 'Warm Gold',
    primary: '#D97706',
    primaryDark: '#713F12',
    primaryLight: '#FEF08A',
    primaryUltraLight: '#FFFBEB',
    canvasBg: '#FEF9C3',
    gradientStops: ['#FEF9C3', '#FFFBEB', '#FFEDD5'],
    cardGradientStops: ['#FFFFFF', '#FFFBEB', '#FEF08A'],
    heroGradientStops: ['#D97706', '#EA580C', '#FDE047'],
    darkPrimary: '#FCD34D',
    darkPrimaryDark: '#D97706',
    darkPrimaryLight: '#2E1B0A',
    darkCanvasBg: '#1C1005',
    darkCardBg: '#2E1B0A',
    darkGradientStops: ['#1C1005', '#241406', '#2D1908'],
    darkCardGradientStops: ['#2E1B0A', '#44260C', '#63370E'],
    darkHeroGradientStops: ['#3B2108', '#63370E', '#FCD34D'],
  },
  pearlIce: {
    id: 'pearlIce',
    isLightTone: true,
    nameAr: 'لؤلؤي ثلجي ❄️',
    nameEn: 'Pearl Ice',
    primary: '#2563EB',
    primaryDark: '#0F2B66',
    primaryLight: '#E0F2FE',
    primaryUltraLight: '#F8FAFC',
    canvasBg: '#DBEAFE',
    gradientStops: ['#DBEAFE', '#F8FAFC', '#FAE8FF'],
    cardGradientStops: ['#FFFFFF', '#F8FAFC', '#E0F2FE'],
    heroGradientStops: ['#2563EB', '#A855F7', '#93C5FD'],
    darkPrimary: '#93C5FD',
    darkPrimaryDark: '#2563EB',
    darkPrimaryLight: '#13253F',
    darkCanvasBg: '#081221',
    darkCardBg: '#13253F',
    darkGradientStops: ['#081221', '#0B192E', '#0F213B'],
    darkCardGradientStops: ['#13253F', '#152F51', '#173B66'],
    darkHeroGradientStops: ['#0F2544', '#173B66', '#93C5FD'],
  },
  peachBlossom: {
    id: 'peachBlossom',
    isLightTone: true,
    nameAr: 'خوخي ناعم 🍑',
    nameEn: 'Peach Blossom',
    primary: '#EA580C',
    primaryDark: '#7C2D12',
    primaryLight: '#FFEDD5',
    primaryUltraLight: '#FFFBF7',
    canvasBg: '#FFEDD5',
    gradientStops: ['#FFEDD5', '#FFFBF7', '#FFE4E6'],
    cardGradientStops: ['#FFFFFF', '#FFFBF7', '#FFEDD5'],
    heroGradientStops: ['#EA580C', '#E11D48', '#FDBA74'],
    darkPrimary: '#FDBA74',
    darkPrimaryDark: '#EA580C',
    darkPrimaryLight: '#2B1710',
    darkCanvasBg: '#1A0D08',
    darkCardBg: '#2B1710',
    darkGradientStops: ['#1A0D08', '#22100E', '#291314'],
    darkCardGradientStops: ['#2B1710', '#3C1B1B', '#52202A'],
    darkHeroGradientStops: ['#3D1C0E', '#52202A', '#FDBA74'],
  },
  babyPink: {
    id: 'babyPink',
    isLightTone: true,
    nameAr: 'وردي فاتح 🌸',
    nameEn: 'Soft Pink',
    primary: '#DB2777',
    primaryDark: '#831843',
    primaryLight: '#FCE7F3',
    primaryUltraLight: '#FFF7FA',
    canvasBg: '#FCE7F3',
    gradientStops: ['#FCE7F3', '#FFF7FA', '#EDE9FE'],
    cardGradientStops: ['#FFFFFF', '#FFF7FA', '#FCE7F3'],
    heroGradientStops: ['#DB2777', '#8B5CF6', '#F9A8D4'],
    darkPrimary: '#F9A8D4',
    darkPrimaryDark: '#DB2777',
    darkPrimaryLight: '#2D1122',
    darkCanvasBg: '#1A0813',
    darkCardBg: '#2D1122',
    darkGradientStops: ['#1A0813', '#1F0B1B', '#230D24'],
    darkCardGradientStops: ['#2D1122', '#311432', '#351745'],
    darkHeroGradientStops: ['#3D1029', '#351745', '#F9A8D4'],
  },
  sunshineLemon: {
    id: 'sunshineLemon',
    isLightTone: true,
    nameAr: 'ليموني مشرق 🍋',
    nameEn: 'Soft Sunshine',
    primary: '#CA8A04',
    primaryDark: '#713F12',
    primaryLight: '#FEF9C3',
    primaryUltraLight: '#FFFDF4',
    canvasBg: '#FEF9C3',
    gradientStops: ['#FEF9C3', '#FFFDF4', '#DCFCE7'],
    cardGradientStops: ['#FFFFFF', '#FFFDF4', '#FEF9C3'],
    heroGradientStops: ['#CA8A04', '#16A34A', '#FEF08A'],
    darkPrimary: '#FDE047',
    darkPrimaryDark: '#CA8A04',
    darkPrimaryLight: '#2B200A',
    darkCanvasBg: '#191205',
    darkCardBg: '#2B200A',
    darkGradientStops: ['#191205', '#1F1506', '#261907'],
    darkCardGradientStops: ['#2B200A', '#3A240A', '#4B280A'],
    darkHeroGradientStops: ['#3A2A08', '#4B280A', '#FDE047'],
  },
  aquaBreeze: {
    id: 'aquaBreeze',
    isLightTone: true,
    nameAr: 'أكوا فاتح 💧',
    nameEn: 'Aqua Breeze',
    primary: '#0891B2',
    primaryDark: '#164E63',
    primaryLight: '#CFFAFE',
    primaryUltraLight: '#F0FDFA',
    canvasBg: '#CFFAFE',
    gradientStops: ['#CFFAFE', '#F0FDFA', '#E0E7FF'],
    cardGradientStops: ['#FFFFFF', '#F0FDFA', '#CFFAFE'],
    heroGradientStops: ['#0891B2', '#6366F1', '#67E8F9'],
    darkPrimary: '#67E8F9',
    darkPrimaryDark: '#0891B2',
    darkPrimaryLight: '#102A33',
    darkCanvasBg: '#06191F',
    darkCardBg: '#102A33',
    darkGradientStops: ['#06191F', '#081B27', '#0A1D2E'],
    darkCardGradientStops: ['#102A33', '#0F2B3F', '#0F2C4C'],
    darkHeroGradientStops: ['#0B323D', '#0F2C4C', '#67E8F9'],
  },
  pistachioLight: {
    id: 'pistachioLight',
    isLightTone: true,
    nameAr: 'فستقي فاتح 🌿',
    nameEn: 'Soft Pistachio',
    primary: '#16A34A',
    primaryDark: '#14532D',
    primaryLight: '#DCFCE7',
    primaryUltraLight: '#F7FEE7',
    canvasBg: '#DCFCE7',
    gradientStops: ['#DCFCE7', '#F7FEE7', '#FEF9C3'],
    cardGradientStops: ['#FFFFFF', '#F7FEE7', '#DCFCE7'],
    heroGradientStops: ['#16A34A', '#CA8A04', '#86EFAC'],
    darkPrimary: '#86EFAC',
    darkPrimaryDark: '#16A34A',
    darkPrimaryLight: '#102E1E',
    darkCanvasBg: '#061B10',
    darkCardBg: '#102E1E',
    darkGradientStops: ['#061B10', '#081E17', '#09211D'],
    darkCardGradientStops: ['#102E1E', '#0E3329', '#0C3836'],
    darkHeroGradientStops: ['#0B3520', '#0C3836', '#86EFAC'],
  },
  lilacCloud: {
    id: 'lilacCloud',
    isLightTone: true,
    nameAr: 'ليلكي ناعم 🪻',
    nameEn: 'Lilac Cloud',
    primary: '#7C3AED',
    primaryDark: '#4C1D95',
    primaryLight: '#F3E8FF',
    primaryUltraLight: '#FCF9FF',
    canvasBg: '#F3E8FF',
    gradientStops: ['#F3E8FF', '#FCF9FF', '#E0F2FE'],
    cardGradientStops: ['#FFFFFF', '#FCF9FF', '#F3E8FF'],
    heroGradientStops: ['#7C3AED', '#0284C7', '#D8B4FE'],
    darkPrimary: '#D8B4FE',
    darkPrimaryDark: '#7C3AED',
    darkPrimaryLight: '#23133A',
    darkCanvasBg: '#140A24',
    darkCardBg: '#23133A',
    darkGradientStops: ['#140A24', '#1A0B24', '#200C24'],
    darkCardGradientStops: ['#23133A', '#30143A', '#41143A'],
    darkHeroGradientStops: ['#2B144A', '#41143A', '#D8B4FE'],
  },
  cloudSilver: {
    id: 'cloudSilver',
    isLightTone: true,
    nameAr: 'فضي سحابي 🌫️',
    nameEn: 'Cloud Silver',
    primary: '#475569',
    primaryDark: '#0F172A',
    primaryLight: '#F1F5F9',
    primaryUltraLight: '#F8FAFC',
    canvasBg: '#E2E8F0',
    gradientStops: ['#E2E8F0', '#F8FAFC', '#E0F2FE'],
    cardGradientStops: ['#FFFFFF', '#F8FAFC', '#E2E8F0'],
    heroGradientStops: ['#475569', '#0284C7', '#CBD5E1'],
    darkPrimary: '#CBD5E1',
    darkPrimaryDark: '#475569',
    darkPrimaryLight: '#1A2538',
    darkCanvasBg: '#0B111D',
    darkCardBg: '#1A2538',
    darkGradientStops: ['#0B111D', '#111928', '#162033'],
    darkCardGradientStops: ['#1A2538', '#253245', '#334155'],
    darkHeroGradientStops: ['#1E293B', '#334155', '#CBD5E1'],
  },
  cottonCandy: {
    id: 'cottonCandy',
    isLightTone: true,
    nameAr: 'غزل البنات 🍬',
    nameEn: 'Cotton Candy',
    primary: '#EC4899',
    primaryDark: '#831843',
    primaryLight: '#F5D0FE',
    primaryUltraLight: '#FAF5FF',
    canvasBg: '#FCE7F3',
    gradientStops: ['#FCE7F3', '#FAF5FF', '#DBEAFE'],
    cardGradientStops: ['#FFFFFF', '#FAF5FF', '#F5D0FE'],
    heroGradientStops: ['#EC4899', '#38BDF8', '#FBCFE8'],
    darkPrimary: '#F472B6',
    darkPrimaryDark: '#EC4899',
    darkPrimaryLight: '#281229',
    darkCanvasBg: '#1A0918',
    darkCardBg: '#281229',
    darkGradientStops: ['#1A0918', '#131226', '#0C1C33'],
    darkCardGradientStops: ['#281229', '#1D203C', '#123052'],
    darkHeroGradientStops: ['#3B122E', '#123052', '#F472B6'],
  },
  vanillaCream: {
    id: 'vanillaCream',
    isLightTone: true,
    nameAr: 'فانيليا كريمي 🍦',
    nameEn: 'Vanilla Cream',
    primary: '#D97706',
    primaryDark: '#78350F',
    primaryLight: '#FFFBEB',
    primaryUltraLight: '#FFFDF7',
    canvasBg: '#FEF3C7',
    gradientStops: ['#FEF3C7', '#FFFDF7', '#FFEDD5'],
    cardGradientStops: ['#FFFFFF', '#FFFDF7', '#FEF3C7'],
    heroGradientStops: ['#D97706', '#FB923C', '#FDE68A'],
    darkPrimary: '#FCD34D',
    darkPrimaryDark: '#D97706',
    darkPrimaryLight: '#2B1D0D',
    darkCanvasBg: '#1A1106',
    darkCardBg: '#2B1D0D',
    darkGradientStops: ['#1A1106', '#221508', '#2B180A'],
    darkCardGradientStops: ['#2B1D0D', '#3D220D', '#52280D'],
    darkHeroGradientStops: ['#3A240A', '#52280D', '#FCD34D'],
  },
  morningDew: {
    id: 'morningDew',
    isLightTone: true,
    nameAr: 'ندى الصباح 🌅',
    nameEn: 'Morning Dew',
    primary: '#059669',
    primaryDark: '#065F46',
    primaryLight: '#CCFBF1',
    primaryUltraLight: '#F0FDFA',
    canvasBg: '#D1FAE5',
    gradientStops: ['#D1FAE5', '#F0FDFA', '#DBEAFE'],
    cardGradientStops: ['#FFFFFF', '#F0FDFA', '#CCFBF1'],
    heroGradientStops: ['#059669', '#0EA5E9', '#A7F3D0'],
    darkPrimary: '#6EE7B7',
    darkPrimaryDark: '#059669',
    darkPrimaryLight: '#102C25',
    darkCanvasBg: '#061B15',
    darkCardBg: '#102C25',
    darkGradientStops: ['#061B15', '#091C22', '#0B1C30'],
    darkCardGradientStops: ['#102C25', '#102C37', '#0F2D4D'],
    darkHeroGradientStops: ['#0A3327', '#0F2D4D', '#6EE7B7'],
  },
  apricotGlow: {
    id: 'apricotGlow',
    isLightTone: true,
    nameAr: 'مشمشي مضيء 🍊',
    nameEn: 'Apricot Glow',
    primary: '#EA580C',
    primaryDark: '#7C2D12',
    primaryLight: '#FECACA',
    primaryUltraLight: '#FFF1F2',
    canvasBg: '#FFEDD5',
    gradientStops: ['#FFEDD5', '#FFF1F2', '#FCE7F3'],
    cardGradientStops: ['#FFFFFF', '#FFF1F2', '#FECACA'],
    heroGradientStops: ['#EA580C', '#F43F5E', '#FDBA74'],
    darkPrimary: '#FDBA74',
    darkPrimaryDark: '#EA580C',
    darkPrimaryLight: '#2F1711',
    darkCanvasBg: '#1D0D07',
    darkCardBg: '#2F1711',
    darkGradientStops: ['#1D0D07', '#230C0F', '#290B17'],
    darkCardGradientStops: ['#2F1711', '#3E151C', '#4F1329'],
    darkHeroGradientStops: ['#421C0A', '#4F1329', '#FDBA74'],
  },
  roseQuartz: {
    id: 'roseQuartz',
    isLightTone: true,
    nameAr: 'روز كوارتز 🌷',
    nameEn: 'Rose Quartz',
    primary: '#E11D48',
    primaryDark: '#881337',
    primaryLight: '#FCE7F3',
    primaryUltraLight: '#FFF5F7',
    canvasBg: '#FFE4E6',
    gradientStops: ['#FFE4E6', '#FFF5F7', '#F3E8FF'],
    cardGradientStops: ['#FFFFFF', '#FFF5F7', '#FCE7F3'],
    heroGradientStops: ['#E11D48', '#A855F7', '#FECDD3'],
    darkPrimary: '#FDA4AF',
    darkPrimaryDark: '#E11D48',
    darkPrimaryLight: '#2D101E',
    darkCanvasBg: '#1C0710',
    darkCardBg: '#2D101E',
    darkGradientStops: ['#1C0710', '#1E0920', '#1F0C30'],
    darkCardGradientStops: ['#2D101E', '#301233', '#33144D'],
    darkHeroGradientStops: ['#420E20', '#33144D', '#FDA4AF'],
  },
  glacierWhite: {
    id: 'glacierWhite',
    isLightTone: true,
    nameAr: 'أبيض جليدي 🧊',
    nameEn: 'Glacier White',
    primary: '#0284C7',
    primaryDark: '#0F172A',
    primaryLight: '#E0F2FE',
    primaryUltraLight: '#FFFFFF',
    canvasBg: '#F0F9FF',
    gradientStops: ['#F0F9FF', '#FFFFFF', '#CCFBF1'],
    cardGradientStops: ['#FFFFFF', '#F8FCFF', '#E0F2FE'],
    heroGradientStops: ['#0284C7', '#14B8A6', '#99F6E4'],
    darkPrimary: '#7DD3FC',
    darkPrimaryDark: '#0284C7',
    darkPrimaryLight: '#112638',
    darkCanvasBg: '#07131E',
    darkCardBg: '#112638',
    darkGradientStops: ['#07131E', '#081B20', '#082221'],
    darkCardGradientStops: ['#112638', '#0F2F37', '#0D3836'],
    darkHeroGradientStops: ['#0E2438', '#0D3836', '#7DD3FC'],
  },
};

export const GRADIENT_MODES = {
  none: {
    id: 'none',
    angle: null,
    nameAr: 'لون موحّد ثابت',
    nameEn: 'Solid Color',
    icon: 'circle-slice-8',
  },
  diagonal: {
    id: 'diagonal',
    angle: '135deg',
    nameAr: 'تدرج قطري مائل ↘️',
    nameEn: 'Diagonal Gradient ↘️',
    icon: 'arrow-bottom-right-thick',
  },
  diagonalReverse: {
    id: 'diagonalReverse',
    angle: '45deg',
    nameAr: 'تدرج قطري عكسي ↗️',
    nameEn: 'Reverse Diagonal ↗️',
    icon: 'arrow-top-right-thick',
  },
  vertical: {
    id: 'vertical',
    angle: '180deg',
    nameAr: 'تدرج رأسي ناعم ⬇️',
    nameEn: 'Soft Vertical ⬇️',
    icon: 'arrow-down-thick',
  },
};

export const getThemeColors = (
  isDarkMode,
  paletteId = 'emerald',
  darkModeStyle = 'soft',
  gradientMode = 'none'
) => {
  const gradCfg = GRADIENT_MODES[gradientMode] || GRADIENT_MODES.none;
  const isGradient = Boolean(gradCfg.angle);
  const angle = gradCfg.angle || '135deg';
  const pal = COLOR_PALETTES[paletteId] || COLOR_PALETTES.emerald;

  if (isDarkMode) {
    if (darkModeStyle === 'olive80s') {
      const baseOlive = { ...DARK_COLORS_OLIVE_80S };
      const oliveCanvas = ['#0E120A', '#182112', '#232F19'];
      const oliveCard = ['#181E12', '#1F2817', '#27331D'];
      return {
        ...baseOlive,
        isGradient,
        gradientMode: gradCfg.id,
        gradientAngle: angle,
        canvasGradientCss: isGradient
          ? `linear-gradient(${angle}, ${oliveCanvas[0]} 0%, ${oliveCanvas[1]} 52%, ${oliveCanvas[2]} 100%)`
          : undefined,
        cardGradientCss: isGradient
          ? `linear-gradient(${angle}, ${oliveCard[0]} 0%, ${oliveCard[1]} 55%, ${oliveCard[2]} 100%)`
          : undefined,
        heroGradientCss: isGradient
          ? `linear-gradient(${angle}, ${baseOlive.primaryDark} 0%, ${baseOlive.primary} 100%)`
          : undefined,
      };
    }

    const baseDark = {
      ...DARK_COLORS,
      background: pal.darkCanvasBg || DARK_COLORS.background,
      surface: pal.darkCardBg || DARK_COLORS.surface,
      surfaceSecondary: pal.darkPrimaryLight || DARK_COLORS.surfaceSecondary,
      primary: pal.darkPrimary || DARK_COLORS.primary,
      primaryDark: pal.darkPrimaryDark || DARK_COLORS.primaryDark,
      primaryLight: pal.darkPrimaryLight || DARK_COLORS.primaryLight,
      primaryUltraLight: pal.darkCanvasBg || DARK_COLORS.primaryUltraLight,
    };
    const darkCanvasStops = pal.darkGradientStops || ['#121716', '#1A2421', '#23312D'];
    const darkCardStops = pal.darkCardGradientStops || ['#1D2422', '#222C29', '#293532'];
    const darkHeroStops = pal.darkHeroGradientStops || [baseDark.primaryDark, baseDark.primary, baseDark.primary];

    return {
      ...baseDark,
      isGradient,
      gradientMode: gradCfg.id,
      gradientAngle: angle,
      canvasGradientCss: isGradient
        ? `linear-gradient(${angle}, ${darkCanvasStops[0]} 0%, ${darkCanvasStops[1]} 52%, ${darkCanvasStops[2]} 100%)`
        : undefined,
      cardGradientCss: isGradient
        ? `linear-gradient(${angle}, ${darkCardStops[0]} 0%, ${darkCardStops[1]} 55%, ${darkCardStops[2]} 100%)`
        : undefined,
      heroGradientCss: isGradient
        ? `linear-gradient(${angle}, ${darkHeroStops[0]} 0%, ${darkHeroStops[1]} 55%, ${darkHeroStops[2]} 100%)`
        : undefined,
    };
  }

  const stops = pal.gradientStops || ['#FFFFFF', pal.primaryUltraLight, pal.primaryLight];
  const cardStops = pal.cardGradientStops || ['#FFFFFF', pal.primaryUltraLight, pal.primaryLight];
  const heroStops = pal.heroGradientStops || [pal.primaryDark, pal.primary, pal.primaryLight];

  return {
    ...COLORS,
    background: pal.canvasBg || COLORS.background,
    primary: pal.primary,
    primaryDark: pal.primaryDark,
    primaryLight: pal.primaryLight,
    primaryUltraLight: pal.primaryUltraLight,
    isLightTone: Boolean(pal.isLightTone),
    isGradient,
    gradientMode: gradCfg.id,
    gradientAngle: angle,
    canvasGradientCss: isGradient
      ? `linear-gradient(${angle}, ${stops[0]} 0%, ${stops[1]} 50%, ${stops[2]} 100%)`
      : undefined,
    cardGradientCss: isGradient
      ? `linear-gradient(${angle}, ${cardStops[0]} 0%, ${cardStops[1]} 58%, ${cardStops[2]} 100%)`
      : undefined,
    heroGradientCss: isGradient
      ? `linear-gradient(${angle}, ${heroStops[0]} 0%, ${heroStops[1]} 55%, ${heroStops[2]} 100%)`
      : undefined,
  };
};

export const SHADOWS = {
  small: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.10,
    shadowRadius: 6,
    elevation: 4,
  },
  medium: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 6,
  },
  large: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 10,
  },
};
