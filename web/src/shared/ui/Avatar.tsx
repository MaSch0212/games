// A player in a list: a round sign with the first letter of the name, in a colour the name decides. Never a picture.
import './avatar.css';

/** `size` in px; without it, what `--avatar` around it says. */
export function Avatar(props: { name: string; size?: number }) {
  const hue = () => [...props.name.toLowerCase()].reduce((h, c) => (h * 31 + c.codePointAt(0)!) % 360, 7);
  return (
    <span class="ui-avatar" style={{ '--hue': hue(), '--avatar': props.size ? `${props.size}px` : undefined }} aria-hidden="true">
      {[...props.name][0]?.toUpperCase()}
    </span>
  );
}
