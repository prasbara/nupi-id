/**
 * SOCIAL MEDIA ENGINE
 * AI-powered social media analysis for UMKM
 * Features: Influencer analysis, caption generation, content planning
 */

export interface InfluencerAnalysis {
  artis: string;
  niche: string;
  engagement_rate_est: string;
  audience_dominant: string;
  cocok_untuk_umkm: 'Ya' | 'Tidak';
  alasan: string;
  perkiraan_biaya_endorse: string;
  potensi_dampak: string;
  resiko: string;
  confidence: number;
}

export interface CaptionSet {
  softSelling: string;
  hardSelling: string;
  storytelling: string;
  hashtags: string[];
}

export interface MediaAnalysis {
  jenisProduk: string;
  kualitasFoto: 'Sangat Baik' | 'Baik' | 'Cukup' | 'Perlu Perbaikan';
  suasana: string;
  tonalColor: string;
  cocokUntuk: string[];
  rekomendasiPerbaikan: string[];
  scoreVisual: number;
}

export interface ContentIdea {
  hari: string;
  tanggal: string;
  jenisKonten: 'Reel' | 'Foto' | 'Carousel' | 'Story' | 'Tutorial';
  tema: string;
  caption: string;
  hashtags: string[];
  waktuPosting: string;
}

export class SocialMediaEngine {
  /**
   * Analyze influencer/artis for endorsement potential
   */
  static analyzeInfluencer(
    artisName: string,
    umkmType: string,
    targetAudience: string
  ): InfluencerAnalysis {
    // Rule-based estimation (in real app, would use API)
    const influencerDB: Record<string, any> = {
      // Beauty/Lifestyle
      'rachel vennya': { niche: 'lifestyle', er: '3.2%', audience: 'Wanita 18-30', followers: '6.5M', tier: 'mega' },
      'tasya farasya': { niche: 'beauty', er: '4.1%', audience: 'Wanita 18-28', followers: '4.2M', tier: 'mega' },
      'suhay salim': { niche: 'beauty', er: '5.2%', audience: 'Wanita 20-35', followers: '2.8M', tier: 'macro' },
      
      // Food
      'mgdalenaf': { niche: 'kuliner', er: '6.8%', audience: 'Wanita 25-40', followers: '1.2M', tier: 'macro' },
      'tanboykun': { niche: 'kuliner', er: '7.2%', audience: 'Mixed 18-35', followers: '8.5M', tier: 'mega' },
      
      // Micro influencers
      'default_micro': { niche: 'lifestyle', er: '8-12%', audience: 'Mixed 18-30', followers: '10K-100K', tier: 'micro' }
    };

    const normalizedName = artisName.toLowerCase().trim();
    const influencer = influencerDB[normalizedName] || influencerDB['default_micro'];

    // Determine compatibility
    const isCompatible = this.checkCompatibility(influencer.niche, umkmType);
    
    // Estimate cost based on tier
    const costEstimate = this.estimateEndorsementCost(influencer.tier, influencer.followers);
    
    // Predict impact
    const impact = this.predictImpact(influencer.er, targetAudience, influencer.audience);

    return {
      artis: artisName,
      niche: influencer.niche,
      engagement_rate_est: influencer.er,
      audience_dominant: influencer.audience,
      cocok_untuk_umkm: isCompatible ? 'Ya' : 'Tidak',
      alasan: isCompatible 
        ? `Niche ${influencer.niche} sangat relevan dengan ${umkmType}. Audiens ${influencer.audience} cocok dengan target pasar Anda.`
        : `Niche ${influencer.niche} kurang relevan dengan ${umkmType}. Audiens mungkin tidak tertarget.`,
      perkiraan_biaya_endorse: costEstimate,
      potensi_dampak: impact,
      resiko: isCompatible 
        ? 'Risiko rendah - niche relevan dan engagement tinggi'
        : 'Risiko tinggi - mismatch audiens dan niche',
      confidence: isCompatible ? 0.85 : 0.45
    };
  }

