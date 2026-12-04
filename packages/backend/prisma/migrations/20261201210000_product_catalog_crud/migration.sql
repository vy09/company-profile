ALTER TABLE `Product`
  ADD COLUMN `description` TEXT NOT NULL DEFAULT '' AFTER `model`,
  MODIFY COLUMN `brand` VARCHAR(80) NOT NULL,
  MODIFY COLUMN `name` VARCHAR(120) NOT NULL,
  MODIFY COLUMN `model` VARCHAR(80) NOT NULL,
  MODIFY COLUMN `capacity` VARCHAR(40) NOT NULL,
  MODIFY COLUMN `energy` VARCHAR(120) NOT NULL,
  MODIFY COLUMN `warranty` VARCHAR(120) NOT NULL,
  MODIFY COLUMN `tone` VARCHAR(24) NOT NULL;

UPDATE `Product`
SET `description` = CONCAT(
  `name`,
  ', ',
  `capacity`,
  '. ',
  `energy`,
  '. ',
  `warranty`,
  '.'
)
WHERE CHAR_LENGTH(TRIM(`description`)) = 0;

ALTER TABLE `Product`
  ADD CONSTRAINT `Product_description_length_check`
    CHECK (CHAR_LENGTH(TRIM(`description`)) BETWEEN 10 AND 2000);
