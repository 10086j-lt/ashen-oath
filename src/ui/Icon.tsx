import type { CSSProperties } from "react";

interface IconProps {
  name: string;
  className?: string;
}

/** 单色 SVG 图标：用 CSS mask 以 currentColor 着色，自动跟随主题色 */
export function Icon({ name, className = "" }: IconProps) {
  const url = `url(/icons/${name}.svg)`;
  const style = {
    WebkitMaskImage: url,
    maskImage: url,
  } as CSSProperties;
  return <span aria-hidden className={`icon ${className}`} style={style} />;
}
