// Package core is a line-by-line port of web/src/sokoban/core/fast.js (compile, Search.run, Search.explore),
// made only to compare JavaScript, native Go and Go compiled to WebAssembly on the same positions.
package core

const INF = 0xffff

var opp = [4]int{1, 0, 3, 2}

const (
	kFloor = iota
	kWall
	kHole
	kIce
	kArrow
	kDoor
	kPlate
	kTele
)

type Level struct {
	W, H, N           int
	Kind, Aux, Target []uint8
	Twin              []int32
	TPos              []int32
	TCol              []uint8
	Plates            [3][]int32
}

// NewLevel builds the derived lists (targets and plates in cell order, like engine.parseLevel).
func NewLevel(w, h int, kind, aux, target []uint8, twin []int32) *Level {
	L := &Level{W: w, H: h, N: w * h, Kind: kind, Aux: aux, Target: target, Twin: twin}
	for i := 0; i < L.N; i++ {
		if target[i] != 0 {
			L.TPos = append(L.TPos, int32(i))
			L.TCol = append(L.TCol, target[i]-1)
		}
		if kind[i] == kPlate {
			L.Plates[aux[i]] = append(L.Plates[aux[i]], int32(i))
		}
	}
	return L
}

type Compiled struct {
	L                      *Level
	n, w                   int
	nb                     []int32
	holes                  []int32
	holeIdx                []int32
	ice, arrow, door, tele bool
	tdist, hdist           [][]uint16
	reach                  [4][]uint8
	symmetric              bool
	tcount                 [4]int
}

func Compile(L *Level) *Compiled {
	w, h, n, kind, aux := L.W, L.H, L.N, L.Kind, L.Aux
	nb := make([]int32, n*4)
	for i := range nb {
		nb[i] = -1
	}
	for i := 0; i < n; i++ {
		x, y := i%w, i/w
		if y > 0 {
			nb[i*4] = int32(i - w)
		}
		if y < h-1 {
			nb[i*4+1] = int32(i + w)
		}
		if x > 0 {
			nb[i*4+2] = int32(i - 1)
		}
		if x < w-1 {
			nb[i*4+3] = int32(i + 1)
		}
	}
	C := &Compiled{L: L, n: n, w: w, nb: nb, holeIdx: make([]int32, n)}
	for i := 0; i < n; i++ {
		C.holeIdx[i] = -1
		switch kind[i] {
		case kHole:
			C.holeIdx[i] = int32(len(C.holes))
			C.holes = append(C.holes, int32(i))
		case kIce:
			C.ice = true
		case kArrow:
			C.arrow = true
		case kDoor:
			C.door = true
		case kTele:
			C.tele = true
		}
	}
	rev := make([][]int32, n)
	for x := 0; x < n; x++ {
		if kind[x] == kWall {
			continue
		}
		for di := 0; di < 4; di++ {
			p := nb[x*4+opp[di]]
			if p < 0 || kind[p] == kWall {
				continue
			}
			if kind[p] == kArrow && int(aux[p]) != di {
				continue
			}
			if kind[x] == kArrow && int(aux[x]) != di {
				continue
			}
			for cur := int32(x); ; {
				c := nb[int(cur)*4+di]
				if c < 0 || kind[c] == kWall || (kind[c] == kArrow && int(aux[c]) != di) {
					break
				}
				rev[c] = append(rev[c], int32(x))
				cur = c
				if kind[c] != kIce {
					break
				}
			}
		}
	}
	distTo := func(cell int32) []uint16 {
		d := make([]uint16, n)
		for i := range d {
			d[i] = INF
		}
		queue := []int32{cell}
		d[cell] = 0
		for qi := 0; qi < len(queue); qi++ {
			c := queue[qi]
			for _, x := range rev[c] {
				if d[x] == INF {
					d[x] = d[c] + 1
					queue = append(queue, x)
				}
			}
		}
		return d
	}
	for _, t := range L.TPos {
		C.tdist = append(C.tdist, distTo(t))
	}
	for _, hc := range C.holes {
		C.hdist = append(C.hdist, distTo(hc))
	}
	for col := 0; col < 4; col++ {
		r := make([]uint8, n)
		for ti, t := range L.TCol {
			if int(t) == col {
				for i := 0; i < n; i++ {
					if C.tdist[ti][i] != INF {
						r[i] = 1
					}
				}
				C.tcount[col]++
			}
		}
		C.reach[col] = r
	}
	C.symmetric = !C.ice && !C.arrow && !C.door && !C.tele
	return C
}

