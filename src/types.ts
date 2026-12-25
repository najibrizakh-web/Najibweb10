
export type Category = 'All' | 'AI' | 'Security' | 'Gaming' | 'Earning' | 'Iconic';

export interface AppItem {
  id: string;
  name: string;
  category: Category;
  rating: number;
  downloads: string;
  icon: string;
  iconImage?: string;
  gradient: string;
  iconColor: string;
  version?: string;
  size?: string;
  description?: string;
  downloadUrl?: string;
}
