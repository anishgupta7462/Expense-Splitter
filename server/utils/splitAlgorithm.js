function calculateSettlements(expenses) {
  const balances = {};

  for (const exp of expenses) {
    const { paidBy, amount, splitBetween } = exp; // amount is in integer paise
    if (!splitBetween || splitBetween.length === 0) continue;

    const count = splitBetween.length;
    const baseShare = Math.floor(amount / count);
    const remainder = amount % count;

    balances[paidBy] = (balances[paidBy] || 0) + amount;

    splitBetween.forEach((person, index) => {
      const share = index < remainder ? baseShare + 1 : baseShare;
      balances[person] = (balances[person] || 0) - share;
    });
  }

  const debtors = [];
  const creditors = [];

  for (const [person, balance] of Object.entries(balances)) {
    if (balance < 0) debtors.push({ person, amount: -balance });
    else if (balance > 0) creditors.push({ person, amount: balance });
  }

  const settlements = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const settleAmount = Math.min(debtors[i].amount, creditors[j].amount);

    settlements.push({
      from: debtors[i].person,
      to: creditors[j].person,
      amount: settleAmount, // exact integer paise
    });

    debtors[i].amount -= settleAmount;
    creditors[j].amount -= settleAmount;

    if (debtors[i].amount === 0) i++;
    if (creditors[j].amount === 0) j++;
  }

  return settlements;
}

module.exports = { calculateSettlements };