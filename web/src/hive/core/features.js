// What a Hive level can use. Every level has counts on its empty cells; the rest are asked for per level.
export const FEATURES = [
  'count', // a count on every empty cell
  'ring', // {n} and -n- on empty cells
  'hidden', // ? on empty cells
  'radius', // honey cells counting the honey within two steps
  'line', // line clues from the comb's edge
  'lineRun', // {n} and -n- on line clues
  'hole', // line clues at holes inside the comb
];
