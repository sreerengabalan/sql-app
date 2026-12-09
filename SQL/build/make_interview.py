# Builds the company interview questions taken from StrataScratch problem descriptions (company, problem, table and
# column names). StrataScratch shows only a short preview of each table, so the rows here are our own: built so that
# every rule of the question matters (ties, NULLs, same-day events, boundaries ...).
# Writes
#   SQL/04_interview_questions.sql                    one database iq_<number> per question, with its tables and rows
#   app/backend/content/company/interview.json         the questions: prompt, tables, rows, solution
# Run:  python -I SQL/build/make_interview.py      (then load the .sql file, or just restart the app)
import json, os, random, datetime as dt

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SQL_OUT = os.path.join(ROOT, 'SQL', '04_interview_questions.sql')
JSON_OUT = os.path.join(ROOT, 'app', 'backend', 'content', 'company', 'interview.json')
D = dt.date
Q = []

def q(n, difficulty, companies, title, prompt, cols, tables, solution, ordered=None):
    Q.append(dict(n=n, difficulty=difficulty, companies=companies, title=title, prompt=prompt, cols=cols,
                  ordered=ordered, tables=tables, solution=solution.strip(),
                  url=f'https://platform.stratascratch.com/coding/{n}'))

def T(name, columns, rows):
    return dict(name=name, columns=[dict(name=c, type=t) for c, t in columns], rows=rows)

def hexid(r, n=18):
    return ''.join(r.choice('0123456789abcdef') for _ in range(n))

# ---------------------------------------------------------------- Google: emails (two questions share them)
r = random.Random(10351)
gusers = [hexid(r) for _ in range(9)]
weights = [9, 7, 7, 5, 4, 4, 3, 2, 1]          # ties on 7 and 4: unique ranks must break them by name
emails = []
for u, w in zip(gusers, weights):
    for _ in range(w):
        emails.append([u, r.choice([x for x in gusers if x != u]), r.randint(1, 10)])
r.shuffle(emails)
emails = [[i] + e for i, e in enumerate(emails)]
EMAILS = T('google_gmail_emails', [('id', 'INT'), ('from_user', 'VARCHAR(30)'), ('to_user', 'VARCHAR(30)'), ('day', 'INT')], emails)

q(10351, 'Medium', ['Google'], 'Activity Rank',
  'Rank every user by the number of emails they <b>sent</b>, most first. Users who sent the same number are ordered by '
  '<code>from_user</code> alphabetically, and every user gets a <b>different</b> rank (1, 2, 3 ... with no shared ranks).',
  'from_user, total_emails, activity_rank', [EMAILS], """
SELECT from_user,
       COUNT(*) AS total_emails,
       ROW_NUMBER() OVER (ORDER BY COUNT(*) DESC, from_user) AS activity_rank
FROM google_gmail_emails
GROUP BY from_user
ORDER BY total_emails DESC, from_user;""", ordered='Sort by <code>total_emails</code> highest first, then <code>from_user</code>.')

labels = []
for e in emails:
    for lab in r.sample(['Promotion', 'Social', 'Shopping', 'Custom_1', 'Custom_2'], r.choice([0, 1, 1, 2])):
        labels.append([e[0], lab])
labels.sort()
q(10068, 'Medium', ['Google'], 'User Email Labels',
  'Each email can carry labels (<code>google_gmail_labels</code>). For every user who <b>received</b> at least one labelled email, '
  'count the emails they received labelled <code>\'Promotion\'</code>, <code>\'Social\'</code> and <code>\'Shopping\'</code> '
  '(0 when none). Other labels are not counted, but such a user is still listed.',
  'to_user, promotion_count, social_count, shopping_count',
  [EMAILS, T('google_gmail_labels', [('email_id', 'INT'), ('label', 'VARCHAR(30)')], labels)], """
SELECT e.to_user,
       SUM(l.label = 'Promotion') AS promotion_count,
       SUM(l.label = 'Social')    AS social_count,
       SUM(l.label = 'Shopping')  AS shopping_count
FROM google_gmail_emails e
JOIN google_gmail_labels l ON l.email_id = e.id
GROUP BY e.to_user;""")

# ---------------------------------------------------------------- Amazon: returning buyers
r = random.Random(10322)
items = ['milk', 'bread', 'eggs', 'banana', 'biscuit', 'coffee', 'rice']
tx = []
def buy(u, d, k=1):
    for _ in range(k): tx.append([u, r.choice(items), d, r.randint(50, 900)])
buy(100, D(2020, 3, 1)); buy(100, D(2020, 3, 4))                       # 3 days: yes
buy(101, D(2020, 3, 2), 3)                                             # only one day: no
buy(102, D(2020, 3, 5), 2); buy(102, D(2020, 3, 12))                   # same day twice, then 7 days later: yes
buy(103, D(2020, 3, 1)); buy(103, D(2020, 3, 9))                       # 8 days: no
buy(104, D(2020, 3, 10)); buy(104, D(2020, 3, 11)); buy(104, D(2020, 3, 30))   # 1 day: yes
buy(105, D(2020, 3, 3)); buy(105, D(2020, 3, 20)); buy(105, D(2020, 3, 22))    # first gap 17: no (later gap does not count)
buy(106, D(2020, 3, 15))                                               # one purchase: no
buy(107, D(2020, 3, 18), 2); buy(107, D(2020, 3, 18))                  # all on one day: no
buy(108, D(2020, 3, 7)); buy(108, D(2020, 3, 7)); buy(108, D(2020, 3, 13))     # 6 days: yes
buy(109, D(2020, 3, 25)); buy(109, D(2020, 4, 1))                      # 7 days across months: yes
r.shuffle(tx)
tx = [[i + 1] + t for i, t in enumerate(tx)]
q(10322, 'Medium', ['Amazon'], 'Finding User Purchases',
  'Find the <b>returning</b> users: those whose second purchase <b>day</b> is 1 to 7 days after their first purchase day. '
  'Several purchases on the same day count as one day.',
  'user_id', [T('amazon_transactions', [('id', 'INT'), ('user_id', 'INT'), ('item', 'VARCHAR(30)'), ('created_at', 'DATE'), ('revenue', 'INT')], tx)], """
WITH days AS (
  SELECT DISTINCT user_id, created_at FROM amazon_transactions
), numbered AS (
  SELECT user_id, created_at, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at) AS n
  FROM days
)
SELECT a.user_id
FROM numbered a
JOIN numbered b ON b.user_id = a.user_id AND b.n = 2
WHERE a.n = 1 AND DATEDIFF(b.created_at, a.created_at) BETWEEN 1 AND 7;""")

