// The words of the Workshop: its tab, the editor and the levels players built.
export const en = {
  tabWorkshop: 'Workshop', workshopIntro: 'Build your own boards, let the solver check them, and share the ones you like. A shared level stays as it is.',
  workshopFirst: 'Place jewels and obstacles, choose the goals, and share the level when it’s ready. Or open a level you’ve won and change it: More, Edit a copy.',
  untitled: 'Untitled level', byAuthor: 'by {name}', anonymous: 'anonymous', movesN: '{n} moves', movesN1: '1 move',
  edit: 'Edit', copyOf: '{name} (copy)', editorTitle: 'Level editor', board: 'The board of the level',

  'st.unsolvable': 'No way to win found', 'st.unknown': 'Too big to check', 'st.invalid': 'Not complete',
  'why.unsolvable': 'The solver found no way to win this level. Ask for less, or take some obstacles away.', 'why.unknown': 'The check took too long. With fewer jewels or obstacles it can be done in time.',
  'err.empty': 'Place some jewels.', 'err.goal': 'Choose a goal: points, jewels to collect, frost, keys, lanterns, treasure, stones or chains.', 'err.keys': 'The goal is keys, but there is none on the board.', 'err.lanterns': 'The goal is lanterns, but there is none on the board.', 'err.treasure': 'The goal is treasure, but there is none on the board.', 'err.frost': 'The goal is frost, but there is none on the board.', 'err.stones': 'The goal is stones, but there is none on the board.', 'err.chains': 'The goal is chains, but there is none on the board.',
  'err.line': 'Three jewels of a kind already stand in a line. Change one of them.', 'err.floating': 'Some jewels hang over an empty cell. Fill it, or take them away.', 'err.specials': 'A puzzle cannot have special jewels or lanterns.',

  toolsAll: 'All tools', 'tools.jewels': 'Jewels', 'tools.specials': 'Special jewels', 'tools.obstacles': 'Obstacles',
  'tool.any': 'Any jewel', 'tool.ember': 'Ember', 'tool.thunder': 'Thunder', 'tool.aurora': 'Aurora', 'tool.prism': 'Prism', 'tool.chain': 'Chain', 'tool.fuse': 'Fuse', 'tool.stone': 'Stone', 'tool.treasure': 'Treasure', 'tool.key': 'Key', 'tool.lantern': 'Lantern', 'tool.frost': 'Frost', 'tool.gap': 'Gap', 'tool.empty': 'Empty',
  shuffleJewels: 'Shuffle jewels',

  setKind: 'Kind of level', kindLevel: 'Level', kindPuzzle: 'Puzzle', setMove: 'How it is played',
  setColumns: 'Columns', setRows: 'Rows', setColors: 'Kinds of jewels', setFuse: 'Moves of a new fuse',
  setPoints: 'Points', setNone: 'none', setFrost: 'Melt all the frost', setKeys: 'Bring every key to the bottom', setLanterns: 'Lanterns to catch', setTreasure: 'Dig up every treasure', setStones: 'Break every stone', setChains: 'Open every chain',

  'editHow.paint.touch': 'Pick something, then tap a cell to place it. Drag to fill several cells. “Any jewel” becomes a random jewel when the level starts.',
  'editHow.paint.mouse': 'Pick something, then click a cell to place it. Drag to fill several cells. The right button erases. “Any jewel” becomes a random jewel when the level starts.',
  'editHow.more.touch': 'Tap a stone, a treasure, a chain or frost again, and it takes one more hit. Put a chain, a fuse, a lantern or a special jewel on a jewel, and it keeps its kind.',
  'editHow.more.mouse': 'Click a stone, a treasure, a chain or frost again, and it takes one more hit. Put a chain, a fuse, a lantern or a special jewel on a jewel, and it keeps its kind.',
  'editHow.goals.menu': 'Under More you choose the goals, the size and how many kinds of jewels there are. The check works out how many moves the level gets.',
  'editHow.goals.side': 'Below the tools you choose the goals, the size and how many kinds of jewels there are. The check works out how many moves the level gets.',
};
export const de: typeof en = {
  tabWorkshop: 'Werkstatt', workshopIntro: 'Baue eigene Felder, lass sie vom Löser prüfen und teile die, die dir gefallen. Ein geteiltes Level bleibt, wie es ist.',
  workshopFirst: 'Setze Juwelen und Hindernisse, wähle die Ziele und teile das Level, wenn es fertig ist. Oder öffne ein Level, das du gewonnen hast, und ändere es: Mehr, Kopie bearbeiten.',
  untitled: 'Level ohne Namen', byAuthor: 'von {name}', anonymous: 'anonym', movesN: '{n} Züge', movesN1: '1 Zug',
  edit: 'Bearbeiten', copyOf: '{name} (Kopie)', editorTitle: 'Level-Editor', board: 'Das Feld des Levels',

  'st.unsolvable': 'Kein Weg gefunden', 'st.unknown': 'Zu groß zum Prüfen', 'st.invalid': 'Nicht vollständig',
  'why.unsolvable': 'Der Löser hat keinen Weg gefunden, dieses Level zu gewinnen. Verlange weniger oder nimm Hindernisse weg.', 'why.unknown': 'Die Prüfung hat zu lange gedauert. Mit weniger Juwelen oder Hindernissen wird sie rechtzeitig fertig.',
  'err.empty': 'Setze ein paar Juwelen.', 'err.goal': 'Wähle ein Ziel: Punkte, Juwelen zum Sammeln, Frost, Schlüssel, Laternen, Schätze, Steine oder Ketten.', 'err.keys': 'Schlüssel sind das Ziel, aber auf dem Feld ist keiner.', 'err.lanterns': 'Laternen sind das Ziel, aber auf dem Feld ist keine.', 'err.treasure': 'Schätze sind das Ziel, aber auf dem Feld ist keiner.', 'err.frost': 'Frost ist das Ziel, aber auf dem Feld ist keiner.', 'err.stones': 'Steine sind das Ziel, aber auf dem Feld ist keiner.', 'err.chains': 'Ketten sind das Ziel, aber auf dem Feld ist keine.',
  'err.line': 'Drei gleiche Juwelen stehen schon in einer Reihe. Ändere eines davon.', 'err.floating': 'Manche Juwelen hängen über einem leeren Kästchen. Fülle es oder nimm sie weg.', 'err.specials': 'Ein Rätsel kann keine besonderen Juwelen oder Laternen haben.',

  toolsAll: 'Alle Werkzeuge', 'tools.jewels': 'Juwelen', 'tools.specials': 'Besondere Juwelen', 'tools.obstacles': 'Hindernisse',
  'tool.any': 'Beliebig', 'tool.ember': 'Glut', 'tool.thunder': 'Blitz', 'tool.aurora': 'Polarlicht', 'tool.prism': 'Prisma', 'tool.chain': 'Kette', 'tool.fuse': 'Lunte', 'tool.stone': 'Stein', 'tool.treasure': 'Schatz', 'tool.key': 'Schlüssel', 'tool.lantern': 'Laterne', 'tool.frost': 'Frost', 'tool.gap': 'Lücke', 'tool.empty': 'Leer',
  shuffleJewels: 'Juwelen mischen',

  setKind: 'Art des Levels', kindLevel: 'Level', kindPuzzle: 'Rätsel', setMove: 'So wird gespielt',
  setColumns: 'Spalten', setRows: 'Zeilen', setColors: 'Sorten von Juwelen', setFuse: 'Züge einer neuen Lunte',
  setPoints: 'Punkte', setNone: 'keine', setFrost: 'Den ganzen Frost auftauen', setKeys: 'Jeden Schlüssel nach unten bringen', setLanterns: 'Laternen fangen', setTreasure: 'Jeden Schatz ausgraben', setStones: 'Jeden Stein zerbrechen', setChains: 'Jede Kette öffnen',

  'editHow.paint.touch': 'Wähle etwas aus und tippe auf ein Kästchen, um es zu setzen. Zieh, um mehrere zu füllen. „Beliebig“ wird beim Start des Levels zu einem zufälligen Juwel.',
  'editHow.paint.mouse': 'Wähle etwas aus und klicke auf ein Kästchen, um es zu setzen. Zieh, um mehrere zu füllen. Die rechte Taste radiert. „Beliebig“ wird beim Start des Levels zu einem zufälligen Juwel.',
  'editHow.more.touch': 'Tippe einen Stein, einen Schatz, eine Kette oder Frost noch einmal an, dann braucht es einen Treffer mehr. Setz eine Kette, eine Lunte, eine Laterne oder ein besonderes Juwel auf ein Juwel, dann bleibt dessen Sorte.',
  'editHow.more.mouse': 'Klicke einen Stein, einen Schatz, eine Kette oder Frost noch einmal an, dann braucht es einen Treffer mehr. Setz eine Kette, eine Lunte, eine Laterne oder ein besonderes Juwel auf ein Juwel, dann bleibt dessen Sorte.',
  'editHow.goals.menu': 'Unter Mehr wählst du die Ziele, die Größe und wie viele Sorten Juwelen es gibt. Die Prüfung ermittelt, wie viele Züge das Level bekommt.',
  'editHow.goals.side': 'Unter den Werkzeugen wählst du die Ziele, die Größe und wie viele Sorten Juwelen es gibt. Die Prüfung ermittelt, wie viele Züge das Level bekommt.',
};
