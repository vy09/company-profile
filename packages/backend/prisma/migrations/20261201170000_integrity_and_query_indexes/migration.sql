-- Prisma does not yet model CHECK constraints for this MySQL-compatible schema.
ALTER TABLE `Service`
  ADD CONSTRAINT `Service_price_positive_check`
    CHECK (`price` > 0);

ALTER TABLE `Product`
  ADD CONSTRAINT `Product_price_positive_check`
    CHECK (`price` > 0),
  ADD CONSTRAINT `Product_pk_range_check`
    CHECK (
      `pk` >= 0.5
      AND `pk` <= 50
      AND `pk` * 2 = FLOOR(`pk` * 2)
    );

ALTER TABLE `ProductImage`
  MODIFY COLUMN `altText` VARCHAR(180) NOT NULL,
  DROP INDEX `ProductImage_productId_sortOrder_idx`,
  ADD INDEX `ProductImage_productId_isPrimary_sortOrder_idx`
    (`productId`, `isPrimary`, `sortOrder`),
  ADD CONSTRAINT `ProductImage_metadata_check`
    CHECK (
      CHAR_LENGTH(TRIM(`altText`)) BETWEEN 3 AND 180
      AND `sortOrder` BETWEEN 0 AND 1000
    );

ALTER TABLE `Inquiry`
  MODIFY COLUMN `name` VARCHAR(100) NOT NULL,
  MODIFY COLUMN `area` VARCHAR(150) NOT NULL,
  MODIFY COLUMN `serviceNeed` VARCHAR(120) NULL,
  MODIFY COLUMN `acType` VARCHAR(80) NULL,
  MODIFY COLUMN `venueType` VARCHAR(40) NULL,
  ADD INDEX `Inquiry_createdAt_idx` (`createdAt`),
  ADD CONSTRAINT `Inquiry_variant_fields_check`
    CHECK (
      (
        `type` = 'SERVICE'
        AND `requestedDate` IS NOT NULL
        AND `serviceNeed` IS NOT NULL
        AND CHAR_LENGTH(TRIM(`serviceNeed`)) BETWEEN 2 AND 120
        AND `acType` IS NOT NULL
        AND CHAR_LENGTH(TRIM(`acType`)) BETWEEN 2 AND 80
        AND `capacity` IS NOT NULL
        AND `capacity` BETWEEN 0.5 AND 50
        AND `capacity` * 2 = FLOOR(`capacity` * 2)
        AND `units` IS NOT NULL
        AND `units` BETWEEN 1 AND 100
        AND `productId` IS NULL
        AND `productNameSnapshot` IS NULL
        AND `installIncluded` IS NULL
        AND `eventAreaSqm` IS NULL
        AND `venueType` IS NULL
        AND `recommendedUnits` IS NULL
      )
      OR (
        `type` = 'PRODUCT'
        AND `productNameSnapshot` IS NOT NULL
        AND CHAR_LENGTH(TRIM(`productNameSnapshot`)) BETWEEN 2 AND 191
        AND `installIncluded` IS NOT NULL
        AND `requestedDate` IS NULL
        AND `serviceNeed` IS NULL
        AND `acType` IS NULL
        AND `capacity` IS NULL
        AND `units` IS NULL
        AND `eventAreaSqm` IS NULL
        AND `venueType` IS NULL
        AND `recommendedUnits` IS NULL
      )
      OR (
        `type` = 'RENTAL'
        AND `requestedDate` IS NOT NULL
        AND `eventAreaSqm` IS NOT NULL
        AND `eventAreaSqm` BETWEEN 10 AND 5000
        AND `venueType` IS NOT NULL
        AND `venueType` IN ('Dalam ruang', 'Outdoor / semi-outdoor')
        AND `recommendedUnits` IS NOT NULL
        AND `recommendedUnits` >= 1
        AND `serviceNeed` IS NULL
        AND `acType` IS NULL
        AND `capacity` IS NULL
        AND `units` IS NULL
        AND `productId` IS NULL
        AND `productNameSnapshot` IS NULL
        AND `installIncluded` IS NULL
      )
    );

ALTER TABLE `BusinessTransaction`
  MODIFY COLUMN `method` VARCHAR(80) NULL,
  MODIFY COLUMN `description` VARCHAR(300) NOT NULL,
  ADD INDEX `BusinessTransaction_occurredAt_status_idx`
    (`occurredAt`, `status`),
  ADD CONSTRAINT `BusinessTransaction_amount_positive_check`
    CHECK (`amount` > 0),
  ADD CONSTRAINT `BusinessTransaction_description_check`
    CHECK (
      CHAR_LENGTH(TRIM(`description`)) BETWEEN 3 AND 300
      AND (`method` IS NULL OR CHAR_LENGTH(TRIM(`method`)) <= 80)
    );