  /**
   * Check compatibility between influencer niche and UMKM type
   */
  private static checkCompatibility(niche: string, umkmType: string): boolean {
    const compatibilityMap: Record<string, string[]> = {
      'kuliner': ['makanan', 'minuman', 'kafe', 'restoran', 'catering', 'snack', 'kopi'],
      'beauty': ['kosmetik', 'skincare', 'makeup', 'salon', 'perawatan'],
      'fashion': ['pakaian', 'baju', 'fashion', 'aksesoris', 'sepatu', 'tas'],
      'lifestyle': ['makanan', 'minuman', 'aksesoris', 'dekorasi', 'rumah', 'gadget'],
      'parenting': ['mainan', 'baju anak', 'perlengkapan bayi', 'edukasi'],
      'tech': ['gadget', 'elektronik', 'aksesoris hp', 'komputer']
    };

    const umkmLower = umkmType.toLowerCase();
    for (const [nicheKey, keywords] of Object.entries(compatibilityMap)) {
      if (niche.includes(nicheKey)) {
        return keywords.some(kw => umkmLower.includes(kw));
      }
    }

    return niche === 'lifestyle'; // Lifestyle is flexible
  }

  /**
   * Estimate endorsement cost based on tier
   */
  private static estimateEndorsementCost(tier: string, followers: string): string {
    const tierCosts: Record<string, string> = {
      'nano': 'Rp 100.000 - 500.000',
      'micro': 'Rp 500.000 - 2.000.000',
      'macro': 'Rp 2.000.000 - 10.000.000',
      'mega': 'Rp 10.000.000 - 50.000.000'
    };

    return tierCosts[tier] || 'Rp 500.000 - 2.000.000';
  }

  /**
   * Predict potential impact
   */
  private static predictImpact(er: string, targetAudience: string, influencerAudience: string): string {
    const erNum = parseFloat(er.replace('%', ''));
    
    if (erNum > 8) {
      return 'Naik 25-40% impressions, potensi konversi tinggi';
    } else if (erNum > 5) {
      return 'Naik 15-28% impressions, potensi konversi medium';
    } else if (erNum > 3) {
      return 'Naik 10-20% impressions, potensi konversi medium-low';
    } else {
      return 'Naik 5-15% impressions, potensi konversi rendah';
    }
  }

  /**
   * Analyze uploaded media (photo/video)
   */
  static analyzeMedia(
    imageDescription: string,
    brandType: string
  ): MediaAnalysis {
    const desc = imageDescription.toLowerCase();

    // Detect product type
    const jenisProduk = this.detectProductType(desc, brandType);

    // Analyze quality
    const kualitas = this.analyzeQuality(desc);

    // Detect ambiance
    const suasana = this.detectAmbiance(desc);

    // Detect color tone
    const tonalColor = this.detectColorTone(desc);

    // Platform recommendations
    const cocokUntuk = this.recommendPlatforms(desc, kualitas);

    // Improvement suggestions
    const rekomendasi = this.generateImprovements(desc, kualitas);

    // Visual score (0-100)
    const scoreVisual = this.calculateVisualScore(kualitas, suasana, tonalColor);

    return {
      jenisProduk,
      kualitasFoto: kualitas,
      suasana,
      tonalColor,
      cocokUntuk,
      rekomendasiPerbaikan: rekomendasi,
      scoreVisual
    };
  }

  private static detectProductType(desc: string, brandType: string): string {
    if (desc.includes('kopi') || desc.includes('coffee')) return 'Kopi/Minuman';
    if (desc.includes('makanan') || desc.includes('food')) return 'Makanan';
    if (desc.includes('baju') || desc.includes('pakaian')) return 'Fashion/Pakaian';
    if (desc.includes('skincare') || desc.includes('kosmetik')) return 'Beauty/Skincare';
    
    return brandType || 'Produk Umum';
  }

  private static analyzeQuality(desc: string): 'Sangat Baik' | 'Baik' | 'Cukup' | 'Perlu Perbaikan' {
    const positiveKeywords = ['clean', 'clear', 'bright', 'professional', 'sharp', 'detailed'];
    const negativeKeywords = ['blur', 'dark', 'messy', 'cluttered', 'poor', 'low quality'];

    const positiveCount = positiveKeywords.filter(kw => desc.includes(kw)).length;
    const negativeCount = negativeKeywords.filter(kw => desc.includes(kw)).length;

    if (positiveCount >= 3 && negativeCount === 0) return 'Sangat Baik';
    if (positiveCount >= 2 && negativeCount <= 1) return 'Baik';
    if (positiveCount >= 1 && negativeCount <= 2) return 'Cukup';
    return 'Perlu Perbaikan';
  }

