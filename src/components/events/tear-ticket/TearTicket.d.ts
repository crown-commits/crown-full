import type { ReactNode } from "react";

type TearTicketProps = {
  children?: ReactNode;
  stub?: ReactNode;
  orientation?: "horizontal" | "vertical";
  torn?: boolean;
  onTear?: () => void;
  width?: number;
  height?: number;
  stubSize?: number;
  radius?: number;
  holes?: number;
  holeSize?: number;
  tearAngle?: number;
  stretch?: number;
  resistance?: number;
  rotate?: number;
  tilt?: boolean;
  tiltMax?: number;
  parallax?: number;
  background?: string;
  color?: string;
  borderColor?: string;
  stubBackground?: string;
  recenter?: boolean;
  ariaLabel?: string;
  tornAnnouncement?: string;
  className?: string;
};

export default function TearTicket(props: TearTicketProps): React.JSX.Element;