# ---------------------------------------------------------------- Amazon: support tickets
r = random.Random(10554)
staff = [('EMP-201', 'Alice Johnson', [5, 5, 5]), ('EMP-202', 'Bob Smith', [4, 3, None]), ('EMP-203', 'Carol Lee', [3, 4, 2]),
         ('EMP-204', 'David Kim', [4, 5]), ('EMP-205', 'Eva Brown', [2, 3, 3]), ('EMP-206', 'Frank Moore', [5, 4]),
         ('EMP-207', 'Grace Hill', [5, 4, None]), ('EMP-208', 'Henry Ford', [1, 2]), ('EMP-209', 'Ivy Scott', [3, 3, 3]),
         ('EMP-210', 'Jack White', [None])]
tickets = []
for emp, name, scores in staff:
    for s in scores:
        tickets.append([emp, name, r.choice(['high', 'medium', 'low']), r.randint(20, 300), s, 'resolved'])
# unresolved tickets do not count, even with a score
tickets += [['EMP-208', 'Henry Ford', 'high', 400, 5, 'unresolved'], ['EMP-208', 'Henry Ford', 'low', 380, 5, 'unresolved'],
            ['EMP-209', 'Ivy Scott', 'medium', 290, 1, 'unresolved'], ['EMP-202', 'Bob Smith', 'low', 297, None, 'unresolved']]
r.shuffle(tickets)
tickets = [[f'TCK-{i + 1:03d}', t[0], t[1], 'Amazon Prime Support', *t[2:]] for i, t in enumerate(tickets)]
q(10554, 'Medium', ['Amazon'], 'Top-Rated Support Employees',
  'Using only <b>resolved</b> tickets that have a satisfaction score, work out each employee\'s average <code>customer_satisfaction</code>. '
  'Rank employees by that average, highest first; equal averages share a rank and the next rank follows without a gap. '
  'Return the employees ranked 1 to 3, with the average rounded to 2 decimals.',
  'employee_id, employee_name, avg_satisfaction, employee_rank',
  [T('amazon_support_tickets', [('ticket_id', 'VARCHAR(10)'), ('employee_id', 'VARCHAR(10)'), ('employee_name', 'VARCHAR(40)'),
     ('department', 'VARCHAR(40)'), ('ticket_priority', 'VARCHAR(10)'), ('resolution_time_minutes', 'INT'),
     ('customer_satisfaction', 'INT'), ('resolution_status', 'VARCHAR(12)')], tickets)], """
WITH avgs AS (
  SELECT employee_id, employee_name, AVG(customer_satisfaction) AS avg_s
  FROM amazon_support_tickets
  WHERE resolution_status = 'resolved' AND customer_satisfaction IS NOT NULL
  GROUP BY employee_id, employee_name
), ranked AS (
  SELECT employee_id, employee_name, avg_s, DENSE_RANK() OVER (ORDER BY avg_s DESC) AS employee_rank
  FROM avgs
)
SELECT employee_id, employee_name, ROUND(avg_s, 2) AS avg_satisfaction, employee_rank
FROM ranked
WHERE employee_rank <= 3
ORDER BY employee_rank, employee_id;""", ordered='Sort by <code>employee_rank</code>, then <code>employee_id</code>.')

# ---------------------------------------------------------------- Lyft
r = random.Random(10324)
names = ['Ava', 'Ben', 'Cleo', 'Dev', 'Ema', 'Finn', 'Gia', 'Hugo', 'Ines', 'Jon', 'Kai', 'Lea', 'Milo', 'Nia']
totals = [950, 880, 880, 760, 700, 640, 600, 555, 510, 480, 480, 300, 120, 0]   # tie on the 10th place; Nia never rode
lusers = [[i + 1, n] for i, n in enumerate(names)]
rides = []
for (uid, _), tot in zip(lusers, totals):
    left = tot
    while left > 0:
        d = min(left, r.randint(20, 250)); rides.append([uid, d]); left -= d
r.shuffle(rides)
rides = [[i + 1] + x for i, x in enumerate(rides)]
q(10324, 'Medium', ['Lyft'], 'Distances Traveled',
  'Find the <b>top 10</b> users by total distance travelled. If several users tie for a place, keep all of them '
  '(so the result can have more than 10 rows).',
  'user_id, name, traveled_distance',
  [T('lyft_rides_log', [('id', 'INT'), ('user_id', 'INT'), ('distance', 'INT')], rides),
   T('lyft_users', [('id', 'INT'), ('name', 'VARCHAR(30)')], lusers)], """
WITH t AS (
  SELECT u.id AS user_id, u.name, SUM(r.distance) AS traveled_distance,
         RANK() OVER (ORDER BY SUM(r.distance) DESC) AS rnk
  FROM lyft_users u
  JOIN lyft_rides_log r ON r.user_id = u.id
  GROUP BY u.id, u.name
)
SELECT user_id, name, traveled_distance
FROM t
WHERE rnk <= 10
ORDER BY traveled_distance DESC, user_id;""", ordered='Sort by <code>traveled_distance</code> highest first, then <code>user_id</code>.')

