import { NODE_TYPE_ICON, type RouteLayer } from "../engine/map";
import type { ActMap, MapNode, NodeType } from "../engine/types";
import { getEncounterDefL, getEnemyDefL, getNodeTypeLabels, t, type MessageKey } from "../i18n";
import { Icon } from "./Icon";
import { getRowMilestone, MILESTONE_LABEL_KEY } from "./mapStage";

interface MapInspectorProps {
  map: ActMap;
  /** 已解析好的预览节点（默认第一个可走节点；无则当前节点）。 */
  node: MapNode | null;
  selectable: boolean;
  current: boolean;
  visited: boolean;
  atStart: boolean;
  pinned: boolean;
  layers: RouteLayer[];
  onEnter: (nodeId: string) => void;
}

interface EncounterPreview {
  name: string;
  subtitle: string;
  enemies: { defId: string; name: string; icon: string }[];
}

function encounterInfo(node: MapNode): EncounterPreview | null {
  if (!node.encounterId) return null;
  try {
    const def = getEncounterDefL(node.encounterId);
    const enemies = def.enemies.flatMap((spec) => {
      try {
        const enemy = getEnemyDefL(spec.defId);
        return [{ defId: spec.defId, name: enemy.name, icon: enemy.icon }];
      } catch {
        return [];
      }
    });
    return { name: def.name, subtitle: def.subtitle, enemies };
  } catch {
    return null;
  }
}

function RouteChips({ counts, tone }: { counts: { type: NodeType; count: number }[]; tone: "next" | "beyond" }) {
  const labels = getNodeTypeLabels();
  return (
    <div className="map-route-chips">
      {counts.map(({ type, count }) => (
        <span key={type} className={`map-route-chip is-${tone} map-route-chip-${type}`}>
          <Icon name={NODE_TYPE_ICON[type]} /> {t("map.routeCount", { type: labels[type], count })}
        </span>
      ))}
    </div>
  );
}

/**
 * 路线预览面板：展示当前/预览节点的层数、类型与完整名称，
 * 并给出下一层与再下一层的纯预览摘要（不改变任何规则）。
 */
export function MapInspector({
  map,
  node,
  selectable,
  current,
  visited,
  atStart,
  pinned,
  layers,
  onEnter,
}: MapInspectorProps) {
  if (!node) {
    return (
      <aside className="map-inspector" data-testid="map-inspector" aria-label={t("map.inspectorAria")}>
        <p className="map-route-none">{t("map.inspectorEmpty")}</p>
      </aside>
    );
  }

  const labels = getNodeTypeLabels();
  const typeLabel = labels[node.type];
  const encounter = encounterInfo(node);
  const heading = encounter?.name ?? typeLabel;
  const description = encounter?.subtitle ?? t(`map.typeDesc.${node.type}` as MessageKey);
  const milestone = getRowMilestone(node.row);
  const nextLayer = layers[0];
  const beyondLayer = layers[1];
  const nextCounts = nextLayer?.counts ?? [];
  const beyondCounts = beyondLayer?.counts ?? [];
  const hasChildren = (map.nodes[node.id]?.next.length ?? 0) > 0;
  const intelEnemies = encounter?.enemies ?? [];
  const badgeKey: MessageKey = current
    ? "map.inspectorCurrent"
    : visited
      ? "map.legendTraversed"
      : atStart
        ? "map.inspectorStart"
        : "map.inspectorPreview";

  return (
    <aside
      className="map-inspector"
      data-testid="map-inspector"
      data-preview-node={node.id}
      data-preview-type={node.type}
      data-preview-selectable={selectable ? "true" : "false"}
      data-preview-pinned={pinned ? "true" : "false"}
      aria-label={t("map.inspectorAria")}
    >
      <div className="map-inspector-top">
        <span
          className={[
            "map-inspector-badge",
            current ? "is-current" : "",
            atStart && !current ? "is-start" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {t(badgeKey)}
        </span>
        {pinned && !current && !selectable && (
          <span className="map-inspector-pin" data-testid="map-inspector-pinned">
            {t("map.inspectorPinned")}
          </span>
        )}
        <span className="map-inspector-floor">{t("map.inspectorFloor", { row: node.row })}</span>
      </div>

      <div className="map-inspector-hero">
        <span className={`map-inspector-icon is-${node.type}`}>
          <Icon name={NODE_TYPE_ICON[node.type]} />
        </span>
        <div className="map-inspector-heading">
          <h2 data-testid="map-inspector-title">{heading}</h2>
          <p className="map-inspector-sub">{t("map.inspectorFloorType", { row: node.row, type: typeLabel })}</p>
        </div>
      </div>

      {milestone && (
        <div className="map-inspector-milestone" data-testid="map-inspector-milestone">
          ✦ {t("map.inspectorMilestone", { label: t(MILESTONE_LABEL_KEY[milestone]) })}
        </div>
      )}

      <p className="map-inspector-desc">{description}</p>

      {intelEnemies.length > 0 && (
        <div className="map-inspector-intel" data-testid="map-inspector-intel">
          <h3>{t("map.inspectorIntel")}</h3>
          <div className="map-inspector-enemies">
            {intelEnemies.map((enemy, index) => (
              <span
                key={`${enemy.defId}-${index}`}
                className="map-inspector-enemy"
                data-testid={`map-inspector-enemy-${index}`}
                title={enemy.name}
              >
                <Icon name={enemy.icon} /> {enemy.name}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="map-inspector-route" data-testid="map-inspector-next" data-ids={nextLayer?.ids.join(",") ?? ""}>
        <h3>{t("map.inspectorNext")}</h3>
        {nextCounts.length > 0 ? (
          <RouteChips counts={nextCounts} tone="next" />
        ) : (
          <p className="map-route-none">{t("map.inspectorNoNext")}</p>
        )}
      </div>

      <div className="map-inspector-route" data-testid="map-inspector-beyond" data-ids={beyondLayer?.ids.join(",") ?? ""}>
        <h3>{t("map.inspectorBeyond")}</h3>
        {beyondCounts.length > 0 ? (
          <RouteChips counts={beyondCounts} tone="beyond" />
        ) : (
          <p className="map-route-none">{hasChildren ? t("map.inspectorNoBeyond") : t("map.inspectorNoNext")}</p>
        )}
      </div>

      {selectable ? (
        <button
          type="button"
          className="btn btn-primary map-inspector-enter"
          data-testid="map-inspector-enter"
          onClick={() => onEnter(node.id)}
          aria-label={t("map.inspectorEnterAria", { row: node.row, type: typeLabel })}
        >
          <Icon name={NODE_TYPE_ICON[node.type]} /> {t("map.inspectorEnter", { type: typeLabel })}
        </button>
      ) : (
        <p className="map-inspector-locked">
          {current ? t("map.inspectorHere") : visited ? t("map.inspectorVisited") : t("map.inspectorLocked")}
        </p>
      )}
    </aside>
  );
}
