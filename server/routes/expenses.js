const express = require('express');
const Expense = require('../models/Expense');
const Group = require('../models/Group');
const auth = require('../middleware/auth');

const router = express.Router();

// Add an expense to a group (equal split in integer paise)
router.post('/', auth, async (req, res) => {
  try {
    const { groupId, description, amount, paidBy, splitMemberIds } = req.body;

    if (!groupId || !description?.trim() || !amount || amount <= 0) {
      return res.status(400).json({ message: 'Valid groupId, description, and amount are required' });
    }

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({ message: 'Group not found' });
    }

    const memberIds = group.members.map((m) => m.toString());
    if (!memberIds.includes(req.user.id)) {
      return res.status(403).json({ message: 'Not a member of this group' });
    }

    const payerId = paidBy || req.user.id;
    const targets = Array.isArray(splitMemberIds) && splitMemberIds.length > 0
      ? splitMemberIds
      : memberIds;

    const amountPaise = Math.round(Number(amount) * 100);
    const baseShare = Math.floor(amountPaise / targets.length);
    const remainder = amountPaise - baseShare * targets.length;

    const splitBetween = targets.map((userId, index) => ({
      user: userId,
      sharePaise: baseShare + (index < remainder ? 1 : 0),
    }));

    const expense = await Expense.create({
      group: groupId,
      description: description.trim(),
      amountPaise,
      paidBy: payerId,
      splitBetween,
    });

    const populated = await expense.populate([
      { path: 'paidBy', select: 'name email' },
      { path: 'splitBetween.user', select: 'name email' },
    ]);

    res.status(201).json(populated);
  } catch (err) {
    res.status(500).json({ message: 'Failed to create expense' });
  }
});

// Get all expenses and net balances for a group
router.get('/group/:groupId', auth, async (req, res) => {
  try {
    const group = await Group.findById(req.params.groupId);
    if (!group) {
      return res.status(404).json({ message: 'Group not found' });
    }

    if (!group.members.some((id) => id.toString() === req.user.id)) {
      return res.status(403).json({ message: 'Not a member of this group' });
    }

    const expenses = await Expense.find({ group: req.params.groupId })
      .populate('paidBy', 'name email')
      .populate('splitBetween.user', 'name email')
      .sort({ createdAt: -1 });

    const balanceMap = {};
    for (const exp of expenses) {
      const payer = exp.paidBy._id.toString();
      balanceMap[payer] = (balanceMap[payer] || 0) + exp.amountPaise;

      for (const s of exp.splitBetween) {
        const uid = s.user._id.toString();
        balanceMap[uid] = (balanceMap[uid] || 0) - s.sharePaise;
      }
    }

    res.json({ expenses, balancesPaise: balanceMap });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load expenses' });
  }
});

module.exports = router;
