// Index of the four design-direction previews (temporary, Phase 3 Step 2).
const DIRS = [
  { href: '/directions/a', name: 'A — Ledger', mood: 'Stripe-clean, light first. Indigo on cool white.' },
  { href: '/directions/b', name: 'B — Hallmark', mood: 'Gold seal, dark first. Editorial serif.' },
  { href: '/directions/c', name: 'C — Signal', mood: 'Linear-precise, dark first. Lime on near-black, mono data.' },
  { href: '/directions/d', name: 'D — Hallmark + Signal', mood: 'B with a live-feed hero from C, in gold.' },
];

export default function DirectionsIndex() {
  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: '48px 20px', font: '16px/1.6 system-ui, sans-serif' }}>
      <h1 style={{ fontSize: 28 }}>Earnmark — design directions</h1>
      <p>Four previews for Phase 3. Each has a theme toggle; rows marked “example” are illustrative, scores are live.</p>
      <ul style={{ paddingLeft: 20 }}>
        {DIRS.map((d) => (
          <li key={d.href} style={{ margin: '12px 0' }}>
            <a href={d.href}>{d.name}</a> — {d.mood}
          </li>
        ))}
      </ul>
    </main>
  );
}
