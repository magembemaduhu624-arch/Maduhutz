-- Library Management System Relational Schema (MySQL / MariaDB)
-- Database: library_management_db
-- Compatible with XAMPP (phpMyAdmin / MySQL 8+ / MariaDB 10.4+)

CREATE DATABASE IF NOT EXISTS `library_management_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `library_management_db`;

CREATE TABLE `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `member_code` VARCHAR(32) NOT NULL UNIQUE,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(160) NOT NULL UNIQUE,
  `username` VARCHAR(80) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('admin', 'librarian', 'student') NOT NULL DEFAULT 'student',
  `department` VARCHAR(120) DEFAULT '',
  `phone` VARCHAR(40) DEFAULT '',
  `address` VARCHAR(255) DEFAULT '',
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB;

CREATE TABLE `categories` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL UNIQUE,
  `slug` VARCHAR(100) NOT NULL UNIQUE,
  `description` VARCHAR(255) DEFAULT '',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB;

CREATE TABLE `books` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `book_code` VARCHAR(32) NOT NULL UNIQUE,
  `isbn` VARCHAR(32) NOT NULL UNIQUE,
  `title` VARCHAR(200) NOT NULL,
  `author` VARCHAR(160) NOT NULL,
  `category_id` INT UNSIGNED NOT NULL,
  `publisher` VARCHAR(160) DEFAULT '',
  `publication_year` SMALLINT UNSIGNED NOT NULL,
  `quantity` INT UNSIGNED NOT NULL DEFAULT 1,
  `available_copies` INT UNSIGNED NOT NULL DEFAULT 1,
  `shelf_location` VARCHAR(60) DEFAULT '',
  `description` TEXT,
  `cover_image` VARCHAR(255) DEFAULT '',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_books_category`
    FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_available_copies`
    CHECK (`available_copies` <= `quantity`)
) ENGINE=InnoDB;

CREATE TABLE `borrowing_records` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `book_id` INT UNSIGNED NOT NULL,
  `user_id` INT UNSIGNED NOT NULL,
  `approved_by` INT UNSIGNED NULL,
  `status` ENUM('pending', 'borrowed', 'returned', 'rejected', 'overdue') NOT NULL DEFAULT 'pending',
  `request_date` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `issue_date` DATETIME NULL,
  `due_date` DATETIME NULL,
  `return_date` DATETIME NULL,
  `notes` VARCHAR(255) DEFAULT '',
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_borrow_book`
    FOREIGN KEY (`book_id`) REFERENCES `books` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_borrow_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_borrow_approver`
    FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `reservations` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `book_id` INT UNSIGNED NOT NULL,
  `user_id` INT UNSIGNED NOT NULL,
  `status` ENUM('active', 'fulfilled', 'cancelled') NOT NULL DEFAULT 'active',
  `reserved_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `fulfilled_at` DATETIME NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_res_book`
    FOREIGN KEY (`book_id`) REFERENCES `books` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_res_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `returns` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `borrowing_record_id` INT UNSIGNED NOT NULL UNIQUE,
  `book_id` INT UNSIGNED NOT NULL,
  `user_id` INT UNSIGNED NOT NULL,
  `processed_by` INT UNSIGNED NULL,
  `return_date` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `book_condition` ENUM('good', 'fair', 'damaged') NOT NULL DEFAULT 'good',
  `fine_amount` DECIMAL(8,2) NOT NULL DEFAULT 0.00,
  `notes` VARCHAR(255) DEFAULT '',
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_ret_borrow`
    FOREIGN KEY (`borrowing_record_id`) REFERENCES `borrowing_records` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_ret_book`
    FOREIGN KEY (`book_id`) REFERENCES `books` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_ret_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_ret_processor`
    FOREIGN KEY (`processed_by`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;
