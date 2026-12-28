package catalog

import (
	"embed"
	"io/fs"
)

// The level files: Crates' campaign written by tools/build-levels.mjs, and beside it Bubbles', Hive's, Jewels', Escape's and Marbles' campaigns
// and Hive's Legacy levels (hive-legacy.json).
//
//go:embed data/*.json
var data embed.FS

// Embedded holds those files at its root.
var Embedded, _ = fs.Sub(data, "data")
