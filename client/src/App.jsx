import { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Trash2, ArrowRight, Wallet, Users, Calculator } from 'lucide-react';

const API_URL = 'http://localhost:5000/api';

export default function App() {
  const formatINR = (paise) => ((paise || 0) / 100).toFixed(2);
  const [members, setMembers] = useState(['Anish', 'Rahul', 'Amit']);
  const [newMember, setNewMember] = useState('');
  
  const [expenses, setExpenses] = useState([]);
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState('Anish');
  const [splitBetween, setSplitBetween] = useState(['Anish', 'Rahul', 'Amit']);
  
  const [settlements, setSettlements] = useState([]);
  const [loading, setLoading] = useState(false);

  // Page load hote hi MongoDB se purane expenses lana
  useEffect(() => {
    const fetchExpenses = async () => {
      try {
        const res = await axios.get(`${API_URL}/expenses`);
        setExpenses(res.data);
      } catch (err) {
        console.error('Expenses load nahi ho paye:', err);
      }
    };
    fetchExpenses();
  }, []);

  const addMember = (e) => {
    e.preventDefault();
    const name = newMember.trim();
    if (name && !members.includes(name)) {
      setMembers([...members, name]);
      setSplitBetween([...splitBetween, name]);
      setNewMember('');
    }
  };

  const toggleSplitMember = (person) => {
    setSplitBetween((prev) =>
      prev.includes(person) ? prev.filter((p) => p !== person) : [...prev, person]
    );
  };

  const addExpense = async (e) => {
    e.preventDefault();
    if (!desc.trim() || !amount || Number(amount) <= 0 || splitBetween.length === 0) return;

    const newExp = {
      description: desc.trim(),
      amount: parseFloat(amount),
      paidBy,
      splitBetween: [...splitBetween],
    };

    try {
      // Backend ke through MongoDB mein save karna
      const res = await axios.post(`${API_URL}/expenses`, newExp);
      setExpenses([res.data, ...expenses]);
      setDesc('');
      setAmount('');
      setSettlements([]);
    } catch (err) {
      alert('Expense database mein save nahi ho paya!');
    }
  };

  const removeExpense = async (id) => {
    try {
      // MongoDB se delete karna
      await axios.delete(`${API_URL}/expenses/${id}`);
      setExpenses(expenses.filter((exp) => exp._id !== id));
      setSettlements([]);
    } catch (err) {
      alert('Expense delete nahi ho paya!');
    }
  };

  const calculateSplit = async () => {
    if (expenses.length === 0) return;
    setLoading(true);
    try {
      const res = await axios.post(`${API_URL}/calculate`, { expenses });
      setSettlements(res.data.settlements);
    } catch (err) {
      alert('Backend server se connect nahi ho paya!');
    } finally {
      setLoading(false);
    }
  };

  const totalSpent = expenses.reduce((sum, exp) => sum + exp.amount, 0);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-500/15 text-emerald-400 rounded-xl">
              <Wallet className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Expense Splitter</h1>
              <p className="text-sm text-slate-400">Min-Cash-Flow • Saved in MongoDB Atlas</p>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs text-slate-400 uppercase tracking-wider">Total Group Spend</p>
            <p className="text-2xl font-bold text-emerald-400">₹{formatINR(totalSpent)}</p>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Left Column */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Members Card */}
            <section className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
              <h2 className="text-lg font-semibold flex items-center gap-2 mb-3">
                <Users className="w-5 h-5 text-sky-400" /> Group Members
              </h2>
              <div className="flex flex-wrap gap-2 mb-4">
                {members.map((m) => (
                  <span key={m} className="px-3 py-1 bg-slate-800 border border-slate-700 rounded-full text-sm">
                    {m}
                  </span>
                ))}
              </div>
              <form onSubmit={addMember} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Naya member add karein..."
                  value={newMember}
                  onChange={(e) => setNewMember(e.target.value)}
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-sky-500"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-500 rounded-xl text-sm font-medium flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add
                </button>
              </form>
            </section>

            {/* Add Expense Form */}
            <section className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
              <h2 className="text-lg font-semibold mb-4">Add Expense</h2>
              <form onSubmit={addExpense} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Kahan kharch hua? (e.g. Dinner)"
                    value={desc}
                    onChange={(e) => setDesc(e.target.value)}
                    className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
                  />
                  <input
                    type="number"
                    placeholder="Amount (₹)"
                    min="1"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">Paid By (Kisne diya?)</label>
                    <select
                      value={paidBy}
                      onChange={(e) => setPaidBy(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
                    >
                      {members.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">Split Between (Kinmein batega?)</label>
                    <div className="flex flex-wrap gap-2">
                      {members.map((m) => (
                        <button
                          type="button"
                          key={m}
                          onClick={() => toggleSplitMember(m)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition ${
                            splitBetween.includes(m)
                              ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                              : 'bg-slate-950 border-slate-700 text-slate-400'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add Expense
                </button>
              </form>
            </section>

            {/* Expense List */}
            <section className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
              <h2 className="text-lg font-semibold mb-3">Expenses ({expenses.length})</h2>
              {expenses.length === 0 ? (
                <p className="text-sm text-slate-500">Abhi koi expense add nahi hua hai.</p>
              ) : (
                <div className="space-y-2">
                  {expenses.map((exp) => (
                    <div key={exp._id} className="flex items-center justify-between bg-slate-950 border border-slate-800 p-3 rounded-xl">
                      <div>
                        <p className="font-medium text-sm">{exp.description}</p>
                        <p className="text-xs text-slate-400">
                          <span className="text-emerald-400">{exp.paidBy}</span> ne pay kiya • Split: {exp.splitBetween.join(', ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-sm">₹{formatINR(exp.amount)}</span>
                        <button onClick={() => removeExpense(exp._id)} className="text-slate-500 hover:text-rose-400 cursor-pointer">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Settlement Output */}
          <div className="space-y-6">
            <section className="bg-slate-900 border border-slate-800 p-5 rounded-2xl sticky top-6">
              <h2 className="text-lg font-semibold flex items-center gap-2 mb-4">
                <Calculator className="w-5 h-5 text-emerald-400" /> Settlements
              </h2>

              <button
                onClick={calculateSplit}
                disabled={expenses.length === 0 || loading}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 rounded-xl text-sm font-semibold mb-4 cursor-pointer transition"
              >
                {loading ? 'Calculating...' : 'Calculate Who Owes Whom'}
              </button>

              {settlements.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">
                  Expenses add karke calculate button dabayein.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {settlements.map((s, idx) => (
                    <div key={idx} className="flex items-center justify-between bg-slate-950 border border-emerald-500/30 p-3 rounded-xl text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-rose-400">{s.from}</span>
                        <ArrowRight className="w-4 h-4 text-slate-500" />
                        <span className="font-medium text-emerald-400">{s.to}</span>
                      </div>
                      <span className="font-bold text-slate-100">₹{formatINR(s.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

        </div>
      </div>
    </div>
  );
}