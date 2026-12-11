package layout

import "testing"

func TestValid(t *testing.T) {
	for _, c := range []struct {
		rows []string
		want bool
	}{
		{[]string{"#####", "#@$.#", "#####"}, true},
		{[]string{"#######", "#@$.U %#", "#k H m#", "#######"}, true},
		{[]string{"#####", "#@$.#"}, false},                   // too few rows
		{[]string{"#####", "#@$.#", "#@  #", "#####"}, false}, // two players
		{[]string{"#####", " $. #", "#####"}, false},          // no player
		{[]string{"#####", "#@$.Q", "#####"}, false},          // unknown tile
		{[]string{"#####", "#@$.#", ""}, false},               // empty row
	} {
		if got := Valid(c.rows); got != c.want {
			t.Errorf("Valid(%q) = %v, want %v", c.rows, got, c.want)
		}
	}
	if HasTarget([]string{"###", "#@#", "###"}) || !HasTarget([]string{"###", "#+#", "###"}) {
		t.Error("HasTarget")
	}
}
