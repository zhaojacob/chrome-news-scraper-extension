import { NewspaperKey } from "../types/index";

export interface NewspaperMeta {
  key: NewspaperKey;
  name: string;
}

export const NEWSPAPERS: Record<NewspaperKey, NewspaperMeta> = {
  rmrb: { key: 'rmrb', name: '人民日报' },
  stcn: { key: 'stcn', name: '证券时报' },
  cnstock: { key: 'cnstock', name: '上海证券报' },
  cs: { key: 'cs', name: '中国证券报' },
  zqrb: { key: 'zqrb', name: '证券日报' },
  ce: { key: 'ce', name: '经济日报' },
  jjckb: { key: 'jjckb', name: '经济参考报' }
};