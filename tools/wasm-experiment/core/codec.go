package core

// Calls cross the JS/WASM border as one Int32 array in and one out (see bridge.mjs for the JS side):
//   in   [levelId, w, h, kind*n, aux*n, target*n, twin*n, p, nB, bp*nB, bc*nB, nfl, fl*nfl, op, mode, maxStates, exact, noGoal]
//   out  op 0 (run):      [solvable, exhausted, moves, pushes, states, expanded, path...]
//        op 1 (explore):  [count, expanded, complete, ne, depth*count, edgeStart*(expanded+1), edgeTo*ne, edgeFrom*ne, edgeDest*ne]

var cache = map[int32]*Compiled{}

func Call(in []int32) []int32 {
	k := 0
	next := func() int32 { v := in[k]; k++; return v }
	id, w, h := next(), int(next()), int(next())
	n := w * h
	C := cache[id]
	if C == nil {
		kind, aux, target, twin := make([]uint8, n), make([]uint8, n), make([]uint8, n), make([]int32, n)
		for i := range kind {
			kind[i] = uint8(in[k+i])
			aux[i] = uint8(in[k+n+i])
			target[i] = uint8(in[k+2*n+i])
			twin[i] = in[k+3*n+i]
		}
		C = Compile(NewLevel(w, h, kind, aux, target, twin))
		if len(cache) > 64 {
			clear(cache)
		}
		cache[id] = C
	}
	k += 4 * n
	var st Start
	st.P = next()
	nB := int(next())
	st.BP, st.BC = in[k:k+nB], in[k+nB:k+2*nB]
	k += 2 * nB
	nfl := int(next())
	st.FL = in[k : k+nfl]
	k += nfl
	op, mode, maxStates, exact, noGoal := next(), int(next()), int(next()), next() != 0, next() != 0
	S := NewSearch(C, st, exact, noGoal)
	b := func(v bool) int32 {
		if v {
			return 1
		}
		return 0
	}
	if op == 0 {
		r := S.Run(mode, maxStates)
		out := make([]int32, 6, 6+len(r.Path))
		out[0], out[1], out[2], out[3], out[4], out[5] = b(r.Solvable), b(r.Exhausted), int32(r.Moves), int32(r.Pushes), int32(r.States), int32(r.Expanded)
		for _, d := range r.Path {
			out = append(out, int32(d))
		}
		return out
	}
	g := S.Explore(maxStates)
	ne := len(g.EdgeTo)
	out := make([]int32, 0, 4+g.Count+len(g.EdgeStart)+3*ne)
	out = append(out, int32(g.Count), int32(g.Expanded), b(g.Complete), int32(ne))
	out = append(out, g.Depth...)
	out = append(out, g.EdgeStart...)
	out = append(out, g.EdgeTo...)
	for _, v := range g.EdgeFrom {
		out = append(out, int32(v))
	}
	for _, v := range g.EdgeDest {
		out = append(out, int32(v))
	}
	return out
}
