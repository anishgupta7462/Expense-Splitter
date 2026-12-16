Expense Splitter

A simple way for hostel groups to track who paid for what, and who still owes whom.

Why we're building this

Anyone who has lived in a hostel knows how it goes. Someone pays for a group food order, someone else books the cab to the station, a friend collects money for a trip. Everyone says "I'll give you later," and a few weeks on nobody can remember who owes whom.

Apps like this already exist, but they aren't built around how we actually pay (UPI) or what we actually spend on (mess extras, cab shares, trip kitties). Expense Splitter keeps a clear, honest record for each group and then boils the pile of debts down to the fewest payments needed to clear them. Most of us will use it on our phones, so the UI is designed for mobile first.

What it does
Accounts: sign up and log in. Passwords are hashed and sessions use tokens.
Groups: create a group, add members, and see who is in it along with their balances.
Expenses with three ways to split:
Equal: divided evenly among the members you pick.
Exact: you type each person's share, and the shares must add up to the total.
Percentage: you type each person's percentage, and they must add up to 100%.
Expense history: every group has a list of its expenses, and you can edit or delete them.
Live balances: who owes whom, updated after every change.
Settle-Up plan: turns all the debts in a group into a small set of payments.
Record settlement: log a payment so balances update.
Extras we want to add

Beyond the basic spec, we're planning four additions and a layer of testing to keep the money maths correct.

1. Settle-Up with a "Why this plan?" view

Showing only the final payments felt like a black box, so the Settle-Up screen will also show the original tangle of debts next to the simplified plan, with a summary like "7 payments reduced to 3." A short step-by-step explanation shows how the plan was built. It makes the algorithm easy to trust, and it shows we understand what we wrote.

2. UPI payment links and QR codes

Every payment in the plan gets a Pay via UPI button. It opens the user's UPI app with the payee, amount and note already filled in, using a standard upi://pay link. On desktop, the same link appears as a QR code.

No payment gateway is involved. The app never touches money or credentials, and the user confirms the payment inside their own UPI app. A few things to note:

Users can optionally save a UPI ID on their profile. It's only visible to people who share a group with them.
A deep link can't tell us whether a payment actually went through, so the receiver taps Mark as received to confirm. This avoids showing something as settled when it isn't.
Prefilled links can behave differently across UPI apps. We'll test with several and write down what works and what doesn't.
3. Hostel expense templates

One-tap presets for the things we actually spend on: mess extras, group food order, cab share, trip kitty and club event. Each one fills in the description, category and a sensible default split, so adding an expense takes a few seconds.

4. Activity log

Every add, edit and delete of an expense or settlement is saved in an append-only log, for example "Rahul changed 'Dinner' from ₹800 to ₹900." In a friend group this saves a lot of awkward questions, and it gives each group a clear history of changes.

Getting the money right
All amounts are stored as whole paise (integers), never floating-point numbers.
Uneven splits follow one documented rule (explained below), so results are the same every time.
Unit tests check that split amounts always add up exactly to the expense total, and that applying a Settle-Up plan brings every member's balance to exactly zero.
Tech stack
Layer	Choice
Frontend	React (JavaScript)
Backend	Node.js with Express
Database	MySQL (via mysql2)
Auth	JWT with bcrypt password hashing
Extras	qrcode for UPI QR codes, Jest for testing
Why MySQL and not MongoDB

We're sticking with the React/Node/Express stack, but picked a relational database because this data is relational by nature:

Relationships: users, groups, expenses and splits connect through many-to-many links and foreign keys, which SQL handles directly.
Atomic writes: adding an expense means one expense row plus several split rows. They must all succeed or all fail, and MySQL transactions give us that.
Balances are aggregations: "how much does each person owe?" is a natural SUM ... GROUP BY query.
Integrity in the database itself: foreign keys and NOT NULL / CHECK constraints stop orphaned splits and invalid amounts, which matters when the data is money.
Database design

We started with four core tables (users, groups, expenses, splits) and added a few more for the features above.

