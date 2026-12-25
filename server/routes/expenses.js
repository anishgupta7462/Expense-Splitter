const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Group = require('../models/Group');
const Expense = require('../models/Expense');
const { simplifyDebts } = require('../utils/settleUp');

// POST /api/expenses - Add a new expense (equal, exact, or percentage split in integer paise)
router.post('/', auth, async (req, res) => {
  try {
    const {
      groupId,
      description,
      amountPaise,
      paidBy,
      splitBetween,
      splitType = 'equal',
      customSplits, // [{ user, sharePaise }] for 'exact' OR [{ user, percent }] for 'percentage'
    } = req.body;

    if (!groupId || !description || !Number.isInteger(amountPaise) || amountPaise <= 0) {
      return res.status(400).json({
        error: 'Valid groupId, description, and positive integer amountPaise are required.',
      });
    }

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ error: 'Group not found' });

    const payerId = paidBy || req.user.id;
    let splits = [];

    if (splitType === 'exact') {
      if (!Array.isArray(customSplits) || customSplits.length === 0) {
        return res.status(400).json({ error: 'customSplits are required for exact split.' });
      }
      let sum = 0;
      for (const s of customSplits) {
        if (!s.user || !Number.isInteger(s.sharePaise) || s.sharePaise < 0) {
          return res.status(400).json({ error: 'Each exact split needs a valid user and non-negative integer sharePaise.' });
        }
        sum += s.sharePaise;
        if (s.sharePaise > 0) {
          splits.push({ user: s.user, sharePaise: s.sharePaise });
        }
      }
      if (sum !== amountPaise) {
        return res.status(400).json({ error: `Exact splits must add up to total amount (${amountPaise} paise). Got ${sum}.` });
      }
    } else if (splitType === 'percentage') {
      if (!Array.isArray(customSplits) || customSplits.length === 0) {
        return res.status(400).json({ error: 'customSplits are required for percentage split.' });
      }
      const totalPercent = customSplits.reduce((acc, s) => acc + Number(s.percent || 0), 0);
      if (Math.abs(totalPercent - 100) > 0.01) {
        return res.status(400).json({ error: `Percentages must add up to 100%. Got ${totalPercent}%.` });
      }

      let allocated = 0;
      splits = customSplits.map((s) => {
        const sharePaise = Math.floor((amountPaise * Number(s.percent || 0)) / 100);
        allocated += sharePaise;
        return { user: s.user, sharePaise };
      });

      // Distribute any rounding remainder paise so total is exact
      let remainder = amountPaise - allocated;
      for (let i = 0; i < splits.length && remainder > 0; i++) {
        splits[i].sharePaise += 1;
        remainder -= 1;
      }
      splits = splits.filter((s) => s.sharePaise > 0);
    } else {
      // Default: 'equal' split
      const members =
        Array.isArray(splitBetween) && splitBetween.length > 0
          ? splitBetween
          : group.members.map((m) => m.toString());

      const count = members.length;
      const baseShare = Math.floor(amountPaise / count);
      const remainder = amountPaise % count;

      splits = members.map((userId, index) => ({
        user: userId,
        sharePaise: index < remainder ? baseShare + 1 : baseShare,
      }));
    }

    const expense = new Expense({
      group: groupId,
      description,
      amountPaise,
      paidBy: payerId,
      splitBetween: splits,
    });

    await expense.save();
    res.status(201).json(expense);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error while adding expense' });
  }
});

// POST /api/expenses/settle - Record a settlement payment between two users
router.post('/settle', auth, async (req, res) => {
  try {
    const { groupId, fromUserId, toUserId, amountPaise } = req.body;

    if (!groupId || !fromUserId || !toUserId || !Number.isInteger(amountPaise) || amountPaise <= 0) {
      return res.status(400).json({
        error: 'Valid groupId, fromUserId, toUserId, and positive integer amountPaise are required.',
      });
    }

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ error: 'Group not found' });

    const settlement = new Expense({
      group: groupId,
      description: 'Settlement Payment',
      amountPaise,
      paidBy: fromUserId,
      splitBetween: [{ user: toUserId, sharePaise: amountPaise }],
    });

    await settlement.save();
    res.status(201).json({ message: 'Settlement recorded', settlement });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error while recording settlement' });
  }
});

// GET /api/expenses/group/:groupId - Get expenses, net balances, and simplified settlements
router.get('/group/:groupId', auth, async (req, res) => {
  try {
    const { groupId } = req.params;
    const expenses = await Expense.find({ group: groupId }).sort({ createdAt: -1 });

    const balancesPaise = {};

    for (const exp of expenses) {
      const payer = exp.paidBy.toString();
      balancesPaise[payer] = (balancesPaise[payer] || 0) + exp.amountPaise;

      for (const split of exp.splitBetween) {
        const uid = split.user.toString();
        balancesPaise[uid] = (balancesPaise[uid] || 0) - split.sharePaise;
      }
    }

    const suggestedSettlements = simplifyDebts(balancesPaise);

    res.json({
      expenses,
      balancesPaise,
      suggestedSettlements,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error while fetching group expenses' });
  }
});

module.exports = router;