  private static detectAmbiance(desc: string): string {
    if (desc.includes('clean') || desc.includes('minimalist')) return 'Clean & Minimalis';
    if (desc.includes('warm') || desc.includes('cozy')) return 'Warm & Cozy';
    if (desc.includes('rustic') || desc.includes('wooden')) return 'Rustic & Natural';
    if (desc.includes('modern') || desc.includes('industrial')) return 'Modern Industrial';
    if (desc.includes('colorful') || desc.includes('vibrant')) return 'Colorful & Vibrant';
    if (desc.includes('elegant') || desc.includes('luxury')) return 'Elegant & Premium';
    
    return 'Casual & Friendly';
  }

  private static detectColorTone(desc: string): string {
    if (desc.includes('warm')) return 'Warm Tone (Orange, Yellow, Brown)';
    if (desc.includes('cool')) return 'Cool Tone (Blue, Teal, Green)';
    if (desc.includes('neutral')) return 'Neutral Tone (White, Grey, Beige)';
    if (desc.includes('vibrant') || desc.includes('colorful')) return 'Vibrant (Multi-color)';
    
    return 'Balanced Tone';
  }

  private static recommendPlatforms(desc: string, quality: string): string[] {
    const platforms: string[] = [];

    if (quality === 'Sangat Baik' || quality === 'Baik') {
      platforms.push('Instagram Feed');
      platforms.push('Instagram Reels');
      platforms.push('TikTok');
    }

    if (desc.includes('product') || desc.includes('clear')) {
      platforms.push('Shopee/Tokopedia');
      platforms.push('Facebook Marketplace');
    }

    if (desc.includes('aesthetic') || desc.includes('professional')) {
      platforms.push('Pinterest');
    }

    return platforms.length > 0 ? platforms : ['Instagram Story', 'WhatsApp Status'];
  }

  private static generateImprovements(desc: string, quality: string): string[] {
    const improvements: string[] = [];

    if (quality === 'Perlu Perbaikan') {
      improvements.push('Tingkatkan pencahayaan (gunakan cahaya natural atau softbox)');
      improvements.push('Gunakan background yang bersih dan tidak ramai');
      improvements.push('Pastikan fokus tajam pada produk utama');
    }

    if (desc.includes('dark')) {
      improvements.push('Tambahkan pencahayaan - foto terlalu gelap');
    }

    if (desc.includes('blur')) {
      improvements.push('Gunakan tripod atau stabilizer untuk menghindari blur');
    }

    if (desc.includes('messy') || desc.includes('cluttered')) {
      improvements.push('Rapikan komposisi - terlalu banyak elemen yang mengganggu');
    }

    if (!desc.includes('product')) {
      improvements.push('Pastikan produk menjadi fokus utama dalam frame');
    }

    if (improvements.length === 0) {
      improvements.push('Foto sudah bagus! Pertimbangkan tambahkan props pendukung');
      improvements.push('Eksperimen dengan angle berbeda untuk variasi konten');
    }

    return improvements;
  }

  private static calculateVisualScore(
    quality: string,
    suasana: string,
    tonalColor: string
  ): number {
    let score = 50; // Base score

    // Quality contribution (max +40)
    if (quality === 'Sangat Baik') score += 40;
    else if (quality === 'Baik') score += 30;
    else if (quality === 'Cukup') score += 15;

    // Ambiance contribution (max +5)
    if (suasana.includes('Clean') || suasana.includes('Elegant')) score += 5;

    // Color tone contribution (max +5)
    if (tonalColor.includes('Warm') || tonalColor.includes('Vibrant')) score += 5;

    return Math.min(score, 100);
  }

  /**
   * Generate content calendar for 1-4 weeks
   */
  static generateContentCalendar(
    umkmType: string,
    duration: 1 | 2 | 4, // weeks
    startDate: Date = new Date()
  ): ContentIdea[] {
    const calendar: ContentIdea[] = [];
    const days = duration * 7;

    const contentTemplates = this.getContentTemplates(umkmType);

    for (let i = 0; i < days; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);

      // Skip Sundays (or make it special content)
      const dayOfWeek = date.getDay();
      const dayName = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][dayOfWeek];

      // Select content type based on day
      const contentType = this.selectContentType(dayOfWeek);
      const template = contentTemplates[i % contentTemplates.length];

