# Railway Deployment Guide

## Overview
Panduan deployment aplikasi Nupi.id ke Railway dengan aman tanpa expose API keys di GitHub.

## Prerequisites
- Akun Railway (railway.app)
- GitHub repository dengan kode Anda
- API keys Supabase

## Step 1: Persiapan Local (Sudah Selesai)

### ✅ File yang sudah dibuat:
1. `.env.example` - Template environment variables (aman untuk GitHub)
2. `.gitignore` - Mencegah `.env` ter-push ke GitHub
3. `env.ts` - Membaca dari `import.meta.env` (environment variables)

### Local Development
Buat file `.env.local` di root project:
```bash
VITE_SUPABASE_URL=https://bntmnuhnednvsttmolwq.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
VITE_GROQ_API_KEY=your-groq-key
```

⚠️ **PENTING:** File `.env.local` tidak akan di-push ke GitHub (ada di `.gitignore`)

## Step 2: Setup Railway

### A. Buat New Project di Railway
1. Buka https://railway.app
2. Login dengan GitHub
3. Klik "New Project"
4. Pilih "Deploy from GitHub repo"
5. Connect dengan GitHub account Anda
6. Select repository Anda

### B. Add Service
Railway akan detect Vite project otomatis:
- **Service Name:** `frontend` (atau nama pilihan Anda)
- **Root Directory:** `/` (default)

### C. Konfigurasi Build & Start Command
Klik service → Settings → Build:

**Build Command:**
```bash
npm install && npm run build
```

**Start Command:**
```bash
npm run preview
```

Atau jika prefer server (recommended):
```bash
npx http-server dist
```

## Step 3: Set Environment Variables di Railway

1. Buka service dashboard
2. Klik tab "Variables"
3. Add berikut ini (jangan di-GitHub, hanya di Railway):

```
VITE_SUPABASE_URL = https://bntmnuhnednvsttmolwq.supabase.co
VITE_SUPABASE_ANON_KEY = eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
VITE_GROQ_API_KEY = your-groq-api-key
VITE_APP_NAME = Nupi.id
VITE_APP_VERSION = 1.0.0
```

## Step 4: Deploy

### Automatic Deployment
- Railway akan otomatis deploy setiap kali push ke branch utama
- Monitor deployment di Railway dashboard
- Akses aplikasi via URL yang disediakan Railway

### Manual Deploy (jika diperlukan)
Dari Railway dashboard:
1. Klik service
2. Klik "Deploy" button

## Step 5: Troubleshooting

### Build Error
Jika build gagal:
1. Check logs di Railway → Deployment → Build Logs
2. Verify `package.json` scripts ada
3. Ensure Node.js version compatible

### Environment Variables Not Loaded
1. Verify variable names match `VITE_*` prefix
2. Rebuild aplikasi setelah add variables
3. Check `.env.example` format

### 404 on routes
Jika SPA routes tidak working:
1. Tambahkan configuration untuk serve index.html
2. Gunakan `npm run preview` atau http-server dengan fallback

## Security Best Practices

### ✅ DO:
- ✅ Commit `.env.example` dengan placeholder values
- ✅ Set real values hanya di Railway/platform variables
- ✅ Use different keys untuk dev dan production
- ✅ Rotate API keys periodically

### ❌ DON'T:
- ❌ Commit `.env` atau `.env.local` 
- ❌ Push real API keys ke GitHub
- ❌ Use same keys untuk dev dan production
- ❌ Share .env files via chat/email

## Monitoring & Logs

View logs di Railway:
```
Railway Dashboard → Service → Logs
```

## Rollback

Jika ada issue:
1. Railway dashboard → Deployments
2. Select previous deployment
3. Click "Redeploy"

## Additional Resources

- Railway Docs: https://docs.railway.app
- Vite Deploy Guide: https://vitejs.dev/guide/ssr.html#production-deployment
- Supabase Security: https://supabase.com/docs/guides/api/api-keys

---

**Need Help?**
- Check `.env.example` untuk format
- Verify Railway variables match VITE_ prefix
- Check build logs untuk errors
