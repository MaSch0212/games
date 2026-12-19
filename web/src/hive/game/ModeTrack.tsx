// The Honey/Empty switch's track, in the play bar and in the help's touch previews: honey on the left, empty on the
// right, the knob under the one a tap says now (the switch's class 'empty' moves it).
export function ModeTrack() {
  return <span class="sw-track" aria-hidden="true"><span class="sw-knob" /><span class="hive-chip honey" /><span class="hive-chip empty" /></span>;
}
