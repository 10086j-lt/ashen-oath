import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  getMapFocusNodeId,
  getPathNodeIds,
  getRouteAhead,
  getSelectableNodeIds,
  getTraversedEdgeKeys,
  NODE_TYPE_ICON,
} from "../engine/map";
import { getPotionCapacity } from "../engine/engine";
import type { NodeType } from "../engine/types";
import {
  getActMetaL,
  getInscriptionDefL,
  getNodeTypeLabels,
  getPotionDefL,
  getRelicDefL,
  NODE_TYPE_LABEL_I18N,
  t,
  useLanguage,
} from "../i18n";
import { useGame } from "../store";
import { Icon } from "./Icon";
import { PotionBar } from "./PotionBar";
import { CardView } from "./CardView";
import { MapInspector } from "./MapInspector";
import {
  getCenteredScroll,
  getMapScrollTargetIds,
  getNodeInDirection,
  getRowMilestone,
  MAP_BOARD_HEIGHT,
  MAP_BOARD_MIN_WIDTH,
  MAP_COL_PCT,
  MAP_VIEW_WIDTH,
  mapNodePos,
  MILESTONE_LABEL_KEY,
  type MapMoveDirection,
} from "./mapStage";

const EDGE_VIEW_W = MAP_VIEW_WIDTH;

