// Static level data (stage 2 replaces this with the server's catalog).
import type { Lab, LevelDef } from './types';

async function getJSON(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(res.status + ' ' + res.statusText);
  return res.json();
}

export const loadCampaign = async (): Promise<LevelDef[]> => (await getJSON('/data/levels.json')).levels;

export async function loadLab(): Promise<Lab> {
  const [data, ratings] = await Promise.all([getJSON('/data/compare-levels.json'), getJSON('/data/compare-ratings.json').catch(() => ({}))]);
  return { sets: data.sets, ratings };
}
