UPDATE tbl_yaars f
LEFT JOIN tbl_yaars e
  ON e.freelancerId = CONCAT('E', SUBSTRING(f.freelancerId, 2))
SET f.freelancerId = CONCAT('E', SUBSTRING(f.freelancerId, 2))
WHERE f.freelancerId REGEXP '^F[0-9]+$'
  AND e._id IS NULL;
