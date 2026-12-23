// The tools at hand on a phone: those used last, the one picked from the sheet first.

/** `picked` stands first when it was not in the row; a tool that is there keeps its place. */
export const rowWith = (row: string[], picked: string, most: number) => (row.includes(picked) ? row : [picked, ...row].slice(0, most));

/** The first `room` of the row, with the picked one among them when it is in the row at all. */
export function shownOf(row: string[], picked: string, room: number): string[] {
  return row.indexOf(picked) < room ? row.slice(0, room) : [picked, ...row.slice(0, Math.max(0, room - 1))];
}