      calendar.push({
        hari: dayName,
        tanggal: date.toLocaleDateString('id-ID'),
        jenisKonten: contentType,
        tema: template.tema,
        caption: template.caption,
        hashtags: template.hashtags,
        waktuPosting: this.getOptimalPostingTime(dayOfWeek)
      });
    }

    return calendar;
  }

  private static getContentTemplates(umkmType: string): any[] {
    const type = umkmType.toLowerCase();

    if (type.includes('kopi') || type.includes('kafe')) {
      return [
        { tema: 'Product Shot', caption: 'Secangkir kebahagiaan pagi hari ☕✨', hashtags: ['#kopisusu', '#coffeetime', '#umkmlokal'] },
        { tema: 'Behind the Scene', caption: 'Proses brewing kopi yang sempurna dimulai dari sini', hashtags: ['#bts', '#coffeelover', '#umkmindonesia'] },
        { tema: 'Customer Review', caption: 'Kata mereka tentang kopi kami 💛', hashtags: ['#testimoni', '#customerreview', '#kopilokal'] },
        { tema: 'Promo', caption: 'Promo spesial! Beli 2 gratis 1 khusus hari ini 🎉', hashtags: ['#promo', '#diskon', '#coffeeshop'] },
        { tema: 'Tips & Tricks', caption: 'Tips menyeduh kopi agar rasa maksimal', hashtags: ['#coffeetips', '#tipskopi', '#baristahome'] }
      ];
    }

    if (type.includes('makanan') || type.includes('kuliner')) {
      return [
        { tema: 'Product Showcase', caption: 'Hidangan spesial hari ini yang bikin nagih! 😋', hashtags: ['#kuliner', '#makananlokal', '#foodie'] },
        { tema: 'Resep', caption: 'Rahasia kelezatan ada di bumbu racikan sendiri 👨‍🍳', hashtags: ['#resepmasakan', '#umkmkuliner', '#masakanrumah'] },
        { tema: 'Customer Testimonial', caption: 'Terima kasih atas kepercayaannya 🙏', hashtags: ['#testimoni', '#pelanggansetia', '#umkmlokal'] },
        { tema: 'Flash Sale', caption: 'Flash sale 2 jam! Buruan order sebelum kehabisan 🔥', hashtags: ['#flashsale', '#promo', '#makananenak'] },
        { tema: 'Packaging', caption: 'Dikemas dengan rapi dan higienis untuk Anda', hashtags: ['#packaging', '#hygiene', '#umkmindonesia'] }
      ];
    }

    // Default template
    return [
      { tema: 'Product Highlight', caption: 'Produk unggulan kami yang wajib kamu coba!', hashtags: ['#umkmlokal', '#produklokal', '#supportlocal'] },
      { tema: 'Testimoni', caption: 'Kata mereka tentang produk kami 💕', hashtags: ['#testimoni', '#review', '#trustedshop'] },
      { tema: 'Promo', caption: 'Promo spesial minggu ini! Jangan sampai terlewat', hashtags: ['#promo', '#diskon', '#umkmindonesia'] },
      { tema: 'Behind the Scene', caption: 'Proses pembuatan dengan kualitas terbaik', hashtags: ['#bts', '#process', '#handmade'] },
      { tema: 'Tips', caption: 'Tips memilih produk yang tepat untuk kebutuhan Anda', hashtags: ['#tips', '#edukasi', '#infobermanfaat'] }
    ];
  }

  private static selectContentType(dayOfWeek: number): ContentIdea['jenisKonten'] {
    const schedule: Record<number, ContentIdea['jenisKonten']> = {
      0: 'Story', // Minggu - light content
      1: 'Foto', // Senin - fresh start
      2: 'Carousel', // Selasa - educational
      3: 'Reel', // Rabu - mid-week boost
      4: 'Tutorial', // Kamis - how-to
      5: 'Reel', // Jumat - high engagement
      6: 'Foto', // Sabtu - casual
    };

    return schedule[dayOfWeek] || 'Foto';
  }

  private static getOptimalPostingTime(dayOfWeek: number): string {
    // Based on Instagram engagement research
    const weekdayTimes = ['08:00', '12:00', '17:00', '19:00'];
    const weekendTimes = ['10:00', '14:00', '18:00', '20:00'];

    const times = (dayOfWeek === 0 || dayOfWeek === 6) ? weekendTimes : weekdayTimes;
    return times[Math.floor(Math.random() * times.length)];
  }
}
