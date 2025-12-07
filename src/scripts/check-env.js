#!/usr/bin/env node

/**
 * Environment Setup Helper
 * Checks if .env exists and creates from template if not
 */

const fs = require('fs');
const path = require('path');

const rootDir = path.join(__dirname, '..');
const envPath = path.join(rootDir, '.env');
const envExamplePath = path.join(rootDir, '.env.example');

// Check if .env exists
if (!fs.existsSync(envPath)) {
  console.log('📝 Creating .env file from template...\n');
  
  // Copy from .env.example if exists
  if (fs.existsSync(envExamplePath)) {
    fs.copyFileSync(envExamplePath, envPath);
    console.log('✅ .env file created successfully!\n');
  } else {
    // Create minimal .env
    const minimalEnv = `# Supabase Configuration\nVITE_SUPABASE_URL=\nVITE_SUPABASE_ANON_KEY=\n\n# Groq AI Configuration\nVITE_GROQ_API_KEY=\n`;
    fs.writeFileSync(envPath, minimalEnv);
    console.log('✅ .env file created!\n');
  }
  
  console.log('📖 Next steps:');
  console.log('   1. Edit .env file and add your credentials');
  console.log('   2. See SETUP_NOW.md for detailed setup guide');
  console.log('   3. Or use demo mode (no setup required)\n');
} else {
  // .env exists - check if empty
  const envContent = fs.readFileSync(envPath, 'utf8');
  const hasSupabase = envContent.includes('VITE_SUPABASE_URL=') && 
                       envContent.match(/VITE_SUPABASE_URL=.+/);
  
  if (!hasSupabase) {
    console.log('ℹ️  .env file exists but Supabase not configured\n');
    console.log('🎯 Running in DEMO MODE');
    console.log('   → Data stored in browser (localStorage)');
    console.log('   → Perfect for testing and demo\n');
    console.log('💡 To enable production mode:');
    console.log('   → See SETUP_NOW.md for setup guide (5 minutes)\n');
  } else {
    console.log('✅ Environment configured - Production mode ready!\n');
  }
}
