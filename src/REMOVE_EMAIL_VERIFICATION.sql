-- ==========================================
-- 🗑️ REMOVE EMAIL VERIFICATION - SQL CLEANUP
-- ==========================================

-- Drop email_verifications table if exists
DROP TABLE IF EXISTS email_verifications CASCADE;

-- Remove email_verified column from profiles (if exists)
ALTER TABLE profiles DROP COLUMN IF EXISTS email_verified;

-- Verify profiles table structure
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'profiles' 
AND table_schema = 'public'
ORDER BY ordinal_position;

-- ✅ DONE! Email verification fully removed from database.
