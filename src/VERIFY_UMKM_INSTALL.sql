-- ============================================
-- VERIFY UMKM MODULE INSTALLATION
-- ============================================
-- Run this after DATABASE_UMKM_V3.sql
-- All checks should return ✅ PASS
-- ============================================

-- ============================================
-- CHECK 1: Verify All Tables Created
-- ============================================

SELECT 
  '✅ Table Check' AS test,
  COUNT(*) AS found,
  7 AS expected,
  CASE WHEN COUNT(*) = 7 THEN '✅ PASS' ELSE '❌ FAIL' END AS status
FROM information_schema.tables 
WHERE table_schema = 'public' 
  AND table_name IN (
    'profiles',
    'umkm_business_info',
    'financial_transactions',
    'inventory_items',
    'inventory_movements',
    'umkm_supply_requests',
    'umkm_notifications'
  );

-- ============================================
-- CHECK 2: Verify RLS Enabled
-- ============================================

SELECT 
  '✅ RLS Check' AS test,
  COUNT(*) AS found,
  7 AS expected,
  CASE WHEN COUNT(*) = 7 THEN '✅ PASS' ELSE '❌ FAIL' END AS status
FROM pg_tables 
WHERE schemaname = 'public'
  AND tablename IN (
    'profiles',
    'umkm_business_info',
    'financial_transactions',
    'inventory_items',
    'inventory_movements',
    'umkm_supply_requests',
    'umkm_notifications'
  )
  AND rowsecurity = TRUE;

-- ============================================
-- CHECK 3: Verify handle_new_user Trigger
-- ============================================

SELECT 
  '✅ Auto-Create Profile Trigger' AS test,
  COUNT(*) AS found,
  1 AS expected,
  CASE WHEN COUNT(*) = 1 THEN '✅ PASS' ELSE '❌ FAIL' END AS status
FROM pg_trigger
WHERE tgname = 'on_auth_user_created';

-- ============================================
-- CHECK 4: Verify All Triggers Created
-- ============================================

SELECT 
  '✅ Trigger Check' AS test,
  COUNT(*) AS found,
  '10+' AS expected,
  CASE WHEN COUNT(*) >= 10 THEN '✅ PASS' ELSE '❌ FAIL' END AS status
FROM pg_trigger
WHERE tgname LIKE 'trigger_%'
  OR tgname = 'on_auth_user_created';

-- ============================================
-- CHECK 5: Verify View Created
-- ============================================

SELECT 
  '✅ View Check' AS test,
  COUNT(*) AS found,
  1 AS expected,
  CASE WHEN COUNT(*) >= 1 THEN '✅ PASS' ELSE '❌ FAIL' END AS status
FROM information_schema.views
WHERE table_schema = 'public'
  AND table_name = 'v_umkm_dashboard';

-- ============================================
-- CHECK 6: Verify Functions Created
-- ============================================

SELECT 
  '✅ Function Check' AS test,
  COUNT(*) AS found,
  '7+' AS expected,
  CASE WHEN COUNT(*) >= 7 THEN '✅ PASS' ELSE '❌ FAIL' END AS status
FROM pg_proc
WHERE proname IN (
  'handle_new_user',
  'update_updated_at_column',
  'generate_supply_request_number',
  'update_inventory_on_movement',
  'update_umkm_stats',
  'get_umkm_unread_notifications',
  'get_low_stock_count'
);

-- ============================================
-- CHECK 7: List All UMKM Tables
-- ============================================

SELECT 
  table_name,
  (SELECT COUNT(*) FROM information_schema.columns WHERE table_name = t.table_name) AS column_count,
  (SELECT COUNT(*) FROM pg_indexes WHERE tablename = t.table_name) AS index_count,
  '✅' AS status
FROM information_schema.tables t
WHERE table_schema = 'public' 
  AND table_name IN (
    'profiles',
    'umkm_business_info',
    'financial_transactions',
    'inventory_items',
    'inventory_movements',
    'umkm_supply_requests',
    'umkm_notifications'
  )
ORDER BY table_name;

-- ============================================
-- CHECK 8: Verify RLS Policies
-- ============================================

