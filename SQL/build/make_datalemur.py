# Builds the company interview questions taken from DataLemur problems. DataLemur blocks automated reading, so the
# problems come from public write-ups of them (github.com/sdspot2034/data-lemur-solutions, problem text and table
# layouts; github.com/quantumudit/DataLemur-SQL-Challenges, the problem list). The question wording and every row are
# our own, built so each rule of the question matters (ties, NULLs, boundaries, rows that must be left out ...).
# Writes
#   SQL/05_datalemur_questions.sql                  one database dl_<number> per question
#   app/backend/content/company/datalemur.json       the questions: prompt, tables, rows, solution
# Run:  python -I SQL/build/make_datalemur.py      (then restart the app; to rebuild existing databases load the .sql file)
import json, os, random, datetime as dt

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SQL_OUT = os.path.join(ROOT, 'SQL', '05_datalemur_questions.sql')
JSON_OUT = os.path.join(ROOT, 'app', 'backend', 'content', 'company', 'datalemur.json')
D, DT = dt.date, dt.datetime
Q = []
LIST = 'https://datalemur.com/questions'

def q(difficulty, companies, title, slug, prompt, cols, tables, solution, ordered=None):
    Q.append(dict(n=len(Q) + 1, difficulty=difficulty, companies=companies, title=title, prompt=prompt, cols=cols,
                  ordered=ordered, tables=tables, solution=solution.strip(),
                  url=f'{LIST}/{slug}' if slug else f"{LIST}?company={companies[0].replace(' ', '%20')}"))

def T(name, columns, rows):
    return dict(name=name, columns=[dict(name=c, type=t) for c, t in columns], rows=rows)

def ts(d, h=12, m=0, s=0):
    return str(DT(d.year, d.month, d.day, h, m, s))

# =============================================================== MEDIUM
# 1 Uber: third transaction
r = random.Random(1)
tr = []
for u, n in [(111, 4), (121, 1), (145, 3), (150, 2), (162, 5), (171, 3)]:
    day = D(2022, 1, r.randint(1, 9))
    for _ in range(n):
        tr.append([u, round(r.uniform(5, 150), 2), ts(day, r.randint(8, 20), r.choice([0, 15, 30, 45]))])
        day += dt.timedelta(days=r.randint(1, 9))
r.shuffle(tr)
q('Medium', ['Uber'], "User's Third Transaction", 'sql-third-transaction',
  'Return each user\'s <b>third</b> transaction (by <code>transaction_date</code>). Users with fewer than three transactions are left out.',
  'user_id, spend, transaction_date',
  [T('transactions', [('user_id', 'INT'), ('spend', 'DECIMAL(10,2)'), ('transaction_date', 'DATETIME')], tr)], """
WITH t AS (
  SELECT user_id, spend, transaction_date,
         ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY transaction_date) AS n
  FROM transactions
)
SELECT user_id, spend, transaction_date FROM t WHERE n = 3;""")

# 2 Snapchat: sending vs opening
r = random.Random(2)
ages = {123: '31-35', 456: '26-30', 789: '21-25', 234: '26-30', 567: '31-35', 890: '21-25', 345: '36-40'}
act = []
for u in ages:
    for t in ['send', 'open', 'chat']:
        for _ in range(r.randint(0, 2) if u != 345 else (1 if t == 'chat' else 0)):   # 345 only chats: no row for 36-40
            act.append([u, t, round(r.uniform(1, 12), 2), ts(D(2022, 6, r.randint(20, 30)))])
r.shuffle(act)
act = [[1000 + i] + a for i, a in enumerate(act)]
q('Medium', ['Snapchat'], 'Sending vs. Opening Snaps', 'time-spent-snaps',
  'For each age group, split the time spent on <b>sending</b> and <b>opening</b> snaps into percentages of the two together: '
  'send time / (send + open time) and open time / (send + open time), times 100, rounded to 2 decimals. '
  'Chat time is not part of it; an age group with no send or open activity is left out.',
  'age_bucket, send_perc, open_perc',
  [T('activities', [('activity_id', 'INT'), ('user_id', 'INT'), ('activity_type', 'VARCHAR(10)'), ('time_spent', 'DECIMAL(6,2)'), ('activity_date', 'DATETIME')], act),
   T('age_breakdown', [('user_id', 'INT'), ('age_bucket', 'VARCHAR(10)')], [[u, a] for u, a in ages.items()])], """
SELECT b.age_bucket,
       ROUND(100.0 * SUM(CASE WHEN a.activity_type = 'send' THEN a.time_spent ELSE 0 END) / SUM(a.time_spent), 2) AS send_perc,
       ROUND(100.0 * SUM(CASE WHEN a.activity_type = 'open' THEN a.time_spent ELSE 0 END) / SUM(a.time_spent), 2) AS open_perc
FROM activities a
JOIN age_breakdown b ON b.user_id = a.user_id
WHERE a.activity_type IN ('send', 'open')
GROUP BY b.age_bucket;""")

# 3 Twitter: rolling averages
r = random.Random(3)
tw = []
for u, start, n in [(111, 1, 6), (199, 3, 4), (254, 2, 2), (312, 1, 1)]:
    for k in range(n):
        tw.append([u, ts(D(2022, 6, start + k), 0), r.randint(0, 6)])
q('Medium', ['Twitter'], "Tweets' Rolling Averages", 'rolling-average-tweets',
  'Each row is one user\'s tweet count for one day (every user has a row for every day in their range). For every row, '
  'compute the user\'s <b>3-day rolling average</b>: the average of that day and the user\'s two days before it '
  '(fewer at the start of a user\'s range), rounded to 2 decimals.',
  'user_id, tweet_date, rolling_avg_3d',
  [T('tweets', [('user_id', 'INT'), ('tweet_date', 'DATETIME'), ('tweet_count', 'INT')], tw)], """
SELECT user_id, tweet_date,
       ROUND(AVG(tweet_count) OVER (PARTITION BY user_id ORDER BY tweet_date ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS rolling_avg_3d
FROM tweets;""")

# 4 Amazon: highest-grossing items
r = random.Random(4)
cat = {'appliance': ['refrigerator', 'washing machine', 'microwave', 'toaster'], 'electronics': ['vacuum', 'wireless headset', 'smart watch'],
       'kitchen': ['blender', 'kettle', 'pan set']}
ps = []
for c, prods in cat.items():
    for p in prods:
        for _ in range(r.randint(1, 4)):
            ps.append([c, p, r.randint(120, 199), round(r.uniform(15, 320), 2), ts(D(2022, r.randint(1, 12), r.randint(1, 28)))])
ps += [['appliance', 'toaster', 130, 2500.00, ts(D(2021, 12, 26))],        # 2021: must not count
       ['kitchen', 'pan set', 150, 1999.99, ts(D(2023, 1, 2))]]            # 2023: must not count
r.shuffle(ps)
q('Medium', ['Amazon'], 'Highest-Grossing Items', 'sql-highest-grossing',
  'For every category, find the <b>two products</b> with the highest total spend in <b>2022</b>, with that total.',
  'category, product, total_spend',
  [T('product_spend', [('category', 'VARCHAR(20)'), ('product', 'VARCHAR(30)'), ('user_id', 'INT'), ('spend', 'DECIMAL(10,2)'), ('transaction_date', 'DATETIME')], ps)], """
WITH t AS (
  SELECT category, product, SUM(spend) AS total_spend,
         RANK() OVER (PARTITION BY category ORDER BY SUM(spend) DESC) AS rnk
  FROM product_spend
  WHERE YEAR(transaction_date) = 2022
  GROUP BY category, product
)
SELECT category, product, total_spend FROM t WHERE rnk <= 2;""")

