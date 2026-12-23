/** The player asked for less movement: things are simply there. Style sheets ask themselves (prefers-reduced-motion). */
export const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