# ---------------------------------------------------------------- Uber: revenue loss
r = random.Random(2048)
uo = []
for svc in ['Uber_BOX', 'Uber_CLEAN', 'Uber_FOOD', 'Uber_GLAM', 'Uber_KILAT', 'Uber_MART', 'Uber_SEND']:
    for m in range(1, 5):
        for st in ['Completed', 'Cancelled', 'Driver not found']:
            if st != 'Completed' and r.random() < 0.3: continue
            n = r.randint(1, 40) if st != 'Completed' else r.randint(40, 300)
            uo.append([str(D(2016, m, r.randint(1, 28))), n, st, round(n * r.uniform(8, 30), 2), svc])
r.shuffle(uo)
q(2048, 'Medium', ['Uber'], 'Percentage Of Revenue Loss',
  'For each service, work out (1) the share of orders that were <b>not completed</b> (every status other than '
  '<code>\'Completed\'</code>), counting <code>number_of_orders</code>, and (2) the share of <code>monetary_value</code> that came '
  'from those orders. Give both as percentages rounded to 2 decimals.',
  'service_name, orders_loss_percent, value_loss_percent',
  [T('uber_orders', [('order_date', 'DATE'), ('number_of_orders', 'INT'), ('status_of_order', 'VARCHAR(20)'),
     ('monetary_value', 'DECIMAL(10,2)'), ('service_name', 'VARCHAR(20)')], uo)], """
SELECT service_name,
       ROUND(100 * SUM(CASE WHEN status_of_order <> 'Completed' THEN number_of_orders ELSE 0 END) / SUM(number_of_orders), 2) AS orders_loss_percent,
       ROUND(100 * SUM(CASE WHEN status_of_order <> 'Completed' THEN monetary_value ELSE 0 END) / SUM(monetary_value), 2) AS value_loss_percent
FROM uber_orders
GROUP BY service_name;""")

# ---------------------------------------------------------------- Zillow
r = random.Random(10315)
cities = {'Mountain View': ('CA', 1450000), 'Santa Clara': ('CA', 1180000), 'San Jose': ('CA', 980000), 'Austin': ('TX', 560000),
          'Dallas': ('TX', 410000), 'Denver': ('CO', 640000), 'Boulder': ('CO', 990000), 'Miami': ('FL', 720000),
          'Tampa': ('FL', 380000), 'Seattle': ('WA', 870000), 'Spokane': ('WA', 350000), 'Boise': ('ID', 455000)}
zt = []
for c, (st, base) in cities.items():
    for _ in range(r.randint(1, 4)):
        zt.append([st, c, f'{r.randint(10, 9999)} {r.choice(["Oak", "Pine", "Main", "Elm", "Lake"])} St', int(base * r.uniform(0.7, 1.3))])
r.shuffle(zt)
zt = [[i + 1] + x for i, x in enumerate(zt)]
q(10315, 'Medium', ['Zillow'], 'Cities With The Most Expensive Homes',
  'Find the cities whose <b>average</b> home price is higher than the average price of <b>all</b> transactions in the table '
  '(the national average).',
  'city', [T('zillow_transactions', [('id', 'INT'), ('state', 'VARCHAR(2)'), ('city', 'VARCHAR(30)'), ('street_address', 'VARCHAR(40)'), ('mkt_price', 'INT')], zt)], """
SELECT city
FROM zillow_transactions
GROUP BY city
HAVING AVG(mkt_price) > (SELECT AVG(mkt_price) FROM zillow_transactions)
ORDER BY city;""", ordered='Sort by <code>city</code>.')

# ---------------------------------------------------------------- Facebook: active users + comments
r = random.Random(2005)
first = ['Amanda', 'Jessica', 'Wanda', 'Samuel', 'Jacob', 'Ruth', 'Omar', 'Lena', 'Pablo', 'Mei', 'Tariq', 'Sofia', 'Ivan', 'Kofi',
         'Hana', 'Liam', 'Zoe', 'Arjun', 'Nora', 'Eli', 'Maya', 'Theo', 'Iris', 'Hugo']
countries = ['USA', 'USA', 'USA', 'USA', 'USA', 'USA', 'Australia', 'Australia', 'Brazil', 'Brazil', 'Brazil', 'Mali', 'Mali',
             'China', 'China', 'Denmark', 'Luxembourg', 'Turkey', 'Turkey', 'USA', 'Brazil', None, 'Mali', 'China']
fau = []
for i, (n, c) in enumerate(zip(first, countries)):
    fau.append([i + 1, n + ' ' + r.choice(['Leon', 'Farrell', 'Ramirez', 'Miller', 'York', 'Khan', 'Ito', 'Silva']), r.choice(['open', 'open', 'closed']), c])
FAU = T('fb_active_users', [('user_id', 'INT'), ('name', 'VARCHAR(40)'), ('status', 'VARCHAR(10)'), ('country', 'VARCHAR(20)')], fau)
q(2005, 'Medium', ['Meta'], 'Share of Active Users',
  'What percentage of all users are <b>both</b> in the USA (<code>country = \'USA\'</code>) and have status <code>\'open\'</code>? '
  'Round to 2 decimals.', 'us_active_share', [FAU], """
SELECT ROUND(100 * SUM(CASE WHEN country = 'USA' AND status = 'open' THEN 1 ELSE 0 END) / COUNT(*), 2) AS us_active_share
FROM fb_active_users;""")

# comments: December 2019 and January 2020, plus rows outside both months that must be ignored
fcc = []
dec_plan = {'USA': 30, 'Brazil': 22, 'Mali': 22, 'China': 15, 'Australia': 9, 'Turkey': 4}
jan_plan = {'Brazil': 35, 'USA': 25, 'China': 25, 'Denmark': 12, 'Mali': 10, 'Australia': 9, 'Luxembourg': 3}
by_country = {}
for u in fau: by_country.setdefault(u[3], []).append(u[0])
for plan, (y, m, days) in [(dec_plan, (2019, 12, 31)), (jan_plan, (2020, 1, 31))]:
    for c, total in plan.items():
        left = total
        while left > 0:
            k = min(left, r.randint(1, 6)); fcc.append([r.choice(by_country[c]), str(D(y, m, r.randint(1, days))), k]); left -= k