# 5 Spotify: top 5 artists
artists = [[101, 'Ed Sheeran', 'Warner Music Group'], [120, 'Drake', 'Warner Music Group'], [125, 'Bad Bunny', 'Rimas Entertainment'],
           [130, 'Adele', 'Sony Music'], [135, 'Taylor Swift', 'Universal Music'], [140, 'The Weeknd', 'Universal Music'],
           [145, 'Dua Lipa', 'Warner Music Group'], [150, 'SZA', 'Sony Music']]
songs = [[55511, 101, 'Perfect'], [45202, 101, 'Shape of You'], [22222, 120, 'One Dance'], [19960, 120, 'Hotline Bling'],
         [33301, 125, 'Titi Me Pregunto'], [33302, 130, 'Hello'], [33303, 135, 'Anti-Hero'], [33304, 135, 'Cruel Summer'],
         [33305, 140, 'Blinding Lights'], [33306, 145, 'Levitating'], [33307, 150, 'Kill Bill']]
top10 = {45202: 4, 55511: 1, 22222: 2, 19960: 1, 33301: 3, 33302: 2, 33303: 2, 33304: 0, 33305: 1, 33306: 1, 33307: 0}
# counts: Ed 5, Drake 3, Bad Bunny 3, Taylor 2, Adele 2, Weeknd 1, Dua Lipa 1, SZA 0 -> ranks 1,2,2,3,3,4,4: top 5 ranks = all but SZA
r = random.Random(5)
gsr = []
for sid, k in top10.items():
    days = r.sample(range(1, 53), k + 2)
    for d in days[:k]: gsr.append([d, sid, r.randint(1, 10)])
    for d in days[k:]: gsr.append([d, sid, r.randint(11, 400)])     # outside the top 10: not counted
r.shuffle(gsr)
q('Medium', ['Spotify'], 'Top 5 Artists', 'top-fans-rank',
  'Count, for each artist, how many times their songs appear in the <b>top 10</b> (<code>rank</code> 1 to 10) of '
  '<code>global_song_rank</code>. Rank the artists by that count, highest first; equal counts share a rank and the next rank '
  'follows without a gap (1, 2, 2, 3 ...). Return the artists ranked 1 to 5.',
  'artist_name, artist_rank',
  [T('artists', [('artist_id', 'INT'), ('artist_name', 'VARCHAR(40)'), ('label_owner', 'VARCHAR(40)')], artists),
   T('songs', [('song_id', 'INT'), ('artist_id', 'INT'), ('name', 'VARCHAR(40)')], songs),
   T('global_song_rank', [('day', 'INT'), ('song_id', 'INT'), ('rank', 'INT')], gsr)], """
WITH c AS (
  SELECT a.artist_name, COUNT(*) AS appearances,
         DENSE_RANK() OVER (ORDER BY COUNT(*) DESC) AS artist_rank
  FROM global_song_rank g
  JOIN songs s   ON s.song_id = g.song_id
  JOIN artists a ON a.artist_id = s.artist_id
  WHERE g.`rank` <= 10
  GROUP BY a.artist_name
)
SELECT artist_name, artist_rank FROM c WHERE artist_rank <= 5
ORDER BY artist_rank, artist_name;""", ordered='Sort by <code>artist_rank</code>, then <code>artist_name</code>.')

# 6 TikTok: signup activation rate
emails = [[125, 7771, '2022-06-14 00:00:00'], [236, 6950, '2022-07-01 00:00:00'], [433, 1052, '2022-07-09 00:00:00'],
          [450, 8784, '2022-07-12 00:00:00'], [555, 8411, '2022-07-15 00:00:00'], [612, 3421, '2022-07-20 00:00:00'],
          [700, 4410, '2022-07-21 00:00:00'], [742, 6633, '2022-07-25 00:00:00']]
texts = [[6878, 125, 'Confirmed'], [6920, 236, 'Not Confirmed'], [6994, 236, 'Confirmed'], [7001, 450, 'Not Confirmed'],
         [7002, 450, 'Not Confirmed'], [7100, 555, 'Confirmed'], [7101, 555, 'Confirmed'], [7200, 612, 'Not Confirmed'],
         [7300, 999, 'Confirmed'], [7301, 998, 'Confirmed'], [7400, 742, 'Confirmed']]   # 999 / 998: not in emails
q('Medium', ['TikTok'], 'Signup Activation Rate', 'signup-confirmation-rate',
  'A signup (a row in <code>emails</code>) is <b>activated</b> when at least one of its texts says <code>\'Confirmed\'</code>. '
  'What share of the signups in <code>emails</code> are activated? Texts for emails that are not in <code>emails</code> do not count. '
  'Round to 2 decimals (a number between 0 and 1).', 'confirm_rate',
  [T('emails', [('email_id', 'INT'), ('user_id', 'INT'), ('signup_date', 'DATETIME')], emails),
   T('texts', [('text_id', 'INT'), ('email_id', 'INT'), ('signup_action', 'VARCHAR(20)')], texts)], """
SELECT ROUND(COUNT(DISTINCT t.email_id) / (SELECT COUNT(*) FROM emails), 2) AS confirm_rate
FROM emails e
JOIN texts t ON t.email_id = e.email_id AND t.signup_action = 'Confirmed';""")

# 7 Microsoft: supercloud
products = [[1, 'Analytics', 'Azure Databricks'], [2, 'Analytics', 'Azure Stream Analytics'], [3, 'Containers', 'Azure Container Apps'],
            [4, 'Containers', 'Azure Kubernetes Service'], [5, 'Containers', 'Azure Service Fabric'], [6, 'Compute', 'Virtual Machines'],
            [7, 'Compute', 'Azure Functions'], [8, 'Storage', 'Blob Storage']]
cc = [[1, 1, 1000], [1, 3, 2000], [1, 6, 1500], [1, 8, 900],                 # all four categories: yes
      [2, 2, 3000], [2, 6, 2000], [2, 4, 500],                              # no Storage: no
      [3, 1, 100], [3, 2, 200], [3, 4, 300], [3, 7, 400], [3, 8, 50], [3, 8, 60],   # yes, several per category
      [4, 8, 5000], [4, 8, 4000], [4, 6, 100], [4, 5, 100],                  # no Analytics
      [5, 1, 10], [5, 5, 10], [5, 7, 10], [5, 8, 10]]                        # yes
q('Medium', ['Microsoft'], 'Supercloud Customer', 'supercloud-customer',
  'A <b>supercloud</b> customer has bought at least one product from <b>every</b> product category in <code>products</code>. '
  'Return their ids.', 'customer_id',
  [T('customer_contracts', [('customer_id', 'INT'), ('product_id', 'INT'), ('amount', 'INT')], cc),
   T('products', [('product_id', 'INT'), ('product_category', 'VARCHAR(20)'), ('product_name', 'VARCHAR(40)')], products)], """
SELECT c.customer_id
FROM customer_contracts c
JOIN products p ON p.product_id = c.product_id
GROUP BY c.customer_id
HAVING COUNT(DISTINCT p.product_category) = (SELECT COUNT(DISTINCT product_category) FROM products);""")

