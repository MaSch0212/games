//go:build js && wasm

// The search core as WebAssembly: registers sokoCall(Uint8Array) -> Uint8Array (Int32 arrays as bytes, see core/codec.go).
package main

import (
	"syscall/js"
	"unsafe"

	"sokowasm/core"
)

func main() {
	js.Global().Set("sokoCall", js.FuncOf(func(this js.Value, args []js.Value) any {
		src := args[0]
		buf := make([]byte, src.Get("length").Int())
		js.CopyBytesToGo(buf, src)
		out := core.Call(unsafe.Slice((*int32)(unsafe.Pointer(unsafe.SliceData(buf))), len(buf)/4))
		bytes := unsafe.Slice((*byte)(unsafe.Pointer(unsafe.SliceData(out))), len(out)*4)
		dst := js.Global().Get("Uint8Array").New(len(bytes))
		js.CopyBytesToJS(dst, bytes)
		return dst
	}))
	select {}
}
