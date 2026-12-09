// Every question the app serves: the general set plus the My Learning topic sets.
module.exports = [
  ...require('./questions'),
  ...require('./questions-more'),
  ...require('./topic-questions'),
  ...require('./shop-questions'),
  ...require('./sandbox-questions'),   // DDL / DML: change tables in a fresh copy of shop
  ...require('./company-questions'),   // Company interview questions (Medium + Hard) on the big data
];
