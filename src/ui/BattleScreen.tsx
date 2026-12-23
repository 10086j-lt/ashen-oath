import { useEffect, useRef, useState, type DragEvent } from "react";
import { getCardDef } from "../engine/cards";
import type { PlayerClass } from "../engine/classes";
import { getCombatCardCost, getPotionCapacity } from "../engine/engine";
import {
  getActMetaL,
  getCardDefL,
  getCardLevelTextL,
  getClassDefL,
  getEncounterDefL,
  getInscriptionDefL,
  getNodeTypeLabels,
  getPotionDefL,
  getRelicDefL,
  localizeCombatLogLines,
  t,
  useLanguage,
} from "../i18n";
import { useGame } from "../store";
import type { CardInstance } from "../engine/types";
import { CardView } from "./CardView";
import { BattleAtmosphere, CombatFx } from "./CombatFx";
import { EnemyView } from "./EnemyView";
import { Icon } from "./Icon";
import { PotionBar } from "./PotionBar";
import { StatusChips, playerStatusChips } from "./StatusChips";
import { loadSettings } from "../settings";

interface CombatFloater {
  id: number;
  target: "player" | "enemy";
  index: number;
  amount: number;
  kind: "damage" | "heal";
}

export function BattleScreen() {
  useLanguage();
  const run = useGame((s) => s.run);
  const playCard = useGame((s) => s.playCard);
  const endTurn = useGame((s) => s.endTurn);
  const usePotion = useGame((s) => s.usePotion);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [selectedPotionIndex, setSelectedPotionIndex] = useState<number | null>(null);
  const [showDeck, setShowDeck] = useState(false);
  const [inspectedCard, setInspectedCard] = useState<CardInstance | null>(null);
  const [dragOverEnemy, setDragOverEnemy] = useState<number | null>(null);
  const [dragOverBattle, setDragOverBattle] = useState(false);
  const dragCardUidRef = useRef<string | null>(null);
  const keyboardHandlerRef = useRef<(event: KeyboardEvent) => void>(() => {});
  const dragMode = loadSettings().cardControl === "drag";

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => keyboardHandlerRef.current(event);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const combat = run.combat;
  const [floaters, setFloaters] = useState<CombatFloater[]>([]);
  const floaterIdRef = useRef(0);
  const prevBattleRef = useRef<{
    encounterId: string;
    playerHp: number;
    enemyHp: number[];
    enemyUid: string[];
  } | null>(null);

  useEffect(() => {
    if (!combat) {
      prevBattleRef.current = null;
      return;
    }
    const current = {
      encounterId: combat.encounterId,
      playerHp: run.player.hp,
      enemyHp: combat.enemies.map((enemy) => enemy.hp),
      enemyUid: combat.enemies.map((enemy) => enemy.uid),
    };
    const previous = prevBattleRef.current;
    prevBattleRef.current = current;
    if (!previous || previous.encounterId !== current.encounterId) return;
    const created: CombatFloater[] = [];
    const playerDelta = current.playerHp - previous.playerHp;
    if (playerDelta < 0) {
      created.push({
        id: floaterIdRef.current++,
        target: "player",
        index: 0,
        amount: -playerDelta,
        kind: "damage",
      });
    } else if (playerDelta > 0) {
      created.push({
        id: floaterIdRef.current++,
        target: "player",
        index: 0,
        amount: playerDelta,
        kind: "heal",
      });
    }
    combat.enemies.forEach((enemy, index) => {
      if (previous.enemyUid[index] !== enemy.uid) return;
      const delta = enemy.hp - (previous.enemyHp[index] ?? enemy.hp);
      if (delta === 0) return;
      created.push({
        id: floaterIdRef.current++,
        target: "enemy",
        index,
        amount: Math.abs(delta),
        kind: delta < 0 ? "damage" : "heal",
      });
    });
    if (created.length === 0) return;
    setFloaters((previousFloaters) => [...previousFloaters, ...created]);
    const ids = new Set(created.map((floater) => floater.id));
    window.setTimeout(() => {
      setFloaters((previousFloaters) => previousFloaters.filter((floater) => !ids.has(floater.id)));
    }, 1000);
  }, [combat, run.player.hp]);
  if (!combat) return null;

  const encounter = getEncounterDefL(combat.encounterId);
  const classId: PlayerClass = run.classId === "witch" || run.classId === "ranger" ? run.classId : "knight";
  const classDef = getClassDefL(classId);
  const resourceValue =
    run.classId === "knight" ? combat.oath : run.classId === "witch" ? combat.arcane : combat.comboPoints;
  const resourceMax =
    run.classId === "knight" ? 3 : run.classId === "witch" ? combat.maxArcane : combat.maxComboPoints;
  const resourceTitle =
    run.classId === "ranger"
      ? t("battle.resourceTitleRanger", { count: combat.comboCount })
      : classDef.description;
  const mapNode = run.map && run.currentNodeId ? run.map.nodes[run.currentNodeId] : null;
  const nodeLabels = getNodeTypeLabels();
  const stepLabel = mapNode
    ? t("battle.stepMap", {
        act: getActMetaL(run.act).indexLabel,
        row: mapNode.row,
        type: nodeLabels[mapNode.type],
        ascension: run.ascension > 0 ? t("battle.stepAscension", { level: run.ascension }) : "",
      })
    : t("battle.stepTrial", { index: run.encounterIndex + 1, total: run.encounterIds.length });
  const selectedCard = combat.hand.find((c) => c.uid === selectedUid) ?? null;
  const selectedDef = selectedCard ? getCardDefL(selectedCard.defId) : null;
  const needsTarget = selectedDef?.target === "enemy";
  const selectedPotionId = selectedPotionIndex !== null ? run.potions[selectedPotionIndex] : undefined;
  const selectedPotionDef = selectedPotionId ? getPotionDefL(selectedPotionId) : null;
  const needsPotionTarget = selectedPotionDef?.target === "enemy";
  const aliveEnemies = combat.enemies.map((enemy, index) => ({ enemy, index })).filter(({ enemy }) => enemy.hp > 0);
  const hpPct = Math.max(0, Math.min(100, (run.player.hp / run.player.maxHp) * 100));

  const handleCardClick = (card: CardInstance) => {
    setSelectedPotionIndex(null);
    const def = getCardDef(card.defId);
    const cost = getCombatCardCost(run, combat, card);
    if (cost > combat.energy || def.unplayable || (def.minResource ?? 0) > resourceValue) return;
    if (def.target === "enemy") {
      setSelectedUid((prev) => (prev === card.uid ? null : card.uid));
      return;
    }
    const ok = playCard(card.uid);
    if (ok) setSelectedUid(null);
  };

  const playableDragCard = (card: CardInstance | undefined): card is CardInstance => {
    if (!card) return false;
    const def = getCardDef(card.defId);
    const cost = getCombatCardCost(run, combat, card);
    return cost <= combat.energy && !def.unplayable && (def.minResource ?? 0) <= resourceValue;
  };

  const handleCardDragStart = (event: DragEvent<HTMLButtonElement>, card: CardInstance) => {
    if (!dragMode || !playableDragCard(card)) {
      event.preventDefault();
      return;
    }
    dragCardUidRef.current = card.uid;
    event.dataTransfer.setData("text/plain", card.uid);
    event.dataTransfer.effectAllowed = "move";
    setSelectedUid(card.uid);
  };

  const handleCardDragEnd = () => {
    dragCardUidRef.current = null;
    setSelectedUid(null);
    setDragOverEnemy(null);
    setDragOverBattle(false);
  };

  const handleEnemyDragOver = (index: number, event: DragEvent<HTMLButtonElement>) => {
    if (!dragMode) return;
    const card = combat.hand.find((item) => item.uid === dragCardUidRef.current);
    if (!card || getCardDef(card.defId).target !== "enemy") return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setDragOverEnemy(index);
  };

  const handleEnemyDrop = (index: number, event: DragEvent<HTMLButtonElement>) => {
    if (!dragMode) return;
    event.preventDefault();
    event.stopPropagation();
    const uid = dragCardUidRef.current ?? event.dataTransfer.getData("text/plain");
    dragCardUidRef.current = null;
    setDragOverEnemy(null);
    setDragOverBattle(false);
    if (!uid) return;
    const ok = playCard(uid, index);
    if (ok) setSelectedUid(null);
  };

  const handleBattleDragOver = (event: DragEvent<HTMLElement>) => {
    if (!dragMode) return;
    const card = combat.hand.find((item) => item.uid === dragCardUidRef.current);
    if (!card || getCardDef(card.defId).target === "enemy") return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setDragOverBattle(true);
  };

  const handleBattleDrop = (event: DragEvent<HTMLElement>) => {
    if (!dragMode) return;
    const uid = dragCardUidRef.current ?? event.dataTransfer.getData("text/plain");
    const card = combat.hand.find((item) => item.uid === uid);
    if (!card || getCardDef(card.defId).target === "enemy") return;
    event.preventDefault();
    dragCardUidRef.current = null;
    setDragOverEnemy(null);
    setDragOverBattle(false);
    const ok = playCard(card.uid);
    if (ok) setSelectedUid(null);
  };

  const handleEnemyClick = (index: number) => {
    if (selectedPotionIndex !== null && needsPotionTarget) {
      const ok = usePotion(selectedPotionIndex, index);
      if (ok) setSelectedPotionIndex(null);
      return;
    }
    if (!selectedUid || !needsTarget) return;
    const ok = playCard(selectedUid, index);
    if (ok) setSelectedUid(null);
  };

  const handleEndTurn = () => {
    setSelectedUid(null);
    setSelectedPotionIndex(null);
    endTurn();
  };

  // 键盘快捷键：1–9/0 对应手牌位置；E 结束回合；Esc 取消选择/关闭牌组。
  // 不拦截输入框/下拉框，也不在 Ctrl/Alt/Meta 组合键时触发。
  keyboardHandlerRef.current = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement | null;
    const tag = target?.tagName ?? "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
    if (inspectedCard) {
      if (event.key === "Escape") {
        event.preventDefault();
        setInspectedCard(null);
      }
      return;
    }
    if (showDeck) {
      if (event.key === "Escape") setShowDeck(false);
      return;
    }
    if (event.key === "Escape") {
      setSelectedUid(null);
      setSelectedPotionIndex(null);
      return;
    }
    if (event.key === "e" || event.key === "E") {
      event.preventDefault();
      handleEndTurn();
      return;
    }
    if (!/^[0-9]$/.test(event.key)) return;
    const index = event.key === "0" ? 9 : Number(event.key) - 1;
    const card = combat.hand[index];
    if (!card) return;
    event.preventDefault();
    setSelectedPotionIndex(null);
    const def = getCardDef(card.defId);
    const cost = getCombatCardCost(run, combat, card);
    if (cost > combat.energy || def.unplayable || (def.minResource ?? 0) > resourceValue) return;
    if (def.target === "enemy") {
      const targetIndex = combat.enemies.findIndex((enemy) => enemy.hp > 0);
      if (targetIndex < 0) return;
      const ok = playCard(card.uid, targetIndex);
      if (ok) setSelectedUid(null);
    } else {
      const ok = playCard(card.uid);
      if (ok) setSelectedUid(null);
    }
  };

  const handlePotionClick = (index: number) => {
    const potionId = run.potions[index];
    if (!potionId) return;
    const def = getPotionDefL(potionId);
    setSelectedUid(null);
    if (def.target === "enemy") {
      setSelectedPotionIndex((prev) => (prev === index ? null : index));
      return;
    }
    if (usePotion(index)) setSelectedPotionIndex(null);
  };

  const logs = localizeCombatLogLines(combat.log.slice(-7).reverse(), run);

  return (
    <main
      className={`battle-screen ${dragOverBattle ? "is-drag-over" : ""}`}
      data-testid="battle-screen"
      data-card-control={dragMode ? "drag" : "click"}
      onDragOver={handleBattleDragOver}
      onDragLeave={(event) => {
        if (event.currentTarget === event.target) setDragOverBattle(false);
      }}
      onDrop={handleBattleDrop}
    >
      <BattleAtmosphere />
      <header className="topbar">
        <div className="encounter-info">
          <span className="encounter-step">{stepLabel}</span>
          <h1>{encounter.name}</h1>
          <p>{encounter.subtitle}</p>
        </div>

        <div className="player-summary">
          <div className="hp-block">
            <div className="hp-line">
              <span className="stat-label"><Icon name="regeneration" /> {t("common.health")}</span>
              <span className="stat-value">{run.player.hp} / {run.player.maxHp}</span>
            </div>
            <span className="hp-bar hp-bar-player"><i style={{ width: `${hpPct}%` }} /></span>
            {floaters.some((floater) => floater.target === "player") && (
              <div className="player-floaters" aria-hidden>
                {floaters
                  .filter((floater) => floater.target === "player")
                  .map((floater) => (
                    <b key={floater.id} className={`floater floater-${floater.kind}`}>
                      {floater.kind === "damage" ? `-${floater.amount}` : `+${floater.amount}`}
                    </b>
                  ))}
              </div>
            )}
          </div>
          <div className="stat-grid">
            <div className="stat-box">
              <span className="stat-label"><Icon name="cross-shield" /> {t("battle.block")}</span>
              <span className="stat-value">{combat.block}</span>
            </div>
            <div className="stat-box" title={resourceTitle}>
              <span className="stat-label"><Icon name={classDef.resourceIcon} /> {classDef.resourceName}</span>
              <span className="stat-value">{resourceValue} / {resourceMax}</span>
            </div>
            <div className="stat-box">
              <span className="stat-label"><Icon name="focused-lightning" /> {t("battle.energy")}</span>
              <span className="stat-value">{combat.energy} / {combat.maxEnergy}</span>
            </div>
            <div className="stat-box">
              <span className="stat-label">{t("battle.turn")}</span>
              <span className="stat-value">{combat.turn}</span>
            </div>
          </div>
        </div>
      </header>

      <section className="battle-main">
        <div className="enemy-zone" aria-label={t("battle.enemiesAria")}>
          {aliveEnemies.length === 0 ? (
            <div className="enemy-empty">{t("battle.combatOver")}</div>
          ) : (
            aliveEnemies.map(({ enemy, index }) => (
              <EnemyView
                key={enemy.uid}
                run={run}
                enemy={enemy}
                index={index}
                targetable={Boolean(needsTarget || needsPotionTarget)}
                onTarget={handleEnemyClick}
                dragOver={dragOverEnemy === index}
                onDragOver={(event) => handleEnemyDragOver(index, event)}
                onDragLeave={() => setDragOverEnemy((previous) => (previous === index ? null : previous))}
                onDrop={(event) => handleEnemyDrop(index, event)}
                showBossArt={combat.encounterKind === "boss"}
                floaters={floaters.filter((floater) => floater.target === "enemy" && floater.index === index)}
              />
            ))
          )}
        </div>

        <aside className="side-panel">
          <div className="side-section">
            <h2 className="side-title">{t("battle.currentStatus")}</h2>
            <StatusChips chips={playerStatusChips(combat.statuses)} />
            <div className="power-list">
              {run.classId === "ranger" && (
                <span className="chip chip-neutral" title={t("battle.comboTitle")}>
                  {t("battle.comboChipPrefix")}<b>{combat.comboCount}</b>{t("battle.comboChipSuffix")}
                </span>
              )}
              {combat.powers.warSpirit > 0 && (
                <span className="chip chip-good">{getCardDefL("battle-will").name} <b>{combat.powers.warSpirit}</b></span>
              )}
              {combat.powersPlayed.map((power, idx) => (
                <span
                  key={`${power.defId}-${idx}`}
                  className="chip chip-neutral"
                  title={getCardLevelTextL(power.defId, power.text)}
                >
                  <Icon name={power.icon} /> {getCardDefL(power.defId).name}
                </span>
              ))}
              {playerStatusChips(combat.statuses).every((c) => c.value <= 0) && combat.powers.warSpirit <= 0 && combat.powersPlayed.length === 0 && (
                <span className="muted">{t("battle.noneStatus")}</span>
              )}
            </div>
            <div className="relic-list" aria-label={t("battle.relicsAria")}>
              <span className="gold-chip"><Icon name="gold-stack" /> {t("common.goldValue", { gold: run.gold })}</span>
              {run.relics.map((relicId) => {
                const relic = getRelicDefL(relicId);
                return (
                  <span key={relicId} className="relic-chip" title={relic.description}>
                    <Icon name={relic.icon} /> {relic.name}
                  </span>
                );
              })}
            </div>
            {run.inscriptions.length > 0 && (
              <div className="relic-list" aria-label={t("battle.inscriptionsAria")}>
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

          <div className="side-section">
            <h2 className="side-title">{t("battle.piles")}</h2>
            <div className="pile-row">
              <div className="pile-box" data-testid="draw-pile">
                <span className="pile-icon"><Icon name="tied-scroll" /></span>
                <span>{t("battle.drawPile")}</span>
                <b>{combat.drawPile.length}</b>
              </div>
              <div className="pile-box" data-testid="discard-pile">
                <span className="pile-icon"><Icon name="scroll-unfurled" /></span>
                <span>{t("battle.discardPile")}</span>
                <b>{combat.discardPile.length}</b>
              </div>
              <div className="pile-box" data-testid="exhaust-pile">
                <span className="pile-icon"><Icon name="cursed-star" /></span>
                <span>{t("battle.exhaustPile")}</span>
                <b>{combat.exhaustPile.length}</b>
              </div>
            </div>
          </div>

          <div className="side-section side-log">
            <h2 className="side-title">{t("battle.log")}</h2>
            <ul className="log-list" data-testid="battle-log">
              {logs.map((line, idx) => (
                <li key={`${idx}-${line}`}>{line}</li>
              ))}
            </ul>
          </div>
        </aside>
      </section>

      <footer className="hand-zone">
        <div className="hand-head">
          <div className="energy-orb" title={t("battle.energyHint")}>
            <Icon name="focused-lightning" />
            <span>{combat.energy}/{combat.maxEnergy}</span>
          </div>
          <PotionBar
            potions={run.potions}
            selectedIndex={selectedPotionIndex}
            onPotionClick={handlePotionClick}
            testPrefix="battle-potion"
            slots={getPotionCapacity(run)}
          />
          <div className="hand-hint" data-testid="hand-hint">
            {selectedPotionDef
              ? needsPotionTarget
                ? t("battle.hintPotionTarget", { name: selectedPotionDef.name })
                : t("battle.hintPotionUse", { name: selectedPotionDef.name })
              : selectedDef
              ? needsTarget
                ? t("battle.hintCardTarget", { name: selectedDef.name })
                : t("battle.hintCardPlay", { name: selectedDef.name })
              : t("battle.hintDefault")}
            <span className="shortcut-hint" data-testid="shortcut-hint">
              {t("battle.shortcutHint")}
            </span>
          </div>
          <button
            type="button"
            className="reward-stats-pill map-deck-toggle"
            data-testid="battle-deck-toggle"
            onClick={() => setShowDeck(true)}
          >
            {t("common.deck")}
          </button>
          <button type="button" className="btn btn-endturn" data-testid="end-turn" onClick={handleEndTurn}>
            {t("battle.endTurn")}
          </button>
        </div>

        <div className="hand" role="group" aria-label={t("battle.handAria")}>
          {combat.hand.map((card, index) => {
            const cost = getCombatCardCost(run, combat, card);
            const def = getCardDef(card.defId);
            const resourceLocked = (def.minResource ?? 0) > resourceValue || Boolean(def.unplayable);
            return (
              <CardView
                key={card.uid}
                card={card}
                selected={selectedUid === card.uid}
                disabled={cost > combat.energy || resourceLocked}
                onClick={() => handleCardClick(card)}
                testId={`hand-card-${index}`}
                costOverride={cost}
                draggable={dragMode}
                onDragStart={(event) => handleCardDragStart(event, card)}
                onDragEnd={handleCardDragEnd}
                onLongPress={() => setInspectedCard(card)}
              />
            );
          })}
        </div>
      </footer>

      <CombatFx
        encounterId={combat.encounterId}
        encounterKind={combat.encounterKind}
        turn={combat.turn}
        playerHp={run.player.hp}
        playerBlock={combat.block}
        energy={combat.energy}
        enemies={combat.enemies.map((enemy) => ({
          uid: enemy.uid,
          defId: enemy.defId,
          name: enemy.name,
          hp: enemy.hp,
          block: enemy.block,
          phase: enemy.phase,
        }))}
      />

      {inspectedCard && (
        <div
          className="card-inspect-modal"
          role="dialog"
          aria-modal="true"
          aria-label={t("battle.inspectAria")}
          data-testid="card-inspect-modal"
          onClick={() => setInspectedCard(null)}
        >
          <div className="card-inspect-panel" onClick={(event) => event.stopPropagation()}>
            <div className="card-inspect-head">
              <span className="card-inspect-kicker">{t("battle.inspectKicker")}</span>
              <button
                type="button"
                className="btn btn-secondary"
                data-testid="card-inspect-close"
                onClick={() => setInspectedCard(null)}
              >
                {t("common.close")}
              </button>
            </div>
            <CardView card={inspectedCard} testId="card-inspect-card" />
            <p className="card-inspect-tip">{t("battle.inspectTip")}</p>
          </div>
        </div>
      )}

      {showDeck && (
        <div
          className="deck-modal"
          role="dialog"
          aria-modal="true"
          aria-label={t("common.deck")}
          data-testid="battle-deck-view"
          onClick={() => setShowDeck(false)}
        >
          <div className="deck-modal-panel" onClick={(event) => event.stopPropagation()}>
            <div className="rest-upgrade-head">
              <h2>{t("map.deckTitle", { count: run.deck.length })}</h2>
              <button
                type="button"
                className="btn btn-secondary"
                data-testid="battle-deck-close"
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
    </main>
  );
}