type Start struct {
	P      int32
	BP, BC []int32
	FL     []int32
}

type Search struct {
	C                 *Compiled
	L                 *Level
	noGoal, canon     bool
	nB                int
	slotCol           []uint8
	gs, ge            []int
	HW, B0, R         int
	startP            int32
	occ               []uint8
	slotAt            []int16
	fill              []uint8
	pb                [3]uint8
	cur, tmp          []uint16
	seen, dist, prev  []int32
	prevDir           []int8
	stamp             int32
	queue             []int32
	PushQ, PushN      []int32
	PushD             []int8
	PushC             []int32
	cseen             []int32
	cstamp            int32
	cqueue            []int32
	fmark             []uint8
	cap, Count        int
	pool              []uint16
	G, parent, pinfo  []int32
	hv                []uint16
	Won               []uint8
	RW                int
	region, tmpRegion []uint32
	tcap              int
	table             []int32
	tmpH              int
	tmpWon            uint8
	IsNew             bool
	exactPos, BoxTo   int32
	pn                int32
	Root              int32
	StartDead         bool
}

func fillI32(n int, v int32) []int32 {
	a := make([]int32, n)
	for i := range a {
		a[i] = v
	}
	return a
}

func NewSearch(C *Compiled, start Start, exact, noGoal bool) *Search {
	L := C.L
	n := C.n
	S := &Search{C: C, L: L, noGoal: noGoal, canon: !exact && C.symmetric}
	nB := len(start.BP)
	order := make([]int, nB)
	for i := range order {
		order[i] = i
	}
	// insertion sort by (colour, cell): stable and the same order as the JS comparator
	for i := 1; i < nB; i++ {
		for j := i; j > 0; j-- {
			a, b := order[j-1], order[j]
			if start.BC[a] > start.BC[b] || (start.BC[a] == start.BC[b] && start.BP[a] > start.BP[b]) {
				order[j-1], order[j] = b, a
			} else {
				break
			}
		}
	}
	S.nB = nB
	S.slotCol = make([]uint8, nB)
	for s, i := range order {
		S.slotCol[s] = uint8(start.BC[i])
	}
	S.gs = make([]int, nB)
	S.ge = make([]int, nB)
	for k := 0; k < nB; k++ {
		first, last := -1, -1
		for j := 0; j < nB; j++ {
			if S.slotCol[j] == S.slotCol[k] {
				if first < 0 {
					first = j
				}
				last = j
			}
		}
		S.gs[k], S.ge[k] = first, last+1
	}
	S.HW = max(1, (len(C.holes)+15)/16)
	S.B0 = 1 + S.HW
	S.R = S.B0 + nB
	S.startP = start.P
	S.occ = make([]uint8, n)
	S.slotAt = make([]int16, n)
	S.fill = make([]uint8, n)
	S.cur = make([]uint16, S.R)
	for i := range S.cur {
		S.cur[i] = INF
	}
	S.tmp = make([]uint16, S.R)
	S.seen = make([]int32, n)
	S.dist = make([]int32, n)
	S.prev = make([]int32, n)
	S.prevDir = make([]int8, n)
	S.queue = make([]int32, n)
	S.PushQ = make([]int32, n*4)
	S.PushD = make([]int8, n*4)
	S.PushN = make([]int32, n*4)
	S.PushC = make([]int32, n*4)
	S.cseen = make([]int32, n)
	S.cqueue = make([]int32, n)
	S.fmark = make([]uint8, n)
	S.cap = 1024
	S.pool = make([]uint16, S.cap*S.R)
	S.G = make([]int32, S.cap)
	S.parent = make([]int32, S.cap)
	S.pinfo = make([]int32, S.cap)
	S.hv = make([]uint16, S.cap)
	S.Won = make([]uint8, S.cap)
	if S.canon {
		S.RW = (n + 31) / 32
	}
	S.region = make([]uint32, S.cap*S.RW)
	S.tmpRegion = make([]uint32, S.RW)
	S.tcap = 4096
	S.table = fillI32(S.tcap, -1)
	rec := S.tmp
	rec[0] = uint16(start.P)
	for _, c := range start.FL {
		if j := C.holeIdx[c]; j >= 0 {
			rec[1+(j>>4)] |= 1 << (j & 15)
		}
	}
	for s, i := range order {
		rec[S.B0+s] = uint16(start.BP[i])
	}
	S.setWorking(rec)
	S.tmpH = S.heuristic()
	S.StartDead = !noGoal && (S.tmpH < 0 || S.deadCheck(true, -1, 0))
	if S.tmpH < 0 {
		S.tmpH = 0
	}
	S.tmpWon = S.isWon()
	S.Root = S.intern(rec)
	return S
}

