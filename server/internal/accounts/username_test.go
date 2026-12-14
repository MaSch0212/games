package accounts

import (
	"errors"
	"testing"
)

func TestCleanUsername(t *testing.T) {
	for in, want := range map[string]string{"  Ann   Lee ": "Ann Lee", "Jörg_99": "Jörg_99", "a.b-c": "a.b-c", "a\tb\nc": "a b c"} {
		if got, ok := CleanUsername(in); !ok || got != want {
			t.Errorf("%q: got %q %v, want %q", in, got, ok, want)
		}
	}
	for _, in := range []string{"ab", "", "_ann", "ann!", "<script>", "123456789012345678901"} {
		if _, ok := CleanUsername(in); ok {
			t.Errorf("%q should be refused", in)
		}
	}
}

func TestUsernamesAreUniqueAndSkippingIsRemembered(t *testing.T) {
	d := database(t)
	ann := must[int64](t)(SignIn(ctx, d, Identity{Provider: "google", Subject: "1", Name: "Ann Real"}, 0))
	bob := must[int64](t)(SignIn(ctx, d, Identity{Provider: "google", Subject: "2"}, 0))
	profile := must[Profile](t)

	if p := profile(GetProfile(ctx, d, ann)); p != (Profile{}) {
		t.Fatalf("a new player has no username, never their real name: %+v", p)
	}
	if p := profile(SetUsername(ctx, d, ann, " Sokomaster ", false)); p.Username != "Sokomaster" {
		t.Fatalf("set: %+v", p)
	}
	if _, err := SetUsername(ctx, d, bob, "SOKOMASTER", false); !errors.Is(err, ErrUsernameTaken) {
		t.Fatalf("another case of a taken name: %v", err)
	}
	if _, err := SetUsername(ctx, d, bob, "x", false); !errors.Is(err, ErrUsernameInvalid) {
		t.Fatalf("too short: %v", err)
	}
	if p := profile(SetUsername(ctx, d, bob, "", true)); p != (Profile{Skipped: true}) {
		t.Fatalf("skip: %+v", p)
	}
	if p := profile(SetUsername(ctx, d, bob, "Bob", false)); p != (Profile{Username: "Bob"}) {
		t.Fatalf("a username later ends the skip: %+v", p)
	}
	// renaming frees the old name
	profile(SetUsername(ctx, d, ann, "Ann", false))
	if p := profile(SetUsername(ctx, d, bob, "sokomaster", false)); p.Username != "sokomaster" {
		t.Fatalf("freed name: %+v", p)
	}
	a := must[Account](t)(Get(ctx, d, ann))
	if a.Username != "Ann" || len(a.Identities) != 1 {
		t.Fatalf("account: %+v", a)
	}
}

func TestMergingKeepsAUsername(t *testing.T) {
	d := database(t)
	kept := must[int64](t)(SignIn(ctx, d, Identity{Provider: "google", Subject: "1"}, 0))
	other := must[int64](t)(SignIn(ctx, d, Identity{Provider: "github", Subject: "2"}, 0))
	must[Profile](t)(SetUsername(ctx, d, other, "Other", false))
	// linking the other account into one without a name takes its name along
	if _, err := SignIn(ctx, d, Identity{Provider: "github", Subject: "2"}, kept); err != nil {
		t.Fatal(err)
	}
	if p := must[Profile](t)(GetProfile(ctx, d, kept)); p.Username != "Other" {
		t.Fatalf("merged: %+v", p)
	}
	// a third with its own name: the kept account's name wins, the other's is gone and free again
	third := must[int64](t)(SignIn(ctx, d, Identity{Provider: "microsoft", Subject: "3"}, 0))
	must[Profile](t)(SetUsername(ctx, d, third, "Third", false))
	if _, err := SignIn(ctx, d, Identity{Provider: "microsoft", Subject: "3"}, kept); err != nil {
		t.Fatal(err)
	}
	if p := must[Profile](t)(GetProfile(ctx, d, kept)); p.Username != "Other" {
		t.Fatalf("kept name: %+v", p)
	}
	fresh := must[int64](t)(SignIn(ctx, d, Identity{Provider: "apple", Subject: "4"}, 0))
	if _, err := SetUsername(ctx, d, fresh, "Third", false); err != nil {
		t.Fatalf("the merged-away name should be free: %v", err)
	}
}
