import { useEffect, useRef, useState, type ComponentType } from "react";

/* Figura Hairline (MIT, @lucasmarkes/hairline) no Command Center:
   gráfico de barras em linha que responde ao ponteiro — o momento de
   riqueza da home (Hallmark/Unslop: cromo quieto, um elemento vivo).
   Carrega sob demanda ao aproximar da tela; sem JS, com reduced-motion
   ou se o chunk falhar, fica o desenho estático equivalente. */

type HairlineFigureProps = { onRead: (text: string) => void };

const BARS = [34, 52, 44, 68, 58, 82, 96];

function StaticPlot() {
  return (
    <svg viewBox="0 0 320 256" role="img" aria-label="Gráfico de evolução em barras" className="h-auto w-full">
      <line x1="16" y1="224" x2="304" y2="224" stroke="rgba(236,242,250,0.35)" strokeWidth="1" />
      {BARS.map((h, i) => {
        const x = 32 + i * 40;
        const y = 224 - h * 1.9;
        return (
          <g key={i} fill="none" stroke={i === BARS.length - 1 ? "#e8c547" : "rgba(199,210,224,0.75)"} strokeWidth="1">
            <path d={`M${x} 224 L${x} ${y} L${x + 14} ${y - 8} L${x + 14} 216`} />
            <path d={`M${x} ${y} L${x + 14} ${y - 8} L${x + 28} ${y} L${x + 14} ${y + 8} Z`} />
            <path d={`M${x + 28} ${y} L${x + 28} 224 L${x + 14} 216`} />
          </g>
        );
      })}
    </svg>
  );
}

export function HomeHairlinePlot() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [Plot, setPlot] = useState<ComponentType<HairlineFigureProps> | null>(null);
  const [readout, setReadout] = useState("");

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        import("./HomeHairlineFigure")
          .then((mod) => {
            if (!cancelled) setPlot(() => mod.default);
          })
          .catch(() => {
            /* chunk falhou: o desenho estático permanece */
          });
      },
      { rootMargin: "240px 0px" }
    );
    io.observe(host);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, []);

  return (
    <figure className="home-hairline" ref={hostRef}>
      <div className="home-hairline__stage">
        {Plot ? (
          <Plot onRead={setReadout} />
        ) : (
          <StaticPlot />
        )}
      </div>
      <figcaption className="home-hairline__caption">
        <span>Evolução, semana a semana</span>
        <span className="home-hairline__readout" aria-hidden="true">
          {readout}
        </span>
      </figcaption>
    </figure>
  );
}