func (S *Search) setWorking(buf []uint16) {
	occ, cur, B0, nB := S.occ, S.cur, S.B0, S.nB
	for k := 0; k < nB; k++ {
		if c := cur[B0+k]; c != INF {
			occ[c] = 0
		}
	}
	copy(cur, buf[:S.R])
	for k := 0; k < nB; k++ {
		if c := cur[B0+k]; c != INF {
			occ[c] = S.slotCol[k] + 1
			S.slotAt[c] = int16(k)
		}
	}
	for j, hc := range S.C.holes {
		S.fill[hc] = uint8((cur[1+(j>>4)] >> (j & 15)) & 1)
	}
	if S.C.door {
		for id := 0; id < 3; id++ {
			var on uint8
			for _, c := range S.L.Plates[id] {
				if occ[c] != 0 {
					on = 1
					break
				}
			}
			S.pb[id] = on
		}
	}
}

func (S *Search) Load(i int32) { S.setWorking(S.pool[int(i)*S.R:]) }

func (S *Search) enter(c int32, di int, isBox bool, q int32) bool {
	L := S.L
	switch L.Kind[c] {
	case kWall:
		return false
	case kHole:
		return isBox || S.fill[c] == 1
	case kDoor:
		return S.pb[L.Aux[c]] == 1 || (L.Kind[q] == kPlate && L.Aux[q] == L.Aux[c])
	case kArrow:
		return int(L.Aux[c]) == di
	}
	return true
}

func (S *Search) move(q int32, di int) int32 {
	L, nb, occ := S.L, S.C.nb, S.occ
	kind := L.Kind
	if kind[q] == kArrow && int(L.Aux[q]) != di {
		return -1
	}
	n := nb[int(q)*4+di]
	if n < 0 || !S.enter(n, di, false, q) {
		return -1
	}
	if occ[n] != 0 {
		S.pn = n
		return -2
	}
	pos := n
	if kind[n] == kIce {
		for {
			c := nb[int(pos)*4+di]
			if c < 0 || !S.enter(c, di, false, q) || occ[c] != 0 {
				break
			}
			pos = c
			if kind[c] != kIce {
				break
			}
		}
	}
	if kind[pos] == kTele {
		if t := L.Twin[pos]; t >= 0 && occ[t] == 0 {
			pos = t
		}
	}
	return pos
}

func (S *Search) Walk(p int32) int {
	seen, dist, prev, prevDir, queue := S.seen, S.dist, S.prev, S.prevDir, S.queue
	S.stamp++
	stamp := S.stamp
	qh, qt, np := 0, 0, 0
	queue[qt] = p
	qt++
	seen[p] = stamp
	dist[p] = 0
	for qh < qt {
		q := queue[qh]
		qh++
		d := dist[q]
		for di := 0; di < 4; di++ {
			r := S.move(q, di)
			if r == -2 {
				S.PushQ[np] = q
				S.PushD[np] = int8(di)
				S.PushN[np] = S.pn
				S.PushC[np] = d
				np++
			} else if r >= 0 && seen[r] != stamp {
				seen[r] = stamp
				dist[r] = d + 1
				prev[r] = q
				prevDir[r] = int8(di)
				queue[qt] = r
				qt++
			}
		}
	}
	return np
}

func (S *Search) area(p int32) int32 {
	cseen, cqueue, occ, fill, tmpRegion, nb, kind := S.cseen, S.cqueue, S.occ, S.fill, S.tmpRegion, S.C.nb, S.L.Kind
	S.cstamp++
	stamp := S.cstamp
	qh, qt, min := 0, 0, p
	for i := range tmpRegion {
		tmpRegion[i] = 0
	}
	cqueue[qt] = p
	qt++
	cseen[p] = stamp
	tmpRegion[p>>5] |= 1 << (p & 31)
	for qh < qt {
		q := int(cqueue[qh]) * 4
		qh++
		for di := 0; di < 4; di++ {
			c := nb[q+di]
			if c < 0 || cseen[c] == stamp || occ[c] != 0 || kind[c] == kWall || (kind[c] == kHole && fill[c] == 0) {
				continue
			}
			cseen[c] = stamp
			cqueue[qt] = c
			qt++
			tmpRegion[c>>5] |= 1 << (c & 31)
			if c < min {
				min = c
			}
		}
	}
	return min
}

