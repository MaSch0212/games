package catalog

import (
	"embed"
	"io/fs"
)

// The level files written by tools/build-levels.mjs and tools/build-compare.mjs.
//
//go:embed data/*.json
var data embed.FS

// Embedded holds those files at its root.
var Embedded, _ = fs.Sub(data, "data")