SELECT 
  tablename,
  policyname,
  '✅' AS status
FROM pg_policies
WHERE tablename IN (
  'profiles',
  'umkm_business_info',
  'financial_transactions',
  'inventory_items',
  'inventory_movements',
  'umkm_supply_requests',
  'umkm_notifications'
)
ORDER BY tablename, policyname;

-- ============================================
-- CHECK 9: Verify Indexes
-- ============================================

SELECT 
  tablename,
  indexname,
  '✅' AS status
FROM pg_indexes
WHERE tablename IN (
  'profiles',
  'umkm_business_info',
  'financial_transactions',
  'inventory_items',
  'inventory_movements',
  'umkm_supply_requests',
  'umkm_notifications'
)
  AND schemaname = 'public'
ORDER BY tablename, indexname;

-- ============================================
-- CHECK 10: Test handle_new_user Function
-- ============================================

SELECT 
  '✅ handle_new_user Function' AS test,
  CASE 
    WHEN EXISTS (
      SELECT 1 FROM pg_proc 
      WHERE proname = 'handle_new_user'
    ) THEN '✅ PASS - Function exists'
    ELSE '❌ FAIL - Function missing'
  END AS status;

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
  WHERE table_schema = 'public' 
    AND table_name IN (
      'profiles', 'umkm_business_info', 'financial_transactions',
      'inventory_items', 'inventory_movements', 'umkm_supply_requests',
      'umkm_notifications'
    );
  
  -- Count triggers
  SELECT COUNT(*) INTO trigger_count
  FROM pg_trigger
  WHERE tgname LIKE 'trigger_%' OR tgname = 'on_auth_user_created';
  
  -- Count views
  SELECT COUNT(*) INTO view_count
  FROM information_schema.views
  WHERE table_schema = 'public' AND table_name = 'v_umkm_dashboard';
  
  -- Count functions
  SELECT COUNT(*) INTO function_count
  FROM pg_proc
  WHERE proname IN (
    'handle_new_user',
    'update_updated_at_column',
    'generate_supply_request_number',
    'update_inventory_on_movement',
    'update_umkm_stats',
    'get_umkm_unread_notifications',
    'get_low_stock_count'
  );
  
  -- Count policies
  SELECT COUNT(*) INTO policy_count
  FROM pg_policies
  WHERE tablename IN (
    'profiles', 'umkm_business_info', 'financial_transactions',
    'inventory_items', 'inventory_movements', 'umkm_supply_requests',
    'umkm_notifications'
  );
  
  RAISE NOTICE '';
  RAISE NOTICE '========================================';
  RAISE NOTICE '   UMKM MODULE - INSTALLATION SUMMARY';
  RAISE NOTICE '========================================';
  RAISE NOTICE '';
  RAISE NOTICE '📊 Tables Created: % / 7', table_count;
  RAISE NOTICE '⚡ Triggers Created: % / 10+', trigger_count;
  RAISE NOTICE '📈 Views Created: % / 1', view_count;
  RAISE NOTICE '🔧 Functions Created: % / 7', function_count;
  RAISE NOTICE '🔒 RLS Policies Created: % / 10+', policy_count;
  RAISE NOTICE '';
  
  IF table_count = 7 AND trigger_count >= 10 AND view_count >= 1 AND function_count >= 7 AND policy_count >= 10 THEN
    RAISE NOTICE '✅ ALL CHECKS PASSED!';
    RAISE NOTICE '🚀 UMKM MODULE IS READY FOR PRODUCTION!';
    RAISE NOTICE '';
    RAISE NOTICE '📝 Next Steps:';
    RAISE NOTICE '  1. Test UMKM registration';
    RAISE NOTICE '  2. Create financial transaction';
    RAISE NOTICE '  3. Add inventory item';
    RAISE NOTICE '  4. Run DATABASE_DISTRIBUTOR_V3.sql';
  ELSE
    RAISE NOTICE '⚠️  SOME CHECKS FAILED!';
    RAISE NOTICE '❌ Please review the output above and fix any issues.';
  END IF;
  
  RAISE NOTICE '';
  RAISE NOTICE '========================================';
END $$;