# 8 Google: odd and even measurements
r = random.Random(8)
ms = []
for day, n in [(D(2022, 7, 10), 5), (D(2022, 7, 11), 2), (D(2022, 7, 12), 6), (D(2022, 7, 13), 1)]:
    hours = sorted(r.sample(range(6, 23), n))
    for h in hours: ms.append([round(r.uniform(1000, 1700), 2), ts(day, h, r.choice([0, 15, 45]))])
r.shuffle(ms)
ms = [[130000 + r.randint(0, 99999)] + m for m in ms]
q('Medium', ['Google'], 'Odd and Even Measurements', 'odd-even-measurements',
  'Within each day, number the measurements by time: 1st, 2nd, 3rd ... For each day, add up the values of the odd-numbered '
  'measurements (1st, 3rd, 5th ...) and of the even-numbered ones (2nd, 4th ...), in two columns (0 when there are none).',
  'measurement_day, odd_sum, even_sum',
  [T('measurements', [('measurement_id', 'INT'), ('measurement_value', 'DECIMAL(10,2)'), ('measurement_time', 'DATETIME')], ms)], """
WITH m AS (
  SELECT DATE(measurement_time) AS measurement_day, measurement_value,
         ROW_NUMBER() OVER (PARTITION BY DATE(measurement_time) ORDER BY measurement_time) AS n
  FROM measurements
)
SELECT measurement_day,
       SUM(CASE WHEN n % 2 = 1 THEN measurement_value ELSE 0 END) AS odd_sum,
       SUM(CASE WHEN n % 2 = 0 THEN measurement_value ELSE 0 END) AS even_sum
FROM m
GROUP BY measurement_day;""")

# 9 Walmart: histogram of users and purchases
r = random.Random(9)
ut = []
for u in [115, 123, 159, 170, 182, 194]:
    days = sorted(r.sample(range(1, 20), r.randint(1, 3)))
    for d in days:
        for _ in range(r.randint(1, 3)):
            ut.append([r.randint(1000, 9999), u, round(r.uniform(5, 300), 2), ts(D(2022, 7, d))])
r.shuffle(ut)
q('Medium', ['Walmart'], 'Histogram of Users and Purchases', 'histogram-users-purchases',
  'For every user, take their <b>most recent</b> transaction date and count the products they bought on it.',
  'transaction_date, user_id, purchase_count',
  [T('user_transactions', [('product_id', 'INT'), ('user_id', 'INT'), ('spend', 'DECIMAL(10,2)'), ('transaction_date', 'DATETIME')], ut)], """
WITH t AS (
  SELECT transaction_date, user_id, product_id,
         RANK() OVER (PARTITION BY user_id ORDER BY transaction_date DESC) AS rnk
  FROM user_transactions
)
SELECT transaction_date, user_id, COUNT(product_id) AS purchase_count
FROM t
WHERE rnk = 1
GROUP BY transaction_date, user_id
ORDER BY transaction_date, user_id;""", ordered='Sort by <code>transaction_date</code>, then <code>user_id</code>.')

# 10 Alibaba: compressed mode
q('Medium', ['Alibaba'], 'Compressed Mode', 'alibaba-compressed-mode',
  'Each row says how many orders (<code>order_occurrences</code>) had a given number of items (<code>item_count</code>). '
  'Find the <b>mode</b>: the item count(s) with the most orders. If several item counts tie, return them all.',
  'mode', [T('items_per_order', [('item_count', 'INT'), ('order_occurrences', 'INT')],
             [[1, 500], [2, 1000], [3, 800], [4, 1000], [5, 120], [6, 999], [7, 30]])], """
SELECT item_count AS mode
FROM items_per_order
WHERE order_occurrences = (SELECT MAX(order_occurrences) FROM items_per_order)
ORDER BY item_count;""", ordered='Sort by <code>mode</code>.')

# 11 JPMorgan: card launch success
mci = []
for card, (y, m), base in [('Chase Sapphire Reserve', (2021, 1), 170000), ('Chase Freedom Flex', (2021, 3), 65000),
                           ('Chase Slate Edge', (2020, 12), 52000), ('Chase Freedom Unlimited', (2020, 11), 110000),
                           ('Amazon Prime Rewards Visa', (2021, 2), 75000)]:
    for k in range(5):
        mm, yy = (m + k - 1) % 12 + 1, y + (m + k - 1) // 12
        mci.append([mm, yy, card, base + k * 4000 + (k % 2) * 25000])
random.Random(11).shuffle(mci)
q('Medium', ['JPMorgan Chase'], 'Card Launch Success', 'card-launch-success',
  'A card\'s <b>launch month</b> is its earliest month in <code>monthly_cards_issued</code> (mind the year). For every card, '
  'return how many cards were issued in its launch month.', 'card_name, issued_amount',
  [T('monthly_cards_issued', [('issue_month', 'INT'), ('issue_year', 'INT'), ('card_name', 'VARCHAR(40)'), ('issued_amount', 'INT')], mci)], """
WITH c AS (
  SELECT card_name, issued_amount,
         ROW_NUMBER() OVER (PARTITION BY card_name ORDER BY issue_year, issue_month) AS n
  FROM monthly_cards_issued
)
SELECT card_name, issued_amount FROM c WHERE n = 1
ORDER BY issued_amount DESC;""", ordered='Sort by <code>issued_amount</code> highest first.')

# 12 Verizon: international calls
info = [[1, 'US', 'Verizon', '+1-212-897-1964'], [2, 'US', 'Verizon', '+1-703-346-9529'], [3, 'US', 'AT&T', '+1-650-828-4774'],
        [4, 'US', 'Verizon', '+1-415-224-6663'], [5, 'IN', 'Vodafone', '+91 7503-907302'], [6, 'IN', 'Vodafone', '+91 2287-664895'],
        [7, 'GB', 'EE', '+44 20 7946 0958'], [8, 'DE', 'Telekom', '+49 30 901820']]
r = random.Random(12)
calls = []
for a, b in [(1, 2), (1, 5), (5, 1), (5, 6), (3, 7), (7, 8), (2, 4), (8, 8), (6, 1), (4, 3), (2, 7), (5, 5)]:
    calls.append([a, b, str(DT(2022, r.randint(1, 12), r.randint(1, 28), r.randint(0, 23), r.randint(0, 59), r.randint(0, 59)))])
q('Medium', ['Verizon'], 'International Call Percentage', 'international-call-percentage',
  'A call is <b>international</b> when the caller and the receiver are in different countries (both are in <code>phone_info</code>, '
  'by <code>caller_id</code>). What percentage of all calls are international? Round to 1 decimal.', 'international_calls_pct',
  [T('phone_calls', [('caller_id', 'INT'), ('receiver_id', 'INT'), ('call_time', 'DATETIME')], calls),
   T('phone_info', [('caller_id', 'INT'), ('country_id', 'VARCHAR(2)'), ('network', 'VARCHAR(20)'), ('phone_number', 'VARCHAR(20)')], info)], """
SELECT ROUND(100.0 * SUM(CASE WHEN c1.country_id <> c2.country_id THEN 1 ELSE 0 END) / COUNT(*), 1) AS international_calls_pct
FROM phone_calls p
JOIN phone_info c1 ON c1.caller_id = p.caller_id
JOIN phone_info c2 ON c2.caller_id = p.receiver_id;""")