func (S *Search) TryPush(q int32, di int, n int32) int32 {
	L, nb, occ, fill, tmp, B0 := S.L, S.C.nb, S.occ, S.fill, S.tmp, S.B0
	kind := L.Kind
	cur, consumed := n, false
	for {
		c := nb[int(cur)*4+di]
		if c < 0 || !S.enter(c, di, true, q) || occ[c] != 0 {
			break
		}
		cur = c
		if kind[c] == kHole && fill[c] == 0 {
			consumed = true
			break
		}
		if kind[c] != kIce {
			break
		}
	}
	if cur == n {
		return -1
	}
	slot := int(S.slotAt[n])
	col := S.slotCol[slot]
	occ[n] = 0
	if !consumed {
		occ[cur] = col + 1
	}
	pos := n
	if kind[n] == kIce {
		for {
			c := nb[int(pos)*4+di]
			if c < 0 || !S.enter(c, di, false, q) || occ[c] != 0 {
				break
			}
			pos = c
			if kind[c] != kIce {
				break
			}
		}
	}
	if kind[pos] == kTele {
		if t := L.Twin[pos]; t >= 0 && occ[t] == 0 {
			pos = t
		}
	}
	copy(tmp, S.cur)
	k := B0 + slot
	v := uint16(cur)
	if consumed {
		v = INF
	}
	lo, hi := B0+S.gs[slot], B0+S.ge[slot]-1
	for k > lo && tmp[k-1] > v {
		tmp[k] = tmp[k-1]
		k--
	}
	for k < hi && tmp[k+1] < v {
		tmp[k] = tmp[k+1]
		k++
	}
	tmp[k] = v
	ok := true
	if !S.noGoal {
		moved := cur
		if consumed {
			moved = -1
		}
		if S.deadCheck(false, moved, col) {
			ok = false
		} else {
			hval := S.heuristic()
			if hval < 0 {
				ok = false
			} else {
				S.tmpH = hval
				S.tmpWon = S.isWon()
			}
		}
	} else {
		S.tmpH = 0
		S.tmpWon = 0
	}
	child := int32(-1)
	if ok {
		S.exactPos = pos
		S.BoxTo = cur
		if consumed {
			j := S.C.holeIdx[cur]
			tmp[1+(j>>4)] |= 1 << (j & 15)
			fill[cur] = 1
		}
		tmp[0] = uint16(pos)
		child = S.intern(tmp)
		if consumed {
			fill[cur] = 0
		}
	}
	if !consumed {
		occ[cur] = 0
	}
	occ[n] = col + 1
	return child
}

func (S *Search) isWon() uint8 {
	if S.noGoal {
		return 0
	}
	for t, pos := range S.L.TPos {
		if S.occ[pos] != S.L.TCol[t]+1 {
			return 0
		}
	}
	return 1
}

func (S *Search) heuristic() int {
	if S.noGoal {
		return 0
	}
	tmp, B0, nB, slotCol, tdist := S.tmp, S.B0, S.nB, S.slotCol, S.C.tdist
	sum := 0
	for ti, col := range S.L.TCol {
		d := tdist[ti]
		best := uint16(INF)
		for k := 0; k < nB; k++ {
			if slotCol[k] != col {
				continue
			}
			if c := tmp[B0+k]; c != INF && d[c] < best {
				best = d[c]
			}
		}
		if best == INF {
			return -1
		}
		sum += int(best)
	}
	return sum
}

func (S *Search) frozen(x int32) bool {
	nb := S.C.nb
	S.fmark[x] = 1
	r := (S.blocks(nb[x*4+2]) || S.blocks(nb[x*4+3])) && (S.blocks(nb[x*4]) || S.blocks(nb[x*4+1]))
	S.fmark[x] = 0
	return r
}

func (S *Search) blocks(c int32) bool {
	return c < 0 || S.L.Kind[c] == kWall || (S.occ[c] != 0 && (S.fmark[c] == 1 || S.frozen(c)))
}

