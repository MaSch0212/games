// A level of the player's as a picture: in the Workshop, and as the question before sharing shows it.
import { levelPicture } from '../game/level-picture';
import type { JewelLevel } from '../levels';
import { copyLayout, layoutKey, type Layout } from '../state/mine';

/** Kept by all that is drawn, not by the level's id: an own level changes. */
export const layoutPicture = (l: Layout, width: number) => levelPicture({ ...copyLayout(l), id: layoutKey(l) } as JewelLevel, width);

export const SharePicture = (props: { level: Layout }) => <img src={layoutPicture(props.level, 240) || undefined} alt="" />;
