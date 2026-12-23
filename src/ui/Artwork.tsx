import type { CSSProperties } from "react";
import knightArt from "../assets/art/class-knight.svg";
import witchArt from "../assets/art/class-witch.svg";
import rangerArt from "../assets/art/class-ranger.svg";
import gatewardenArt from "../assets/art/boss-gatewarden.svg";
import morgaArt from "../assets/art/boss-morga.svg";
import usurperArt from "../assets/art/boss-usurper.svg";
import oathshadeArt from "../assets/art/boss-oathshade.svg";
import titleBackdrop from "../assets/art/title-backdrop.svg";
import type { PlayerClass } from "../engine/classes";
import { getBossEpithetL, useLanguage } from "../i18n";

/** 原创立绘（手写 SVG，全部位于 src/assets/art/，无外部版权素材） */
export const CLASS_ART_SRC: Record<PlayerClass, string> = {
  knight: knightArt,
  witch: witchArt,
  ranger: rangerArt,
};

export interface BossArtDef {
  src: string;
  /** 立绘横幅上的称号 */
  epithet: string;
  /** 该首领的主题辉光色（CSS 颜色） */
  accent: string;
}

/** key 为敌人 defId；覆盖三幕 Boss 与隐藏 Boss */
export const BOSS_ART: Record<string, BossArtDef> = {
  gatewarden: { src: gatewardenArt, epithet: "塔门守卫 · 石像骑士", accent: "#ff9a4d" },
  morga: { src: morgaArt, epithet: "修道院长 · 沉没的祷者", accent: "#7fe0cf" },
  usurper: { src: usurperArt, epithet: "伪王 · 篡火者", accent: "#ffb056" },
  oathshade: { src: oathshadeArt, epithet: "初誓之影 · 真名之敌", accent: "#ffe9b0" },
};

export function hasBossArt(defId: string): boolean {
  return Boolean(BOSS_ART[defId]);
}

/** 职业立绘（标题页职业卡内） */
export function ClassPortrait({ classId }: { classId: PlayerClass }) {
  return (
    <img
      className="class-portrait"
      src={CLASS_ART_SRC[classId]}
      alt=""
      aria-hidden="true"
      draggable={false}
      decoding="async"
    />
  );
}

/** Boss 半身立绘（战斗页 Boss 卡内，不拦截点击） */
export function BossPortrait({ defId }: { defId: string }) {
  const language = useLanguage();
  const art = BOSS_ART[defId];
  if (!art) return null;
  const epithet = getBossEpithetL(defId, art.epithet, language);
  return (
    <span className="boss-portrait" style={{ "--boss-accent": art.accent } as CSSProperties} aria-hidden="true">
      <img src={art.src} alt="" draggable={false} decoding="async" />
      <span className="boss-portrait-shade" />
      <span className="boss-portrait-epithet">{epithet}</span>
    </span>
  );
}

/** 漂浮余烬粒子：纯 CSS 动画、pointer-events:none；减少动效时由样式整体隐藏 */
const EMBERS = Array.from({ length: 16 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  delay: ((i * 53) % 90) / 10,
  duration: 9 + ((i * 7) % 9),
  size: 2 + (i % 4),
  drift: ((i * 29) % 44) - 22,
  opacity: 0.35 + ((i * 13) % 5) / 10,
}));

export function EmberLayer({ variant = "title" }: { variant?: "title" | "battle" }) {
  return (
    <div className={`ember-layer ember-layer-${variant}`} aria-hidden="true">
      {EMBERS.map((ember, index) => (
        <i
          key={index}
          style={
            {
              "--e-x": `${ember.left}%`,
              "--e-y": `${(index * 31 + 7) % 100}%`,
              "--e-delay": `${ember.delay}s`,
              "--e-dur": `${ember.duration}s`,
              "--e-size": `${ember.size}px`,
              "--e-drift": `${ember.drift}px`,
              "--e-opacity": ember.opacity,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** 标题页远景：灰烬之塔与余烬之月 */
export function TitleBackdropArt() {
  return (
    <div className="title-backdrop" aria-hidden="true">
      <img src={titleBackdrop} alt="" draggable={false} decoding="async" />
    </div>
  );
}
