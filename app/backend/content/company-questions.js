// Company interview questions: 25 Medium + 25 Hard LeetCode database problems, track 'company'.
//
// Where they come from
//   - Problems, tables, example rows and the published example output: LeetCode, via the public
//     doocs/leetcode mirror (github.com/doocs/leetcode). Stored in content/company/problems.json.
//   - Company tags: the public company-wise lists in github.com/liquidslr/leetcode-company-wise-problems
//     (reported by users, not official).
//   - Each question runs on its own small database lc_<number>, built by SQL/03_company_questions.sql
//     (SQL/build/make_company.py) with exactly the example tables and rows. Every solution was checked to
//     return the published example output.
// The prompt text below is our own wording of each problem (same rules, columns and order); the original
// is linked from every question.
const PROBLEMS = require('./company/problems.json');
// StrataScratch problems with our own rows: SQL/build/make_interview.py writes interview.json and SQL/04_interview_questions.sql
const INTERVIEW = require('./company/interview.json');
// DataLemur problems with our own rows: SQL/build/make_datalemur.py writes datalemur.json and SQL/05_datalemur_questions.sql
const DATALEMUR = require('./company/datalemur.json');
const SAMPLE_ROWS = 10;   // rows shown per table for these (the query runs on all of them)

// what to return, in our words. `ordered` = the problem asks for a specific row order.
const PROMPTS = {
  // ---------------- Medium ----------------
  176: { p: `Return the <b>second highest distinct</b> salary in <code>Employee</code>. If there is no second highest salary, return NULL (still one row).`, cols: 'SecondHighestSalary' },
  550: { p: `Find the share of players who logged in again on the <b>day right after their first login</b>, out of all players. Round to 2 decimals.`, cols: 'fraction' },
  570: { p: `List the names of managers who have <b>at least five direct reports</b> (employees whose <code>managerId</code> is that manager's <code>id</code>).`, cols: 'name' },
  626: { p: `Swap the seats of every two neighbouring students: 1 with 2, 3 with 4, and so on. If the number of students is odd, the last one keeps their seat. Return every seat <code>id</code> with the student now sitting there.`, cols: 'id, student', ordered: 'Sort by <code>id</code>.' },
  1164: { p: `Every product starts at price 10. Each row of <code>Products</code> says that on <code>change_date</code> the product's price became <code>new_price</code>. Find the price of every product on <b>2019-08-16</b>.`, cols: 'product_id, price' },
  1174: { p: `An order is <b>immediate</b> when <code>customer_pref_delivery_date</code> equals <code>order_date</code>; otherwise it is scheduled. A customer's <b>first order</b> is the one with their earliest <code>order_date</code> (each customer has exactly one). What percentage of first orders are immediate? Round to 2 decimals.`, cols: 'immediate_percentage' },
  1204: { p: `People board a bus in the order of <code>turn</code>, one at a time. The bus holds at most <b>1000 kg</b> in total. Return the name of the <b>last person who can board</b> without the total weight going over the limit. (The first person always fits.)`, cols: 'person_name' },
  178: { p: `Rank the scores from highest to lowest. Equal scores share a rank, and the next rank after a tie is the next whole number (no gaps: 1, 2, 2, 3).`, cols: 'score, rank', ordered: 'Sort by <code>score</code> highest first.' },
  180: { p: `<code>Logs</code> is ordered by <code>id</code>. Find every number that appears <b>at least three times in a row</b> (three consecutive ids).`, cols: 'ConsecutiveNums' },
  184: { p: `For each department, list the employee(s) with the <b>highest salary</b> in it. If several share the top salary, list them all.`, cols: 'Department, Employee, Salary' },
  585: { p: `Add up <code>tiv_2016</code> for the policyholders who (1) share their <code>tiv_2015</code> value with at least one other policyholder, and (2) are in a unique location: no other policyholder has the same (<code>lat</code>, <code>lon</code>) pair. Round to 2 decimals.`, cols: 'tiv_2016' },
  1070: { p: `For each product, find the <b>first year</b> it appears in <code>Sales</code>, and return <b>all</b> of its sales from that year.`, cols: 'product_id, first_year, quantity, price' },
  1193: { p: `For each month (<code>'YYYY-MM'</code>) and country, count the transactions and total their amount, and do the same for the <b>approved</b> ones only (<code>state = 'approved'</code>).`, cols: 'month, country, trans_count, approved_count, trans_total_amount, approved_total_amount' },
  1321: { p: `The restaurant has customers every day. For each day that has <b>six full days before it</b> in the data, show the total paid over a 7-day window (that day and the 6 days before) and the average per day over that window, rounded to 2 decimals.`, cols: 'visited_on, amount, average_amount', ordered: 'Sort by <code>visited_on</code>.' },
  1341: { p: `Return two rows in one column: first, the name of the user who rated the <b>most movies</b> (ties: alphabetically smaller name); second, the title of the movie with the <b>highest average rating in February 2020</b> (ties: alphabetically smaller title).`, cols: 'results' },
  1934: { p: `A user's <b>confirmation rate</b> is the number of <code>'confirmed'</code> actions divided by all confirmation requests they made; a user with no requests has rate 0. Return every signed-up user's rate, rounded to 2 decimals.`, cols: 'user_id, confirmation_rate' },
  608: { p: `Label every node of the tree: <code>'Root'</code> if it has no parent, <code>'Leaf'</code> if it has a parent but no children, otherwise <code>'Inner'</code>.`, cols: 'id, type' },
  1045: { p: `Return the ids of customers who bought <b>every product</b> listed in <code>Product</code>.`, cols: 'customer_id' },
  1907: { p: `Count bank accounts per salary category based on <code>income</code>: <code>'Low Salary'</code> below 20000, <code>'Average Salary'</code> from 20000 to 50000 inclusive, <code>'High Salary'</code> above 50000. All three categories must appear, with 0 when a category has no accounts.`, cols: 'category, accounts_count' },
  1158: { p: `For every user, show their join date and how many orders they placed <b>as a buyer in 2019</b> (0 if none).`, cols: 'buyer_id, join_date, orders_in_2019' },
  1270: { p: `The head of the company has <code>employee_id = 1</code> (and is their own manager). Return every employee who reports to the head <b>directly or indirectly</b>, through at most three levels of managers. Do not include the head.`, cols: 'employee_id' },
  1949: { p: `Two friends have a <b>strong friendship</b> when they have at least <b>three friends in common</b>. Return each strong friendship once (smaller id first, as in <code>Friendship</code>) with the number of common friends.`, cols: 'user1_id, user2_id, common_friend' },
  2228: { p: `Return the ids of users who made <b>any two purchases at most 7 days apart</b>.`, cols: 'user_id', ordered: 'Sort by <code>user_id</code>.' },
  1107: { p: `Today is <b>2019-06-30</b>. For every date within the last 90 days (on or after 2019-04-01), count the users whose <b>first ever login</b> (<code>activity = 'login'</code>) was on that date. Only dates with at least one such user.`, cols: 'login_date, user_count' },
  1212: { p: `Work out each team's points after all matches: a win gives 3 points, a draw 1, a loss 0. Include every team, even with no matches.`, cols: 'team_id, team_name, num_points', ordered: 'Sort by <code>num_points</code> highest first, then <code>team_id</code>.' },
  // ---------------- Hard ----------------
  185: { p: `A <b>high earner</b> earns one of the <b>top three distinct salaries</b> of their department. List all high earners of every department.`, cols: 'Department, Employee, Salary' },
  601: { p: `Return the rows that belong to a run of <b>three or more consecutive ids</b> where every row has <code>people</code> of at least 100.`, cols: 'id, visit_date, people', ordered: 'Sort by <code>visit_date</code>.' },
  262: { p: `For each day from <b>2013-10-01 to 2013-10-03</b> that has at least one trip, compute the <b>cancellation rate</b>: requests cancelled by the client or the driver, divided by all requests, counting only trips where <b>neither the client nor the driver is banned</b>. Round to 2 decimals.`, cols: 'Day, Cancellation Rate' },
  569: { p: `For each company, return the row(s) holding the <b>median salary</b>. Sort the company's salaries (ties broken by <code>id</code>): with an odd count return the middle row, with an even count the two middle rows.`, cols: 'id, company, salary' },
  1225: { p: `One task runs every day; <code>Failed</code> and <code>Succeeded</code> list the days it failed or succeeded. Within <b>2019</b>, report each stretch of consecutive days with the same outcome as <code>'failed'</code> or <code>'succeeded'</code>, with its first and last day.`, cols: 'period_state, start_date, end_date', ordered: 'Sort by <code>start_date</code>.' },
  571: { p: `<code>Numbers</code> stores each number with how often it occurs. Find the <b>median</b> of the full list (every number repeated <code>frequency</code> times), rounded to 1 decimal.`, cols: 'median' },
  579: { p: `For each employee and each month they worked, add up their salary for that month and the two months before it (a month they didn't work counts as 0). <b>Leave out each employee's most recent month</b>, and months they didn't work.`, cols: 'id, month, Salary', ordered: 'Sort by <code>id</code>, then <code>month</code> latest first.' },
  1127: { p: `For each date, report three rows - users who spent on <b>mobile only</b>, <b>desktop only</b>, and <b>both</b> that day - with the number of those users and the total they spent. Every date must show all three platforms (<code>'desktop'</code>, <code>'mobile'</code>, <code>'both'</code>), with 0 where nobody fits.`, cols: 'spend_date, platform, total_amount, total_users' },
  1159: { p: `For every user, say whether the brand of the <b>second item they sold</b> (by date) is their favourite brand: <code>'yes'</code> or <code>'no'</code>. A user who sold fewer than two items gets <code>'no'</code>.`, cols: 'seller_id, 2nd_item_fav_brand' },
  1194: { p: `A player's total is the sum of their scores across all matches. In each group, the <b>winner</b> is the player with the highest total; ties go to the lower <code>player_id</code>.`, cols: 'group_id, player_id' },
  1369: { p: `For each user, return their <b>second most recent</b> activity (by start date). If a user has only one activity, return that one.`, cols: 'username, activity, startDate, endDate' },
  1479: { p: `Make a sales report: for each item category, how many units were ordered on each <b>day of the week</b>, Monday to Sunday (0 where nothing was ordered).`, cols: 'Category, Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday', ordered: 'Sort by <code>Category</code>.' },
  1635: { p: `For each month of <b>2020</b> (1 to 12), report how many drivers had joined by the end of that month (<code>active_drivers</code>) and how many rides requested that month were accepted (<code>accepted_rides</code>).`, cols: 'month, active_drivers, accepted_rides', ordered: 'Sort by <code>month</code>.' },
  1645: { p: `For each month of <b>2020</b>, compute the percentage of <b>working</b> drivers: 100 * (drivers who accepted at least one ride requested that month) / (drivers who had joined by the end of that month). If no drivers had joined yet, the percentage is 0. Round to 2 decimals.`, cols: 'month, working_percentage', ordered: 'Sort by <code>month</code>.' },
  1651: { p: `For every 3-month window of <b>2020</b>, from January-March to October-December, compute the average ride distance and duration: the total of the accepted rides requested in those three months divided by 3. Round both to 2 decimals. <code>month</code> is the window's first month.`, cols: 'month, average_ride_distance, average_ride_duration', ordered: 'Sort by <code>month</code>.' },
  1767: { p: `Each task has subtasks numbered from 1 to <code>subtasks_count</code>. Return every subtask that does <b>not</b> appear in <code>Executed</code>.`, cols: 'task_id, subtask_id' },
  1892: { p: `Recommend a page to a user when at least one of their friends likes it and the user does not. Return every recommendation with the number of the user's friends who like that page. Friendship goes both ways.`, cols: 'user_id, page_id, friends_likes' },
  1917: { p: `Recommend user x to user y when they are <b>not friends</b> and listened to <b>at least three of the same songs on the same day</b>. Recommendations go both ways (x to y and y to x) and must not repeat.`, cols: 'user_id, recommended_id' },
  1919: { p: `Two users are <b>similar friends</b> when they <b>are friends</b> and listened to <b>at least three of the same songs on the same day</b>. Return each pair as it appears in <code>Friendship</code> (<code>user1_id &lt; user2_id</code>).`, cols: 'user1_id, user2_id' },
  1972: { p: `Return the users whose <b>first and last call on some day</b> were with the <b>same person</b>. A call counts for both people, whether they made it or received it.`, cols: 'user_id' },
  2173: { p: `A winning streak is a run of consecutive <code>'Win'</code> results (by <code>match_day</code>) not broken by a draw or a loss. Return each player's <b>longest winning streak</b> (0 if they never won).`, cols: 'player_id, longest_streak' },
  2199: { p: `A post has a topic when it contains one of that topic's keywords as a whole word (case does not matter). Return each post with its topic ids as a comma-separated list in ascending order without repeats, or <code>'Ambiguous!'</code> when it matches no topic.`, cols: 'post_id, topic' },
  2474: { p: `A customer's yearly total is the sum of their order prices that year; a year without orders counts as 0. Return customers whose yearly total goes up <b>strictly every year</b> from the year of their first order to the year of their last.`, cols: 'customer_id' },
  3214: { p: `For each product and year, show the total spend, the previous year's total (NULL for the first year), and the year-on-year growth in percent, 100 * (current - previous) / previous, rounded to 2 decimals.`, cols: 'year, product_id, curr_year_spend, prev_year_spend, yoy_rate', ordered: 'Sort by <code>product_id</code>, then <code>year</code>.' },
  3482: { p: `For every employee, report their <b>level</b> (the CEO, with no manager, is level 1; their direct reports are level 2, and so on), their <b>team size</b> (everyone below them, directly or indirectly; 0 if nobody), and their <b>budget</b> (their own salary plus the salaries of everyone below them).`, cols: 'employee_id, employee_name, level, team_size, budget', ordered: 'Sort by <code>level</code>, then <code>budget</code> highest first, then <code>employee_name</code>.' },
};

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// the input tables, LeetCode style: name, column types, every example row
function tablesHtml(q) {
  return q.schemas.map(s => {
    const data = q.input[s.name];
    const idx = s.columns.map(c => data.columns.indexOf(c.name));
    const cell = v => v.toLowerCase() === 'null' ? '<span class="null">NULL</span>' : esc(v);
    return `<div class="lc-table"><div class="lc-tname">${esc(s.name)} <span class="muted">(${data.rows.length} row${data.rows.length === 1 ? '' : 's'})</span></div>
<table class="grid"><thead><tr>${s.columns.map(c => `<th>${esc(c.name)}<div class="lc-type">${esc(c.type.toLowerCase())}</div></th>`).join('')}</tr></thead>
<tbody>${data.rows.map(r => `<tr>${idx.map(i => `<td>${cell(r[i])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }).join('');
}

// the StrataScratch-based questions: tables built from our rows, the first SAMPLE_ROWS shown
function interviewTablesHtml(q) {
  return q.tables.map(t => {
    const cell = v => v === null ? '<span class="null">NULL</span>' : esc(v);
    const more = t.rows.length - SAMPLE_ROWS;
    return `<div class="lc-table"><div class="lc-tname">${esc(t.name)} <span class="muted">(${t.rows.length} row${t.rows.length === 1 ? '' : 's'}${more > 0 ? `, first ${SAMPLE_ROWS} shown` : ''})</span></div>
<table class="grid"><thead><tr>${t.columns.map(c => `<th>${esc(c.name)}<div class="lc-type">${esc(c.type.toLowerCase())}</div></th>`).join('')}</tr></thead>
<tbody>${t.rows.slice(0, SAMPLE_ROWS).map(r => `<tr>${r.map(v => `<td>${cell(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>
${more > 0 ? `<div class="muted lc-more">... and ${more} more row${more === 1 ? '' : 's'}. Your query runs on all of them; run <code>SELECT * FROM ${esc(t.name)}</code> to see them.</div>` : ''}</div>`;
  }).join('');
}
const ownDataQuestions = (list, idPrefix, dbPrefix) => list.map(q => ({
  id: idPrefix + q.n, difficulty: q.difficulty, track: 'company',
  company: q.companies[0], companies: q.companies, topic: 'Interview question',
  db: dbPrefix + q.n, ordered: !!q.ordered, title: q.title, source: q.url,
  tables: q.tables.map(t => t.name),
  prompt: `<p>${q.prompt}</p>
<p>Columns: ${q.cols.split(', ').map(c => `<code>${esc(c)}</code>`).join(', ')}. ${q.ordered || 'Any row order.'}</p>
<p class="muted lc-asked">Reported at: ${q.companies.map(esc).join(', ')} · <a href="${esc(q.url)}" target="_blank" rel="noopener">original problem</a> (our own data)</p>
<h3 class="lc-h">Tables</h3>${interviewTablesHtml(q)}`,
  solution: cleanSolution(q.solution),
}));
// the original sites' boilerplate comment is not part of the answer
function cleanSolution(sql) {
  return String(sql).replace(/\/\*\s*Write your MySQL query statement below\s*\*\/\s*/i, '')
    .replace(/^\s*(#|--)\s*Write your MySQL query statement below[^\n]*\n/im, '');
}
const interviewQuestions = [...ownDataQuestions(INTERVIEW, 'IQ-', 'iq_'), ...ownDataQuestions(DATALEMUR, 'DL-', 'dl_')];

const leetQuestions = PROBLEMS.map(q => {
  const P = PROMPTS[q.n];
  if (!P) throw new Error(`company question ${q.n} has no prompt`);
  return {
    id: 'LC-' + q.n, difficulty: q.difficulty, track: 'company',
    company: q.companies[0], companies: q.companies, topic: 'Interview question',
    db: 'lc_' + q.n, ordered: !!P.ordered, title: q.title, source: q.url,
    tables: q.schemas.map(s => s.name),
    prompt: `<p>${P.p}</p>
<p>Columns: ${P.cols.split(', ').map(c => `<code>${esc(c)}</code>`).join(', ')}. ${P.ordered || 'Any row order.'}</p>
<p class="muted lc-asked">Reported at: ${q.companies.map(esc).join(', ')} · <a href="${esc(q.url)}" target="_blank" rel="noopener">original problem</a></p>
<h3 class="lc-h">Tables</h3>${tablesHtml(q)}`,
    solution: cleanSolution(q.solution),
  };
});

// medium first, then hard
module.exports = ['Medium', 'Hard'].flatMap(d => [...interviewQuestions, ...leetQuestions].filter(q => q.difficulty === d));