for u, d, k in [(by_country[None][0], '2020-01-10', 50), (by_country['Turkey'][0], '2020-02-03', 40), (by_country['Luxembourg'][0], '2019-11-28', 30)]:
    fcc.append([u, d, k])
r.shuffle(fcc)
q(2007, 'Hard', ['Meta'], 'Rank Variance Per Country',
  'Add up <code>number_of_comments</code> per country, separately for <b>December 2019</b> and <b>January 2020</b> (the country '
  'is the commenting user\'s; users without a country are left out). In each month, rank the countries by their total, '
  'highest first; equal totals share a rank and the next rank follows without a gap. Return the countries whose rank '
  '<b>improved</b> (became a smaller number) from December to January. A country with comments in January but none in '
  'December counts as improved.',
  'country', [FAU, T('fb_comments_count', [('user_id', 'INT'), ('created_at', 'DATE'), ('number_of_comments', 'INT')], fcc)], """
WITH totals AS (
  SELECT u.country, DATE_FORMAT(c.created_at, '%Y-%m') AS ym, SUM(c.number_of_comments) AS comments
  FROM fb_comments_count c
  JOIN fb_active_users u ON u.user_id = c.user_id
  WHERE u.country IS NOT NULL AND c.created_at BETWEEN '2019-12-01' AND '2020-01-31'
  GROUP BY u.country, ym
), ranked AS (
  SELECT country, ym, DENSE_RANK() OVER (PARTITION BY ym ORDER BY comments DESC) AS rnk
  FROM totals
)
SELECT j.country
FROM ranked j
LEFT JOIN ranked d ON d.country = j.country AND d.ym = '2019-12'
WHERE j.ym = '2020-01' AND (d.rnk IS NULL OR j.rnk < d.rnk);""")

# ---------------------------------------------------------------- Deloitte: marathon
r = random.Random(2066)
towns = {'Nairobi, Kenya': [1780, 1801, 1788], 'Oakton VA': [1828], 'Ardmore PA': [1870, 1886], 'Oxon Hill MD': [1878],
         'Boston MA': [1890, 2100, 1950], 'Reston VA': [2010, 1990], 'Leesburg VA': [1940, 2200], 'Fairfax VA': [2050]}
mm = []
for t, times in towns.items():
    for nt in times:
        mm.append([r.choice(['John', 'Paul', 'Ken', 'Ali', 'Sam', 'Luis', 'Tom', 'Raj']) + ' ' + r.choice(['Smith', 'Otieno', 'Brown', 'Kim', 'Diaz']),
                   r.randint(19, 55), t, nt + r.randint(5, 60), nt])
r.shuffle(mm)
mm = [[i + 1] + x for i, x in enumerate(mm)]
q(2066, 'Medium', ['Deloitte'], 'Fastest Hometowns',
  'For each hometown, work out the average <code>net_time</code> of its runners (lower is faster). Return the hometowns with the '
  '<b>three fastest</b> averages; hometowns with the same average share a place, so keep them all. Round the average to 2 decimals.',
  'hometown, avg_net_time',
  [T('marathon_male', [('runner_id', 'INT'), ('name', 'VARCHAR(40)'), ('age', 'INT'), ('hometown', 'VARCHAR(40)'), ('gun_time', 'INT'), ('net_time', 'INT')], mm)], """
WITH a AS (
  SELECT hometown, AVG(net_time) AS avg_t, DENSE_RANK() OVER (ORDER BY AVG(net_time)) AS rnk
  FROM marathon_male
  GROUP BY hometown
)
SELECT hometown, ROUND(avg_t, 2) AS avg_net_time
FROM a
WHERE rnk <= 3
ORDER BY avg_t, hometown;""", ordered='Sort by <code>avg_net_time</code> fastest first, then <code>hometown</code>.')

# ---------------------------------------------------------------- Google: friends network
pairs = [(0, 1), (0, 2), (0, 3), (1, 2), (1, 3), (2, 0), (3, 4), (4, 5), (5, 6), (5, 7), (6, 7), (7, 5), (8, 9), (8, 10), (9, 10),
         (10, 11), (30, 7), (3, 30), (30, 3), (12, 13)]
GFN = T('google_friends_network', [('user_id', 'INT'), ('friend_id', 'INT')], [list(p) for p in pairs])
q(9813, 'Medium', ['Google'], 'Make the Friends Network Symmetric',
  'Friendship goes both ways, but the table stores each pair in only one direction (sometimes in both). Return every '
  'friendship in <b>both directions</b>: if 0 and 1 are friends, both (0, 1) and (1, 0) appear. No pair may appear twice.',
  'user_id, friend_id', [GFN], """
SELECT user_id, friend_id FROM google_friends_network
UNION
SELECT friend_id, user_id FROM google_friends_network;""")

q(9821, 'Hard', ['Google'], 'Common Friends Friend',
  'Friendship goes both ways (a pair may be stored in one or both directions). For each user, count their friends who are '
  '<b>also friends with another of the user\'s friends</b>. Only list users with a count above 0.',
  'user_id, n_friends', [GFN], """
WITH f AS (
  SELECT user_id AS u, friend_id AS v FROM google_friends_network
  UNION
  SELECT friend_id, user_id FROM google_friends_network
)
SELECT a.u AS user_id, COUNT(DISTINCT a.v) AS n_friends
FROM f a
JOIN f b ON b.u = a.v          -- a friend of my friend ...
JOIN f c ON c.u = a.u AND c.v = b.v   -- ... who is my friend too
WHERE b.v <> a.u
GROUP BY a.u;""")

