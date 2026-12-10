/* =====================================================================
   SQL PRACTICE LAB - THE APP'S OWN DATABASE (sqllab_app)
   ---------------------------------------------------------------------
   Accounts, sign-in codes, sessions, progress, drafts, submissions,
   the activity log and the question catalog: 11 tables, 4 views.

   Design only, no rows. The app creates and upgrades this database by
   itself on start (app/backend/auth/accounts.js, question-catalog.js),
   so you never have to run this file; it is here so the SQL folder holds
   every database the platform uses. Safe to run: it only creates what
   is missing and never deletes data.

   Generated from the live database by SQL/build/dump_app_schema.js.
   Do not edit by hand: change the app code, start the app, run the tool.
   ===================================================================== */

CREATE DATABASE IF NOT EXISTS `sqllab_app` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE `sqllab_app`;
SET @old_fk_checks = @@foreign_key_checks;
SET foreign_key_checks = 0;   -- the tables link to each other; this lets them be created in any order

CREATE TABLE IF NOT EXISTS `activity_log` (
  `log_id` bigint NOT NULL AUTO_INCREMENT,
  `happened_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `user_id` int DEFAULT NULL,
  `session_key` char(16) DEFAULT NULL,
  `action` varchar(30) NOT NULL,
  `question_id` varchar(20) DEFAULT NULL,
  `topic_slug` varchar(40) DEFAULT NULL,
  `db_name` varchar(64) DEFAULT NULL,
  `sql_text` mediumtext,
  `outcome` varchar(20) DEFAULT NULL,
  `row_count` int DEFAULT NULL,
  `elapsed_ms` int DEFAULT NULL,
  `detail` varchar(300) DEFAULT NULL,
  `ip` varchar(45) DEFAULT NULL,
  `user_agent` varchar(200) DEFAULT NULL,
  PRIMARY KEY (`log_id`),
  KEY `ix_log_user_time` (`user_id`,`happened_at`),
  KEY `ix_log_action_time` (`action`,`happened_at`),
  KEY `ix_log_question` (`question_id`),
  CONSTRAINT `activity_log_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `drafts` (
  `user_id` int NOT NULL,
  `question_id` varchar(20) NOT NULL,
  `sql_text` mediumtext NOT NULL,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`,`question_id`),
  CONSTRAINT `drafts_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `email_codes` (
  `code_id` bigint NOT NULL AUTO_INCREMENT,
  `email` varchar(254) NOT NULL,
  `purpose` varchar(10) NOT NULL,
  `user_id` int DEFAULT NULL,
  `code_hash` char(64) NOT NULL,
  `tries` tinyint NOT NULL DEFAULT '0',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `expires_at` datetime NOT NULL,
  `used_at` datetime DEFAULT NULL,
  PRIMARY KEY (`code_id`),
  KEY `ix_codes_email` (`email`,`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `question_progress` (
  `user_id` int NOT NULL,
  `question_id` varchar(20) NOT NULL,
  `first_opened_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_opened_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `opens` int NOT NULL DEFAULT '0',
  `runs` int NOT NULL DEFAULT '0',
  `last_run_at` datetime DEFAULT NULL,
  `solution_viewed_at` datetime DEFAULT NULL,
  PRIMARY KEY (`user_id`,`question_id`),
  KEY `ix_qp_recent` (`user_id`,`last_opened_at`),
  CONSTRAINT `question_progress_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `questions` (
  `question_id` varchar(20) NOT NULL,
  `track` varchar(40) NOT NULL,
  `difficulty` varchar(10) NOT NULL,
  `topic` varchar(60) NOT NULL,
  `company` varchar(40) DEFAULT NULL,
  `title` varchar(200) NOT NULL,
  `db_name` varchar(40) DEFAULT NULL,
  `mode` varchar(10) NOT NULL DEFAULT 'read',
  `is_ordered` tinyint(1) NOT NULL DEFAULT '0',
  `sort_order` int NOT NULL,
  `prompt_html` mediumtext NOT NULL,
  `solution_sql` mediumtext NOT NULL,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`question_id`),
  KEY `ix_questions_track` (`track`,`difficulty`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `sessions` (
  `token_hash` char(64) NOT NULL,
  `user_id` int NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `expires_at` datetime NOT NULL,
  `user_agent` varchar(200) DEFAULT NULL,
  PRIMARY KEY (`token_hash`),
  KEY `ix_sessions_user` (`user_id`),
  CONSTRAINT `sessions_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `solved` (
  `user_id` int NOT NULL,
  `question_id` varchar(20) NOT NULL,
  `solved_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`,`question_id`),
  CONSTRAINT `solved_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `submissions` (
  `submission_id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `question_id` varchar(20) NOT NULL,
  `sql_text` mediumtext NOT NULL,
  `passed` tinyint(1) NOT NULL,
  `row_count` int DEFAULT NULL,
  `elapsed_ms` int DEFAULT NULL,
  `message` varchar(300) DEFAULT NULL,
  `submitted_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`submission_id`),
  KEY `ix_submissions_user` (`user_id`,`submitted_at`),
  CONSTRAINT `submissions_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `topic_progress` (
  `user_id` int NOT NULL,
  `slug` varchar(40) NOT NULL,
  `opened_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `read_at` datetime DEFAULT NULL,
  `last_section` varchar(20) DEFAULT NULL,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`,`slug`),
  CONSTRAINT `topic_progress_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `user_state` (
  `user_id` int NOT NULL,
  `last_hash` varchar(120) DEFAULT NULL,
  `last_question_id` varchar(20) DEFAULT NULL,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `user_state_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `users` (
  `user_id` int NOT NULL AUTO_INCREMENT,
  `username` varchar(30) NOT NULL,
  `display_name` varchar(60) NOT NULL,
  `password_hash` varchar(200) DEFAULT NULL,
  `email` varchar(254) DEFAULT NULL,
  `email_verified_at` datetime DEFAULT NULL,
  `google_sub` varchar(64) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_login_at` datetime DEFAULT NULL,
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `uq_users_username` (`username`),
  UNIQUE KEY `uq_users_email` (`email`),
  UNIQUE KEY `uq_users_google` (`google_sub`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE OR REPLACE VIEW `v_activity` AS select `l`.`log_id` AS `log_id`,`l`.`happened_at` AS `happened_at`,`l`.`user_id` AS `user_id`,`u`.`email` AS `email`,`u`.`display_name` AS `display_name`,`l`.`session_key` AS `session_key`,`l`.`action` AS `action`,`l`.`question_id` AS `question_id`,`q`.`title` AS `question_title`,`q`.`track` AS `track`,`l`.`topic_slug` AS `topic_slug`,`l`.`db_name` AS `db_name`,`l`.`outcome` AS `outcome`,`l`.`row_count` AS `row_count`,`l`.`elapsed_ms` AS `elapsed_ms`,`l`.`detail` AS `detail`,`l`.`sql_text` AS `sql_text`,`l`.`ip` AS `ip`,`l`.`user_agent` AS `user_agent` from ((`activity_log` `l` left join `users` `u` on((`u`.`user_id` = `l`.`user_id`))) left join `questions` `q` on((`q`.`question_id` = `l`.`question_id`)));

CREATE OR REPLACE VIEW `v_question_journey` AS select `l`.`user_id` AS `user_id`,`u`.`email` AS `email`,`l`.`question_id` AS `question_id`,`q`.`title` AS `title`,min((case when (`l`.`action` = 'question_open') then `l`.`happened_at` end)) AS `first_opened_at`,min((case when ((`l`.`action` = 'submit') and (`l`.`outcome` = 'passed')) then `l`.`happened_at` end)) AS `first_passed_at`,sum((`l`.`action` = 'run')) AS `runs`,sum((`l`.`action` = 'submit')) AS `submits`,sum(((`l`.`action` = 'submit') and (`l`.`outcome` = 'failed'))) AS `failed_submits`,max((`l`.`action` = 'solution_view')) AS `looked_at_solution` from ((`activity_log` `l` join `users` `u` on((`u`.`user_id` = `l`.`user_id`))) left join `questions` `q` on((`q`.`question_id` = `l`.`question_id`))) where (`l`.`question_id` is not null) group by `l`.`user_id`,`u`.`email`,`l`.`question_id`,`q`.`title`;

CREATE OR REPLACE VIEW `v_question_status` AS select `u`.`user_id` AS `user_id`,`u`.`username` AS `username`,`q`.`question_id` AS `question_id`,`q`.`track` AS `track`,`q`.`difficulty` AS `difficulty`,`q`.`company` AS `company`,`q`.`title` AS `title`,(case when (`s`.`solved_at` is not null) then 'Solved' when ((coalesce(`qp`.`runs`,0) > 0) or (`sub`.`submits` > 0) or (`d`.`question_id` is not null)) then 'Attempted' when (`qp`.`question_id` is not null) then 'Opened' else 'Not started' end) AS `status`,`qp`.`first_opened_at` AS `first_opened_at`,`qp`.`last_opened_at` AS `last_opened_at`,coalesce(`qp`.`opens`,0) AS `opens`,coalesce(`qp`.`runs`,0) AS `runs`,coalesce(`sub`.`submits`,0) AS `submits`,`sub`.`last_submit_at` AS `last_submit_at`,`s`.`solved_at` AS `solved_at`,`qp`.`solution_viewed_at` AS `solution_viewed_at`,`d`.`updated_at` AS `draft_saved_at` from (((((`users` `u` join `questions` `q`) left join `solved` `s` on(((`s`.`user_id` = `u`.`user_id`) and (`s`.`question_id` = `q`.`question_id`)))) left join `question_progress` `qp` on(((`qp`.`user_id` = `u`.`user_id`) and (`qp`.`question_id` = `q`.`question_id`)))) left join `drafts` `d` on(((`d`.`user_id` = `u`.`user_id`) and (`d`.`question_id` = `q`.`question_id`)))) left join (select `submissions`.`user_id` AS `user_id`,`submissions`.`question_id` AS `question_id`,count(0) AS `submits`,max(`submissions`.`submitted_at`) AS `last_submit_at` from `submissions` group by `submissions`.`user_id`,`submissions`.`question_id`) `sub` on(((`sub`.`user_id` = `u`.`user_id`) and (`sub`.`question_id` = `q`.`question_id`))));

CREATE OR REPLACE VIEW `v_user_sessions` AS select `l`.`user_id` AS `user_id`,`u`.`email` AS `email`,`u`.`display_name` AS `display_name`,`l`.`session_key` AS `session_key`,min(`l`.`happened_at`) AS `started_at`,max(`l`.`happened_at`) AS `last_action_at`,timestampdiff(MINUTE,min(`l`.`happened_at`),max(`l`.`happened_at`)) AS `minutes`,sum((`l`.`action` = 'question_open')) AS `questions_opened`,sum((`l`.`action` = 'run')) AS `runs`,sum((`l`.`action` = 'submit')) AS `submits`,sum(((`l`.`action` = 'submit') and (`l`.`outcome` = 'passed'))) AS `passed`,sum((`l`.`action` like 'topic%')) AS `topic_actions`,max((case when (`l`.`action` = 'login') then `l`.`detail` end)) AS `login_method`,max(`l`.`user_agent`) AS `browser` from (`activity_log` `l` join `users` `u` on((`u`.`user_id` = `l`.`user_id`))) where (`l`.`session_key` is not null) group by `l`.`user_id`,`u`.`email`,`u`.`display_name`,`l`.`session_key`;

SET foreign_key_checks = @old_fk_checks;
