package accounts

import (
	"errors"
	"reflect"
	"strconv"
	"strings"
	"testing"
	"time"
)

func TestMyGamesTheLaterEditWins(t *testing.T) {
	d := database(t)
	user := must[int64](t)(SignIn(ctx, d, Identity{Provider: "google", Subject: "1"}, 0))
	sync := must[MyGames](t)

	got := sync(SyncMyGames(ctx, d, user, MyGames{Favorites: []string{"hive"}, Hidden: []string{}, At: 100}))
	owner := got.Owner
	if owner == "" || !reflect.DeepEqual(got, MyGames{Favorites: []string{"hive"}, Hidden: []string{}, At: 100, Owner: owner}) {
		t.Fatalf("first edit: %+v", got)
	}
	sync(SyncMyGames(ctx, d, user, MyGames{Favorites: []string{"crates"}, Hidden: []string{"bubbles"}, At: 200, Owner: owner}))
	got = sync(SyncMyGames(ctx, d, user, MyGames{Favorites: []string{}, Hidden: []string{}, At: 150, Owner: owner}))
	want := MyGames{Favorites: []string{"crates"}, Hidden: []string{"bubbles"}, At: 200, Owner: owner}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %+v, want %+v", got, want)
	}
	if got = sync(LoadMyGames(ctx, d, user)); !reflect.DeepEqual(got, want) {
		t.Fatalf("stored: got %+v, want %+v", got, want)
	}
}

func TestMyGamesOfAnotherAccountAreNotTaken(t *testing.T) {
	d := database(t)
	first := must[int64](t)(SignIn(ctx, d, Identity{Provider: "google", Subject: "1"}, 0))
	second := must[int64](t)(SignIn(ctx, d, Identity{Provider: "google", Subject: "2"}, 0))
	owner := must[MyGames](t)(LoadMyGames(ctx, d, first)).Owner

	got := must[MyGames](t)(SyncMyGames(ctx, d, second, MyGames{Favorites: []string{"hive"}, Hidden: []string{}, At: 900, Owner: owner}))
	if got.Owner == "" || got.Owner == owner {
		t.Fatalf("the second account needs an owner of its own: %q", got.Owner)
	}
	want := MyGames{Favorites: []string{}, Hidden: []string{}, Owner: got.Owner}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("answer: got %+v, want %+v", got, want)
	}
	if stored := must[MyGames](t)(LoadMyGames(ctx, d, second)); !reflect.DeepEqual(stored, want) {
		t.Fatalf("stored: got %+v, want %+v", stored, want)
	}
}

func TestMyGamesNeverEdited(t *testing.T) {
	d := database(t)
	user := must[int64](t)(SignIn(ctx, d, Identity{Provider: "google", Subject: "1"}, 0))
	edit := must[MyGames](t)(SyncMyGames(ctx, d, user, MyGames{Favorites: []string{"hive"}, Hidden: []string{"crates"}, At: 100}))

	got := must[MyGames](t)(SyncMyGames(ctx, d, user, MyGames{Favorites: []string{}, Hidden: []string{}}))
	if !reflect.DeepEqual(got, edit) {
		t.Fatalf("got %+v, want %+v", got, edit)
	}
}

func TestMyGamesInTheFuture(t *testing.T) {
	d := database(t)
	user := must[int64](t)(SignIn(ctx, d, Identity{Provider: "google", Subject: "1"}, 0))
	before := time.Now().UnixMilli()

	got := must[MyGames](t)(SyncMyGames(ctx, d, user, MyGames{Favorites: []string{"hive"}, At: time.Now().Add(24 * time.Hour).UnixMilli()}))
	if got.At < before || got.At > before+1000 {
		t.Fatalf("at %d, want about %d", got.At, before)
	}
	if stored := must[MyGames](t)(LoadMyGames(ctx, d, user)); stored.At != got.At {
		t.Fatalf("stored at %d, want %d", stored.At, got.At)
	}
}

func TestMyGamesInvalid(t *testing.T) {
	d := database(t)
	user := must[int64](t)(SignIn(ctx, d, Identity{Provider: "google", Subject: "1"}, 0))
	ids := func(n int) []string {
		all := make([]string, n)
		for i := range all {
			all[i] = "game" + strconv.Itoa(i)
		}
		return all
	}
	for name, list := range map[string][]string{"too many": ids(201), "too long": {strings.Repeat("a", 41)}, "empty": {""}} {
		for _, m := range []MyGames{{Favorites: list, At: 100}, {Hidden: list, At: 100}} {
			if _, err := SyncMyGames(ctx, d, user, m); !errors.Is(err, ErrMyGamesInvalid) {
				t.Errorf("%s: got %v", name, err)
			}
		}
	}
	longest := strings.Repeat("a", 40)
	got := must[MyGames](t)(SyncMyGames(ctx, d, user, MyGames{Favorites: []string{"not-a-game", longest, "not-a-game"}, Hidden: ids(200), At: 100}))
	if !reflect.DeepEqual(got.Favorites, []string{"not-a-game", longest}) || len(got.Hidden) != 200 {
		t.Fatalf("unknown ids are kept, one twice once: %+v", got)
	}
}

func TestMergingKeepsTheLaterGames(t *testing.T) {
	// into and from: when each account's lists were edited, 0 for never, -1 for an account without a row
	for name, c := range map[string]struct {
		into, from int64
		want       string
	}{
		"the kept account is later":   {into: 200, from: 100, want: "into"},
		"the merged account is later": {into: 100, from: 200, want: "from"},
		"only the merged one has any": {into: -1, from: 100, want: "from"},
		"only the kept one has any":   {into: 100, from: -1, want: "into"},
		"a row never edited is older": {into: 0, from: 100, want: "from"},
	} {
		t.Run(name, func(t *testing.T) {
			d := database(t)
			github := Identity{Provider: "github", Subject: "h"}
			into := must[int64](t)(SignIn(ctx, d, Identity{Provider: "google", Subject: "g"}, 0))
			from := must[int64](t)(SignIn(ctx, d, github, 0))
			rows := map[string]MyGames{}
			for who, a := range map[string]struct {
				user, at int64
			}{"into": {into, c.into}, "from": {from, c.from}} {
				if a.at >= 0 {
					rows[who] = must[MyGames](t)(SyncMyGames(ctx, d, a.user, MyGames{Favorites: []string{who}, At: a.at}))
				}
			}
			must[int64](t)(SignIn(ctx, d, github, into))

			// the whole row, its owner with it: the devices of the account it came from go on syncing, those of the other take it
			if got := must[MyGames](t)(LoadMyGames(ctx, d, into)); !reflect.DeepEqual(got, rows[c.want]) {
				t.Fatalf("got %+v, want %+v", got, rows[c.want])
			}
			var n int
			d.QueryRow(`SELECT COUNT(*) FROM my_games`).Scan(&n)
			if n != 1 {
				t.Fatalf("%d rows", n)
			}
		})
	}
}