# 13 UnitedHealth: uncategorised calls
r = random.Random(13)
callers = []
for i in range(23):
    cat_ = r.choice(['emergency assistance', 'authorisation', 'benefits', 'claims', 'n/a', None, 'benefits', 'claims'])
    callers.append([r.randint(1, 9), f'case-{1000 + i}', cat_, str(DT(2023, r.randint(1, 6), r.randint(1, 28), r.randint(0, 23), r.randint(0, 59))), r.randint(30, 1500)])
q('Medium', ['UnitedHealth'], 'Patient Support Analysis (Part 2)', 'uncategorized-calls-percentage',
  'A call is <b>uncategorised</b> when <code>call_category</code> is empty (NULL) or <code>\'n/a\'</code>. '
  'What percentage of calls are uncategorised? Round to 1 decimal.', 'uncategorised_call_pct',
  [T('callers', [('policy_holder_id', 'INT'), ('case_id', 'VARCHAR(20)'), ('call_category', 'VARCHAR(30)'), ('call_date', 'DATETIME'), ('call_duration_secs', 'INT')], callers)], """
SELECT ROUND(100.0 * SUM(CASE WHEN call_category IS NULL OR call_category = 'n/a' THEN 1 ELSE 0 END) / COUNT(*), 1) AS uncategorised_call_pct
FROM callers;""")

# 14 Bloomberg: stock min-max
r = random.Random(14)
sp = []
for tk, base in [('AAPL', 140), ('AMZN', 95), ('GOOG', 100), ('META', 180), ('NFLX', 330)]:
    for m in range(1, 13):
        o = round(base * r.uniform(0.85, 1.4), 2)
        sp.append([str(D(2023, m, 28)) + ' 00:00:00', tk, o, round(o * 1.02, 2), round(o * 0.97, 2), round(o * r.uniform(0.98, 1.03), 2)])
q('Medium', ['Bloomberg'], 'FAANG Stock Min-Max (Part 1)', 'sql-bloomberg-stock-min-max-1',
  'For each ticker, find the month with the <b>highest</b> <code>open</code> price and the month with the <b>lowest</b>, '
  'with those prices. Show months as <code>\'Mon-YYYY\'</code> (for example <code>\'May-2023\'</code>).',
  'ticker, highest_mth, highest_open, lowest_mth, lowest_open',
  [T('stock_prices', [('date', 'DATETIME'), ('ticker', 'VARCHAR(10)'), ('open', 'DECIMAL(10,2)'), ('high', 'DECIMAL(10,2)'), ('low', 'DECIMAL(10,2)'), ('close', 'DECIMAL(10,2)')], sp)], """
WITH r AS (
  SELECT ticker, DATE_FORMAT(`date`, '%b-%Y') AS mth, `open`,
         ROW_NUMBER() OVER (PARTITION BY ticker ORDER BY `open` DESC) AS hi,
         ROW_NUMBER() OVER (PARTITION BY ticker ORDER BY `open`)      AS lo
  FROM stock_prices
)
SELECT h.ticker, h.mth AS highest_mth, h.`open` AS highest_open, l.mth AS lowest_mth, l.`open` AS lowest_open
FROM r h
JOIN r l ON l.ticker = h.ticker AND l.lo = 1
WHERE h.hi = 1
ORDER BY h.ticker;""", ordered='Sort by <code>ticker</code>.')

# 15 Walmart: frequently purchased pairs
prods = [[1, 'Milk'], [2, 'Bread'], [3, 'Eggs'], [4, 'Butter'], [5, 'Coffee'], [6, 'Sugar']]
baskets = [[1, 2], [1, 2, 3], [1, 2], [1, 2, 4], [1, 3], [1, 3, 4], [5, 6], [5, 6], [2, 4], [1, 3], [5, 6, 1], [3], [2, 4, 5], [1, 3]]
# pairs: Milk+Bread 4, Milk+Eggs 5, Coffee+Sugar 3, Bread+Butter 3 -> tie for 3rd would be ambiguous, so one more Coffee+Sugar
baskets.append([5, 6])
r = random.Random(15)
wt = []
for i, b in enumerate(baskets):
    d = str(DT(2022, 9, r.randint(1, 28), r.randint(8, 20)))
    u = r.randint(100, 130)
    for p in b: wt.append([5000 + i, p, u, d])
q('Medium', ['Walmart'], 'Frequently Purchased Pairs', None,
  'Find the <b>three</b> pairs of products bought together in the same transaction most often, and how many transactions '
  'had each pair. Show each pair once, with the two product names in alphabetical order (<code>product1</code> before <code>product2</code>).',
  'product1, product2, combo_num',
  [T('transactions', [('transaction_id', 'INT'), ('product_id', 'INT'), ('user_id', 'INT'), ('transaction_date', 'DATETIME')], wt),
   T('products', [('product_id', 'INT'), ('product_name', 'VARCHAR(20)')], prods)], """
WITH t AS (
  SELECT DISTINCT t.transaction_id, p.product_name
  FROM transactions t JOIN products p ON p.product_id = t.product_id
)
SELECT a.product_name AS product1, b.product_name AS product2, COUNT(*) AS combo_num
FROM t a
JOIN t b ON b.transaction_id = a.transaction_id AND a.product_name < b.product_name
GROUP BY a.product_name, b.product_name
ORDER BY combo_num DESC, product1, product2
LIMIT 3;""", ordered='Sort by <code>combo_num</code> highest first, then <code>product1</code>, then <code>product2</code>.')

# 16 Etsy: first transaction
r = random.Random(16)
et = []
for u, first in [(111, 85.0), (121, 49.99), (145, 50.00), (150, 12.5), (162, 300.0), (171, 20.0), (180, 75.5)]:
    d = DT(2022, r.randint(1, 3), r.randint(1, 28), r.randint(8, 20))
    et.append([u, first, str(d)])
    for _ in range(r.randint(0, 3)):
        d += dt.timedelta(days=r.randint(1, 30)); et.append([u, round(r.uniform(10, 400), 2), str(d)])   # later ones do not matter
r.shuffle(et)
et = [[i + 1] + x for i, x in enumerate(et)]
q('Medium', ['Etsy'], 'First Transaction', None,
  'How many users spent <b>$50 or more</b> on their <b>first</b> transaction (their earliest <code>transaction_date</code>)?',
  'users', [T('user_transactions', [('transaction_id', 'INT'), ('user_id', 'INT'), ('spend', 'DECIMAL(10,2)'), ('transaction_date', 'DATETIME')], et)], """
WITH t AS (
  SELECT user_id, spend, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY transaction_date) AS n
  FROM user_transactions
)
SELECT COUNT(*) AS users FROM t WHERE n = 1 AND spend >= 50;""")

# 17 LinkedIn: power creators part 2
pp = [[1, 'Nick Singh', 92000], [2, 'Zach Wilson', 199000], [3, 'Daliana Liu', 171000], [4, 'Ravit Jain', 107000],
      [5, 'Vin Vashishta', 139000], [6, 'Susan Wojcicki', 39000], [7, 'Kate Strachny', 4000]]
cp = [[1, 'The Data Science Podcast', 8000], [2, 'Airbnb', 700000], [3, 'The Ravit Show', 6000], [4, 'DataLemur', 200],
      [5, 'YouTube', 16000000], [6, 'DataScienceVin', 4500], [9, 'Ace The Data Science Interview', 4479]]
