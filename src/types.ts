export type Category = 'All' | 'AI' | 'Security' | 'Gaming' | 'Earning' | 'Iconic';

export type AppView = 'home' | 'categories' | 'saved' | 'settings' | 'privacy' | 'about';

export type ThemeMode = 'light' | 'dark' | 'auto';

export interface AppItem {
  id: string;
  name: string;
  category: Category;
  rating: number;
  downloads: string;
  icon: string;
  iconImage?: string;
  iconStorageKey?: string;
  gradient: string;
  iconColor: string;
  version?: string;
  size?: string;
  description?: string;
  downloadUrl?: string;
  apkStorageKey?: string;
  tutorialVideoUrl?: string;
  sortOrder?: number;
  createdBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
