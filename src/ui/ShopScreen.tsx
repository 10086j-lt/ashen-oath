import { useState } from "react";
import { getCardCost } from "../engine/cards";
import { getPotionCapacity, getShopPrice } from "../engine/engine";
import { getActMetaL, getPotionDefL, getRelicDefL, t, useLanguage } from "../i18n";
import { useGame } from "../store";
import { CardView } from "./CardView";
import { Icon } from "./Icon";

export function ShopScreen() {
  useLanguage();
  const run = useGame((s) => s.run);
  const buyShopCard = useGame((s) => s.buyShopCard);
  const buyShopNeutralCard = useGame((s) => s.buyShopNeutralCard);
  const buyShopRelic = useGame((s) => s.buyShopRelic);
  const buyShopPotion = useGame((s) => s.buyShopPotion);
  const buyShopRemove = useGame((s) => s.buyShopRemove);
  const refreshShopCards = useGame((s) => s.refreshShopCards);
  const leaveShop = useGame((s) => s.leaveShop);
  const [removeMode, setRemoveMode] = useState(false);

  const shop = run.shop;
  if (!shop) return null;
  const actMeta = getActMetaL(run.act);
  const removalPrice = getShopPrice(run, 75 + 25 * run.removals);
  const refreshPrice = getShopPrice(run, 25);

  return (
    <main className="shop-screen" data-testid="shop-screen">
      <header className="shop-head">
        <div>
          <div className="title-kicker">{actMeta.shopKicker}</div>
          <h1>{actMeta.shopTitle}</h1>
          <p className="map-sub">{t("shop.subtitle")}</p>
        </div>
        <div className="shop-wallet">
          <span className="gold-chip" data-testid="shop-gold"><Icon name="gold-stack" /> {t("common.goldValue", { gold: run.gold })}</span>
          <span className="reward-stats-pill">{t("common.healthValue", { hp: run.player.hp, maxHp: run.player.maxHp })}</span>
          <span className="reward-stats-pill">{t("common.deckCount", { count: run.deck.length })}</span>
        </div>
        <button type="button" className="btn btn-secondary shop-leave-top" onClick={leaveShop}>
          {t("shop.leave")}
        </button>
      </header>

      <section className="shop-section">
        <div className="shop-section-head">
          <h2>{t("shop.cards")}</h2>
          <button
            type="button"
            className="btn btn-secondary"
            data-testid="shop-refresh"
            disabled={shop.refreshes >= 1 || run.gold < refreshPrice}
            onClick={() => refreshShopCards()}
          >
            {shop.refreshes >= 1 ? t("shop.refreshed") : t("shop.refresh", { price: refreshPrice })}
          </button>
        </div>
        <div className="shop-cards">
          {shop.cards.map((offer, index) => {
            const card = { uid: `shop-${index}-${offer.defId}`, defId: offer.defId, upgraded: offer.upgraded };
            const affordable = run.gold >= offer.price;
            return (
              <div key={`${offer.defId}-${index}`} className={`shop-card-wrap ${offer.sold ? "is-sold" : ""}`}>
                <CardView
                  card={card}
                  disabled={offer.sold || !affordable}
                  onClick={() => buyShopCard(index)}
                  testId={`shop-card-${index}`}
                />
                <div className="shop-price-row">
                  <span className="price-tag"><Icon name="gold-stack" /> {offer.price}</span>
                  {offer.upgraded && <span className="tag-upgraded">{t("shop.upgraded")}</span>}
                  {offer.sold ? (
                    <span className="sold-tag">{t("common.sold")}</span>
                  ) : (
                    <span className="buy-hint">{t("shop.buyHint", { cost: getCardCost(card) })}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="shop-section" data-testid="shop-neutral-section">
        <div className="shop-section-head">
          <h2>{t("shop.neutral")}</h2>
          <span className="muted">{t("shop.neutralHint")}</span>
        </div>
        <div className="shop-cards">
          {(shop.neutralCards ?? []).map((offer, index) => {
            const card = { uid: `shop-neutral-${index}-${offer.defId}`, defId: offer.defId, upgraded: offer.upgraded };
            const affordable = run.gold >= offer.price;
            return (
              <div key={`neutral-${offer.defId}-${index}`} className={`shop-card-wrap ${offer.sold ? "is-sold" : ""}`}>
                <CardView
                  card={card}
                  disabled={offer.sold || !affordable}
                  onClick={() => buyShopNeutralCard(index)}
                  testId={`shop-neutral-card-${index}`}
                />
                <div className="shop-price-row">
                  <span className="price-tag"><Icon name="gold-stack" /> {offer.price}</span>
                  {offer.sold ? (
                    <span className="sold-tag">{t("common.sold")}</span>
                  ) : (
                    <span className="buy-hint">{t("shop.buyHint", { cost: getCardCost(card) })}</span>
                  )}
                </div>
              </div>
            );
          })}
          {(shop.neutralCards ?? []).length === 0 && <p className="muted">{t("shop.neutralSoldOut")}</p>}
        </div>
      </section>

      <section className="shop-section">
        <div className="shop-section-head">
          <h2>{t("shop.relics")}</h2>
        </div>
        <div className="shop-relics">
          {shop.relics.map((offer, index) => {
            const relic = getRelicDefL(offer.relicId);
            const affordable = run.gold >= offer.price;
            return (
              <div key={offer.relicId} className={`shop-relic ${offer.sold ? "is-sold" : ""}`}>
                <span className="shop-relic-icon"><Icon name={relic.icon} /></span>
                <div className="shop-relic-info">
                  <h3>{relic.name}</h3>
                  <p>{relic.description}</p>
                </div>
                <button
                  type="button"
                  className="btn btn-endturn shop-buy-btn"
                  data-testid={`shop-relic-${index}`}
                  disabled={offer.sold || !affordable}
                  onClick={() => buyShopRelic(index)}
                >
                  {offer.sold ? t("common.sold") : t("shop.priceGold", { price: offer.price })}
                </button>
              </div>
            );
          })}
          {shop.relics.length === 0 && <p className="muted">{t("shop.noRelics")}</p>}
        </div>
      </section>

      <section className="shop-section">
        <div className="shop-section-head">
          <h2>{t("shop.potions")}</h2>
          <span className="muted">{t("shop.potionSlots", { used: run.potions.length, capacity: getPotionCapacity(run) })}</span>
        </div>
        <div className="shop-relics">
          {shop.potions.map((offer, index) => {
            const def = getPotionDefL(offer.potionId);
            const affordable = run.gold >= offer.price;
            const full = run.potions.length >= getPotionCapacity(run);
            return (
              <div key={offer.potionId} className={`shop-relic ${offer.sold ? "is-sold" : ""}`}>
                <span className="shop-relic-icon"><Icon name={def.icon} /></span>
                <div className="shop-relic-info">
                  <h3>{def.name}</h3>
                  <p>{def.description}</p>
                </div>
                <button
                  type="button"
                  className="btn btn-endturn shop-buy-btn"
                  data-testid={`shop-potion-${index}`}
                  disabled={offer.sold || !affordable || full}
                  onClick={() => buyShopPotion(index)}
                >
                  {offer.sold ? t("common.sold") : full ? t("shop.potionFull") : t("shop.priceGold", { price: offer.price })}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section className="shop-section">
        <div className="shop-section-head">
          <h2>{t("shop.removeSection")}</h2>
          <span className="muted">{t("shop.removeHint")}</span>
        </div>
        {removeMode ? (
          <div className="shop-remove">
            <div className="rest-upgrade-head">
              <h2>{t("shop.removeTitle")}</h2>
              <button type="button" className="btn btn-secondary" data-testid="shop-remove-cancel" onClick={() => setRemoveMode(false)}>
                {t("common.back")}
              </button>
            </div>
            <div className="rest-deck">
              {run.deck.map((card, index) => (
                <CardView
                  key={card.uid}
                  card={card}
                  onClick={() => {
                    if (buyShopRemove(card.uid)) setRemoveMode(false);
                  }}
                  testId={`shop-remove-card-${index}`}
                />
              ))}
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="rest-option shop-remove-option"
            data-testid="shop-remove-open"
            disabled={shop.removalUsed || run.gold < removalPrice}
            onClick={() => setRemoveMode(true)}
          >
            <span className="rest-option-icon"><Icon name="anvil-impact" /></span>
            <span className="rest-option-title">{t("shop.removeOne")}</span>
            <span className="rest-option-desc">
              {shop.removalUsed ? t("shop.removeUsed") : t("shop.removePriceHint", { price: removalPrice })}
            </span>
          </button>
        )}
      </section>

      <footer className="shop-foot">
        <button type="button" className="btn btn-secondary" data-testid="leave-shop" onClick={leaveShop}>
          {t("shop.leave")}
        </button>
      </footer>
    </main>
  );
}