ec = [[1, 4], [1, 9], [2, 2], [3, 1], [4, 3], [5, 6], [6, 5], [3, 9], [5, 2]]
# 1: beats both (200, 4479) yes; 2: no; 3: beats 8000 and 4479 yes; 4: yes; 5: beats 4500 but not Airbnb: no; 6: no; 7: no job: no
q('Medium', ['LinkedIn'], 'LinkedIn Power Creators (Part 2)', None,
  'A <b>power creator</b> works for at least one company and has more followers on their personal profile than '
  '<b>every</b> company they work for has on its page. Return their profile ids.', 'profile_id',
  [T('personal_profiles', [('profile_id', 'INT'), ('name', 'VARCHAR(40)'), ('followers', 'INT')], pp),
   T('employee_company', [('personal_profile_id', 'INT'), ('company_id', 'INT')], ec),
   T('company_pages', [('company_id', 'INT'), ('name', 'VARCHAR(40)'), ('followers', 'INT')], cp)], """
SELECT p.profile_id
FROM personal_profiles p
JOIN employee_company e ON e.personal_profile_id = p.profile_id
JOIN company_pages c    ON c.company_id = e.company_id
GROUP BY p.profile_id
HAVING SUM(p.followers <= c.followers) = 0
ORDER BY p.profile_id;""", ordered='Sort by <code>profile_id</code>.')

# 18 Spotify: listening history
hist = [[10011, 777, 1238, 11], [12452, 695, 4520, 1], [10022, 777, 4520, 3], [10033, 125, 9630, 7], [10044, 695, 1238, 2]]
weekly = [[777, 1238, '2022-08-01 12:00:00'], [777, 1238, '2022-08-04 08:00:00'], [777, 1238, '2022-08-04 23:59:00'],
          [777, 1238, '2022-08-05 00:00:00'],   # after 4 Aug: not counted
          [695, 4520, '2022-08-04 08:00:00'], [125, 9630, '2022-08-04 16:00:00'], [695, 9852, '2022-08-07 12:00:00'],   # 9852 only after: no row
          [303, 1111, '2022-08-02 09:00:00'], [303, 1111, '2022-08-03 09:00:00']]   # new user, only this week
q('Medium', ['Spotify'], 'Spotify Listening History', None,
  '<code>songs_history</code> holds play counts up to the end of July 2022; <code>songs_weekly</code> has one row per play in the '
  'first week of August. Return every user and song with their total plays <b>up to and including 4 August 2022</b>.',
  'user_id, song_id, song_plays',
  [T('songs_history', [('history_id', 'INT'), ('user_id', 'INT'), ('song_id', 'INT'), ('song_plays', 'INT')], hist),
   T('songs_weekly', [('user_id', 'INT'), ('song_id', 'INT'), ('listen_time', 'DATETIME')], weekly)], """
WITH plays AS (
  SELECT user_id, song_id, song_plays FROM songs_history
  UNION ALL
  SELECT user_id, song_id, COUNT(*) FROM songs_weekly
  WHERE listen_time < '2022-08-05'
  GROUP BY user_id, song_id
)
SELECT user_id, song_id, SUM(song_plays) AS song_plays
FROM plays
GROUP BY user_id, song_id
ORDER BY song_plays DESC, user_id, song_id;""", ordered='Sort by <code>song_plays</code> highest first, then <code>user_id</code>, then <code>song_id</code>.')

# 19 Accenture: fill missing client data
fp = [[1, 'Shoes', 'Sperry Boat Shoe'], [2, None, 'Adidas Stan Smith'], [3, None, 'Vans Authentic'], [4, 'Jewelry', 'Pandora Charm Bracelet'],
      [5, None, 'Gucci Guilty Perfume'], [6, None, 'Chanel Gabrielle'], [7, None, 'Rolex Datejust'], [8, 'Accessories', 'Ray-Ban Aviator'],
      [9, None, 'Hermes Belt'], [10, 'Shoes', 'Nike Air Max'], [11, None, 'Puma Suede']]
random.Random(19).shuffle(fp)
q('Medium', ['Accenture'], 'Fill Missing Client Data', None,
  'When a product\'s <code>category</code> is NULL, it belongs to the same category as the closest product <b>before</b> it '
  '(by <code>product_id</code>) that has a category. Return every product with its category filled in.',
  'product_id, category, name',
  [T('products', [('product_id', 'INT'), ('category', 'VARCHAR(20)'), ('name', 'VARCHAR(40)')], fp)], """
WITH g AS (
  SELECT product_id, category, name, COUNT(category) OVER (ORDER BY product_id) AS grp
  FROM products
)
SELECT product_id, FIRST_VALUE(category) OVER (PARTITION BY grp ORDER BY product_id) AS category, name
FROM g
ORDER BY product_id;""", ordered='Sort by <code>product_id</code>.')

# 20 Twitter: user session activity
r = random.Random(20)
se = []
for u in [111, 222, 333, 444, 555]:
    for t in ['like', 'reply', 'retweet']:
        for _ in range(r.randint(0, 3)):
            se.append([u, t, r.choice([5, 10, 15, 20, 30, 45, 60]), str(DT(2022, 1, r.randint(1, 31), r.randint(0, 23)))])
se += [[111, 'like', 500, '2022-02-03 10:00:00'], [222, 'reply', 400, '2021-12-30 09:00:00']]   # outside January: not counted
r.shuffle(se)
se = [[i + 1] + x for i, x in enumerate(se)]
q('Medium', ['Twitter'], 'User Session Activity', None,
  'Using sessions that started in <b>January 2022</b>, add up each user\'s session time (<code>duration</code>) per '
  '<code>session_type</code>. Within each session type, rank the users by that total, longest first; equal totals share a rank and '
  'the next rank follows without a gap.', 'user_id, session_type, ranking',
  [T('sessions', [('session_id', 'INT'), ('user_id', 'INT'), ('session_type', 'VARCHAR(10)'), ('duration', 'INT'), ('start_date', 'DATETIME')], se)], """
WITH t AS (
  SELECT user_id, session_type, SUM(duration) AS total
  FROM sessions
  WHERE start_date >= '2022-01-01' AND start_date < '2022-02-01'
  GROUP BY user_id, session_type
)
SELECT user_id, session_type, DENSE_RANK() OVER (PARTITION BY session_type ORDER BY total DESC) AS ranking
FROM t;""")

# 21 Google: invalid search results
scat = [['UK', 'tv', 7, 0.2], ['UK', 'images', 9, 0.4], ['UK', 'news', None, 1.5], ['UAE', 'images', 3, 0.1], ['UAE', 'luxury', 2, None],
        ['UAE', 'news', 6, 2.0], ['US', 'tv', 12, 0.5], ['US', 'travel', 30, 1.2], ['US', 'shopping', 21, 0.0], ['IN', 'cricket', 40, 3.5],
        ['IN', 'news', None, None], ['JP', 'anime', None, 1.0]]   # JP has no usable row: not listed
q('Medium', ['Google'], 'Invalid Search Results', None,
  '<code>invalid_result_pct</code> is the percentage of a category\'s searches that gave invalid results. For each country, '
  'return the total number of searches and the overall percentage of invalid results, using only rows where both '
  '<code>num_search</code> and <code>invalid_result_pct</code> are filled in. Round the percentage to 2 decimals.',
  'country, total_search, invalid_result_pct',
  [T('search_category', [('country', 'VARCHAR(10)'), ('search_cat', 'VARCHAR(20)'), ('num_search', 'INT'), ('invalid_result_pct', 'DECIMAL(5,2)')], scat)], """
SELECT country, SUM(num_search) AS total_search,
       ROUND(100.0 * SUM(num_search * invalid_result_pct / 100) / SUM(num_search), 2) AS invalid_result_pct
FROM search_category
WHERE num_search IS NOT NULL AND invalid_result_pct IS NOT NULL
GROUP BY country;""")

