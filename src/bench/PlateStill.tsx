/** The plate without WebGL: a pre-rendered blank plate, and the real root as text on top. */
export function PlateStill({ root, cut = root.length }: { root: string; cut?: number }) {
  return (
    <div className="plate-still">
      <img src="/stills/plate.webp" width={1611} height={700} alt="" />
      <svg viewBox="-45.6 -19.8 1611.2 699.6" role="img" aria-label={`A steel plate engraved with the root ${root}`}>
        {[0, 1, 2, 3].map((row) => [1, 0].map((light) => (
          <text key={`${row}${light}`} y={123 + row * 138 + light * 3} x={Array.from({ length: 16 }, (_, i) => 220 + i * 74 + light * 2).join(' ')}
            fontSize="115" dominantBaseline="central" fill={light ? '#fff' : '#26221f'} opacity={light ? 0.55 : 1}>{root.slice(0, cut).slice(row * 16, row * 16 + 16)}</text>
        )))}
      </svg>
    </div>
  );
}
