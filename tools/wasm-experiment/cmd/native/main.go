// Native run of the same cases: reads the file bridge.mjs dumps (groups of encoded calls), runs every group `runs`
// times and prints the median time per group and a fingerprint of the outputs.
//
//	go run ./cmd/native cases.bin 3
package main

import (
	"crypto/sha256"
	"encoding/binary"
	"fmt"
	"os"
	"slices"
	"strconv"
	"time"
	"unsafe"

	"sokowasm/core"
)

func main() {
	data, err := os.ReadFile(os.Args[1])
	if err != nil {
		panic(err)
	}
	runs, _ := strconv.Atoi(os.Args[2])
	words := unsafe.Slice((*int32)(unsafe.Pointer(&data[0])), len(data)/4)
	// file: [nGroups, per group: nameLen, name bytes as int32, nCases, per case: len, data...]
	k := 0
	next := func() int32 { v := words[k]; k++; return v }
	ng := int(next())
	for g := 0; g < ng; g++ {
		nl := int(next())
		name := make([]byte, nl)
		for i := range name {
			name[i] = byte(next())
		}
		nc := int(next())
		cases := make([][]int32, nc)
		for c := range cases {
			l := int(next())
			cases[c] = words[k : k+l]
			k += l
		}
		var times []float64
		var print string
		for r := 0; r < runs; r++ {
			h := sha256.New()
			t := time.Now()
			for _, in := range cases {
				out := core.Call(slices.Clone(in))
				binary.Write(h, binary.LittleEndian, out)
			}
			times = append(times, float64(time.Since(t).Microseconds())/1000)
			print = fmt.Sprintf("%x", h.Sum(nil))[:12]
		}
		slices.Sort(times)
		fmt.Printf("%-16s median %8.0f ms   min %8.0f   max %8.0f   fingerprint %s\n", name, times[len(times)/2], times[0], times[len(times)-1], print)
	}
}