# 22 Yelp: top rated businesses
r = random.Random(22)
rv = [[100 + i, r.randint(1000, 1100), r.choice(['Great food', 'Okay', 'Not again', 'Loved it', 'Fine', 'Slow service']), r.choice([1, 2, 3, 4, 4, 5, 5]),
       str(DT(2022, r.randint(1, 12), r.randint(1, 28)))] for i in range(17)]
q('Medium', ['Yelp'], 'Top Rated Businesses', None,
  'Each business has exactly one review here. A business is <b>top-rated</b> when its review has 4 or 5 stars. '
  'Return the number of top-rated businesses and their percentage of all businesses, rounded to 2 decimals.',
  'business_count, top_rated_pct',
  [T('reviews', [('business_id', 'INT'), ('user_id', 'INT'), ('review_text', 'VARCHAR(40)'), ('review_stars', 'INT'), ('review_date', 'DATETIME')], rv)], """
SELECT SUM(review_stars >= 4) AS business_count,
       ROUND(100.0 * SUM(review_stars >= 4) / COUNT(*), 2) AS top_rated_pct
FROM reviews;""")

# =============================================================== HARD
# 23 Facebook: active user retention
ua = []
def act_(u, *days):
    for d in days: ua.append([u, len(ua) + 7000, random.Random(u + len(ua)).choice(['sign-in', 'like', 'comment']), ts(d)])
act_(445, D(2022, 6, 5), D(2022, 7, 3))                 # June and July: active
act_(742, D(2022, 6, 3), D(2022, 6, 30))                # June only
act_(648, D(2022, 7, 18), D(2022, 7, 20))               # July only
act_(572, D(2022, 5, 31), D(2022, 7, 1))                # May and July: not June -> no
act_(891, D(2022, 6, 30), D(2022, 7, 1), D(2022, 7, 9)) # yes, counted once
act_(901, D(2021, 6, 15), D(2022, 7, 15))               # June of another year: no
act_(333, D(2022, 6, 11), D(2022, 7, 31))               # yes
act_(150, D(2022, 7, 2), D(2022, 8, 2))                 # July and August: no
random.Random(23).shuffle(ua)
q('Hard', ['Meta'], 'Active User Retention', 'user-retention',
  'A user is a <b>monthly active user</b> in a month when they had at least one action in that month <b>and</b> in the month '
  'before. How many monthly active users were there in <b>July 2022</b>? Show the month as a number (7).',
  'month, monthly_active_users',
  [T('user_actions', [('user_id', 'INT'), ('event_id', 'INT'), ('event_type', 'VARCHAR(10)'), ('event_date', 'DATETIME')], ua)], """
SELECT 7 AS month, COUNT(DISTINCT j.user_id) AS monthly_active_users
FROM user_actions j
WHERE j.event_date >= '2022-07-01' AND j.event_date < '2022-08-01'
  AND EXISTS (SELECT 1 FROM user_actions p
              WHERE p.user_id = j.user_id AND p.event_date >= '2022-06-01' AND p.event_date < '2022-07-01');""")

# 24 Amazon: maximize prime item inventory
inv = [[1374, 'prime_eligible', 'mini refrigerator', 68.00], [4245, 'not_prime', 'standing lamp', 26.40], [2452, 'prime_eligible', 'television', 85.00],
       [3255, 'not_prime', 'side table', 22.60], [1672, 'prime_eligible', 'laptop', 8.50], [5111, 'not_prime', 'bookshelf', 47.25],
       [5112, 'prime_eligible', 'office chair', 31.70]]
q('Hard', ['Amazon'], 'Maximize Prime Item Inventory', 'prime-warehouse-storage',
  'A warehouse has <b>500,000</b> square feet. All prime items together form one <b>prime batch</b> (one of each '
  '<code>prime_eligible</code> item); all non-prime items form one <b>non-prime batch</b>. Batches can\'t be split. First fit as '
  'many whole prime batches as possible, then fill the space left with as many whole non-prime batches as possible. '
  'Return, for each item type, the number of <b>items</b> stored (batches times items per batch), prime first.',
  'item_type, item_count',
  [T('inventory', [('item_id', 'INT'), ('item_type', 'VARCHAR(20)'), ('item_category', 'VARCHAR(30)'), ('square_footage', 'DECIMAL(10,2)')], inv)], """
WITH b AS (
  SELECT item_type, SUM(square_footage) AS area, COUNT(*) AS items
  FROM inventory
  GROUP BY item_type
), p AS (
  SELECT area, items, FLOOR(500000 / area) AS batches FROM b WHERE item_type = 'prime_eligible'
)
SELECT 'prime_eligible' AS item_type, p.batches * p.items AS item_count FROM p
UNION ALL
SELECT 'not_prime', FLOOR((500000 - p.batches * p.area) / b.area) * b.items
FROM b CROSS JOIN p
WHERE b.item_type = 'not_prime';""", ordered='<code>prime_eligible</code> first, then <code>not_prime</code>.')

# 25 Facebook: advertiser status
adv = [['bing', 'NEW'], ['yahoo', 'NEW'], ['alibaba', 'EXISTING'], ['baidu', 'EXISTING'], ['target', 'CHURN'], ['tesla', 'CHURN'],
       ['morgan', 'RESURRECT'], ['chase', 'RESURRECT']]
pay = [['yahoo', 45.00], ['alibaba', 100.00], ['target', 13.00], ['morgan', 600.00], ['fitdata', 25.00], ['plum', 9.99]]
q('Hard', ['Meta'], 'Advertiser Status', 'updated-status',
  '<code>advertiser</code> holds each advertiser\'s current status; <code>daily_pay</code> lists who paid today. Work out every '
  'advertiser\'s new status: anyone who did <b>not</b> pay today becomes <code>\'CHURN\'</code>; a <code>\'CHURN\'</code> advertiser '
  'who paid becomes <code>\'RESURRECT\'</code>; any other advertiser who paid becomes <code>\'EXISTING\'</code>; someone who paid but '
  'is not in <code>advertiser</code> yet is <code>\'NEW\'</code>.', 'user_id, new_status',
  [T('advertiser', [('user_id', 'VARCHAR(20)'), ('status', 'VARCHAR(10)')], adv),
   T('daily_pay', [('user_id', 'VARCHAR(20)'), ('paid', 'DECIMAL(10,2)')], pay)], """
SELECT a.user_id,
       CASE WHEN d.user_id IS NULL     THEN 'CHURN'
            WHEN a.status = 'CHURN'    THEN 'RESURRECT'
            ELSE 'EXISTING' END AS new_status
FROM advertiser a
LEFT JOIN daily_pay d ON d.user_id = a.user_id
UNION ALL
SELECT d.user_id, 'NEW'
FROM daily_pay d
WHERE NOT EXISTS (SELECT 1 FROM advertiser a WHERE a.user_id = d.user_id)
ORDER BY user_id;""", ordered='Sort by <code>user_id</code>.')

