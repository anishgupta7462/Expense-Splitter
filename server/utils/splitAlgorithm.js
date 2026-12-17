function calculateSettlements(expenses) {
  const balances = {};

  for (const exp of expenses) {
    const { paidBy, amount, splitBetween } = exp;
    if (!splitBetween || splitBetween.length === 0) continue;

    const share = amount / splitBetween.length;
    balances[paidBy] = (balances[paidBy] || 0) + amount;

    for (const person of splitBetween) {
      balances[person] = (balances[person] || 0) - share;
    }
  }

  const debtors = [];
  const creditors = [];

  for (const [person, balance] of Object.entries(balances)) {
    const rounded = Math.round(balance * 100) / 100;
    if (rounded < -0.01) debtors.push({ person, amount: -rounded });
    else if (rounded > 0.01) creditors.push({ person, amount: rounded });
  }

  const settlements = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const settleAmount = Math.min(debtors[i].amount, creditors[j].amount);

    settlements.push({
      from: debtors[i].person,
      to: creditors[j].person,
      amount: Math.round(settleAmount * 100) / 100,
    });

    debtors[i].amount -= settleAmount;
    creditors[j].amount -= settleAmount;

    if (debtors[i].amount < 0.01) i++;
    if (creditors[j].amount < 0.01) j++;
  }

  return settlements;
}

module.exports = { calculateSettlements };