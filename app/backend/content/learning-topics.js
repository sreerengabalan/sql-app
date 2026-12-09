// Topics on the My Learning page, in learning order.
//  stage    - the group heading in the topic list
//  numbered - shown as a numbered step of the learning path
//  db       - the database the topic's examples use ("Try in Playground" picks it)
//  doc      - a Markdown file in ../learning
//  track    - links the topic to its practice questions (shop-questions.js / topic-questions.js)
//  levels   - numbered sections (## N.) for Beginner / Medium / Hard; levelIntro is shown where each level starts
// Every topic is built on the small shop database (or the sandbox copy of it); the big retail / hr / finance
// data is for Full practice and Data models only.
const { LEARNING_DB: LEARN } = require('../config');
const PATH = 'Learning path · small shop database';

module.exports = [
  { slug: 'intro', stage: PATH, numbered: true, title: 'What is SQL?', doc: '10_What_is_SQL.md', track: null, levels: null, db: LEARN,
    blurb: 'Data, databases, DBMS and servers, table types, and the three families of SQL commands.' },
  { slug: 'setup', stage: PATH, numbered: true, title: 'How it works and first query', doc: '11_Setup.md', track: null, levels: null, db: LEARN,
    blurb: 'A tour of the platform and its data, and your first three queries.' },
  { slug: 'shop-data', stage: PATH, numbered: true, title: 'Meet the data: Bean Street Coffee', doc: '12_Shop_data.md', track: null, levels: null, db: LEARN,
    blurb: 'The small database every topic uses: 7 tables, about 200 rows. Read this once.' },
  { slug: 'select', stage: PATH, numbered: true, title: 'SELECT basics', doc: '13_SELECT_basics.md', track: 'select', db: LEARN,
    levels: { basic: [1, 6], intermediate: [7, 10], advanced: [11, 13] },
    levelIntro: { basic: 'SELECT and FROM, picking columns, filtering rows with WHERE and sorting with ORDER BY.',
      intermediate: 'Grouping with GROUP BY, filtering groups with HAVING, removing duplicates with DISTINCT and limiting rows with LIMIT.',
      advanced: 'The order SQL runs a query in, joining two tables, and putting every clause together.' },
    blurb: 'SELECT, FROM, WHERE, ORDER BY, GROUP BY, HAVING, DISTINCT, LIMIT, and the order SQL runs them in.' },
  { slug: 'ddl', stage: PATH, numbered: true, title: 'Building tables (DDL)', doc: '17_DDL.md', track: 'ddl', db: 'sandbox',
    levels: { basic: [1, 5], intermediate: [6, 9], advanced: [10, 13] },
    levelIntro: { basic: 'What DDL is, your first CREATE TABLE, data types and rules, and how to look at a table\'s design.',
      intermediate: 'Changing a table: adding, removing, changing and renaming columns, and dropping a table.',
      advanced: 'Rules that guard your data (DEFAULT, UNIQUE, CHECK, AUTO_INCREMENT), linking tables with foreign keys, and copying tables.' },
    blurb: 'CREATE, ALTER and DROP: make tables, change their columns, add rules and links. Practised in your own sandbox.' },
  { slug: 'dml', stage: PATH, numbered: true, title: 'Changing data (DML)', doc: '18_DML.md', track: 'dml', db: 'sandbox',
    levels: { basic: [1, 5], intermediate: [6, 9], advanced: [10, 14] },
    levelIntro: { basic: 'Adding rows with INSERT: one row, several rows, and the rules of the column list.',
      intermediate: 'Copying rows with INSERT ... SELECT, changing rows with UPDATE, removing them with DELETE, and the "look before you change" habit.',
      advanced: 'TRUNCATE vs DELETE vs DROP, undoing with transactions, changes that use another table, and duplicate keys.' },
    blurb: 'INSERT, UPDATE, DELETE and TRUNCATE: add, change and remove rows safely. Practised in your own sandbox.' },
  { slug: 'case', stage: PATH, numbered: true, title: 'CASE WHEN', doc: '14_CASE_WHEN.md', track: 'case', db: LEARN,
    levels: { basic: [1, 5], intermediate: [6, 9], advanced: [10, 12] },
    levelIntro: { basic: 'What CASE does, your first CASE, the syntax, and labelling, grouping and sorting rows.',
      intermediate: 'The quick form, mapping values, handling NULLs and counting with conditions.',
      advanced: 'Pivots, a different rule per row, MySQL shortcuts and the pitfalls.' },
    blurb: 'If/then logic inside a query: labels, groups, NULL handling, conditional counts and pivots.' },
  { slug: 'subquery', stage: PATH, numbered: true, title: 'Subqueries', doc: '15_Subqueries.md', track: 'subquery', db: LEARN,
    levels: { basic: [1, 5], intermediate: [6, 9], advanced: [10, 12] },
    levelIntro: { basic: 'A query inside a query: one value with =, a list with IN, and a query used as a table in FROM.',
      intermediate: 'Subqueries in SELECT, EXISTS and NOT EXISTS, and the NOT IN trap with NULLs.',
      advanced: 'Correlated subqueries, ANY and ALL, and choosing between a subquery, a join and a CTE.' },
    blurb: 'A query inside a query: =, IN, FROM, SELECT, EXISTS, NOT IN and correlated subqueries.' },
  { slug: 'cte', stage: PATH, numbered: true, title: 'CTEs (WITH)', doc: '16_CTE.md', track: 'cte', db: LEARN,
    levels: { basic: [1, 5], intermediate: [6, 8], advanced: [9, 12] },
    levelIntro: { basic: 'What a CTE is in plain words, your first CTE, and using a step more than once.',
      intermediate: 'Several CTEs, building in stages, and comparing a result with itself.',
      advanced: 'Recursive CTEs: counting, filling in missing months, and walking the reporting tree.' },
    blurb: 'Named steps with WITH: one, several and chained CTEs, and recursive CTEs for series and hierarchies.' },
];
