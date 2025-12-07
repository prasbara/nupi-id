-- ============================================
-- VERIFY DISTRIBUTOR MODULE INSTALLATION
-- ============================================
-- Run this after DATABASE_DISTRIBUTOR_V3.sql
-- All checks should return expected results
-- ============================================

-- ============================================
-- CHECK 1: Verify All Tables Created
-- ============================================

SELECT 
  '✅ Table Check' AS test,
  COUNT(*) AS found,
  6 AS expected,
  CASE WHEN COUNT(*) = 6 THEN '✅ PASS' ELSE '❌ FAIL' END AS status
FROM information_schema.tables 
WHERE table_schema = 'public' 
  AND table_name IN (
    'distributor_info',
    'distributor_umkm_links',
    'distributor_shipments',
    'distributor_payments',
    'distributor_reviews',
    'distributor_notifications'
  );

-- ============================================
-- CHECK 2: Verify RLS Enabled
-- ============================================

SELECT 
  '✅ RLS Check' AS test,
  COUNT(*) AS found,
  6 AS expected,
  CASE WHEN COUNT(*) = 6 THEN '✅ PASS' ELSE '❌ FAIL' END AS status
FROM pg_tables 
WHERE schemaname = 'public'
  AND tablename LIKE 'distributor_%'
  AND rowsecurity = TRUE;

-- ============================================
-- CHECK 3: Verify Triggers Created
-- ============================================

SELECT 
  '✅ Trigger Check' AS test,
  COUNT(*) AS found,
  '11+' AS expected,
  CASE WHEN COUNT(*) >= 11 THEN '✅ PASS' ELSE '❌ FAIL' END AS status
FROM pg_trigger
WHERE tgname LIKE 'trigger_%dist%'
   OR tgname LIKE 'trigger_gen_%'
   OR tgname LIKE 'trigger_update_%'
   OR tgname LIKE 'trigger_notify_%';

-- ============================================
-- CHECK 4: Verify Views Created
-- ============================================

SELECT 
  '✅ View Check' AS test,
  COUNT(*) AS found,
  1 AS expected,
  CASE WHEN COUNT(*) >= 1 THEN '✅ PASS' ELSE '❌ FAIL' END AS status
FROM information_schema.views
WHERE table_schema = 'public'
  AND table_name = 'v_distributor_dashboard';

-- ============================================
-- CHECK 5: Verify Functions Created
-- ============================================

SELECT 
  '✅ Function Check' AS test,
  COUNT(*) AS found,
  '8+' AS expected,
  CASE WHEN COUNT(*) >= 8 THEN '✅ PASS' ELSE '❌ FAIL' END AS status
FROM pg_proc
WHERE proname IN (
  'update_updated_at_column',
  'generate_shipment_number',
  'generate_payment_number',
  'update_distributor_rating',
  'notify_shipment_events',
  'update_partnership_stats',
  'get_unread_notifications_count',
  'calculate_trust_score'
);

-- ============================================
-- CHECK 6: Verify Foreign Keys
-- ============================================

SELECT 
  '✅ Foreign Key Check' AS test,
  COUNT(*) AS found,
  '5+' AS expected,
  CASE WHEN COUNT(*) >= 5 THEN '✅ PASS' ELSE '❌ FAIL' END AS status
FROM information_schema.table_constraints
WHERE constraint_type = 'FOREIGN KEY'
  AND table_name LIKE 'distributor_%';

-- ============================================
-- CHECK 7: List All Distributor Tables
-- ============================================

SELECT 
  table_name,
  (SELECT COUNT(*) FROM information_schema.columns WHERE table_name = t.table_name) AS column_count,
  (SELECT COUNT(*) FROM pg_indexes WHERE tablename = t.table_name) AS index_count,
  '✅' AS status
FROM information_schema.tables t
WHERE table_schema = 'public' 
  AND table_name LIKE 'distributor_%'
ORDER BY table_name;

-- ============================================
-- CHECK 8: Verify RLS Policies
-- ============================================

SELECT 
  schemaname,
  tablename,
  policyname,
  '✅' AS status
FROM pg_policies
WHERE tablename LIKE 'distributor_%'
ORDER BY tablename, policyname;

-- ============================================
-- CHECK 9: Test Auto-Increment Functions
-- ============================================

