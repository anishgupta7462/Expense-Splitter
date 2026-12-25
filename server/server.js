const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
require('dotenv').config();

const Expense = require('./models/Expense');
const { calculateSettlements } = require('./utils/splitAlgorithm');

const app = express();
const PORT = process.env.PORT || 5000;

// CORS setup: allow localhost and Vercel domains
app.use(cors({
  origin: (origin, callback) => {
    const allowedOrigins = [
      'http://localhost:5173',
      'https://expense-splitter-kappa-ten.vercel.app',
    ];

    if (!origin || allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
      return callback(null, true);
    }

    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));

app.use(express.json());

// Routes
const authRoutes = require('./routes/auth');
app.use('/api/auth', authRoutes);

const groupRoutes = require('./routes/groups');
app.use('/api/groups', groupRoutes);

const expenseRoutes = require('./routes/expenses');
app.use('/api/expenses', expenseRoutes);

// 1. MongoDB Atlas se connect karna
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('Connected to MongoDB Atlas!'))
  .catch((err) => console.error('MongoDB connection error:', err));

// Test route
app.get('/', (req, res) => {
  res.json({ message: 'Expense-Splitter API is running!' });
});

// 2. Saare saved expenses database se lana (GET)
app.get('/api/expenses', async (req, res) => {
  try {
    const expenses = await Expense.find().sort({ createdAt: -1 });
    res.json(expenses);
  } catch (err) {
    res.status(500).json({ error: 'Expenses load nahi ho paye' });
  }
});

// 3. Naya expense database mein save karna (POST) - Integer Paise mein
app.post('/api/expenses', async (req, res) => {
  try {
    const amountInPaise = Math.round(Number(req.body.amount) * 100);
    if (!Number.isFinite(amountInPaise) || amountInPaise <= 0) {
      return res.status(400).json({ error: 'Valid positive amount required' });
    }

    const newExpense = new Expense({
      ...req.body,
      amount: amountInPaise,
    });
    const saved = await newExpense.save();
    res.status(201).json(saved);
  } catch (err) {
    res.status(400).json({ error: 'Expense save nahi ho paya' });
  }
});

// 4. Expense delete karna (DELETE)
app.delete('/api/expenses/:id', async (req, res) => {
  try {
    await Expense.findByIdAndDelete(req.params.id);
    res.json({ message: 'Expense deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Delete nahi ho paya' });
  }
});

// 5. Settlement calculate karna
app.post('/api/calculate', (req, res) => {
  const { expenses } = req.body;
  if (!Array.isArray(expenses)) {
    return res.status(400).json({ error: 'expenses must be an array' });
  }
  const settlements = calculateSettlements(expenses);
  res.json({ settlements });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});