/* Allow CSS custom properties (design tokens) in inline styles while keeping
   the rest of React.CSSProperties strictly typed. */

import 'react';

declare module 'react' {
  interface CSSProperties {
    [key: `--${string}`]: string | number | undefined;
  }
}