-- This will not insert, just test the function exists
SELECT 
  '✅ Shipment Number Generator' AS test,
  CASE 
    WHEN EXISTS (
      SELECT 1 FROM pg_proc WHERE proname = 'generate_shipment_number'
    ) THEN '✅ PASS'
    ELSE '❌ FAIL'
  END AS status;

SELECT 
  '✅ Payment Number Generator' AS test,
  CASE 
    WHEN EXISTS (
      SELECT 1 FROM pg_proc WHERE proname = 'generate_payment_number'
    ) THEN '✅ PASS'
    ELSE '❌ FAIL'
  END AS status;

-- ============================================
-- CHECK 10: Verify Indexes
-- ============================================

SELECT 
  tablename,
  indexname,
  indexdef,
  '✅' AS status
FROM pg_indexes
WHERE tablename LIKE 'distributor_%'
  AND schemaname = 'public'
ORDER BY tablename, indexname;

-- ============================================
-- SUMMARY REPORT
-- ============================================

DO $$
DECLARE
  table_count INTEGER;
  trigger_count INTEGER;
  view_count INTEGER;
  function_count INTEGER;
  policy_count INTEGER;
BEGIN
  -- Count tables
  SELECT COUNT(*) INTO table_count
  FROM information_schema.tables 
  WHERE table_schema = 'public' AND table_name LIKE 'distributor_%';
  
  -- Count triggers
  SELECT COUNT(*) INTO trigger_count
  FROM pg_trigger
  WHERE tgname LIKE 'trigger_%dist%' OR tgname LIKE 'trigger_gen_%';
  
  -- Count views
  SELECT COUNT(*) INTO view_count
  FROM information_schema.views
  WHERE table_schema = 'public' AND table_name LIKE 'v_distributor_%';
  
  -- Count functions
  SELECT COUNT(*) INTO function_count
  FROM pg_proc
  WHERE proname IN (
    'update_updated_at_column',
    'generate_shipment_number',
    'generate_payment_number',
    'update_distributor_rating',
    'notify_shipment_events',
    'update_partnership_stats',
    'get_unread_notifications_count',
    'calculate_trust_score'
  );
  
  -- Count policies
  SELECT COUNT(*) INTO policy_count
  FROM pg_policies
  WHERE tablename LIKE 'distributor_%';
  
  RAISE NOTICE '';
  RAISE NOTICE '========================================';
  RAISE NOTICE '   DISTRIBUTOR MODULE - INSTALLATION SUMMARY';
  RAISE NOTICE '========================================';
  RAISE NOTICE '';
  RAISE NOTICE '📊 Tables Created: % / 6', table_count;
  RAISE NOTICE '⚡ Triggers Created: % / 11+', trigger_count;
  RAISE NOTICE '📈 Views Created: % / 1', view_count;
  RAISE NOTICE '🔧 Functions Created: % / 8', function_count;
  RAISE NOTICE '🔒 RLS Policies Created: % / 15+', policy_count;
  RAISE NOTICE '';
  
  IF table_count = 6 AND trigger_count >= 11 AND view_count >= 1 AND function_count >= 8 AND policy_count >= 15 THEN
    RAISE NOTICE '✅ ALL CHECKS PASSED!';
    RAISE NOTICE '🚀 DISTRIBUTOR MODULE IS READY FOR PRODUCTION!';
  ELSE
    RAISE NOTICE '⚠️  SOME CHECKS FAILED!';
    RAISE NOTICE '❌ Please review the output above and fix any issues.';
  END IF;
  
  RAISE NOTICE '';
  RAISE NOTICE '========================================';
END $$;

-- ============================================
-- OPTIONAL: Test Data Insertion
-- ============================================

-- Uncomment to test (requires existing distributor user)
/*
-- Test 1: Insert test distributor_info
INSERT INTO distributor_info (
  user_id, 
  warehouse_city, 
  minimum_order_value_idr
) VALUES (
  '00000000-0000-0000-0000-000000000000', -- Replace with real user_id
  'Jakarta',
  100000
)
ON CONFLICT (user_id) DO NOTHING;

-- Test 2: Verify insert
SELECT * FROM distributor_info 
WHERE user_id = '00000000-0000-0000-0000-000000000000';

-- Test 3: Clean up
DELETE FROM distributor_info 
WHERE user_id = '00000000-0000-0000-0000-000000000000';
*/

-- ============================================
-- END VERIFICATION
-- ============================================