# ---------------------------------------------------------------- Netflix: Oscars
r = random.Random(9750)
wins = {'Walt Disney': 5, 'Katharine Hepburn': 4, 'Meryl Streep': 3, 'Edith Head': 5, 'Jack Nicholson': 3, 'Ingrid Bergman': 3, 'Daniel Day-Lewis': 3}
losses = {'Meryl Streep': 9, 'Glenn Close': 6, 'Peter O\'Toole': 5, 'Walt Disney': 2, 'Jack Nicholson': 4, 'Amy Adams': 4}
osc = []
for who, k in wins.items():
    for _ in range(k): osc.append([who, 1])
for who, k in losses.items():
    for _ in range(k): osc.append([who, 0])
r.shuffle(osc)
osc = [[r.randint(1940, 2019), r.choice(['actor in a leading role', 'actress in a leading role', 'costume design', 'short film', 'actor in a supporting role']),
        w, r.choice(['The Lion King', 'On Golden Pond', 'Sophie\'s Choice', 'The Iron Lady', 'Gaslight', 'Anastasia', 'Lincoln', 'Fatal Attraction']), win, i + 1]
       for i, (w, win) in enumerate(osc)]
q(9750, 'Medium', ['Netflix'], 'Find the nominee who has won the most Oscars',
  'Find the nominee with the <b>most Oscar wins</b> (<code>winner = 1</code>) and how many they won. If several nominees share the '
  'top number, return all of them.', 'nominee, n_wins',
  [T('oscar_nominees', [('year', 'INT'), ('category', 'VARCHAR(40)'), ('nominee', 'VARCHAR(40)'), ('movie', 'VARCHAR(40)'), ('winner', 'TINYINT'), ('id', 'INT')], osc)], """
WITH w AS (
  SELECT nominee, COUNT(*) AS n_wins, RANK() OVER (ORDER BY COUNT(*) DESC) AS rnk
  FROM oscar_nominees
  WHERE winner = 1
  GROUP BY nominee
)
SELECT nominee, n_wins FROM w WHERE rnk = 1;""")

# ---------------------------------------------------------------- Spotify: billboard
r = random.Random(9743)
songs = {'Elvis Presley': ['Hound Dog', 'Jailhouse Rock', 'Don\'t Be Cruel', 'Love Me Tender'],
         'Mariah Carey': ['Fantasy', 'Hero', 'Dreamlover', 'Always Be My Love'], 'Usher': ['Yeah!', 'Burn', 'Confessions'],
         'Whitney Houston': ['I Will Always Love You', 'Greatest Love'], 'Madonna': ['Vogue', 'Like a Prayer', 'Frozen'],
         'TLC': ['Waterfalls', 'No Scrubs', 'Creep'], 'Toni Braxton': ['Un-Break My Heart']}
bb = []
for a, ss in songs.items():
    for s in ss:
        for _ in range(r.choice([1, 1, 2])):   # some songs are in the chart in two years
            bb.append([r.randint(1956, 2005), a, s])
bb += [[1999, 'TLC', 'Unpretty'], [2004, 'Usher', 'Caught Up'], [1994, 'Toni Braxton', 'Breathe Again']]
r.shuffle(bb)
used, rows = set(), []
for y, a, s in bb:
    rank = r.randint(1, 30)
    while (y, rank) in used: rank = r.randint(1, 100)
    used.add((y, rank)); rows.append([y, rank, a, a, s])
# force a few known top-10 placings so every artist has a clear count
fixed = {('Elvis Presley', 'Hound Dog'), ('Elvis Presley', 'Jailhouse Rock'), ('Mariah Carey', 'Hero'), ('Usher', 'Yeah!')}
for row in rows:
    if (row[2], row[4]) in fixed and row[1] > 10:
        y = row[0]
        free = [k for k in range(1, 11) if (y, k) not in used]
        if free: used.discard((y, row[1])); row[1] = free[0]; used.add((y, row[1]))
rows.sort()
rows = [x + [i + 1] for i, x in enumerate(rows)]
q(9743, 'Medium', ['Spotify'], 'Top 10 Songs',
  'For each artist, count how many <b>different songs</b> reached the <b>top 10</b> (<code>year_rank</code> 1 to 10) of a year-end chart. '
  'A song in the top 10 in several years counts once. Only artists with at least one such song.',
  'artist, top10_songs',
  [T('billboard_top_100_year_end', [('year', 'INT'), ('year_rank', 'INT'), ('group_name', 'VARCHAR(40)'), ('artist', 'VARCHAR(40)'), ('song_name', 'VARCHAR(40)'), ('id', 'INT')], rows)], """
SELECT artist, COUNT(DISTINCT song_name) AS top10_songs
FROM billboard_top_100_year_end
WHERE year_rank <= 10
GROUP BY artist
ORDER BY top10_songs DESC, artist;""", ordered='Sort by <code>top10_songs</code> highest first, then <code>artist</code>.')

