package catalog

import (
	"embed"
	"io/fs"
)

// The level file written by tools/build-levels.mjs.
//
//go:embed data/*.json
var data embed.FS

// Embedded holds those files at its root.
var Embedded, _ = fs.Sub(data, "data")
