/**
 * Portfolio rebalanceo
 *
 * holdings  = lo que tienes hoy (shares)
 * allocation = lo que quieres tener (porcentaje objetivo)
 * prices    = último precio disponible por símbolo
 *
 * Resultado:
 * - te dice qué comprar y qué vender (en shares y en $)
 */

class Portfolio {

  constructor(allocation = {}) {
    this.holdings = {};     // { AAPL: 10, META: 2 }
    this.allocation = allocation; // { AAPL: 0.6, META: 0.4 }
    this._validateAllocation();
  }

  setHolding(symbol, shares) {
    if (shares < 0) throw new Error("Shares no pueden ser negativas");
    this.holdings[symbol] = shares;
  }

  setAllocation(allocation) {
    this.allocation = allocation;
    this._validateAllocation();
  }

  /**
   * rebalance(prices)
   *
   * prices: { AAPL: 200, META: 350 }
   *
   * Retorna un plan de trades:
   * [
   *   { symbol: "AAPL", action: "SELL", shares: 1.9, value: 380 },
   *   { symbol: "META", action: "BUY",  shares: 1.0857, value: 380 }
   * ]
   */
  rebalance(prices, { tolerancePct = 0 } = {}) {
    // 1) Calcular el valor actual del portafolio
    //    valor = shares * precio
    let totalValue = 0;

    const current = {}; // info actual por símbolo: { shares, price, value }

    for (const symbol of Object.keys(this.holdings)) {
      const shares = this.holdings[symbol];
      const price = prices[symbol];

      if (price == null) throw new Error(`Falta precio para ${symbol}`);

      const value = shares * price;
      current[symbol] = { shares, price, value };
      totalValue += value;
    }

    // 2) Calcular el valor objetivo por símbolo (targetValue)
    //    targetValue = totalValue * allocationWeight
    const targets = {}; // { AAPL: { weight, targetValue }, ... }

    for (const symbol of Object.keys(this.allocation)) {
      const weight = this.allocation[symbol];
      targets[symbol] = { weight, targetValue: totalValue * weight };
    }

    // 3) Para cada símbolo, ver diferencia: target - current
    //    Si delta > 0 => BUY; si delta < 0 => SELL
    //    sharesToTrade = abs(delta) / price
    const trades = [];

    // conjunto de símbolos: los que tienes + los que están en allocation
    const allSymbols = new Set([
      ...Object.keys(this.holdings),
      ...Object.keys(this.allocation),
    ]);

    const toleranceValue = totalValue * tolerancePct; // ignora trades pequeños

    for (const symbol of allSymbols) {
      const price = prices[symbol];
      if (price == null) throw new Error(`Falta precio para ${symbol}`);

      const currentValue = current[symbol]?.value ?? 0;
      const weight = this.allocation[symbol] ?? 0; // si no está en allocation => objetivo 0
      const targetValue = totalValue * weight;

      const deltaValue = targetValue - currentValue; // lo que falta o sobra en $

      // Si está dentro de tolerancia, no hacemos nada
      if (Math.abs(deltaValue) <= toleranceValue) continue;

      const action = deltaValue > 0 ? "BUY" : "SELL";
      const value = Math.abs(deltaValue);
      const shares = value / price;

      trades.push({
        symbol,
        action,
        shares,
        value,
        priceUsed: price,
      });
    }

    return {
      totalValue,
      current,
      targets,
      trades,
    };
  }

  _validateAllocation() {
    const keys = Object.keys(this.allocation);
    if (keys.length === 0) return; // permitimos vacío si todavía no defines

    let sum = 0;
    for (const k of keys) {
      const w = this.allocation[k];
      if (w < 0) throw new Error(`Peso negativo en allocation: ${k}`);
      sum += w;
    }

    // Permitimos un error pequeño de decimales
    const EPS = 1e-9;
    if (Math.abs(sum - 1) > EPS) {
      throw new Error(`Allocation debe sumar 1. Actualmente suma: ${sum}`);
    }
  }
}

/* =========================
   Ejemplo de uso paso a paso
   ========================= */

const p = new Portfolio({ META: 0.4, AAPL: 0.6 });

// holdings actuales
p.setHolding("META", 2);   // 2 shares
p.setHolding("AAPL", 10);  // 10 shares

// últimos precios
const prices = { META: 350, AAPL: 200 };

const result = p.rebalance(prices);

console.log("Total value:", result.totalValue);
console.log("Current:", result.current);
console.log("Targets:", result.targets);
console.table(result.trades);