# ---------------------------------------------------------------- Amazon: marketing campaign
r = random.Random(514)
mc = []
def p(u, d, prod): mc.append([u, str(d), prod, r.randint(1, 4), r.choice([10, 25, 40, 60, 99])])
p(10, D(2019, 1, 1), 101); p(10, D(2019, 1, 1), 102); p(10, D(2019, 1, 5), 103)           # new product later: yes
p(11, D(2019, 1, 2), 101); p(11, D(2019, 1, 9), 101)                                     # same product again: no
p(12, D(2019, 1, 3), 104); p(12, D(2019, 1, 3), 105)                                     # only one day: no
p(13, D(2019, 1, 4), 106); p(13, D(2019, 1, 7), 106); p(13, D(2019, 1, 20), 107)         # yes (third purchase)
p(14, D(2019, 1, 5), 101)                                                                # one purchase: no
p(15, D(2019, 1, 6), 108); p(15, D(2019, 1, 6), 109); p(15, D(2019, 1, 8), 109); p(15, D(2019, 1, 8), 108)   # no
p(16, D(2019, 1, 6), 110); p(16, D(2019, 1, 6), 111); p(16, D(2019, 2, 1), 111); p(16, D(2019, 2, 2), 112)   # yes
p(17, D(2019, 1, 9), 113); p(17, D(2019, 1, 10), 101)                                    # yes
p(18, D(2019, 1, 9), 101); p(18, D(2019, 1, 9), 101)                                     # no
r.shuffle(mc)
q(514, 'Hard', ['Amazon'], 'Marketing Campaign Success [Advanced]',
  'A marketing campaign starts for each user the day after their <b>first purchase day</b>. Count the users the campaign worked '
  'for: users who, on a later day, bought at least one product they did <b>not</b> buy on their first day. Users who only '
  'bought on one day, or who later bought only products from their first day, do not count.',
  'campaign_users',
  [T('marketing_campaign', [('user_id', 'INT'), ('created_at', 'DATE'), ('product_id', 'INT'), ('quantity', 'INT'), ('price', 'INT')], mc)], """
WITH first_day AS (
  SELECT user_id, MIN(created_at) AS d0 FROM marketing_campaign GROUP BY user_id
), first_products AS (
  SELECT DISTINCT m.user_id, m.product_id
  FROM marketing_campaign m
  JOIN first_day f ON f.user_id = m.user_id AND m.created_at = f.d0
)
SELECT COUNT(DISTINCT m.user_id) AS campaign_users
FROM marketing_campaign m
JOIN first_day f ON f.user_id = m.user_id
WHERE m.created_at > f.d0
  AND NOT EXISTS (SELECT 1 FROM first_products p WHERE p.user_id = m.user_id AND p.product_id = m.product_id);""")

# ---------------------------------------------------------------- Amazon: monthly revenue change
r = random.Random(10319)
sft = []
for m in range(1, 13):
    for _ in range(r.randint(3, 6)):
        sft.append([f'{D(2019, m, r.randint(1, 28))} {r.randint(0, 23):02d}:{r.randint(0, 59):02d}:00', r.randint(10000, 200000), r.randint(1, 60)])
sft.sort()
sft = [[i + 1] + x for i, x in enumerate(sft)]
q(10319, 'Hard', ['Amazon'], 'Monthly Percentage Difference',
  'For each month, work out the revenue (sum of <code>value</code>) and its change from the month before in percent: '
  '100 * (this month - last month) / last month, rounded to 2 decimals. The first month has no change (NULL). '
  'Show the month as <code>\'YYYY-MM\'</code>.', 'month, revenue_diff_pct',
  [T('sf_transactions', [('id', 'INT'), ('created_at', 'DATETIME'), ('value', 'INT'), ('purchase_id', 'INT')], sft)], """
WITH m AS (
  SELECT DATE_FORMAT(created_at, '%Y-%m') AS ym, SUM(value) AS revenue
  FROM sf_transactions
  GROUP BY ym
)
SELECT ym AS month,
       ROUND(100 * (revenue - LAG(revenue) OVER (ORDER BY ym)) / LAG(revenue) OVER (ORDER BY ym), 2) AS revenue_diff_pct
FROM m
ORDER BY ym;""", ordered='Sort by <code>month</code>.')

# ---------------------------------------------------------------- Amazon: exclusive products
cols3 = [('product_name', 'VARCHAR(80)'), ('mrp', 'DECIMAL(8,2)'), ('price', 'DECIMAL(8,2)'), ('brand_name', 'VARCHAR(40)'), ('rating', 'DECIMAL(3,1)')]
macys = [['Retro Chic Contour Bra', 65, 45.5, 'Wacoal', 5.0], ['Icon Modern T-Shirt Bra', 42, 42, 'Calvin Klein', 4.6],
         ['Seamless Hipster', 13, 13, 'b.tempt\'d', None], ['Lace Kiss Bralette', 18, 14.4, 'b.tempt\'d', 4.1],
         ['Bottoms Up Hipster Panty', 12, 12, 'Calvin Klein', None]]
topshop = [['Cotton Triangle Bra', 40, 40, 'Topshop', None], ['Lace Triangle Bra', 30, 30, 'Topshop', 5.0],
           ['Sporty Branded Thong', 10, 10, 'Topshop', None], ['Basic Beauty Underwire Bra', 50, 45, 'Wacoal', 4.0]]
amazon = [['Basic Beauty Underwire Bra', 50, 50, 'Wacoal', 4.2],        # same name and mrp at Topshop: not exclusive
          ['Bottoms Up Hipster Panty', 12, 11, 'Calvin-Klein', 4.5],     # same at Macy's: not exclusive
          ['Retro Chic Contour Bra', 60, 60, 'Wacoal', 4.4],             # same name, other mrp: exclusive
          ['Carousel 3 Pack Thong', 33, 19.99, 'Calvin-Klein', 4.0],
          ['Lace Kiss Bralette', 18, 11.65, 'b-temptd', 4.0],             # same at Macy's: not exclusive
          ['Sporty Branded Thong', 12, 9.5, 'Topshop', None],             # other mrp: exclusive
          ['Modern Cotton Bralette', 22, 22, 'Calvin-Klein', 4.7], ['Body Bliss Brief', 15, 12, 'Wacoal', 3.9]]
