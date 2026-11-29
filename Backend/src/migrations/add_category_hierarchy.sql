ALTER TABLE tbl_categories
  ADD COLUMN slug VARCHAR(180) NULL AFTER name;

ALTER TABLE tbl_categories
  ADD COLUMN parentId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NULL AFTER imageFileId;

UPDATE tbl_categories
SET slug = LOWER(
  TRIM(BOTH '-' FROM REGEXP_REPLACE(REGEXP_REPLACE(name, '[^[:alnum:]]+', '-'), '-+', '-'))
)
WHERE slug IS NULL OR slug = '';

ALTER TABLE tbl_categories
  MODIFY COLUMN slug VARCHAR(180) NOT NULL;

CREATE INDEX idx_category_parent ON tbl_categories (parentId);
CREATE INDEX idx_category_status_parent_priority ON tbl_categories (status, parentId, priority);

ALTER TABLE tbl_categories
  ADD CONSTRAINT fk_category_parent
  FOREIGN KEY (parentId) REFERENCES tbl_categories(_id)
  ON DELETE RESTRICT;
