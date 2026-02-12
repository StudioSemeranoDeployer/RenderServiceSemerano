
export enum ServiceMode {
  EDIT = 'EDIT',
  ANIMATE = 'ANIMATE'
}

export enum Language {
  ITA = 'ITA',
  ENG = 'ENG'
}

export interface Asset {
  url: string;
  type: 'image' | 'video';
  prompt?: string;
  timestamp: number;
}

export interface HistoryItem extends Asset {
  id: string;
}
