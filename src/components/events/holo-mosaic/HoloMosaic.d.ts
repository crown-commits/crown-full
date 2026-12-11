import type { HTMLAttributes } from "react";

type HoloMosaicProps = HTMLAttributes<HTMLDivElement> & {
  color?: string;
  metalColor?: string;
  spectrum?: "full" | "warm" | "cool" | "pearl";
  tileSize?: number;
  gap?: number;
  rotation?: number;
  intensity?: number;
  saturation?: number;
  glitter?: number;
  speed?: number;
  intro?: boolean;
  dpr?: number;
};

export default function HoloMosaic(props: HoloMosaicProps): React.JSX.Element;