func (S *Search) deadCheck(all bool, moved int32, movedCol uint8) bool {
	tmp, B0, nB, slotCol, reach, tcount, target := S.tmp, S.B0, S.nB, S.slotCol, &S.C.reach, &S.C.tcount, S.L.Target
	anyFrozen := all || (moved >= 0 && S.frozen(moved))
	if !anyFrozen {
		if moved >= 0 && reach[movedCol][moved] != 0 {
			return false
		}
		useful := 0
		for k := 0; k < nB; k++ {
			if slotCol[k] == movedCol {
				if c := tmp[B0+k]; c != INF && reach[movedCol][c] != 0 {
					useful++
				}
			}
		}
		return useful < tcount[movedCol]
	}
	var useful [4]int
	for k := 0; k < nB; k++ {
		c, col := tmp[B0+k], slotCol[k]
		if c == INF {
			continue
		}
		home := target[c] == col+1
		if !home && S.frozen(int32(c)) {
			if target[c] != 0 {
				return true
			}
			continue
		}
		if reach[col][c] != 0 {
			useful[col]++
		}
	}
	for col := 0; col < 4; col++ {
		if useful[col] < tcount[col] {
			return true
		}
	}
	return false
}

func (S *Search) hash(buf []uint16) uint32 {
	h := uint32(2166136261)
	i := 0
	if S.canon {
		i = 1
	}
	for ; i < S.R; i++ {
		h = (h ^ uint32(buf[i])) * 16777619
	}
	return h ^ (h >> 15)
}

func (S *Search) intern(rec []uint16) int32 {
	R, RW := S.R, S.RW
	first := 0
	if S.canon {
		first = 1
	}
	p := int(rec[0])
	if S.Count*2 >= S.tcap {
		S.growTable()
	}
	mask := uint32(S.tcap - 1)
	pool, table := S.pool, S.table
	slot := S.hash(rec) & mask
	for {
		i := table[slot]
		if i < 0 {
			break
		}
		same := true
		o := int(i) * R
		for k := first; k < R; k++ {
			if pool[o+k] != rec[k] {
				same = false
				break
			}
		}
		if same && (first == 0 || (S.region[int(i)*RW+(p>>5)]>>(p&31))&1 != 0) {
			S.IsNew = false
			return i
		}
		slot = (slot + 1) & mask
	}
	if S.Count == S.cap {
		S.growPool()
	}
	i := S.Count
	S.Count++
	if first == 1 {
		rec[0] = uint16(S.area(int32(p)))
		copy(S.region[i*RW:], S.tmpRegion)
	}
	copy(S.pool[i*R:], rec[:R])
	table[slot] = int32(i)
	S.hv[i] = uint16(S.tmpH)
	S.Won[i] = S.tmpWon
	S.IsNew = true
	return int32(i)
}

func (S *Search) growTable() {
	S.tcap *= 2
	table := fillI32(S.tcap, -1)
	mask := uint32(S.tcap - 1)
	for i := 0; i < S.Count; i++ {
		slot := S.hash(S.pool[i*S.R:]) & mask
		for table[slot] >= 0 {
			slot = (slot + 1) & mask
		}
		table[slot] = int32(i)
	}
	S.table = table
}

func grow[T any](a []T, n int) []T { b := make([]T, n); copy(b, a); return b }

func (S *Search) growPool() {
	S.cap *= 2
	S.pool = grow(S.pool, S.cap*S.R)
	S.region = grow(S.region, S.cap*S.RW)
	S.G = grow(S.G, S.cap)
	S.parent = grow(S.parent, S.cap)
	S.pinfo = grow(S.pinfo, S.cap)
	S.hv = grow(S.hv, S.cap)
	S.Won = grow(S.Won, S.cap)
}

const (
	ModeMoves = iota
	ModePushes
	ModeAny
)

type Result struct {
	Solvable, Exhausted             bool
	Moves, Pushes, States, Expanded int
	Path                            []int8
}