function prefersReducedMotion(): boolean {
  if (typeof document === "undefined") return false;
  if (document.documentElement.dataset.reduceMotion === "true") return true;
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface EdgeView {
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  traversed: boolean;
  lit: boolean;
  preview: boolean;
  previewFar: boolean;
}

export function MapScreen() {
  useLanguage();
  const run = useGame((s) => s.run);
  const enterNode = useGame((s) => s.enterNode);
  const usePotion = useGame((s) => s.usePotion);
  const abandonRun = useGame((s) => s.abandonRun);
  const [showDeck, setShowDeck] = useState(false);
  const [overview, setOverview] = useState(false);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLElement | null>(null);
  const runRef = useRef(run);
  runRef.current = run;
  /** 当前视野中心在滚动内容里的 x/y 坐标，窗口缩放时用它保持同一处内容居中。 */
  const centerRef = useRef<{ x: number; y: number } | null>(null);
  /** 上一次布局下横向可滚动的最大值：从 0 变成 >0（桌面→窄屏）时重新对准 frontier。 */
  const lastMaxScrollLeftRef = useRef(0);
  /** 供 window 级键盘监听调用；每次渲染时指向最新的地图/预览状态。 */
  const keyHandlerRef = useRef<(event: KeyboardEvent) => void>(() => {});
  const hasMap = Boolean(run.map);
  const focusNodeId = getMapFocusNodeId(run);

  /**
   * 把 frontier（下一步可选节点，3–4 个）的包围中心同时滚到视野的 x / y 中央。
   * 直接量 DOM 里的真实位置，因此不依赖棋盘当前是桌面流式宽度还是移动端最小宽度。
   */
  const scrollToFrontier = useCallback((smooth: boolean) => {
    const el = scrollRef.current;
    if (!el) return;
    const targetIds = getMapScrollTargetIds(runRef.current);
    if (targetIds.length === 0) return;
    const viewRect = el.getBoundingClientRect();
    let sumX = 0;
    let sumY = 0;
    let count = 0;
    for (const id of targetIds) {
      const nodeEl = el.querySelector<HTMLElement>(`[data-testid="map-node-${id}"]`);
      if (!nodeEl) continue;
      const rect = nodeEl.getBoundingClientRect();
      sumX += rect.left - viewRect.left + el.scrollLeft + rect.width / 2;
      sumY += rect.top - viewRect.top + el.scrollTop + rect.height / 2;
      count++;
    }
    if (count === 0) return;
    const left = getCenteredScroll(sumX / count, el.clientWidth, el.scrollWidth);
    const top = getCenteredScroll(sumY / count, el.clientHeight, el.scrollHeight);
    if (smooth && !prefersReducedMotion()) el.scrollTo({ left, top, behavior: "smooth" });
    else {
      el.scrollLeft = left;
      el.scrollTop = top;
    }
  }, []);

  // 进入地图 / 当前节点变化 / 换幕：在首帧前把 frontier 同时滚到 x 与 y 的中央（含移动端横向滚动）。
  useLayoutEffect(() => {
    scrollToFrontier(false);
  }, [run.currentNodeId, run.act, scrollToFrontier]);

  // 更换节点/换幕后清掉旧的钉住与悬停预览，避免预览残留到下一层。
  useEffect(() => {
    setPinnedId(null);
    setHoverId(null);
    setOverview(false);
  }, [run.currentNodeId, run.act]);

  // 首帧后再定位一次，防止字体或布局晚到造成偏移。
  useEffect(() => {
    if (!hasMap) return;
    const frame = requestAnimationFrame(() => scrollToFrontier(false));
    return () => cancelAnimationFrame(frame);
  }, [hasMap, scrollToFrontier]);

  // 窗口 resize：保持原来的视野中心；若从“无横向溢出”变为“需要横向滚动”（桌面→窄屏），重新对准 frontier。
  useEffect(() => {
    if (!hasMap) return;
    const el = scrollRef.current;
    if (!el) return;
    let raf = 0;
    const onScroll = () => {
      centerRef.current = { x: el.scrollLeft + el.clientWidth / 2, y: el.scrollTop + el.clientHeight / 2 };
    };
    const onResize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const node = scrollRef.current;
        if (!node) return;
        const maxX = Math.max(0, node.scrollWidth - node.clientWidth);
        if (lastMaxScrollLeftRef.current === 0 && maxX > 0) {
          lastMaxScrollLeftRef.current = maxX;
          scrollToFrontier(false);
          return;
        }
        lastMaxScrollLeftRef.current = maxX;
        const center = centerRef.current;
        if (!center) {
          scrollToFrontier(false);
          return;
        }
        node.scrollLeft = getCenteredScroll(center.x, node.clientWidth, node.scrollWidth);
        node.scrollTop = getCenteredScroll(center.y, node.clientHeight, node.scrollHeight);
        centerRef.current = { x: node.scrollLeft + node.clientWidth / 2, y: node.scrollTop + node.clientHeight / 2 };
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(raf);
    };
  }, [hasMap, scrollToFrontier]);

  // 地图方向键导航：window 级监听，避免只有焦点在节点上时才可用。
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => keyHandlerRef.current(event);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const map = run.map;
  if (!map) return null;

  const actMeta = getActMetaL(run.act);
  const nodeLabels = getNodeTypeLabels();
  const selectable = getSelectableNodeIds(run);
  const selectableSet = new Set(selectable);
  const current = run.currentNodeId ? map.nodes[run.currentNodeId] ?? null : null;
  const nodes = Object.values(map.nodes);
  const visitedIds = getPathNodeIds(run);
  const visitedSet = new Set(visitedIds);
  const traversedEdges = new Set(getTraversedEdgeKeys(map, visitedIds));
  const hpPct = Math.max(0, Math.min(100, (run.player.hp / run.player.maxHp) * 100));
  const focusNode = focusNodeId ? map.nodes[focusNodeId] ?? null : null;
  // 里程碑徽标放在每行首尾节点之间的正中（7 列下不再挂在某个中列节点上），不参与点击。
  const milestoneOverlays = ([1, 8, 14, 15] as const).flatMap((row) => {
    const milestone = getRowMilestone(row);
    const rowIds = map.rows[row - 1] ?? [];
    if (!milestone || rowIds.length === 0) return [];
    const cols = rowIds
      .map((id) => map.nodes[id]?.col)
      .filter((col): col is number => typeof col === "number");
    if (cols.length === 0) return [];
    const firstX = 50 + Math.min(...cols) * 100;
    const lastX = 50 + Math.max(...cols) * 100;
    return [
      {
        milestone,
        leftPct: (((firstX + lastX) / 2) / MAP_VIEW_WIDTH) * 100,
        top: mapNodePos(row, 0).y - 34,
      },
    ];
  });

  // 预览解析：hover（仅不可走节点）> 钉住 > 默认（第一个可走节点，没有则当前节点）。
  const fallbackPreviewId = selectable[0] ?? current?.id ?? map.rows[0]?.[0] ?? null;
  const candidatePreviewId = hoverId ?? pinnedId ?? fallbackPreviewId;
  const previewId = candidatePreviewId && map.nodes[candidatePreviewId] ? candidatePreviewId : fallbackPreviewId;
  const previewNode = previewId ? map.nodes[previewId] ?? null : null;
  const previewLayers = previewId ? getRouteAhead(map, previewId, 2) : [];
  const previewNextIds = new Set(previewLayers[0]?.ids ?? []);
  const previewBeyondIds = new Set(previewLayers[1]?.ids ?? []);
  const previewNearEdges = new Set<string>();
  const previewFarEdges = new Set<string>();
  if (previewNode) {
    for (const targetId of previewNode.next) previewNearEdges.add(`${previewNode.id}->${targetId}`);
    for (const midId of previewNextIds) {
      for (const targetId of map.nodes[midId]?.next ?? []) previewFarEdges.add(`${midId}->${targetId}`);
    }
  }

  const edges: EdgeView[] = [];
  for (const node of nodes) {
    const from = mapNodePos(node.row, node.col);
    for (const targetId of node.next) {
      const target = map.nodes[targetId];
      if (!target) continue;
      const to = mapNodePos(target.row, target.col);
      const key = `${node.id}->${targetId}`;
      const lit =
        selectableSet.has(targetId) &&
        ((run.currentNodeId !== null && node.id === run.currentNodeId) || run.currentNodeId === null);
      edges.push({
        key,
        x1: from.x,
        y1: from.y,
        x2: to.x,
        y2: to.y,
        traversed: traversedEdges.has(key),
        lit,
        preview: previewNearEdges.has(key),
        previewFar: previewFarEdges.has(key) && !previewNearEdges.has(key),
      });
    }
  }

  const recenterLabel =
    selectable.length > 0
      ? t("map.recenterNext")
      : current
        ? t("map.recenterCurrent")
        : t("map.recenterStart");

  /** 全图总览：只读缩放，不改变路线/预览状态；退出时回到当前 frontier。 */
  const toggleOverview = () => {
    const next = !overview;
    setOverview(next);
    window.requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (!el) return;
      if (next) {
        el.scrollLeft = 0;
        el.scrollTop = 0;
      } else {
        scrollToFrontier(false);
      }
    });
  };

  /** 把键盘焦点移到节点，并只滚动地图容器把该节点居中（不滚动整页）。 */
  const focusMapNode = (nodeId: string) => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const targetEl = scroller.querySelector<HTMLButtonElement>(`[data-testid="map-node-${nodeId}"]`);
    if (!targetEl) return;
    targetEl.focus({ preventScroll: true });
    const viewRect = scroller.getBoundingClientRect();
    const rect = targetEl.getBoundingClientRect();
    const cx = rect.left - viewRect.left + scroller.scrollLeft + rect.width / 2;
    const cy = rect.top - viewRect.top + scroller.scrollTop + rect.height / 2;
    const left = getCenteredScroll(cx, scroller.clientWidth, scroller.scrollWidth);
    const top = getCenteredScroll(cy, scroller.clientHeight, scroller.scrollHeight);
    if (!prefersReducedMotion()) scroller.scrollTo({ left, top, behavior: "smooth" });
    else {
      scroller.scrollLeft = left;
      scroller.scrollTop = top;
    }
  };

  keyHandlerRef.current = (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (showDeck) return;
    const targetEl = event.target instanceof HTMLElement ? event.target : null;
    const el = targetEl ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    if (!el) return;
    if (
      el.closest(
        "input, textarea, select, [contenteditable='true'], .deck-modal, .meta-modal, .card-inspect-modal",
      )
    ) {
      return;
    }
    const isNode = el.classList.contains("map-node");
    const isBody = el === document.body || el === document.documentElement;
    if (!isNode && !isBody) return;
    if (event.key === "Escape") {
      if (isNode || pinnedId !== null) {
        event.preventDefault();
        setPinnedId(null);
        setHoverId(null);
        if (isNode) el.blur();
      }
      return;
    }
    const direction: MapMoveDirection | undefined =
      event.key === "ArrowUp"
        ? "up"
        : event.key === "ArrowDown"
          ? "down"
          : event.key === "ArrowLeft"
            ? "left"
            : event.key === "ArrowRight"
              ? "right"
              : undefined;
    if (!direction) return;
    const originId = isNode
      ? (el.getAttribute("data-testid")?.slice("map-node-".length) ?? previewId)
      : previewId;
    const targetId = getNodeInDirection(nodes, originId, direction);
    if (!targetId) return;
    event.preventDefault();
    setPinnedId(null);
    focusMapNode(targetId);
  };

  return (
    <main className="map-screen" data-testid="map-screen">
      <header className="map-head">
        <div>
          <div className="title-kicker">{actMeta.mapKicker}</div>
          <h1>{actMeta.mapTitle}</h1>
          <p className="map-sub">{actMeta.mapSubtitle}</p>
        </div>
        <div className="map-stats">
          <div className="hp-block">
            <div className="hp-line">
              <span className="stat-label"><Icon name="regeneration" /> {t("map.health")}</span>
              <span className="stat-value">{run.player.hp} / {run.player.maxHp}</span>
            </div>
            <span className="hp-bar hp-bar-player"><i style={{ width: `${hpPct}%` }} /></span>
          </div>
          <span className="gold-chip"><Icon name="gold-stack" /> {t("map.gold", { gold: run.gold })}</span>
          <span className="reward-stats-pill">{t("map.deckPill", { count: run.deck.length })}</span>
          <button
            type="button"
            className="reward-stats-pill map-deck-toggle"
            data-testid="map-deck-toggle"
            onClick={() => setShowDeck((value) => !value)}
          >
            {t("map.viewDeck")}
          </button>
          <span className="reward-stats-pill">{t("map.trueNameEmbers", { count: run.trueNameEmbers })}</span>
          {run.ascension > 0 && <span className="reward-stats-pill">{t("map.ascension", { level: run.ascension })}</span>}
          {run.dailyKey && (
            <span className="reward-stats-pill" data-testid="daily-pill">
              {t("map.dailyTrial", { date: run.dailyKey.slice(5) })}
            </span>
          )}
          <span className="reward-stats-pill">
            {current ? t("map.currentFloor", { row: current.row }) : t("map.notEntered", { title: actMeta.mapTitle })}
          </span>
        </div>
      </header>

      <div className="map-meta-row">
        <div className="map-relics" aria-label={t("map.relics")}>
          {run.relics.map((id) => {
            const relic = getRelicDefL(id);
            return (
              <span key={id} className="relic-chip" title={relic.description}>
                <Icon name={relic.icon} /> {relic.name}
              </span>
            );
          })}
        </div>
        <div className="map-potions-wrap">
          <span className="map-potions-label">{t("map.potions")}</span>
          <PotionBar
            potions={run.potions}
            onPotionClick={(index) => usePotion(index)}
            disabledReason={(id) => (getPotionDefL(id).kind === "heal" ? null : t("map.onlyHealingOutside"))}
            testPrefix="map-potion"
            slots={getPotionCapacity(run)}
          />
        </div>
        {run.inscriptions.length > 0 && (
          <div className="map-relics" aria-label={t("map.inscriptions")}>
            {run.inscriptions.map((id) => {
              const inscription = getInscriptionDefL(id);
              return (
                <span key={id} className="relic-chip" title={inscription.description}>
                  <Icon name={inscription.icon} /> {inscription.name}
                </span>
              );
            })}
          </div>
        )}
      </div>

      <section
        className={`map-next-bar${selectable.length === 0 ? " is-empty" : ""}`}
        data-testid="map-next-bar"
        aria-label={t("map.nextAria")}
      >
        <div className="map-next-head">
          <span className="map-next-kicker">
            <Icon name="lantern-flame" /> {t(current ? "map.nextKicker" : "map.nextStartKicker")}
          </span>
          <span className="map-next-sub">{t("map.nextHint")}</span>
        </div>
        <div className="map-next-options">
          {selectable.map((id) => {
            const node = map.nodes[id];
            if (!node) return null;
            const label = nodeLabels[node.type];
            return (
              <button
                key={id}
                type="button"
                className={`map-next-option map-next-option-${node.type}`}
                data-testid={`map-next-option-${id}`}
                data-node-type={node.type}
                onClick={() => enterNode(id)}
                aria-label={t("map.nextOptionAria", { row: node.row, type: label })}
              >
                <span className="map-next-option-icon"><Icon name={NODE_TYPE_ICON[node.type]} /></span>
                <span className="map-next-option-text">
                  <span className="map-next-option-floor">{t("map.nextFloor", { row: node.row })}</span>
                  <span className="map-next-option-type">{label}</span>
                </span>
              </button>
            );
          })}
          {selectable.length === 0 && <span className="map-next-empty">{t("map.nextEmpty")}</span>}
        </div>
      </section>

      <div className="map-layout">
        <div className={`map-stage${overview ? " is-overview" : ""}`} data-overview={overview ? "true" : "false"}>
          <div className="map-stage-head">
            <div className="map-legend" aria-label={t("map.legendAria")}>
              {(Object.keys(NODE_TYPE_LABEL_I18N) as NodeType[]).map((type) => (
                <span key={type} className={`legend-item legend-${type}`}>
                  <Icon name={NODE_TYPE_ICON[type]} /> {nodeLabels[type]}
                </span>
              ))}
            </div>
            <div className="map-edge-legend" aria-hidden="true">
              <span><i className="map-edge-sample is-traversed" />{t("map.legendTraversed")}</span>
              <span><i className="map-edge-sample is-lit" />{t("map.legendAvailable")}</span>
              <span><i className="map-edge-sample is-preview" />{t("map.legendPreview")}</span>
            </div>
            <button
              type="button"
              className="map-recenter-btn"
              data-testid="map-recenter"
              onClick={() => scrollToFrontier(true)}
              aria-label={t("map.recenterAria")}
              title={t("map.recenterAria")}
            >
              <Icon name="eye" /> {recenterLabel}
            </button>
          </div>

          <button
            type="button"
            className={`map-overview-btn${overview ? " is-active" : ""}`}
            data-testid="map-overview"
            aria-pressed={overview}
            onClick={toggleOverview}
            aria-label={overview ? t("map.overviewExitAria") : t("map.overviewAria")}
            title={overview ? t("map.overviewExitAria") : t("map.overviewAria")}
          >
            <Icon name="eye" /> {overview ? t("map.overviewExit") : t("map.overview")}
          </button>

          <section
            ref={scrollRef}
            className="map-scroll"
            data-testid="map-scroll"
            data-frontier-row={focusNode?.row ?? ""}
            data-current-node={run.currentNodeId ?? ""}
            aria-label={actMeta.mapAriaLabel}
          >
            <div className="map-board" style={{ height: MAP_BOARD_HEIGHT, minWidth: MAP_BOARD_MIN_WIDTH }}>
              <svg
                className="map-edges"
                viewBox={`0 0 ${EDGE_VIEW_W} ${MAP_BOARD_HEIGHT}`}
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {edges.map((edge) => (
                  <line
                    key={edge.key}
                    x1={edge.x1}
                    y1={edge.y1}
                    x2={edge.x2}
                    y2={edge.y2}
                    vectorEffect="non-scaling-stroke"
                    className={[
                      "map-edge",
                      edge.traversed ? "is-traversed" : "",
                      edge.lit ? "is-lit" : "",
                      edge.preview ? "is-preview" : "",
                      edge.previewFar ? "is-preview-far" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  />
                ))}
              </svg>
              {nodes.map((node) => {
                const pos = mapNodePos(node.row, node.col);
                const isSelectable = selectableSet.has(node.id);
                const isCurrent = run.currentNodeId === node.id;
                const isVisited = visitedSet.has(node.id) && !isCurrent;
                const isLocked = !isSelectable && !isCurrent && !isVisited;
                const isPreview = previewId === node.id;
                const isPreviewNext = previewNextIds.has(node.id);
                const isPreviewBeyond = previewBeyondIds.has(node.id);
                const isPinnedNode = pinnedId === node.id && !isSelectable;
                const milestone = getRowMilestone(node.row);
                const nodeLabel = nodeLabels[node.type];
                const encounterKind = node.encounterId
                  ? node.type === "elite"
                    ? ` · ${nodeLabels.elite}`
                    : node.type === "boss"
                      ? ` · ${nodeLabels.boss}`
                      : t("map.nodeKindEncounter")
                  : "";
                const ariaSuffix = isSelectable
                  ? t("map.nodeAriaReachable")
                  : isCurrent
                    ? t("map.nodeAriaCurrent")
                    : isVisited
                      ? t("map.nodeAriaVisited")
                      : t("map.nodeAriaLocked");
                return (
                  <button
                    key={node.id}
                    type="button"
                    className={[
                      "map-node",
                      `map-node-${node.type}`,
                      isSelectable ? "is-selectable" : "",
                      isCurrent ? "is-current" : "",
                      isVisited ? "is-visited is-past" : "",
                      isLocked ? "is-locked" : "",
                      isPreview ? "is-preview" : "",
                      isPreviewNext && !isPreview ? "is-preview-next" : "",
                      isPreviewBeyond && !isPreview ? "is-preview-beyond" : "",
                      milestone ? `is-milestone is-milestone-${milestone}` : "",
                      isPinnedNode ? "is-pinned" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    style={{ left: `${MAP_COL_PCT[node.col]}%`, top: pos.y }}
                    aria-disabled={!isSelectable}
                    aria-label={t("map.nodeAria", {
                      row: node.row,
                      type: nodeLabel,
                      suffix: ariaSuffix,
                    })}
                    title={t("map.nodeTitle", { row: node.row, type: nodeLabel, kind: encounterKind })}
                    data-testid={`map-node-${node.id}`}
                    data-selectable={isSelectable ? "true" : "false"}
                    data-node-type={node.type}
                    data-row={node.row}
                    data-col={node.col}
                    data-current={isCurrent ? "true" : "false"}
                    data-visited={isVisited ? "true" : "false"}
                    data-preview={isPreview ? "true" : "false"}
                    data-milestone={milestone ?? undefined}
                    onClick={() => {
                      // 可走节点保持一次点击即进入；其余节点改为预览并钉住，而不是无反应。
                      if (isSelectable) {
                        enterNode(node.id);
                        return;
                      }
                      setPinnedId(node.id);
                      setHoverId(null);
                    }}
                    onMouseEnter={() => {
                      if (!isSelectable) setHoverId(node.id);
                    }}
                    onMouseLeave={() => setHoverId((value) => (value === node.id ? null : value))}
                    onFocus={() => setHoverId(node.id)}
                    onBlur={() => setHoverId((value) => (value === node.id ? null : value))}
                  >
                    <span className="map-node-medallion">
                      <Icon name={NODE_TYPE_ICON[node.type]} />
                    </span>
                    <span className="map-node-label">{nodeLabel}</span>
                    {isCurrent && <span className="map-node-tag">{t("map.nodeHere")}</span>}
                  </button>
                );
              })}
              {milestoneOverlays.map((overlay) => (
                <span
                  key={overlay.milestone}
                  className={`map-milestone-badge is-${overlay.milestone}`}
                  style={{ left: `${overlay.leftPct}%`, top: overlay.top }}
                  data-testid={`map-milestone-${overlay.milestone}`}
                  aria-hidden="true"
                >
                  ✦ {t(MILESTONE_LABEL_KEY[overlay.milestone])}
                </span>
              ))}
            </div>
          </section>
        </div>

        <MapInspector
          map={map}
          node={previewNode}
          selectable={previewId ? selectableSet.has(previewId) : false}
          current={previewId !== null && previewId === run.currentNodeId}
          visited={previewId !== null && previewId !== run.currentNodeId && visitedSet.has(previewId)}
          atStart={run.currentNodeId === null}
          pinned={pinnedId !== null && pinnedId === previewId}
          layers={previewLayers}
          onEnter={(nodeId) => enterNode(nodeId)}
        />
      </div>

      {showDeck && (
        <div
          className="deck-modal"
          role="dialog"
          aria-modal="true"
          aria-label={t("common.deck")}
          data-testid="map-deck-view"
          onClick={() => setShowDeck(false)}
        >
          <div className="deck-modal-panel" onClick={(event) => event.stopPropagation()}>
            <div className="rest-upgrade-head">
              <h2>{t("map.deckTitle", { count: run.deck.length })}</h2>
              <button
                type="button"
                className="btn btn-secondary"
                data-testid="map-deck-close"
                onClick={() => setShowDeck(false)}
              >
                {t("common.close")}
              </button>
            </div>
            <div className="rest-deck">
              {run.deck.map((card) => (
                <CardView key={card.uid} card={card} />
              ))}
            </div>
          </div>
        </div>
      )}

      <footer className="map-hint">
        <span>{t("map.hint")}</span>
        <span className="map-keyboard-hint">{t("map.keyboardHint")}</span>
        <button
          type="button"
          className="map-abandon"
          data-testid="abandon-run"
          onClick={() => {
            if (window.confirm(t("map.abandonConfirm"))) abandonRun();
          }}
        >
          {t("map.abandon")}
        </button>
      </footer>
    </main>
  );
}
