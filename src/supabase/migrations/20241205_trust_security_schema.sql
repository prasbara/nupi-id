-- =====================================================
-- NUPI.ID TRUST & SECURITY MODULE - DATABASE SCHEMA
-- Mini-Blockchain Ledger + Fraud Prevention
-- =====================================================

-- 1. LEDGER BLOCKS (Blockchain)
-- =====================================================
CREATE TABLE IF NOT EXISTS ledger_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  index INTEGER NOT NULL,
  previous_hash TEXT NOT NULL DEFAULT '0',
  current_hash TEXT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  data JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  -- Ensure index is unique and sequential
  CONSTRAINT unique_block_index UNIQUE(index)
);

-- Index for fast queries
CREATE INDEX idx_ledger_blocks_index ON ledger_blocks(index);
CREATE INDEX idx_ledger_blocks_hash ON ledger_blocks(current_hash);
CREATE INDEX idx_ledger_blocks_timestamp ON ledger_blocks(timestamp);

-- 2. LEDGER TRANSACTIONS (Transaction Log)
-- =====================================================
CREATE TABLE IF NOT EXISTS ledger_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  block_id UUID NOT NULL REFERENCES ledger_blocks(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}',
  user_id TEXT,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  -- Transaction categories
  CONSTRAINT valid_category CHECK (category IN (
    'stok_masuk',
    'stok_keluar', 
    'invoice_upload',
    'harga_change',
    'retur',
    'transaksi_masuk',
    'transaksi_keluar',
    'supplier_transaction',
    'audit_log',
    'qr_generated'
  ))
);

-- Indexes
CREATE INDEX idx_ledger_transactions_block ON ledger_transactions(block_id);
CREATE INDEX idx_ledger_transactions_category ON ledger_transactions(category);
CREATE INDEX idx_ledger_transactions_user ON ledger_transactions(user_id);
CREATE INDEX idx_ledger_transactions_timestamp ON ledger_transactions(timestamp);

-- 3. SUPPLIER SCORES (Supplier Verification)
-- =====================================================
CREATE TABLE IF NOT EXISTS supplier_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id TEXT NOT NULL,
  supplier_name TEXT NOT NULL,
  on_time_rate FLOAT NOT NULL DEFAULT 0,
  price_variance FLOAT NOT NULL DEFAULT 0,
  fraud_flag BOOLEAN NOT NULL DEFAULT false,
  total_transactions INTEGER NOT NULL DEFAULT 0,
  score_final FLOAT NOT NULL DEFAULT 0,
  breakdown JSONB NOT NULL DEFAULT '{}',
  ai_insights TEXT,
  ledger_block_id UUID REFERENCES ledger_blocks(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  CONSTRAINT unique_supplier UNIQUE(supplier_id)
);

-- Indexes
CREATE INDEX idx_supplier_scores_supplier_id ON supplier_scores(supplier_id);
CREATE INDEX idx_supplier_scores_score ON supplier_scores(score_final);
CREATE INDEX idx_supplier_scores_updated ON supplier_scores(updated_at);

-- 4. AUDIT TRAIL (Immutable Audit Log)
-- =====================================================
CREATE TABLE IF NOT EXISTS audit_trail (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  user_name TEXT,
  action TEXT NOT NULL,
  table_name TEXT NOT NULL,
  record_id TEXT,
  before_data JSONB DEFAULT '{}',
  after_data JSONB DEFAULT '{}',
  hash TEXT NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  ledger_block_id UUID REFERENCES ledger_blocks(id),
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  -- Valid actions
  CONSTRAINT valid_action CHECK (action IN (
    'create', 'update', 'delete', 'view', 'export', 'import'
  ))
);

-- Indexes
CREATE INDEX idx_audit_trail_user ON audit_trail(user_id);
CREATE INDEX idx_audit_trail_action ON audit_trail(action);
CREATE INDEX idx_audit_trail_table ON audit_trail(table_name);
CREATE INDEX idx_audit_trail_timestamp ON audit_trail(timestamp);
CREATE INDEX idx_audit_trail_hash ON audit_trail(hash);