Table	What it's for	Key columns
users	Accounts	id, name, email, password_hash, upi_id (optional)
groups	Expense groups	id, name, created_by, created_at
group_members	Who belongs to which group	group_id, user_id
expenses	One row per expense	id, group_id, paid_by, description, amount_paise, split_type, template, created_at
splits	Each member's share of an expense	id, expense_id, user_id, share_paise
settlements	Payments recorded between members	id, group_id, from_user, to_user, amount_paise, status, created_at
activity_log	Append-only audit trail	id, group_id, user_id, action, entity_type, entity_id, before_json, after_json, created_at

This is a starting design, and we may tweak it in Week 1.

Key design decisions
Paise and the remainder rule

Money is stored in paise (₹1 = 100 paise) so we never run into floating-point rounding errors. Sometimes an amount doesn't divide evenly, such as ₹100.00 among 3 people. In that case the leftover paise go one at a time to participants in ascending user-ID order. The result is the same every time, and the shares always add up exactly to the total. Percentage splits work the same way: round each share down, then hand out the leftover paise.

How Settle-Up works
For each member, work out the net balance: total paid minus total owed, adjusted for recorded settlements.
Split members into creditors (positive balance) and debtors (negative balance).
Repeatedly match the biggest debtor with the biggest creditor, and move the smaller of the two amounts, until every balance is zero.

This greedy approach clears a group of n people in at most n − 1 payments. Finding the true minimum is a harder problem (it relates to splitting balances into the largest possible number of zero-sum subgroups), so we'll describe our plan as "minimized in practice." If time allows, a subgroup optimization is a stretch goal.

Transactions and integrity

Creating or editing an expense and its splits runs inside one database transaction. The server also checks that the splits add up exactly to the total before saving anything.

4-week plan
Week	Focus	What we'll have at the end
1	Web and database basics	Stack learned, schema finalised, Express server connected to MySQL, signup/login and group creation working
2	Expense tracking (core MVP)	Add Expense form with equal, exact and percentage splits in paise, expense history with edit/delete, audit logging, and unit tests for splits and the remainder rule
3	Settle-Up and UI	Settle-Up algorithm with the "Why this plan?" view, record settlement flow, UPI links and QR codes, templates, and a clean mobile UI
4	Testing, polish and demo	Testing with 3 to 4 friends on real bills, UPI link tests across apps, edge-case fixes, live deployment and a 2-minute demo video (stretch: CSV export, see Future ideas)
How we'll test it
Unit tests: split calculations (equal, exact, percentage), remainder handling, and validation that sums match.
Settle-Up check: after applying a generated plan, every member's net balance must be exactly zero. We'll run this on many random scenarios.
Real-world testing: 3 to 4 friends using actual bills from the hostel and a trip.
UPI link testing: try the prefilled links in several UPI apps and record what works and what doesn't.
Future ideas

These are not part of the 4-week plan. If we finish early, or want to keep working on it afterwards, this is what we'd pick up first.

CSV export: download a group's expenses and settlements as a spreadsheet, handy for trips where someone has to share the final numbers.
Subgroup optimization for Settle-Up: go beyond the greedy plan and try to find the true minimum number of payments.
Recurring expenses: things like monthly mess extras or a shared subscription that repeat on their own, so nobody has to add them by hand each month.
Friendly reminders: a gentle nudge for people with pending dues, so the one who paid doesn't have to keep asking.
Spending summary: a simple chart of where a group's money goes by category (food, cabs, trips, events).
Receipt photos: attach a photo of the bill to an expense, so there's proof when someone asks "what was this for?"
Invite by link or QR: join a group by tapping a link instead of being added manually.
Installable app (PWA): add it to the phone's home screen so it opens like a normal app, with basic offline support.
Hindi language option: so the app is comfortable for everyone in the hostel.
Deliverables
A deployed web app with accounts, groups, and equal/exact/percentage splits
A working Settle-Up flow with UPI links and recorded settlements
A clean GitHub repo with this README, short project notes and a 2-minute demo video
Project notes

We'll fill these in as we go.

Tools used: to be added
What broke: to be added
What we learned: to be added
How to run

(To be completed as the project takes shape.)

bash
# Backend
cd server
npm install
# create a .env file with your DB credentials and a JWT secret
npm run dev

# Frontend
cd client
npm install
npm start 