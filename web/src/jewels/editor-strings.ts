// The words of the Workshop: its tab, the editor and the levels players built.
export const en = {
  tabWorkshop: 'Workshop', workshopIntro: 'Build your own boards, let the solver check them, and share the ones you like. A shared level stays as it is.',
  workshopFirst: 'Place jewels and obstacles, choose the goals, and share the level when it’s ready. Or open a level you’ve won and change it: More, Edit a copy.',
  untitled: 'Untitled level', byAuthor: 'by {name}', anonymous: 'anonymous', movesN: '{n} moves', movesN1: '1 move',
  edit: 'Edit', copyOf: '{name} (copy)', editorTitle: 'Level editor', board: 'The board of the level',

  'st.unsolvable': 'No way to win found', 'st.unknown': 'Too big to check', 'st.invalid': 'Not complete',
  'why.unsolvable': 'The solver found no way to win this level. Ask for less, or take some obstacles away.', 'why.unknown': 'The check took too long. With fewer jewels or obstacles it can be done in time.',
  'err.empty': 'Place some jewels.', 'err.goal': 'Choose a goal: points, jewels to collect, frost, keys, lanterns or treasure.', 'err.keys': 'The goal is keys, but there is none on the board.', 'err.lanterns': 'The goal is lanterns, but there is none on the board.', 'err.treasure': 'The goal is treasure, but there is none on the board.', 'err.frost': 'The goal is frost, but there is none on the board.',
  'err.line': 'Three jewels of a kind already stand in a line. Change one of them.', 'err.floating': 'Some jewels hang over an empty cell. Fill it, or take them away.', 'err.specials': 'A puzzle cannot have special jewels or lanterns.',
  checkResult: '{moves} moves · Optimal {par}', checkResult1: '1 move · Optimal 1',

  toolsAll: 'All tools', 'tools.jewels': 'Jewels', 'tools.specials': 'Special jewels', 'tools.obstacles': 'Obstacles',
  'tool.any': 'Any jewel', 'tool.ember': 'Ember', 'tool.beacon': 'Beacon', 'tool.aurora': 'Aurora', 'tool.prism': 'Prism', 'tool.chain': 'Chain', 'tool.fuse': 'Fuse', 'tool.stone': 'Stone', 'tool.treasure': 'Treasure', 'tool.key': 'Key', 'tool.lantern': 'Lantern', 'tool.frost': 'Frost', 'tool.gap': 'Gap', 'tool.empty': 'Empty',
  shuffleJewels: 'Shuffle jewels',

  setKind: 'Kind of level', kindLevel: 'Level', kindPuzzle: 'Puzzle', setMove: 'How it is played',
  setColumns: 'Columns', setRows: 'Rows', setColors: 'Kinds of jewels', setFuse: 'Moves of a new fuse',
  setPoints: 'Points', setNone: 'none', setFrost: 'Melt all the frost', setKeys: 'Bring every key to the bottom', setLanterns: 'Lanterns to catch', setTreasure: 'Dig up every treasure',

  'editHow.paint.touch': 'Tap to place what you chose, or drag for a row of it. “Any jewel” is drawn when the level starts.',
  'editHow.paint.mouse': 'Click to place what you chose, or drag for a row of it. The right button erases. “Any jewel” is drawn when the level starts.',
  'editHow.more.touch': 'Tap a stone, a treasure, a chain or frost again, and it gets thicker. Chains, fuses, lanterns and special jewels take the kind that lies there.',
  'editHow.more.mouse': 'Click a stone, a treasure, a chain or frost again, and it gets thicker. Chains, fuses, lanterns and special jewels take the kind that lies there.',
  'editHow.goals.menu': 'The goals, the size and the kinds of jewels are under More. The number of moves comes from the check.',
  'editHow.goals.side': 'The goals, the size and the kinds of jewels are below the tools. The number of moves comes from the check.',
};
export const de: typeof en = {
  tabWorkshop: 'Werkstatt', workshopIntro: 'Baue eigene Felder, lass sie vom Löser prüfen und teile die, die dir gefallen. Ein geteiltes Level bleibt, wie es ist.',
  workshopFirst: 'Setze Juwelen und Hindernisse, wähle die Ziele und teile das Level, wenn es fertig ist. Oder öffne ein Level, das du gewonnen hast, und ändere es: Mehr, Kopie bearbeiten.',
  untitled: 'Level ohne Namen', byAuthor: 'von {name}', anonymous: 'anonym', movesN: '{n} Züge', movesN1: '1 Zug',
  edit: 'Bearbeiten', copyOf: '{name} (Kopie)', editorTitle: 'Level-Editor', board: 'Das Feld des Levels',

  'st.unsolvable': 'Kein Weg gefunden', 'st.unknown': 'Zu groß zum Prüfen', 'st.invalid': 'Nicht vollständig',
  'why.unsolvable': 'Der Löser hat keinen Weg gefunden, dieses Level zu gewinnen. Verlange weniger oder nimm Hindernisse weg.', 'why.unknown': 'Die Prüfung hat zu lange gedauert. Mit weniger Juwelen oder Hindernissen wird sie rechtzeitig fertig.',
  'err.empty': 'Setze ein paar Juwelen.', 'err.goal': 'Wähle ein Ziel: Punkte, Juwelen zum Sammeln, Frost, Schlüssel, Laternen oder Schätze.', 'err.keys': 'Schlüssel sind das Ziel, aber auf dem Feld ist keiner.', 'err.lanterns': 'Laternen sind das Ziel, aber auf dem Feld ist keine.', 'err.treasure': 'Schätze sind das Ziel, aber auf dem Feld ist keiner.', 'err.frost': 'Frost ist das Ziel, aber auf dem Feld ist keiner.',
  'err.line': 'Drei gleiche Juwelen stehen schon in einer Reihe. Ändere eines davon.', 'err.floating': 'Manche Juwelen hängen über einem leeren Kästchen. Fülle es oder nimm sie weg.', 'err.specials': 'Ein Rätsel kann keine besonderen Juwelen oder Laternen haben.',
  checkResult: '{moves} Züge · Optimal {par}', checkResult1: '1 Zug · Optimal 1',

  toolsAll: 'Alle Werkzeuge', 'tools.jewels': 'Juwelen', 'tools.specials': 'Besondere Juwelen', 'tools.obstacles': 'Hindernisse',
  'tool.any': 'Beliebig', 'tool.ember': 'Glut', 'tool.beacon': 'Leucht\u00ADfeuer', 'tool.aurora': 'Polarlicht', 'tool.prism': 'Prisma', 'tool.chain': 'Kette', 'tool.fuse': 'Lunte', 'tool.stone': 'Stein', 'tool.treasure': 'Schatz', 'tool.key': 'Schlüssel', 'tool.lantern': 'Laterne', 'tool.frost': 'Frost', 'tool.gap': 'Lücke', 'tool.empty': 'Leer',
  shuffleJewels: 'Juwelen mischen',

  setKind: 'Art des Levels', kindLevel: 'Level', kindPuzzle: 'Rätsel', setMove: 'So wird gespielt',
  setColumns: 'Spalten', setRows: 'Zeilen', setColors: 'Sorten von Juwelen', setFuse: 'Züge einer neuen Lunte',
  setPoints: 'Punkte', setNone: 'keine', setFrost: 'Den ganzen Frost auftauen', setKeys: 'Jeden Schlüssel nach unten bringen', setLanterns: 'Laternen zu fangen', setTreasure: 'Jeden Schatz ausgraben',

  'editHow.paint.touch': 'Tippe, um zu setzen, was du gewählt hast, oder ziehe für eine ganze Reihe. „Beliebig“ wird beim Start des Levels ausgelost.',
  'editHow.paint.mouse': 'Klicke, um zu setzen, was du gewählt hast, oder ziehe für eine ganze Reihe. Die rechte Taste radiert. „Beliebig“ wird beim Start des Levels ausgelost.',
  'editHow.more.touch': 'Tippe einen Stein, einen Schatz, eine Kette oder Frost noch einmal an, dann wird mehr daraus. Ketten, Lunten, Laternen und besondere Juwelen übernehmen die Sorte, die dort liegt.',
  'editHow.more.mouse': 'Klicke einen Stein, einen Schatz, eine Kette oder Frost noch einmal an, dann wird mehr daraus. Ketten, Lunten, Laternen und besondere Juwelen übernehmen die Sorte, die dort liegt.',
  'editHow.goals.menu': 'Die Ziele, die Größe und die Sorten der Juwelen stehen unter Mehr. Die Zahl der Züge ergibt sich aus der Prüfung.',
  'editHow.goals.side': 'Die Ziele, die Größe und die Sorten der Juwelen stehen unter den Werkzeugen. Die Zahl der Züge ergibt sich aus der Prüfung.',
};