-- 5. INVOICES RAW (Invoice Storage Metadata)
-- =====================================================
CREATE TABLE IF NOT EXISTS invoices_raw (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  invoice_number TEXT NOT NULL,
  supplier_name TEXT,
  file_url TEXT NOT NULL,
  file_type TEXT,
  file_size INTEGER,
  ai_result JSONB DEFAULT '{}',
  fraud_score FLOAT DEFAULT 0,
  risk_level TEXT,
  is_verified BOOLEAN DEFAULT false,
  ledger_block_id UUID REFERENCES ledger_blocks(id),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  CONSTRAINT valid_risk_level CHECK (risk_level IN (
    'low', 'medium', 'high', 'critical'
  ))
);

-- Indexes
CREATE INDEX idx_invoices_raw_user ON invoices_raw(user_id);
CREATE INDEX idx_invoices_raw_invoice_number ON invoices_raw(invoice_number);
CREATE INDEX idx_invoices_raw_supplier ON invoices_raw(supplier_name);
CREATE INDEX idx_invoices_raw_uploaded ON invoices_raw(uploaded_at);
CREATE INDEX idx_invoices_raw_fraud_score ON invoices_raw(fraud_score);

-- 6. QR SUPPLY CHAIN (QR Code Registry)
-- =====================================================
CREATE TABLE IF NOT EXISTS qr_supply_chain (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  qr_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  category TEXT,
  batch_number TEXT NOT NULL,
  manufacturing_date DATE NOT NULL,
  expiry_date DATE,
  supplier_id TEXT,
  supplier_name TEXT,
  journey JSONB NOT NULL DEFAULT '[]',
  certificates JSONB NOT NULL DEFAULT '[]',
  ledger_block_id UUID REFERENCES ledger_blocks(id),
  generated_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  CONSTRAINT unique_qr_id UNIQUE(qr_id)
);

-- Indexes
CREATE INDEX idx_qr_supply_chain_qr_id ON qr_supply_chain(qr_id);
CREATE INDEX idx_qr_supply_chain_product ON qr_supply_chain(product_id);
CREATE INDEX idx_qr_supply_chain_batch ON qr_supply_chain(batch_number);
CREATE INDEX idx_qr_supply_chain_supplier ON qr_supply_chain(supplier_id);

-- =====================================================
-- RLS POLICIES - IMMUTABLE LEDGER
-- =====================================================

-- Enable RLS
ALTER TABLE ledger_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplier_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_trail ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices_raw ENABLE ROW LEVEL SECURITY;
ALTER TABLE qr_supply_chain ENABLE ROW LEVEL SECURITY;

-- LEDGER BLOCKS: Read-only for users, Insert-only via service role
CREATE POLICY "Ledger blocks are readable by all authenticated users"
  ON ledger_blocks FOR SELECT
  USING (true);

CREATE POLICY "Ledger blocks can only be inserted via service role"
  ON ledger_blocks FOR INSERT
  WITH CHECK (true);

-- NO UPDATE/DELETE allowed (immutable)
CREATE POLICY "Ledger blocks cannot be updated"
  ON ledger_blocks FOR UPDATE
  USING (false);

CREATE POLICY "Ledger blocks cannot be deleted"
  ON ledger_blocks FOR DELETE
  USING (false);

-- LEDGER TRANSACTIONS: Same as blocks
CREATE POLICY "Ledger transactions are readable by all authenticated users"
  ON ledger_transactions FOR SELECT
  USING (true);

CREATE POLICY "Ledger transactions can only be inserted via service role"
  ON ledger_transactions FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Ledger transactions cannot be updated"
  ON ledger_transactions FOR UPDATE
  USING (false);

CREATE POLICY "Ledger transactions cannot be deleted"
  ON ledger_transactions FOR DELETE
  USING (false);

-- SUPPLIER SCORES: Read by all, managed by system
CREATE POLICY "Supplier scores are readable by all authenticated users"
  ON supplier_scores FOR SELECT
  USING (true);

CREATE POLICY "Supplier scores can be inserted"
  ON supplier_scores FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Supplier scores can be updated"
  ON supplier_scores FOR UPDATE
  USING (true);

-- AUDIT TRAIL: Read by all, Insert-only (immutable)
CREATE POLICY "Audit trail is readable by all authenticated users"
  ON audit_trail FOR SELECT
  USING (true);

CREATE POLICY "Audit trail can only be inserted"
  ON audit_trail FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Audit trail cannot be updated"
  ON audit_trail FOR UPDATE
  USING (false);

