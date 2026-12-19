// What a Hive level can use. Every level has counts on its empty cells; the rest are asked for per level.
export const FEATURES = [
  'count', // a count on every empty cell
  'together', // {n} on empty cells: the honey around lies in one run
  'apart', // -n- on empty cells: it does not
  'hidden', // ? on empty cells
  'radius', // honey cells counting the honey within two steps
  'line', // line clues from the comb's edge
  'lineRun', // {n} and -n- on line clues
  'hole', // line clues at holes inside the comb
  'patch', // patches: a bordered group of cells with the honey among them
];
