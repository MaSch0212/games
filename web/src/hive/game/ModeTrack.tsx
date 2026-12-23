// The Honey/Empty switch's track, in the play bar and in the help's touch previews: a honey track or an empty one, the
// knob carrying the cell a tap says now (the switch's class 'empty' moves it), the other cell waiting at the far end.
import './mode-track.css';

export function ModeTrack() {
  return (
    <span class="sw-track" aria-hidden="true">
      <span class="hive-chip honey sw-end" /><span class="hive-chip empty sw-end" />
      <span class="sw-knob"><span class="hive-chip honey" /><span class="hive-chip empty" /></span>
    </span>
  );
}