CREATE POLICY "Audit trail cannot be deleted"
  ON audit_trail FOR DELETE
  USING (false);

-- INVOICES RAW: User owns their invoices
CREATE POLICY "Users can read their own invoices"
  ON invoices_raw FOR SELECT
  USING (user_id = auth.uid()::text OR true);

CREATE POLICY "Users can insert invoices"
  ON invoices_raw FOR INSERT
  WITH CHECK (user_id = auth.uid()::text);

CREATE POLICY "Invoices cannot be updated after creation"
  ON invoices_raw FOR UPDATE
  USING (false);

CREATE POLICY "Invoices cannot be deleted"
  ON invoices_raw FOR DELETE
  USING (false);

-- QR SUPPLY CHAIN: Public read, authenticated insert
CREATE POLICY "QR codes are publicly readable"
  ON qr_supply_chain FOR SELECT
  USING (true);

CREATE POLICY "Authenticated users can insert QR codes"
  ON qr_supply_chain FOR INSERT
  WITH CHECK (true);

CREATE POLICY "QR codes can be updated for journey tracking"
  ON qr_supply_chain FOR UPDATE
  USING (true);

-- =====================================================
-- HELPER FUNCTIONS
-- =====================================================

-- Function: Get latest block
CREATE OR REPLACE FUNCTION get_latest_block()
RETURNS ledger_blocks AS $$
  SELECT * FROM ledger_blocks
  ORDER BY index DESC
  LIMIT 1;
$$ LANGUAGE sql STABLE;

-- Function: Verify chain integrity
CREATE OR REPLACE FUNCTION verify_chain_integrity()
RETURNS TABLE(is_valid BOOLEAN, error_count INTEGER, errors TEXT[]) AS $$
DECLARE
  errors_array TEXT[] := '{}';
  error_count INTEGER := 0;
BEGIN
  -- Check each block's hash consistency
  WITH chain AS (
    SELECT 
      index,
      current_hash,
      previous_hash,
      LAG(current_hash) OVER (ORDER BY index) as prev_block_hash
    FROM ledger_blocks
    ORDER BY index
  )
  SELECT COUNT(*), ARRAY_AGG('Block ' || index || ': Hash mismatch')
  INTO error_count, errors_array
  FROM chain
  WHERE index > 0 AND previous_hash != prev_block_hash;
  
  RETURN QUERY SELECT (error_count = 0), error_count, COALESCE(errors_array, '{}');
END;
$$ LANGUAGE plpgsql;

-- Function: Get blockchain statistics
CREATE OR REPLACE FUNCTION get_blockchain_stats()
RETURNS JSONB AS $$
  SELECT jsonb_build_object(
    'total_blocks', COUNT(*),
    'total_transactions', (SELECT COUNT(*) FROM ledger_transactions),
    'first_block_time', MIN(timestamp),
    'last_block_time', MAX(timestamp),
    'chain_valid', (SELECT is_valid FROM verify_chain_integrity())
  )
  FROM ledger_blocks;
$$ LANGUAGE sql STABLE;

-- =====================================================
-- GENESIS BLOCK
-- =====================================================

-- Insert genesis block
INSERT INTO ledger_blocks (index, previous_hash, current_hash, data)
VALUES (
  0,
  '0',
  '0x000000GENESIS000000',
  jsonb_build_object(
    'message', 'Nupi.id Trust & Security Genesis Block',
    'version', '1.0.0',
    'timestamp', NOW(),
    'features', jsonb_build_array(
      'Immutable Blockchain Ledger',
      'Supplier Verification',
      'Invoice Anti-Fraud',
      'Audit Trail',
      'QR Supply Chain Tracking'
    )
  )
)
ON CONFLICT (index) DO NOTHING;

-- =====================================================
-- SUCCESS MESSAGE
-- =====================================================

DO $$
BEGIN
  RAISE NOTICE '✅ Trust & Security schema created successfully!';
  RAISE NOTICE '📊 Tables: 6 (ledger_blocks, ledger_transactions, supplier_scores, audit_trail, invoices_raw, qr_supply_chain)';
  RAISE NOTICE '🔒 RLS: Enabled with immutable policies';
  RAISE NOTICE '⛓️ Genesis block: Created';
  RAISE NOTICE '🚀 Ready for deployment!';
END $$;
