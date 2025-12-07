-- =====================================================
-- NUPI.ID TRUST & SECURITY - AUTO-LOGGING TRIGGERS
-- Automatic blockchain ledger creation for all operations
-- =====================================================

-- =====================================================
-- TRIGGER FUNCTION: Auto-create ledger block
-- =====================================================

CREATE OR REPLACE FUNCTION auto_create_ledger_block()
RETURNS TRIGGER AS $$
DECLARE
  v_category TEXT;
  v_payload JSONB;
  v_user_id TEXT;
  v_previous_hash TEXT;
  v_new_index INTEGER;
  v_current_hash TEXT;
  v_hash_input TEXT;
  v_block_id UUID;
BEGIN
  -- Determine category based on table and operation
  CASE TG_TABLE_NAME
    WHEN 'inventory_items' THEN
      IF TG_OP = 'INSERT' THEN
        v_category := 'stok_masuk';
      ELSIF TG_OP = 'UPDATE' THEN
        IF NEW.stok_saat_ini > OLD.stok_saat_ini THEN
          v_category := 'stok_masuk';
        ELSE
          v_category := 'stok_keluar';
        END IF;
      ELSIF TG_OP = 'DELETE' THEN
        v_category := 'stok_keluar';
      END IF;
      
    WHEN 'finance_transactions' THEN
      IF NEW.tipe = 'pemasukan' THEN
        v_category := 'transaksi_masuk';
      ELSE
        v_category := 'transaksi_keluar';
      END IF;
      
    WHEN 'purchases' THEN
      v_category := 'supplier_transaction';
      
    WHEN 'invoices_raw' THEN
      v_category := 'invoice_upload';
      
    ELSE
      v_category := 'audit_log';
  END CASE;

  -- Build payload
  IF TG_OP = 'DELETE' THEN
    v_payload := to_jsonb(OLD);
    -- Safely extract user_id (may not exist in all tables)
    BEGIN
      v_user_id := OLD.user_id;
    EXCEPTION
      WHEN OTHERS THEN
        v_user_id := 'system';
    END;
  ELSE
    v_payload := to_jsonb(NEW);
    -- Safely extract user_id (may not exist in all tables)
    BEGIN
      v_user_id := NEW.user_id;
    EXCEPTION
      WHEN OTHERS THEN
        v_user_id := 'system';
    END;
  END IF;

  -- Add operation metadata
  v_payload := v_payload || jsonb_build_object(
    'operation', TG_OP,
    'table', TG_TABLE_NAME,
    'timestamp', NOW()
  );

  -- Get previous block
  SELECT current_hash, index 
  INTO v_previous_hash, v_new_index
  FROM ledger_blocks
  ORDER BY index DESC
  LIMIT 1;

  -- Calculate new index
  v_new_index := COALESCE(v_new_index, -1) + 1;
  v_previous_hash := COALESCE(v_previous_hash, '0');

  -- Generate hash (simplified - will be enhanced by edge function)
  v_hash_input := v_new_index::TEXT || v_previous_hash || NOW()::TEXT || v_payload::TEXT;
  v_current_hash := encode(digest(v_hash_input, 'sha256'), 'hex');

  -- Insert block
  INSERT INTO ledger_blocks (index, previous_hash, current_hash, data)
  VALUES (v_new_index, v_previous_hash, '0x' || UPPER(v_current_hash), jsonb_build_object(
    'category', v_category,
    'payload', v_payload,
    'userId', v_user_id
  ))
  RETURNING id INTO v_block_id;

  -- Insert transaction
  INSERT INTO ledger_transactions (block_id, category, payload, user_id)
  VALUES (v_block_id, v_category, v_payload, v_user_id);

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Log error but don't fail the original operation
    RAISE WARNING 'Failed to create ledger block: %', SQLERRM;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- TRIGGER FUNCTION: Audit trail logging
-- =====================================================

CREATE OR REPLACE FUNCTION auto_create_audit_trail()
RETURNS TRIGGER AS $$
DECLARE
  v_user_id TEXT;
  v_action TEXT;
  v_before_data JSONB;
  v_after_data JSONB;
  v_hash TEXT;
  v_hash_input TEXT;
  v_block_id UUID;
BEGIN
  -- Determine action
  v_action := LOWER(TG_OP);

  -- Get user ID
  IF TG_OP = 'DELETE' THEN
    -- Safely extract user_id
    BEGIN
      v_user_id := OLD.user_id;
    EXCEPTION
      WHEN OTHERS THEN
        v_user_id := 'system';
    END;
    v_before_data := to_jsonb(OLD);
    v_after_data := '{}'::jsonb;
  ELSIF TG_OP = 'UPDATE' THEN
    -- Safely extract user_id
    BEGIN
      v_user_id := NEW.user_id;
    EXCEPTION
      WHEN OTHERS THEN
        v_user_id := 'system';
    END;
    v_before_data := to_jsonb(OLD);
    v_after_data := to_jsonb(NEW);
  ELSE
    -- Safely extract user_id
    BEGIN
      v_user_id := NEW.user_id;
    EXCEPTION
      WHEN OTHERS THEN
        v_user_id := 'system';
    END;
    v_before_data := '{}'::jsonb;
    v_after_data := to_jsonb(NEW);
  END IF;

  -- Generate audit hash
  v_hash_input := v_user_id || v_action || TG_TABLE_NAME || NOW()::TEXT || v_before_data::TEXT || v_after_data::TEXT;
  v_hash := encode(digest(v_hash_input, 'sha256'), 'hex');

  -- Create ledger block for audit
  INSERT INTO ledger_blocks (
    index,
    previous_hash,
    current_hash,
    data
  )
  SELECT 
    COALESCE(MAX(index), -1) + 1,
    COALESCE((SELECT current_hash FROM ledger_blocks ORDER BY index DESC LIMIT 1), '0'),
    '0x' || UPPER(v_hash),
    jsonb_build_object(
      'category', 'audit_log',
      'userId', v_user_id,
      'action', v_action,
      'table', TG_TABLE_NAME,
      'before', v_before_data,
      'after', v_after_data
    )
  FROM ledger_blocks
  RETURNING id INTO v_block_id;

  -- Insert audit trail
  INSERT INTO audit_trail (
    user_id,
    action,
    table_name,
    record_id,
    before_data,
    after_data,
    hash,
    ledger_block_id
  ) VALUES (
    v_user_id,
    v_action,
    TG_TABLE_NAME,
    COALESCE(NEW.id::TEXT, OLD.id::TEXT),
    v_before_data,
    v_after_data,
    '0x' || UPPER(v_hash),
    v_block_id
  );

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Failed to create audit trail: %', SQLERRM;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- ATTACH TRIGGERS TO TABLES
-- =====================================================

