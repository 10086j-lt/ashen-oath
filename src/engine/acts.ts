export interface ActMeta {
  act: 1 | 2 | 3;
  indexLabel: string;
  mapKicker: string;
  mapTitle: string;
  mapSubtitle: string;
  mapAriaLabel: string;
  restKicker: string;
  shopKicker: string;
  shopTitle: string;
  bossName: string;
  completeKicker: string;
  completeTitle: string;
  completeText: string;
  nextActNotice: string;
}

/** 各幕展示与流程文案（当前实现到第二幕；第三幕尚未开放） */
export const ACT_META: Record<1 | 2 | 3, ActMeta> = {
  1: {
    act: 1,
    indexLabel: "第一幕",
    mapKicker: "第一幕 · 登塔之路",
    mapTitle: "荒誓长城",
    mapSubtitle: "灰雪落在残破的垛口上。选择下一处落脚点，往上走向塔门。",
    mapAriaLabel: "第一幕地图",
    restKicker: "荒誓长城 · 余烬营地",
    shopKicker: "第一幕 · 荒誓商栈",
    shopTitle: "灰烬商栈",
    bossName: "石像骑士 瑟温",
    completeKicker: "第一幕完成",
    completeTitle: "你击败了塔门守卫",
    completeText: "第一幕 · 荒誓长城已通关。塔门后的风声更近了——但那是下一段故事。",
    nextActNotice: "选择完成后将进入第二幕 · 沉没修道院。",
  },
  2: {
    act: 2,
    indexLabel: "第二幕",
    mapKicker: "第二幕 · 沉没修道院",
    mapTitle: "沉没修道院",
    mapSubtitle: "潮水漫过祈祷室的长椅，低语从告解室的门缝里渗出来。穿过回廊，走向修道院深处。",
    mapAriaLabel: "第二幕地图",
    restKicker: "沉没修道院 · 余烬营地",
    shopKicker: "第二幕 · 修道院商栈",
    shopTitle: "潮声商栈",
    bossName: "修道院长 莫尔甘",
    completeKicker: "第二幕完成",
    completeTitle: "你击败了修道院长",
    completeText: "第二幕 · 沉没修道院已通关。更深的潮声在塔顶回响——第三幕尚未开放。",
    nextActNotice: "选择完成后将进入第三幕 · 余烬王座。",
  },
  3: {
    act: 3,
    indexLabel: "第三幕",
    mapKicker: "第三幕 · 余烬王座",
    mapTitle: "余烬王座",
    mapSubtitle: "王座上的火早已熄灭，余烬却还在呼吸。穿过失誓者的长廊，走向伪王。",
    mapAriaLabel: "第三幕地图",
    restKicker: "余烬王座 · 余烬营地",
    shopKicker: "第三幕 · 王庭商栈",
    shopTitle: "王庭商栈",
    bossName: "伪王 埃德里克",
    completeKicker: "第三幕完成",
    completeTitle: "你击败了伪王",
    completeText: "第三幕 · 余烬王座已通关。初誓的火心在你面前安静地燃烧。",
    nextActNotice: "击败伪王后将进入结局选择。",
  },
};

export function getActMeta(act: number): ActMeta {
  return act === 3 ? ACT_META[3] : act === 2 ? ACT_META[2] : ACT_META[1];
}