# 26 McKinsey: 3-topping pizzas
tops = [['Pepperoni', 0.50], ['Sausage', 0.70], ['Chicken', 0.55], ['Extra Cheese', 0.40], ['Mushrooms', 0.25], ['Onions', 0.15], ['Spinach', 0.30]]
q('Hard', ['McKinsey'], '3-Topping Pizzas', 'pizzas-topping-cost',
  'List every pizza made of <b>three different</b> toppings with its total cost. Name each pizza by its three toppings in '
  'alphabetical order, separated by commas without spaces (for example <code>\'Chicken,Pepperoni,Sausage\'</code>).',
  'pizza, total_cost',
  [T('pizza_toppings', [('topping_name', 'VARCHAR(40)'), ('ingredient_cost', 'DECIMAL(10,2)')], tops)], """
SELECT CONCAT(a.topping_name, ',', b.topping_name, ',', c.topping_name) AS pizza,
       a.ingredient_cost + b.ingredient_cost + c.ingredient_cost AS total_cost
FROM pizza_toppings a
JOIN pizza_toppings b ON b.topping_name > a.topping_name
JOIN pizza_toppings c ON c.topping_name > b.topping_name
ORDER BY total_cost DESC, pizza;""", ordered='Sort by <code>total_cost</code> highest first, then <code>pizza</code> alphabetically.')

# 27 Stripe: repeated payments
pt = [[101, 1, 100, '2022-09-25 12:00:00'], [101, 1, 100, '2022-09-25 12:08:00'], [101, 1, 100, '2022-09-25 12:28:00'],   # 1 repeat
      [102, 2, 300, '2022-09-25 12:00:00'], [102, 2, 400, '2022-09-25 12:05:00'],                                        # other amount
      [103, 3, 50, '2022-09-26 09:00:00'], [103, 3, 50, '2022-09-26 09:10:00'], [103, 3, 50, '2022-09-26 09:15:00'],     # 2 repeats (10 min counts)
      [104, 4, 75, '2022-09-26 10:00:00'], [105, 4, 75, '2022-09-26 10:02:00'],                                          # other merchant
      [106, 5, 20, '2022-09-27 18:00:00'], [106, 6, 20, '2022-09-27 18:01:00'],                                          # other card
      [107, 7, 99, '2022-09-28 08:00:00'], [107, 7, 99, '2022-09-28 08:10:01']]                                          # just over 10 min
pt = [[i + 1] + x for i, x in enumerate(pt)]
random.Random(27).shuffle(pt)
q('Hard', ['Stripe'], 'Repeated Payments', 'repeated-payments',
  'A payment is a <b>repeat</b> when the same credit card paid the same merchant the same amount at most <b>10 minutes</b> after '
  'the previous such payment. The first payment of a series is not a repeat. How many repeated payments are there?',
  'payment_count',
  [T('transactions', [('transaction_id', 'INT'), ('merchant_id', 'INT'), ('credit_card_id', 'INT'), ('amount', 'INT'), ('transaction_timestamp', 'DATETIME')], pt)], """
WITH t AS (
  SELECT transaction_timestamp,
         LAG(transaction_timestamp) OVER (PARTITION BY merchant_id, credit_card_id, amount ORDER BY transaction_timestamp) AS prev_ts
  FROM transactions
)
SELECT COUNT(*) AS payment_count
FROM t
WHERE prev_ts IS NOT NULL AND TIMESTAMPDIFF(SECOND, prev_ts, transaction_timestamp) <= 600;""")

# 28 Amazon: server utilization time
su = [[1, '2022-08-02 10:00:00', 'start'], [1, '2022-08-04 10:00:00', 'stop'], [2, '2022-08-17 10:00:00', 'start'], [2, '2022-08-24 10:00:00', 'stop'],
      [1, '2022-08-13 19:00:00', 'start'], [1, '2022-08-21 08:00:00', 'stop'], [3, '2022-08-01 00:00:00', 'start'], [3, '2022-08-01 20:00:00', 'stop'],
      [3, '2022-08-05 06:00:00', 'start'], [3, '2022-08-06 14:30:00', 'stop'], [4, '2022-08-10 00:00:00', 'start'], [4, '2022-08-19 12:00:00', 'stop']]
random.Random(28).shuffle(su)
q('Hard', ['Amazon'], 'Server Utilization Time', 'total-utilization-time',
  'Every <code>\'start\'</code> of a server is followed (in time) by its <code>\'stop\'</code>. Add up the running time of all servers, '
  'from each start to the next stop, and return it in <b>full days</b> (whole days, rounded down).', 'total_uptime_days',
  [T('server_utilization', [('server_id', 'INT'), ('status_time', 'DATETIME'), ('session_status', 'VARCHAR(10)')], su)], """
WITH s AS (
  SELECT session_status, status_time,
         LEAD(status_time) OVER (PARTITION BY server_id ORDER BY status_time) AS next_time
  FROM server_utilization
)
SELECT FLOOR(SUM(TIMESTAMPDIFF(SECOND, status_time, next_time)) / 86400) AS total_uptime_days
FROM s
WHERE session_status = 'start';""")

# 29 FAANG: department vs company salary
emp = [[1, 'Emma Thompson', 3800, 1, 6], [2, 'Daniel Rodriguez', 2230, 1, 7], [3, 'Olivia Smith', 7000, 1, 8], [4, 'Noah Johnson', 6800, 2, 9],
       [5, 'Sophia Martinez', 1750, 1, 11], [6, 'Liam Brown', 13000, 3, None], [7, 'Ava Garcia', 12500, 3, None], [8, 'William Davis', 6800, 2, None],
       [9, 'Isabella Wilson', 6800, 2, 8], [10, 'James Anderson', 4000, 4, 7]]
sal = []
for m in [1, 2, 3, 4]:
    for e in emp:
        if m == 3 and e[0] == 10: continue          # James was not paid in March: department 4 has no March row
        amt = e[2] + (500 if m == 3 and e[3] == 1 else 0)
        sal.append([e[0], amt, f'2024-{m:02d}-{[31, 29, 31, 30][m - 1]} 00:00:00'])
sal = [[i + 1] + x for i, x in enumerate(sal)]
# March: company avg; department 2 = 6800 for all three: compare exactly
q('Hard', ['FAANG'], 'Department vs. Company Salary', 'sql-department-company-salary-comparison',
  'For <b>March 2024</b>, compare each department\'s average salary payment with the average of all payments that month: '
  '<code>\'higher\'</code>, <code>\'lower\'</code> or <code>\'same\'</code>. Show the month as <code>\'MM-YYYY\'</code>. Use the '
  '<code>salary</code> table for amounts and <code>employee</code> for departments.',
  'department_id, payment_date, comparison',
  [T('employee', [('employee_id', 'INT'), ('name', 'VARCHAR(40)'), ('salary', 'INT'), ('department_id', 'INT'), ('manager_id', 'INT')], emp),
   T('salary', [('salary_id', 'INT'), ('employee_id', 'INT'), ('amount', 'INT'), ('payment_date', 'DATETIME')], sal)], """
WITH march AS (
  SELECT e.department_id, s.amount
  FROM salary s JOIN employee e ON e.employee_id = s.employee_id
  WHERE s.payment_date >= '2024-03-01' AND s.payment_date < '2024-04-01'
), company AS (
  SELECT AVG(amount) AS avg_all FROM march
)
SELECT m.department_id, '03-2024' AS payment_date,
       CASE WHEN AVG(m.amount) > c.avg_all THEN 'higher'
            WHEN AVG(m.amount) < c.avg_all THEN 'lower'
            ELSE 'same' END AS comparison
FROM march m CROSS JOIN company c
GROUP BY m.department_id, c.avg_all;""")

