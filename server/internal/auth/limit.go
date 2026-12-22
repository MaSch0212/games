package auth

import (
	"net"
	"net/http"
	"net/netip"
	"strings"
	"sync"
	"time"
)

// limiter holds one bucket per address for what anyone may send without signing in: burst at once, then perSecond.
type limiter struct {
	burst, perSecond float64

	mu      sync.Mutex
	buckets map[string]bucket
	swept   time.Time // when full buckets were last forgotten
}

type bucket struct {
	left float64
	at   time.Time
}

// maxBuckets: with this many addresses, those with a full bucket again are forgotten (looked for every sweepEvery at
// most), and while there are still that many, new addresses share one bucket.
const (
	maxBuckets = 10_000
	sweepEvery = 10 * time.Second
)

func newLimiter(burst, perSecond float64) *limiter {
	return &limiter{burst: burst, perSecond: perSecond, buckets: map[string]bucket{}}
}

// take takes n out of the address's bucket, or tells that there is not that much left.
func (l *limiter) take(key string, n float64, now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	refilled := func(b bucket) float64 {
		return min(l.burst, b.left+max(0, now.Sub(b.at).Seconds())*l.perSecond)
	}
	if len(l.buckets) >= maxBuckets && now.Sub(l.swept) >= sweepEvery {
		l.swept = now
		for k, b := range l.buckets {
			if refilled(b) >= l.burst {
				delete(l.buckets, k)
			}
		}
	}
	if _, known := l.buckets[key]; !known && len(l.buckets) >= maxBuckets {
		key = ""
	}
	left := l.burst
	if b, ok := l.buckets[key]; ok {
		left = refilled(b)
	}
	ok := left >= n
	if ok {
		left -= n
	}
	l.buckets[key] = bucket{left, now}
	return ok
}

// tailnet: the addresses Tailscale gives machines.
var tailnet = netip.MustParsePrefix("100.64.0.0/10")

// clientAddr is the address a request came from, for limiter: behind a reverse proxy (the connection comes from this
// machine, its network or its tailnet) the last one the proxy noted, which a client cannot choose. An IPv6 client has a whole /64.
func clientAddr(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	ip, err := netip.ParseAddr(host)
	if err != nil {
		return host
	}
	if ip = ip.Unmap(); ip.IsLoopback() || ip.IsPrivate() || tailnet.Contains(ip) {
		if all := r.Header.Values("X-Forwarded-For"); len(all) > 0 {
			parts := strings.Split(all[len(all)-1], ",")
			last := strings.TrimSpace(parts[len(parts)-1])
			if from, err := netip.ParseAddr(last); err == nil {
				ip = from.Unmap()
			} else if from, err := netip.ParseAddrPort(last); err == nil { // (some proxies note the port too)
				ip = from.Addr().Unmap()
			}
		}
	}
	if ip.Is6() {
		if p, err := ip.WithZone("").Prefix(64); err == nil {
			return p.String()
		}
	}
	return ip.String()
}
