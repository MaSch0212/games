package auth

import (
	"fmt"
	"net/http/httptest"
	"testing"
	"time"
)

func TestLimiter(t *testing.T) {
	l := newLimiter(10, 1)
	now := time.Date(2026, 12, 22, 12, 0, 0, 0, time.UTC)
	if !l.take("a", 10, now) || l.take("a", 1, now) {
		t.Fatal("the burst and no more")
	}
	if !l.take("b", 1, now) {
		t.Fatal("another address has its own")
	}
	if l.take("a", 5, now.Add(4*time.Second)) || !l.take("a", 5, now.Add(5*time.Second)) {
		t.Fatal("it fills up again by the second")
	}
	for i := range maxBuckets + 5 {
		l.take(fmt.Sprint(i), 10, now) // none fills up meanwhile
	}
	if len(l.buckets) > maxBuckets+1 {
		t.Fatalf("%d buckets kept", len(l.buckets))
	}
	if l.take("one more", 1, now) {
		t.Fatal("new addresses share a bucket while there are too many")
	}
	if !l.take("one more", 1, now.Add(time.Minute)) || len(l.buckets) > 2 {
		t.Fatalf("full buckets are forgotten: %d kept", len(l.buckets))
	}
}

func TestClientAddr(t *testing.T) {
	for _, c := range []struct{ remote, forwarded, want string }{
		{"203.0.113.7:1234", "", "203.0.113.7"},
		{"203.0.113.7:1234", "198.51.100.1", "203.0.113.7"}, // no proxy of ours: not believed
		{"127.0.0.1:1234", "198.51.100.1, 203.0.113.9", "203.0.113.9"},
		{"172.17.0.1:1234", "", "172.17.0.1"},
		{"[::1]:1234", "2001:db8:1:2:3:4:5:6", "2001:db8:1:2::/64"},
		{"127.0.0.1:1234", "nonsense", "127.0.0.1"},
		{"127.0.0.1:1234", "203.0.113.4:5555", "203.0.113.4"},
		{"100.100.1.2:1234", "203.0.113.4", "203.0.113.4"},
	} {
		r := httptest.NewRequest("POST", "/api/activity", nil)
		r.RemoteAddr = c.remote
		if c.forwarded != "" {
			r.Header.Set("X-Forwarded-For", c.forwarded)
		}
		if got := clientAddr(r); got != c.want {
			t.Errorf("%s via %q: %s, want %s", c.remote, c.forwarded, got, c.want)
		}
	}
}
