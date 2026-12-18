const express = require('express');
const Group = require('../models/Group');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

// Get all groups the user belongs to
router.get('/', auth, async (req, res) => {
  try {
    const groups = await Group.find({ members: req.user.id })
      .populate('members', 'name email')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    res.json(groups);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load groups' });
  }
});

// Create a new group
router.post('/', auth, async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Group name is required' });
    }

    const group = await Group.create({
      name: name.trim(),
      description: description?.trim() || '',
      createdBy: req.user.id,
      members: [req.user.id],
    });

    const populated = await group.populate('members', 'name email');
    res.status(201).json(populated);
  } catch (err) {
    res.status(500).json({ message: 'Failed to create group' });
  }
});

// Add a member to a group by email
router.post('/:groupId/members', auth, async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Member email is required' });
    }

    const group = await Group.findById(req.params.groupId);
    if (!group) {
      return res.status(404).json({ message: 'Group not found' });
    }

    if (!group.members.some((id) => id.toString() === req.user.id)) {
      return res.status(403).json({ message: 'Only group members can add others' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({ message: 'No user found with this email' });
    }

    if (group.members.some((id) => id.toString() === user._id.toString())) {
      return res.status(409).json({ message: 'User is already in this group' });
    }

    group.members.push(user._id);
    await group.save();

    const updated = await group.populate('members', 'name email');
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: 'Failed to add member' });
  }
});

module.exports = router;