# 30 Amazon: user shopping sprees
sp_ = []
def buy(u, *days):
    for d in days: sp_.append([u, round(random.Random(u * 100 + d).uniform(5, 200), 2), ts(D(2022, 8, d), 10 + d % 8)])
buy(1, 1, 2, 3)               # 3 days in a row: yes
buy(2, 1, 2, 4, 5)            # never 3 in a row: no
buy(3, 5, 6, 6, 7)            # two buys on the 6th still makes 5-6-7: yes
buy(4, 10, 11, 12, 13)        # yes
buy(5, 1, 3, 5, 7)            # no
buy(6, 20)                    # no
buy(7, 28, 29, 30)            # yes
random.Random(30).shuffle(sp_)
q('Hard', ['Amazon'], 'User Shopping Sprees', None,
  'A <b>shopping spree</b> is buying something on at least <b>three days in a row</b>. Return the users who had a shopping spree.',
  'user_id', [T('transactions', [('user_id', 'INT'), ('amount', 'DECIMAL(10,2)'), ('transaction_date', 'DATETIME')], sp_)], """
WITH d AS (
  SELECT DISTINCT user_id, DATE(transaction_date) AS day FROM transactions
), g AS (
  SELECT user_id, day, DATE_SUB(day, INTERVAL ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY day) DAY) AS grp
  FROM d
)
SELECT DISTINCT user_id
FROM g
GROUP BY user_id, grp
HAVING COUNT(*) >= 3
ORDER BY user_id;""", ordered='Sort by <code>user_id</code>.')

# 31 Visa: monthly merchant balance
r = random.Random(31)
mt = []
for d in [D(2022, 1, 1), D(2022, 1, 1), D(2022, 1, 5), D(2022, 1, 20), D(2022, 1, 31), D(2022, 2, 1), D(2022, 2, 3), D(2022, 2, 3),
          D(2022, 2, 25), D(2022, 3, 2), D(2022, 3, 2), D(2022, 3, 18)]:
    mt.append([r.choice(['deposit', 'deposit', 'withdrawal']), r.randint(5, 80) * 5, ts(d, r.randint(8, 20), r.choice([0, 30]))])
mt = [[19153 + i] + x for i, x in enumerate(mt)]
q('Hard', ['Visa'], 'Monthly Merchant Balance', None,
  'Deposits add to a merchant\'s balance and withdrawals subtract from it. For every day with transactions, show the balance '
  'at the end of that day. The balance <b>starts again from 0 at the start of every month</b>.', 'transaction_day, balance',
  [T('transactions', [('transaction_id', 'INT'), ('type', 'VARCHAR(10)'), ('amount', 'INT'), ('transaction_date', 'DATETIME')], mt)], """
WITH daily AS (
  SELECT DATE(transaction_date) AS transaction_day,
         SUM(CASE WHEN type = 'deposit' THEN amount ELSE -amount END) AS net
  FROM transactions
  GROUP BY DATE(transaction_date)
)
SELECT transaction_day,
       SUM(net) OVER (PARTITION BY YEAR(transaction_day), MONTH(transaction_day) ORDER BY transaction_day) AS balance
FROM daily
ORDER BY transaction_day;""", ordered='Sort by <code>transaction_day</code>.')

# 32 DoorDash: bad delivery rate
cust = [[1, '2022-06-01 10:00:00'], [2, '2022-06-15 09:00:00'], [3, '2022-06-30 23:00:00'], [4, '2022-05-31 08:00:00'],
        [5, '2022-07-01 00:00:00'], [6, '2022-06-20 12:00:00']]
od = [[101, 1, 'completed successfully', '2022-06-02 12:00:00'], [102, 1, 'completed incorrectly', '2022-06-10 13:00:00'],
      [103, 1, 'never received', '2022-06-20 18:00:00'],                                  # day 19: outside the first 14 days
      [104, 2, 'completed successfully', '2022-06-16 19:00:00'], [105, 2, 'never received', '2022-06-29 09:00:00'],   # day 14: inside
      [106, 3, 'completed successfully', '2022-07-02 20:00:00'], [107, 3, 'completed successfully', '2022-07-14 21:00:00'],
      [108, 4, 'never received', '2022-06-01 18:00:00'],                                  # signed up in May: not counted
      [109, 5, 'completed incorrectly', '2022-07-02 12:00:00'],                           # July signup: not counted
      [110, 6, 'completed successfully', '2022-06-21 12:00:00'], [111, 6, 'completed successfully', '2022-06-22 12:00:00'],
      [112, 6, 'never received', '2022-07-10 12:00:00']]                                  # day 20: outside
q('Hard', ['DoorDash'], 'Bad Delivery Rate', None,
  'Look at customers who signed up in <b>June 2022</b> and their orders placed in their first <b>14 days</b> (order date at most 14 '
  'days after the signup date). What percentage of those orders were a bad experience (any status other than '
  '<code>\'completed successfully\'</code>)? Round to 2 decimals.', 'bad_experience_pct',
  [T('customers', [('customer_id', 'INT'), ('signup_timestamp', 'DATETIME')], cust),
   T('orders', [('order_id', 'INT'), ('customer_id', 'INT'), ('status', 'VARCHAR(30)'), ('order_timestamp', 'DATETIME')], od)], """
SELECT ROUND(100.0 * SUM(CASE WHEN o.status <> 'completed successfully' THEN 1 ELSE 0 END) / COUNT(*), 2) AS bad_experience_pct
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
WHERE c.signup_timestamp >= '2022-06-01' AND c.signup_timestamp < '2022-07-01'
  AND DATE(o.order_timestamp) <= DATE(c.signup_timestamp) + INTERVAL 14 DAY;""")

# ---------------------------------------------------------------- write
def lit(v):
    if v is None: return 'NULL'
    if isinstance(v, (int, float)): return repr(v)
    return "'" + str(v).replace(chr(92), chr(92) * 2).replace("'", "''") + "'"

out = ['-- Company interview questions (DataLemur problems, our own rows). Generated by SQL/build/make_datalemur.py: do not edit.',
       'SET NAMES utf8mb4;']
for p in Q:
    db = f"dl_{p['n']}"
    out += [f'DROP DATABASE IF EXISTS {db};', f'CREATE DATABASE {db} CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;']
    for t in p['tables']:
        out.append(f"CREATE TABLE {db}.{t['name']} (" + ', '.join(f"`{c['name']}` {c['type']}" for c in t['columns']) + ');')
        if t['rows']:
            out.append(f"INSERT INTO {db}.{t['name']} VALUES\n" + ',\n'.join('(' + ', '.join(lit(v) for v in row) + ')' for row in t['rows']) + ';')
open(SQL_OUT, 'w', encoding='utf8', newline='\n').write('\n'.join(out) + '\n')
for p in Q:
    for t in p['tables']:
        t['rows'] = [[None if v is None else str(v) for v in row] for row in t['rows']]
json.dump(Q, open(JSON_OUT, 'w', encoding='utf8'), indent=1)
print(f'{len(Q)} questions: {sum(p["difficulty"] == "Medium" for p in Q)} medium, {sum(p["difficulty"] == "Hard" for p in Q)} hard')
