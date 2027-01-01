// Says, before the wallet opens, what it will ask and why (a stranger should never meet a prompt unexplained).
import type { ReactNode } from 'react';

import s from './app.module.css';

export function WalletPrompts({ title = 'Your wallet will ask you to confirm, in order:', items, note }: { title?: string; items: ReactNode[]; note?: ReactNode }) {
  return (
    <div className={s.prompts}>
      <p className={s.promptsTitle}>{title}</p>
      <ol>
        {items.map((it, i) => (
          <li key={i}>{it}</li>
        ))}
      </ol>
      {note ? <p className={s.promptsNote}>{note}</p> : null}
    </div>
  );
}
