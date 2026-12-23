function simplifyDebts(balanceMap) {
  const debtors = [];
  const creditors = [];

  for (const [userId, balance] of Object.entries(balanceMap)) {
    if (balance < 0) debtors.push({ userId, amountPaise: -balance });
    else if (balance > 0) creditors.push({ userId, amountPaise: balance });
  }

  // Largest amounts first (greedy matching)
  debtors.sort((a, b) => b.amountPaise - a.amountPaise);
  creditors.sort((a, b) => b.amountPaise - a.amountPaise);

  const settlements = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const settleAmount = Math.min(debtors[i].amountPaise, creditors[j].amountPaise);

    settlements.push({
      from: debtors[i].userId,
      to: creditors[j].userId,
      amountPaise: settleAmount,
    });

    debtors[i].amountPaise -= settleAmount;
    creditors[j].amountPaise -= settleAmount;

    if (debtors[i].amountPaise === 0) i++;
    if (creditors[j].amountPaise === 0) j++;
  }

  return settlements;
}

module.exports = { simplifyDebts };