q(9608, 'Hard', ['Amazon'], 'Exclusive Amazon Products',
  'Find the products sold <b>only on Amazon</b>: products in <code>innerwear_amazon_com</code> that are not sold at Macy\'s or Topshop. '
  'A product counts as the same product only when both <code>product_name</code> and <code>mrp</code> match.',
  'product_name, brand_name, price, rating',
  [T('innerwear_amazon_com', cols3, amazon), T('innerwear_macys_com', cols3, macys), T('innerwear_topshop_com', cols3, topshop)], """
SELECT a.product_name, a.brand_name, a.price, a.rating
FROM innerwear_amazon_com a
WHERE NOT EXISTS (SELECT 1 FROM innerwear_macys_com m   WHERE m.product_name = a.product_name AND m.mrp = a.mrp)
  AND NOT EXISTS (SELECT 1 FROM innerwear_topshop_com t WHERE t.product_name = a.product_name AND t.mrp = a.mrp);""")

# ---------------------------------------------------------------- Amazon: first day retention
pl = []
def lg(pid, *days):
    for d in days: pl.append([pid, str(d)])
lg(101, D(2021, 12, 14), D(2021, 12, 15), D(2021, 12, 18))   # next day: retained
lg(102, D(2021, 12, 31), D(2022, 1, 1))                      # next day across the year end: retained
lg(103, D(2021, 12, 10), D(2021, 12, 12))                    # 2 days later: no
lg(104, D(2021, 12, 20), D(2021, 12, 20), D(2021, 12, 21))   # twice on day one, then next day: retained
lg(105, D(2021, 12, 5))                                      # once: no
lg(106, D(2021, 12, 7), D(2021, 12, 9), D(2021, 12, 10))     # next-day login is not after the FIRST day: no
lg(107, D(2021, 12, 1), D(2021, 12, 2))                      # retained
lg(108, D(2021, 12, 3), D(2021, 12, 3))                      # no
random.Random(2090).shuffle(pl)
q(2090, 'Hard', ['Amazon'], 'First Day Retention Rate',
  'A player is <b>retained</b> when they logged in again exactly <b>one day after their first login day</b>. Return the share of '
  'retained players among all players (a number between 0 and 1), rounded to 2 decimals.', 'retention_rate',
  [T('players_logins', [('player_id', 'INT'), ('login_date', 'DATE')], pl)], """
SELECT ROUND(COUNT(DISTINCT p.player_id) / (SELECT COUNT(DISTINCT player_id) FROM players_logins), 2) AS retention_rate
FROM players_logins p
JOIN (SELECT player_id, MIN(login_date) AS d0 FROM players_logins GROUP BY player_id) f
  ON f.player_id = p.player_id AND p.login_date = f.d0 + INTERVAL 1 DAY;""")

# ---------------------------------------------------------------- Spotify: days at number one
r = random.Random(10173)
tracks = [('HUMBLE.', 'Kendrick Lamar'), ('Shape of You', 'Ed Sheeran'), ('Bad and Boujee', 'Migos'), ('Despacito', 'Luis Fonsi'), ('Believer', 'Imagine Dragons')]
us, ww = [], []
for day in range(1, 15):
    d = str(D(2017, 4, day))
    order = tracks[:]; r.shuffle(order)
    if day in (2, 3, 5, 9): order.remove(tracks[0]); order.insert(0, tracks[0])      # HUMBLE. top in the US on these days
    if day in (4, 6): order.remove(tracks[2]); order.insert(0, tracks[2])
    for pos, (t, a) in enumerate(order[:3], 1): us.append([pos, t, a, r.randint(200000, 900000), d])
    for region in ['global', 'us', 'gb']:
        o = order[:] if region == 'us' else (order[:] if r.random() < 0.6 else r.sample(tracks, len(tracks)))
        if region == 'global' and day in (2, 5, 6, 11): o = order[:]
        for pos, (t, a) in enumerate(o[:3], 1): ww.append([pos, t, a, r.randint(200000, 5000000), d, region])
ww = [[i + 1] + x for i, x in enumerate(ww)]
q(10173, 'Hard', ['Spotify'], 'Days at Number One',
  'For each track, count the days on which it was <b>number 1 in the US</b> ranking (<code>spotify_daily_rankings_2017_us</code>) '
  '<b>and</b> number 1 in the worldwide ranking for <code>region = \'global\'</code> on the same date. Only tracks with at least one such day.',
  'trackname, n_days',
  [T('spotify_daily_rankings_2017_us', [('position', 'INT'), ('trackname', 'VARCHAR(40)'), ('artist', 'VARCHAR(40)'), ('streams', 'INT'), ('date', 'DATE')], us),
   T('spotify_worldwide_daily_song_ranking', [('id', 'INT'), ('position', 'INT'), ('trackname', 'VARCHAR(40)'), ('artist', 'VARCHAR(40)'), ('streams', 'INT'), ('date', 'DATE'), ('region', 'VARCHAR(10)')], ww)], """
SELECT us.trackname, COUNT(DISTINCT us.date) AS n_days
FROM spotify_daily_rankings_2017_us us
JOIN spotify_worldwide_daily_song_ranking w
  ON w.date = us.date AND w.trackname = us.trackname AND w.position = 1 AND w.region = 'global'
WHERE us.position = 1
GROUP BY us.trackname
ORDER BY us.trackname;""", ordered='Sort by <code>trackname</code>.')

# ---------------------------------------------------------------- Wine Magazine
r = random.Random(10041)
regions = [('Napa Valley', 'Napa'), ('Sonoma Coast', 'Sonoma'), ('Willamette Valley', None), ('Alexander Valley', 'Sonoma'),
           ('Columbia Valley (WA)', None), ('Paso Robles', 'Central Coast')]
varieties = ['Cabernet Sauvignon', 'Merlot', 'Pinot Noir', 'Chardonnay', 'Riesling', 'Syrah', 'Zinfandel']
wm, used_prices = [], {}
for i in range(34):
    reg1, reg2 = r.choice(regions)
    price = r.choice([None] + list(range(12, 140)))
    keys = [reg1] + ([reg2] if reg2 else [])
    if price is not None and any(price in used_prices.get(k, set()) for k in keys): price = None   # no price ties within a region
    for k in keys:
        if price is not None: used_prices.setdefault(k, set()).add(price)
    wm.append([i + 1, 'US', reg1, reg2, r.choice(varieties), price, r.randint(82, 98), r.choice(['Rosewood', 'Oak Hill', 'Stone Creek', 'Blue Ridge'])])
