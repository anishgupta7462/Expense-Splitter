const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Group = require('../models/Group');
const Expense = require('../models/Expense');
const { simplifyDebts } = require('../utils/settleUp');

// POST /api/expenses - Add a new expense (equal split with integer paise)
router.post('/', auth, async (req, res) => {
  try {
    const { groupId, description, amountPaise, paidBy, splitBetween } = req.body;

    if (!groupId || !description || !Number.isInteger(amountPaise) || amountPaise <= 0) {
      return res.status(400).json({ error: 'Valid groupId, description, and positive integer amountPaise are required.' });
    }

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ error: 'Group not found' });

    const payerId = paidBy || req.user.id;
    const members = Array.isArray(splitBetween) && splitBetween.length > 0
      ? splitBetween
      : group.members.map((m) => m.toString());

    const count = members.length;
    const baseShare = Math.floor(amountPaise / count);
    const remainder = amountPaise % count;

    const splits = members.map((userId, index) => ({
      user: userId,
      sharePaise: index < remainder ? baseShare + 1 : baseShare,
    }));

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
      return res.status(400).json({ error: 'Valid groupId, fromUserId, toUserId, and positive integer amountPaise are required.' });
    }

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ error: 'Group not found' });

    // Settlement is modeled as an expense paid by fromUserId solely for toUserId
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
