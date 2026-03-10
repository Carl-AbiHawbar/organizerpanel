/**
 * Hero gloss sweep v2 — original left-to-right sweep.
 * Use this component where you want the horizontal gloss effect (e.g. behind hero or in another section).
 */
export function HeroGlossV2() {
  return (
    <div className="absolute inset-x-0 top-0 h-[900px] pointer-events-none z-0 overflow-hidden">
      <div className="absolute inset-0 hero-gloss-v2" />
    </div>
  );
}