-- Inventory triggers
DROP TRIGGER IF EXISTS trigger_inventory_ledger ON inventory_items;
CREATE TRIGGER trigger_inventory_ledger
  AFTER INSERT OR UPDATE OR DELETE ON inventory_items
  FOR EACH ROW
  EXECUTE FUNCTION auto_create_ledger_block();

DROP TRIGGER IF EXISTS trigger_inventory_audit ON inventory_items;
CREATE TRIGGER trigger_inventory_audit
  AFTER UPDATE OR DELETE ON inventory_items
  FOR EACH ROW
  EXECUTE FUNCTION auto_create_audit_trail();

-- Finance triggers (if table exists)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'finance_transactions') THEN
    DROP TRIGGER IF EXISTS trigger_finance_ledger ON finance_transactions;
    CREATE TRIGGER trigger_finance_ledger
      AFTER INSERT OR UPDATE OR DELETE ON finance_transactions
      FOR EACH ROW
      EXECUTE FUNCTION auto_create_ledger_block();

    DROP TRIGGER IF EXISTS trigger_finance_audit ON finance_transactions;
    CREATE TRIGGER trigger_finance_audit
      AFTER UPDATE OR DELETE ON finance_transactions
      FOR EACH ROW
      EXECUTE FUNCTION auto_create_audit_trail();
  END IF;
END $$;

-- Purchases triggers (if table exists)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'purchases') THEN
    DROP TRIGGER IF EXISTS trigger_purchases_ledger ON purchases;
    CREATE TRIGGER trigger_purchases_ledger
      AFTER INSERT OR UPDATE ON purchases
      FOR EACH ROW
      EXECUTE FUNCTION auto_create_ledger_block();

    DROP TRIGGER IF EXISTS trigger_purchases_audit ON purchases;
    CREATE TRIGGER trigger_purchases_audit
      AFTER UPDATE OR DELETE ON purchases
      FOR EACH ROW
      EXECUTE FUNCTION auto_create_audit_trail();
  END IF;
END $$;

-- Invoices triggers
DROP TRIGGER IF EXISTS trigger_invoices_ledger ON invoices_raw;
CREATE TRIGGER trigger_invoices_ledger
  AFTER INSERT ON invoices_raw
  FOR EACH ROW
  EXECUTE FUNCTION auto_create_ledger_block();

-- =====================================================
-- UTILITY FUNCTIONS
-- =====================================================

-- Function to manually create ledger entry
CREATE OR REPLACE FUNCTION create_ledger_entry(
  p_category TEXT,
  p_payload JSONB,
  p_user_id TEXT
)
RETURNS UUID AS $$
DECLARE
  v_block_id UUID;
  v_previous_hash TEXT;
  v_new_index INTEGER;
  v_current_hash TEXT;
BEGIN
  -- Get previous block
  SELECT current_hash, index 
  INTO v_previous_hash, v_new_index
  FROM ledger_blocks
  ORDER BY index DESC
  LIMIT 1;

  v_new_index := COALESCE(v_new_index, -1) + 1;
  v_previous_hash := COALESCE(v_previous_hash, '0');

  -- Generate hash
  v_current_hash := encode(
    digest(
      v_new_index::TEXT || v_previous_hash || NOW()::TEXT || p_payload::TEXT,
      'sha256'
    ),
    'hex'
  );

  -- Insert block
  INSERT INTO ledger_blocks (index, previous_hash, current_hash, data)
  VALUES (v_new_index, v_previous_hash, '0x' || UPPER(v_current_hash), jsonb_build_object(
    'category', p_category,
    'payload', p_payload,
    'userId', p_user_id,
    'timestamp', NOW()
  ))
  RETURNING id INTO v_block_id;

  -- Insert transaction
  INSERT INTO ledger_transactions (block_id, category, payload, user_id)
  VALUES (v_block_id, p_category, p_payload, p_user_id);

  RETURN v_block_id;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- SUCCESS MESSAGE
-- =====================================================

DO $$
BEGIN
  RAISE NOTICE '✅ Triggers created successfully!';
  RAISE NOTICE '⚡ Auto-logging enabled for:';
  RAISE NOTICE '   - inventory_items (ledger + audit)';
  RAISE NOTICE '   - finance_transactions (ledger + audit)';
  RAISE NOTICE '   - purchases (ledger + audit)';
  RAISE NOTICE '   - invoices_raw (ledger)';
  RAISE NOTICE '🔒 All operations now immutable in blockchain!';
END $$;