wm.append([35, 'US', None, None, 'Merlot', 15, 85, 'Nowhere Cellars'])   # no region: not counted
q(10041, 'Hard', ['Wine Magazine'], 'Most Expensive and Cheapest Wine',
  'A wine belongs to the region in <code>region_1</code> and, when it is filled in, also to the region in <code>region_2</code>. '
  'For every region, find the variety of its <b>most expensive</b> wine and of its <b>cheapest</b> wine. Wines without a price are '
  'ignored. (No two wines of a region have the same price.)', 'region, most_expensive_variety, cheapest_variety',
  [T('winemag_p1', [('id', 'INT'), ('country', 'VARCHAR(20)'), ('region_1', 'VARCHAR(40)'), ('region_2', 'VARCHAR(40)'),
     ('variety', 'VARCHAR(40)'), ('price', 'INT'), ('points', 'INT'), ('winery', 'VARCHAR(40)')], wm)], """
WITH r AS (
  SELECT region_1 AS region, variety, price FROM winemag_p1 WHERE region_1 IS NOT NULL AND price IS NOT NULL
  UNION ALL
  SELECT region_2, variety, price FROM winemag_p1 WHERE region_2 IS NOT NULL AND price IS NOT NULL
), k AS (
  SELECT region, variety,
         ROW_NUMBER() OVER (PARTITION BY region ORDER BY price DESC) AS hi,
         ROW_NUMBER() OVER (PARTITION BY region ORDER BY price)      AS lo
  FROM r
)
SELECT region,
       MAX(CASE WHEN hi = 1 THEN variety END) AS most_expensive_variety,
       MAX(CASE WHEN lo = 1 THEN variety END) AS cheapest_variety
FROM k
GROUP BY region;""")

# ---------------------------------------------------------------- Uber: naive forecast
r = random.Random(10313)
url = []
for m in range(1, 9):
    for _ in range(r.randint(4, 7)):
        dist = round(r.uniform(2, 40), 2); url.append([str(D(2020, m, r.randint(1, 28))), r.choice(['success', 'success', 'fail', 'cancel']),
                                                       dist, round(dist * r.uniform(0.8, 3.2), 2), round(r.uniform(0.1, 6), 2)])
url.sort()
url = [[i + 1] + x for i, x in enumerate(url)]
q(10313, 'Hard', ['Uber'], 'Naive Forecasting',
  'Work out "distance per dollar" for each month: total <code>distance_to_travel</code> divided by total <code>monetary_cost</code> '
  'of all requests that month (every status counts). A naive forecast predicts each month\'s value with the previous month\'s value. '
  'Return the forecast\'s root mean squared error over the months that have a forecast: the square root of the average of '
  '(actual - forecast)<sup>2</sup>, rounded to 2 decimals.', 'rmse',
  [T('uber_request_logs', [('request_id', 'INT'), ('request_date', 'DATE'), ('request_status', 'VARCHAR(10)'), ('distance_to_travel', 'DECIMAL(8,2)'),
     ('monetary_cost', 'DECIMAL(8,2)'), ('driver_to_client_distance', 'DECIMAL(8,2)')], url)], """
WITH m AS (
  SELECT DATE_FORMAT(request_date, '%Y-%m') AS ym, SUM(distance_to_travel) / SUM(monetary_cost) AS dpd
  FROM uber_request_logs
  GROUP BY ym
), f AS (
  SELECT dpd, LAG(dpd) OVER (ORDER BY ym) AS forecast FROM m
)
SELECT ROUND(SQRT(AVG(POW(dpd - forecast, 2))), 2) AS rmse
FROM f
WHERE forecast IS NOT NULL;""")

# ---------------------------------------------------------------- Amazon: revenue over time
r = random.Random(10314)
ap = []
for m in range(1, 9):
    for _ in range(r.randint(3, 6)):
        ap.append([r.randint(100, 130), str(D(2020, m, r.randint(1, 28))), r.randint(50, 600)])
    ap.append([r.randint(100, 130), str(D(2020, m, r.randint(1, 28))), -r.randint(20, 300)])   # a return: left out
ap.sort(key=lambda x: x[1])
q(10314, 'Hard', ['Amazon'], 'Revenue Over Time',
  'Work out the revenue of each month (sum of <code>purchase_amt</code>, leaving out returns, which have a negative amount). '
  'Then, for each month, the <b>3-month rolling average</b>: the average revenue of that month and the two months before it '
  '(fewer for the first two months). Round to 2 decimals and show the month as <code>\'YYYY-MM\'</code>.', 'month, avg_revenue',
  [T('amazon_purchases', [('user_id', 'INT'), ('created_at', 'DATE'), ('purchase_amt', 'INT')], ap)], """
WITH m AS (
  SELECT DATE_FORMAT(created_at, '%Y-%m') AS ym, SUM(purchase_amt) AS revenue
  FROM amazon_purchases
  WHERE purchase_amt >= 0
  GROUP BY ym
)
SELECT ym AS month,
       ROUND(AVG(revenue) OVER (ORDER BY ym ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS avg_revenue
FROM m
ORDER BY ym;""", ordered='Sort by <code>month</code>.')

# ---------------------------------------------------------------- write
def lit(v):
    if v is None: return 'NULL'
    if isinstance(v, (int, float)): return repr(v)
    return "'" + str(v).replace(chr(92), chr(92) * 2).replace("'", "''") + "'"

out = ['-- Company interview questions (StrataScratch problems, our own rows). Generated by SQL/build/make_interview.py: do not edit.',
       'SET NAMES utf8mb4;']
for p in Q:
    db = f"iq_{p['n']}"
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
