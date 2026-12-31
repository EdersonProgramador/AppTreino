import { Plot } from "@lucasmarkes/hairline/react";

/* Módulo preguiçoso: import nomeado permite tree-shaking da figura Plot
   sem arrastar as outras 32 figuras do pacote para o chunk. */
export default function HomeHairlineFigure({
  onRead
}: {
  onRead: (text: string) => void;
}) {
  return (
    <Plot
      intensity={0.65}
      theme="dark"
      play
      label="Gráfico de barras em linha da evolução do atleta; passe o cursor e cada barra responde"
      onRead={onRead}
    />
  );
}
