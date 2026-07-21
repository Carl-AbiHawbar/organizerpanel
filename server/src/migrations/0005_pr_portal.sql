ALTER TABLE organizer_pr_accounts ADD COLUMN user_id VARCHAR(36) NULL;
ALTER TABLE organizer_users ADD COLUMN pr_account_id VARCHAR(36) NULL;

CREATE TABLE IF NOT EXISTS organizer_pr_sales (
  id VARCHAR(36) PRIMARY KEY,
  org_id VARCHAR(36) NOT NULL,
  pr_account_id VARCHAR(36) NOT NULL,
  allocation_id VARCHAR(36) NOT NULL,
  pr_link_id VARCHAR(36) NULL,
  order_id VARCHAR(40) NULL,
  qty INT NOT NULL DEFAULT 1,
  note VARCHAR(500) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  source VARCHAR(20) NOT NULL DEFAULT 'manual',
  created_by_user_id VARCHAR(36) NULL,
  confirmed_by_user_id VARCHAR(36) NULL,
  confirmed_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_pr_sales_org (org_id),
  INDEX idx_pr_sales_account (pr_account_id),
  INDEX idx_pr_sales_alloc (allocation_id),
  INDEX idx_pr_sales_status (org_id, status)
);