func (S *Search) Run(mode, maxStates int) Result {
	root := S.Root
	if S.Won[root] != 0 {
		return Result{Solvable: true, Exhausted: true, States: 1}
	}
	if S.StartDead {
		return Result{Exhausted: true, States: 1}
	}
	greedy, byMoves := mode == ModeAny, mode == ModeMoves
	var buckets [][]int32
	fmin, expanded := 0, 0
	put := func(i int32, f int) {
		for len(buckets) <= f {
			buckets = append(buckets, nil)
		}
		buckets[f] = append(buckets[f], i)
		if f < fmin {
			fmin = f
		}
	}
	done := fillI32(S.cap, -1)
	S.G[root] = 0
	S.parent[root] = -1
	put(root, int(S.hv[root]))
	for {
		for fmin < len(buckets) && len(buckets[fmin]) == 0 {
			fmin++
		}
		if fmin >= len(buckets) {
			return Result{Exhausted: true, States: S.Count, Expanded: expanded}
		}
		b := buckets[fmin]
		i := b[len(b)-1]
		buckets[fmin] = b[:len(b)-1]
		gi := S.G[i]
		if len(done) < S.cap {
			d := fillI32(S.cap, -1)
			copy(d, done)
			done = d
		}
		if done[i] == gi || (!greedy && fmin != int(gi)+int(S.hv[i])) {
			continue
		}
		if S.Won[i] != 0 {
			return S.finish(i, expanded)
		}
		done[i] = gi
		S.Load(i)
		np := S.Walk(int32(S.pool[int(i)*S.R]))
		for k := 0; k < np; k++ {
			j := S.TryPush(S.PushQ[k], int(S.PushD[k]), S.PushN[k])
			if j < 0 {
				continue
			}
			gj := gi + 1
			if byMoves {
				gj = gi + S.PushC[k] + 1
			}
			if !S.IsNew && (greedy || gj >= S.G[j]) {
				continue
			}
			S.G[j] = gj
			S.parent[j] = i
			S.pinfo[j] = S.PushQ[k]*4 + int32(S.PushD[k])
			if greedy && S.Won[j] != 0 {
				return S.finish(j, expanded)
			}
			if greedy {
				put(j, int(S.hv[j]))
			} else {
				put(j, int(gj)+int(S.hv[j]))
			}
		}
		if S.Count >= maxStates {
			return Result{States: S.Count, Expanded: expanded}
		}
		expanded++
	}
}

func (S *Search) finish(i int32, expanded int) Result {
	var chain []int32
	for k := i; k >= 0; k = S.parent[k] {
		chain = append(chain, k)
	}
	for a, b := 0, len(chain)-1; a < b; a, b = a+1, b-1 {
		chain[a], chain[b] = chain[b], chain[a]
	}
	var path []int8
	p := S.startP
	for c := 1; c < len(chain); c++ {
		info := S.pinfo[chain[c]]
		q, di := info>>2, int(info&3)
		S.Load(chain[c-1])
		S.Walk(p)
		start := len(path)
		for x := q; x != p; x = S.prev[x] {
			path = append(path, S.prevDir[x])
		}
		for a, b := start, len(path)-1; a < b; a, b = a+1, b-1 {
			path[a], path[b] = path[b], path[a]
		}
		path = append(path, int8(di))
		S.TryPush(q, di, S.C.nb[int(q)*4+di])
		p = S.exactPos
	}
	return Result{Solvable: true, Moves: len(path), Pushes: len(chain) - 1, Path: path, States: S.Count, Expanded: expanded}
}

type Graph struct {
	Count, Expanded    int
	Complete           bool
	Depth              []int32
	EdgeStart, EdgeTo  []int32
	EdgeFrom, EdgeDest []uint16
}

func (S *Search) Explore(maxStates int) Graph {
	edgeTo := make([]int32, 0, 4096)
	edgeFrom := make([]uint16, 0, 4096)
	edgeDest := make([]uint16, 0, 4096)
	starts := []int32{0}
	i := 0
	S.G[S.Root] = 0
	if !S.StartDead {
		for ; i < S.Count && S.Count < maxStates; i++ {
			if S.Won[i] == 0 {
				S.Load(int32(i))
				np := S.Walk(int32(S.pool[i*S.R]))
				gi := S.G[i]
				for k := 0; k < np; k++ {
					from := S.PushN[k]
					j := S.TryPush(S.PushQ[k], int(S.PushD[k]), from)
					if j < 0 {
						continue
					}
					if S.IsNew {
						S.G[j] = gi + 1
					}
					edgeTo = append(edgeTo, j)
					edgeFrom = append(edgeFrom, uint16(from))
					edgeDest = append(edgeDest, uint16(S.BoxTo))
				}
			}
			starts = append(starts, int32(len(edgeTo)))
		}
	}
	return Graph{Count: S.Count, Expanded: i, Complete: i == S.Count, Depth: S.G[:S.Count], EdgeStart: starts, EdgeTo: edgeTo, EdgeFrom: edgeFrom, EdgeDest: edgeDest}
}
