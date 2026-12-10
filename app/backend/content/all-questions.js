// Every question the app serves: the general set plus the My Learning topic sets.
// question-briefs.js adds to each question the request in business words (`ask`) and the filters to
// apply in plain words (`filters`); a question that writes its own keeps them.
const BRIEFS = require('./question-briefs');
const withBrief = q => (BRIEFS[q.id] ? { ...q, ask: q.ask || BRIEFS[q.id].ask, filters: q.filters || BRIEFS[q.id].filters } : q);
module.exports = [
  ...require('./questions'),
  ...require('./questions-more'),
  ...require('./topic-questions'),
  ...require('./shop-questions'),
  ...require('./sandbox-questions'),   // DDL / DML: change tables in a fresh copy of shop
  ...require('./company-questions'),   // Company interview questions (Medium + Hard) on the big data
].map(withBrief);
