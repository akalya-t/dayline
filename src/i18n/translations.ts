import { brandConfig } from '../config/brand.config';

export type Language = 'en' | 'ta';

const en = {
  app: {
    name: brandConfig.appName as string,
    tagline: brandConfig.tagline as string,
    saved: 'Saved',
    saving: 'Saving',
    offlineQueued: 'Saved on this device, waiting to sync',
    saveError: 'Could not save',
    printDownload: 'Print or save PDF',
    openPlanner: 'Open planner',
    loading: 'Opening your day',
    language: 'Language',
  },
  nav: {
    planGroup: 'Your days',
    growGroup: 'Goals and work',
    dashboard: 'Today',
    dailyPlanner: 'Daily planner',
    monthlyReview: 'Monthly review',
    goalTracker: 'Goal tracker',
    smartGoals: 'SMART goals',
    promotionPlans: 'Promotion plans',
    managementSystems: 'Management systems',
    profileSettings: 'Settings',
    adminPanel: 'User accounts',
    home: 'Today',
    daily: 'Planner',
    goals: 'Goals',
    plans: 'Plans',
    more: 'More',
    quickAdd: 'Add a task',
    search: 'Search everything',
    signOut: 'Sign out',
  },
};

export type Dictionary = typeof en;

const ta: Dictionary = {
  app: {
    name: brandConfig.appName,
    tagline: brandConfig.taglineTa,
    saved: 'சேமிக்கப்பட்டது',
    saving: 'சேமிக்கிறது',
    offlineQueued: 'இந்தச் சாதனத்தில் சேமிக்கப்பட்டது',
    saveError: 'சேமிக்க முடியவில்லை',
    printDownload: 'அச்சிடுக அல்லது PDF',
    openPlanner: 'திட்டத்தைத் திற',
    loading: 'உங்கள் நாள் திறக்கிறது',
    language: 'மொழி',
  },
  nav: {
    planGroup: 'உங்கள் நாட்கள்',
    growGroup: 'இலக்குகளும் பணிகளும்',
    dashboard: 'இன்று',
    dailyPlanner: 'தினசரி திட்டம்',
    monthlyReview: 'மாதாந்திர மதிப்பாய்வு',
    goalTracker: 'இலக்கு கண்காணிப்பு',
    smartGoals: 'ஸ்மார்ட் இலக்குகள்',
    promotionPlans: 'விளம்பரத் திட்டம்',
    managementSystems: 'மேலாண்மை அமைப்புகள்',
    profileSettings: 'அமைப்புகள்',
    adminPanel: 'பயனர் கணக்குகள்',
    home: 'இன்று',
    daily: 'திட்டம்',
    goals: 'இலக்கு',
    plans: 'விளம்பரம்',
    more: 'மேலும்',
    quickAdd: 'பணி சேர்',
    search: 'எல்லாவற்றிலும் தேடு',
    signOut: 'வெளியேறு',
  },
};

export const translations: Record<Language, Dictionary> = { en, ta };
