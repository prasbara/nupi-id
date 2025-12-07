import { useState } from 'react';
import { Upload, Instagram, TrendingUp, Calendar, Sparkles, Copy, Check, Download, X, Image as ImageIcon, Video } from 'lucide-react';
import { toast } from 'sonner@2.0.3';
import { Breadcrumb } from '../ui/Breadcrumb';
import { SocialMediaEngine, InfluencerAnalysis, MediaAnalysis, ContentIdea } from '../../utils/socialMediaEngine';
import { querySocialMediaAI } from '../../utils/groqClient';

export function SocialMediaPage() {
  const [activeSection, setActiveSection] = useState<'caption' | 'influencer' | 'content'>('caption');
  
  // Caption Generator State
  const [imageDescription, setImageDescription] = useState('');
  const [brandType, setBrandType] = useState('');
  const [tone, setTone] = useState<'friendly' | 'professional' | 'premium'>('friendly');
  const [captions, setCaptions] = useState<{ soft: string; hard: string; story: string; hashtags: string } | null>(null);
  const [loadingCaptions, setLoadingCaptions] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState<string | null>(null);
  
  // NEW: File upload state
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadedFilePreview, setUploadedFilePreview] = useState<string | null>(null);
  const [uploadedFileType, setUploadedFileType] = useState<'image' | 'video' | null>(null);
  const [analyzingFile, setAnalyzingFile] = useState(false);

  // Influencer Analyzer State
  const [artisName, setArtisName] = useState('');
  const [umkmType, setUmkmType] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [influencerAnalysis, setInfluencerAnalysis] = useState<InfluencerAnalysis | null>(null);
  const [influencerInsight, setInfluencerInsight] = useState('');
  const [loadingInfluencer, setLoadingInfluencer] = useState(false);

  // Content Planner State
  const [contentDuration, setContentDuration] = useState<1 | 2 | 4>(1);
  const [contentCalendar, setContentCalendar] = useState<ContentIdea[]>([]);
  const [contentStrategy, setContentStrategy] = useState('');
  const [loadingContent, setLoadingContent] = useState(false);

  /**
   * CAPTION GENERATOR
   */
  // NEW: Handle file upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    const validImageTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const validVideoTypes = ['video/mp4', 'video/mov', 'video/avi', 'video/quicktime'];
    
    const isImage = validImageTypes.includes(file.type);
    const isVideo = validVideoTypes.includes(file.type);

    if (!isImage && !isVideo) {
      toast.error('Format tidak didukung', {
        description: 'Upload foto (JPG, PNG, WEBP) atau video (MP4, MOV, AVI)'
      });
      return;
    }

    // Validate file size (max 10MB for images, 50MB for videos)
    const maxSize = isImage ? 10 * 1024 * 1024 : 50 * 1024 * 1024;
    if (file.size > maxSize) {
      toast.error('File terlalu besar', {
        description: `Maksimal ${isImage ? '10MB' : '50MB'} untuk ${isImage ? 'foto' : 'video'}`
      });
      return;
    }

    // Create preview URL
    const previewUrl = URL.createObjectURL(file);
    setUploadedFile(file);
    setUploadedFilePreview(previewUrl);
    setUploadedFileType(isImage ? 'image' : 'video');

    toast.success('File berhasil diupload!', {
      description: `${file.name} siap untuk dianalisis`
    });

    // Auto-analyze the file
    await analyzeUploadedFile(file, isImage ? 'image' : 'video');
  };

  // NEW: Analyze uploaded file with AI
  const analyzeUploadedFile = async (file: File, type: 'image' | 'video') => {
    setAnalyzingFile(true);

    try {
      // Convert file to base64 for AI analysis
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = reader.result as string;
        
        // Call AI to describe the image/video
        const aiDescription = await querySocialMediaAI('image_video_analysis', {
          fileType: type,
          fileName: file.name,
          fileSize: (file.size / 1024).toFixed(2) + ' KB',
          base64Preview: base64.substring(0, 1000) // Send truncated preview
        });

        // Auto-fill the description
        setImageDescription(aiDescription);
        
        toast.success(`${type === 'image' ? 'Foto' : 'Video'} berhasil dianalisis!`, {
          description: 'Deskripsi otomatis telah dibuat'
        });
      };

      reader.readAsDataURL(file);
    } catch (error) {
      console.error('Error analyzing file:', error);
      toast.error('Gagal menganalisis file', {
        description: 'Silakan tambahkan deskripsi manual'
      });
    } finally {
      setAnalyzingFile(false);
    }
  };

  // NEW: Remove uploaded file
  const handleRemoveFile = () => {
    if (uploadedFilePreview) {
      URL.revokeObjectURL(uploadedFilePreview);
    }
    setUploadedFile(null);
    setUploadedFilePreview(null);
    setUploadedFileType(null);
    
    toast.info('File dihapus', {
      description: 'Upload file baru atau tambahkan deskripsi manual'
    });
  };

  const handleGenerateCaptions = async () => {
    if (!imageDescription.trim()) {
      toast.error('Input required', {
        description: 'Masukkan deskripsi foto/produk terlebih dahulu'
      });
      return;
    }

    setLoadingCaptions(true);

    try {
      // Call AI
      const aiResponse = await querySocialMediaAI('caption_generation', {
        imageDescription,
        brandType: brandType || 'UMKM Lokal',
        tone
      });

      // Parse response
      const softMatch = aiResponse.match(/\[SOFT SELLING\]\*\*\n([\s\S]*?)(?=\n\*\*\[HARD SELLING\]|\n\*\*\[HASHTAGS\]|$)/i);
      const hardMatch = aiResponse.match(/\[HARD SELLING\]\*\*\n([\s\S]*?)(?=\n\*\*\[STORYTELLING\]|\n\*\*\[HASHTAGS\]|$)/i);
      const storyMatch = aiResponse.match(/\[STORYTELLING\]\*\*\n([\s\S]*?)(?=\n\*\*\[HASHTAGS\]|$)/i);
      const hashtagsMatch = aiResponse.match(/\[HASHTAGS\]\*\*\n([\s\S]*?)$/i);

      setCaptions({
        soft: softMatch ? softMatch[1].trim() : 'Caption soft selling...',
        hard: hardMatch ? hardMatch[1].trim() : 'Caption hard selling...',
        story: storyMatch ? storyMatch[1].trim() : 'Caption storytelling...',
        hashtags: hashtagsMatch ? hashtagsMatch[1].trim() : '#umkmlokal #produklokal'
      });

      toast.success('Caption berhasil dibuat!', {
        description: '3 variasi caption siap digunakan'
      });
    } catch (error) {
      console.error('Error generating captions:', error);
      toast.error('Gagal generate caption', {
        description: 'Silakan coba lagi'
      });
    } finally {
      setLoadingCaptions(false);
    }
  };

  const handleCopyCaption = (type: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCaption(type);
    toast.success('Caption copied!', {
      description: 'Caption sudah disalin ke clipboard'
    });
    setTimeout(() => setCopiedCaption(null), 2000);
  };

  /**
   * INFLUENCER ANALYZER
   */
  const handleAnalyzeInfluencer = async () => {
    if (!artisName.trim() || !umkmType.trim()) {
      toast.error('Input required', {
        description: 'Isi nama artis dan jenis UMKM terlebih dahulu'
      });
      return;
    }

    setLoadingInfluencer(true);

    try {
      // Local analysis
      const analysis = SocialMediaEngine.analyzeInfluencer(
        artisName,
        umkmType,
        targetAudience || 'Umum'
      );
      setInfluencerAnalysis(analysis);

      // AI insights
      const aiInsight = await querySocialMediaAI('influencer_analysis', {
        artis: artisName,
        umkmType,
        targetAudience: targetAudience || 'Umum',
        analysis
      });

      setInfluencerInsight(aiInsight);

      toast.success('Analisis selesai!', {
        description: `${analysis.artis} ${analysis.cocok_untuk_umkm === 'Ya' ? 'cocok' : 'kurang cocok'} untuk UMKM Anda`
      });
    } catch (error) {
      console.error('Error analyzing influencer:', error);
      toast.error('Gagal analisis', {
        description: 'Silakan coba lagi'
      });
    } finally {
      setLoadingInfluencer(false);
    }
  };

  /**
   * CONTENT PLANNER
   */
  const handleGenerateContentPlan = async () => {
    if (!umkmType.trim()) {
      toast.error('Input required', {
        description: 'Isi jenis UMKM terlebih dahulu'
      });
      return;
    }

    setLoadingContent(true);

    try {
      // Generate calendar
      const calendar = SocialMediaEngine.generateContentCalendar(
        umkmType,
        contentDuration
      );
      setContentCalendar(calendar);

      // Get AI strategy
      const aiStrategy = await querySocialMediaAI('content_planning', {
        umkmType,
        targetAudience: targetAudience || 'Umum',
        duration: contentDuration,
        calendar: calendar.slice(0, 7) // Only send 1 week sample
      });

      setContentStrategy(aiStrategy);

      toast.success('Content plan siap!', {
        description: `${calendar.length} konten ideas untuk ${contentDuration} minggu`
      });
    } catch (error) {
      console.error('Error generating content plan:', error);
      toast.error('Gagal generate', {
        description: 'Silakan coba lagi'
      });
    } finally {
      setLoadingContent(false);
    }
  };

  const handleExportCalendar = () => {
    if (contentCalendar.length === 0) {
      toast.error('Tidak ada data', {
        description: 'Generate content plan terlebih dahulu'
      });
      return;
    }

    // Create CSV content
    const csvContent = [
      'Hari,Tanggal,Jenis Konten,Tema,Caption,Hashtags,Waktu Posting',
      ...contentCalendar.map(c => 
        `${c.hari},${c.tanggal},${c.jenisKonten},${c.tema},"${c.caption}","${c.hashtags.join(' ')}",${c.waktuPosting}`
      )
    ].join('\n');

    // Download
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `content-plan-${contentDuration}week.csv`;
    a.click();

    toast.success('Exported!', {
      description: 'Content calendar berhasil di-download'
    });
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      {/* Breadcrumb */}
      <Breadcrumb
        items={[
          { label: 'Dashboard', onClick: () => window.location.href = '/' },
          { label: 'Social Media AI' }
        ]}
      />

      {/* Header */}
      <div className="mb-8">
        <h1 className="text-gray-900 mb-2">Social Media AI</h1>
        <p className="text-gray-600">
          Caption generator, influencer analyzer, dan content planner untuk UMKM
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-4 mb-8 border-b border-gray-200">
        <button
          onClick={() => setActiveSection('caption')}
          className={`px-6 py-3 transition-colors relative ${
            activeSection === 'caption'
              ? 'text-indigo-600'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <div className="flex items-center gap-2">
            <Instagram className="w-5 h-5" />
            <span style={{ fontWeight: activeSection === 'caption' ? 600 : 400 }}>
              Caption Generator
            </span>
          </div>
          {activeSection === 'caption' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600"></div>
          )}
        </button>

        <button
          onClick={() => setActiveSection('influencer')}
          className={`px-6 py-3 transition-colors relative ${
            activeSection === 'influencer'
              ? 'text-indigo-600'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            <span style={{ fontWeight: activeSection === 'influencer' ? 600 : 400 }}>
              Influencer Analyzer
            </span>
          </div>
          {activeSection === 'influencer' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600"></div>
          )}
        </button>

        <button
          onClick={() => setActiveSection('content')}
          className={`px-6 py-3 transition-colors relative ${
            activeSection === 'content'
              ? 'text-indigo-600'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            <span style={{ fontWeight: activeSection === 'content' ? 600 : 400 }}>
              Content Planner
            </span>
          </div>
          {activeSection === 'content' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600"></div>
          )}
        </button>
      </div>

      {/* Caption Generator Section */}
      {activeSection === 'caption' && (
        <div className="space-y-6">
          {/* NEW: File Upload Section */}
          <div className="bg-gradient-to-br from-indigo-50 to-purple-50 rounded-2xl p-8 border border-indigo-200 shadow-sm">
            <h3 className="text-gray-900 mb-4">Upload Foto/Video Produk</h3>
            <p className="text-gray-600 text-sm mb-6">
              Upload foto atau video produk Anda, AI akan otomatis menganalisis dan membuat deskripsi
            </p>

            {/* Upload Area or Preview */}
            {!uploadedFilePreview ? (
              <label className="block">
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <div className="border-2 border-dashed border-indigo-300 rounded-xl p-12 text-center cursor-pointer hover:border-indigo-500 hover:bg-indigo-50/50 transition-all">
                  <Upload className="w-12 h-12 mx-auto text-indigo-400 mb-4" />
                  <p className="text-gray-900 mb-2" style={{ fontWeight: 600 }}>
                    Click to upload atau drag & drop
                  </p>
                  <p className="text-gray-500 text-sm">
                    Foto: JPG, PNG, WEBP (max 10MB)
                    <br />
                    Video: MP4, MOV, AVI (max 50MB)
                  </p>
                </div>
              </label>
            ) : (
              <div className="relative">
                {/* Preview */}
                <div className="relative rounded-xl overflow-hidden bg-gray-100">
                  {uploadedFileType === 'image' ? (
                    <img
                      src={uploadedFilePreview}
                      alt="Preview"
                      className="w-full h-80 object-contain"
                    />
                  ) : (
                    <video
                      src={uploadedFilePreview}
                      controls
                      className="w-full h-80"
                    />
                  )}
                  
                  {/* Remove Button */}
                  <button
                    onClick={handleRemoveFile}
                    className="absolute top-4 right-4 p-2 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors shadow-lg"
                  >
                    <X className="w-5 h-5" />
                  </button>

                  {/* Analyzing Overlay */}
                  {analyzingFile && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                      <div className="bg-white rounded-xl p-6 text-center">
                        <Sparkles className="w-8 h-8 mx-auto text-indigo-600 mb-3 animate-pulse" />
                        <p className="text-gray-900" style={{ fontWeight: 600 }}>
                          AI sedang menganalisis...
                        </p>
                        <p className="text-gray-600 text-sm mt-1">
                          Membuat deskripsi otomatis
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* File Info */}
                <div className="mt-4 flex items-center gap-3 text-sm">
                  {uploadedFileType === 'image' ? (
                    <ImageIcon className="w-5 h-5 text-indigo-600" />
                  ) : (
                    <Video className="w-5 h-5 text-indigo-600" />
                  )}
                  <span className="text-gray-700">
                    {uploadedFile?.name} • {((uploadedFile?.size || 0) / 1024 / 1024).toFixed(2)} MB
                  </span>
                  <span className="ml-auto px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs" style={{ fontWeight: 600 }}>
                    ✓ Uploaded
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Input Card */}
          <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-sm">
            <h3 className="text-gray-900 mb-6">Generate Caption dari Foto Produk</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-gray-700 mb-2" style={{ fontWeight: 500 }}>
                  Deskripsi Foto/Produk
                </label>
                <textarea
                  value={imageDescription}
                  onChange={(e) => setImageDescription(e.target.value)}
                  placeholder="Contoh: Foto kopi susu aren dengan latte art cantik, background wooden table, pencahayaan natural..."
                  rows={4}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-700 mb-2" style={{ fontWeight: 500 }}>
                    Jenis Brand/Produk
                  </label>
                  <input
                    type="text"
                    value={brandType}
                    onChange={(e) => setBrandType(e.target.value)}
                    placeholder="Contoh: Kopi Susu Aren"
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-gray-700 mb-2" style={{ fontWeight: 500 }}>
                    Tone of Voice
                  </label>
                  <select
                    value={tone}
                    onChange={(e) => setTone(e.target.value as any)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="friendly">Friendly & Casual</option>
                    <option value="professional">Professional</option>
                    <option value="premium">Premium & Elegant</option>
                  </select>
                </div>
              </div>

              <button
                onClick={handleGenerateCaptions}
                disabled={loadingCaptions}
                className="w-full px-6 py-4 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="flex items-center justify-center gap-2">
                  <Sparkles className="w-5 h-5" />
                  <span style={{ fontWeight: 600 }}>
                    {loadingCaptions ? 'Generating...' : 'Generate 3 Captions'}
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Caption Results */}
          {captions && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Soft Selling */}
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl p-6 border border-blue-200">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-gray-900" style={{ fontWeight: 600 }}>Soft Selling</h4>
                  <button
                    onClick={() => handleCopyCaption('soft', `${captions.soft}\n\n${captions.hashtags}`)}
                    className="p-2 hover:bg-white/50 rounded-lg transition-colors"
                  >
                    {copiedCaption === 'soft' ? (
                      <Check className="w-5 h-5 text-green-600" />
                    ) : (
                      <Copy className="w-5 h-5 text-gray-600" />
                    )}
                  </button>
                </div>
                <p className="text-gray-700 text-sm whitespace-pre-wrap mb-4">{captions.soft}</p>
                <p className="text-xs text-gray-500">{captions.hashtags}</p>
              </div>

              {/* Hard Selling */}
              <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-2xl p-6 border border-green-200">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-gray-900" style={{ fontWeight: 600 }}>Hard Selling</h4>
                  <button
                    onClick={() => handleCopyCaption('hard', `${captions.hard}\n\n${captions.hashtags}`)}
                    className="p-2 hover:bg-white/50 rounded-lg transition-colors"
                  >
                    {copiedCaption === 'hard' ? (
                      <Check className="w-5 h-5 text-green-600" />
                    ) : (
                      <Copy className="w-5 h-5 text-gray-600" />
                    )}
                  </button>
                </div>
                <p className="text-gray-700 text-sm whitespace-pre-wrap mb-4">{captions.hard}</p>
                <p className="text-xs text-gray-500">{captions.hashtags}</p>
              </div>

              {/* Storytelling */}
              <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-2xl p-6 border border-purple-200">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-gray-900" style={{ fontWeight: 600 }}>Storytelling</h4>
                  <button
                    onClick={() => handleCopyCaption('story', `${captions.story}\n\n${captions.hashtags}`)}
                    className="p-2 hover:bg-white/50 rounded-lg transition-colors"
                  >
                    {copiedCaption === 'story' ? (
                      <Check className="w-5 h-5 text-green-600" />
                    ) : (
                      <Copy className="w-5 h-5 text-gray-600" />
                    )}
                  </button>
                </div>
                <p className="text-gray-700 text-sm whitespace-pre-wrap mb-4">{captions.story}</p>
                <p className="text-xs text-gray-500">{captions.hashtags}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Influencer Analyzer Section */}
      {activeSection === 'influencer' && (
        <div className="space-y-6">
          {/* Input Card */}
          <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-sm">
            <h3 className="text-gray-900 mb-6">Analisis Kelayakan Endorsement</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-gray-700 mb-2" style={{ fontWeight: 500 }}>
                  Nama Artis/Influencer
                </label>
                <input
                  type="text"
                  value={artisName}
                  onChange={(e) => setArtisName(e.target.value)}
                  placeholder="Contoh: Rachel Vennya, Tanboy Kun, Tasya Farasya"
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-700 mb-2" style={{ fontWeight: 500 }}>
                    Jenis UMKM Anda
                  </label>
                  <input
                    type="text"
                    value={umkmType}
                    onChange={(e) => setUmkmType(e.target.value)}
                    placeholder="Contoh: Kafe, Fashion, Skincare"
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-gray-700 mb-2" style={{ fontWeight: 500 }}>
                    Target Audiens (Optional)
                  </label>
                  <input
                    type="text"
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value)}
                    placeholder="Contoh: Mahasiswa 18-25"
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <button
                onClick={handleAnalyzeInfluencer}
                disabled={loadingInfluencer}
                className="w-full px-6 py-4 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="flex items-center justify-center gap-2">
                  <TrendingUp className="w-5 h-5" />
                  <span style={{ fontWeight: 600 }}>
                    {loadingInfluencer ? 'Analyzing...' : 'Analisis Influencer'}
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Analysis Results */}
          {influencerAnalysis && (
            <div className="space-y-6">
              {/* Quick Stats */}
              <div className={`rounded-2xl p-8 border-2 ${
                influencerAnalysis.cocok_untuk_umkm === 'Ya'
                  ? 'bg-gradient-to-br from-green-50 to-emerald-50 border-green-300'
                  : 'bg-gradient-to-br from-red-50 to-orange-50 border-red-300'
              }`}>
                <div className="flex items-start justify-between mb-6">
                  <div>
                    <h3 className="text-gray-900 mb-2">{influencerAnalysis.artis}</h3>
                    <p className="text-gray-600">Niche: {influencerAnalysis.niche}</p>
                  </div>
                  <div className={`px-4 py-2 rounded-full ${
                    influencerAnalysis.cocok_untuk_umkm === 'Ya'
                      ? 'bg-green-100 text-green-700'
                      : 'bg-red-100 text-red-700'
                  }`}>
                    <span style={{ fontWeight: 600 }}>
                      {influencerAnalysis.cocok_untuk_umkm === 'Ya' ? 'Cocok' : 'Kurang Cocok'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white/60 rounded-xl p-4">
                    <p className="text-xs text-gray-600 mb-1">Engagement Rate</p>
                    <p className="text-gray-900" style={{ fontWeight: 600 }}>{influencerAnalysis.engagement_rate_est}</p>
                  </div>
                  <div className="bg-white/60 rounded-xl p-4">
                    <p className="text-xs text-gray-600 mb-1">Audiens Dominan</p>
                    <p className="text-gray-900" style={{ fontWeight: 600 }}>{influencerAnalysis.audience_dominant}</p>
                  </div>
                  <div className="bg-white/60 rounded-xl p-4">
                    <p className="text-xs text-gray-600 mb-1">Estimasi Biaya</p>
                    <p className="text-gray-900" style={{ fontWeight: 600 }}>{influencerAnalysis.perkiraan_biaya_endorse}</p>
                  </div>
                </div>

                <div className="mt-6 space-y-3">
                  <div className="bg-white/60 rounded-xl p-4">
                    <p className="text-xs text-gray-600 mb-2">Alasan</p>
                    <p className="text-gray-700 text-sm">{influencerAnalysis.alasan}</p>
                  </div>
                  <div className="bg-white/60 rounded-xl p-4">
                    <p className="text-xs text-gray-600 mb-2">Potensi Dampak</p>
                    <p className="text-gray-700 text-sm">{influencerAnalysis.potensi_dampak}</p>
                  </div>
                  <div className="bg-white/60 rounded-xl p-4">
                    <p className="text-xs text-gray-600 mb-2">Resiko</p>
                    <p className="text-gray-700 text-sm">{influencerAnalysis.resiko}</p>
                  </div>
                </div>
              </div>

              {/* AI Insights */}
              {influencerInsight && (
                <div className="bg-white rounded-2xl p-8 border border-gray-200">
                  <h4 className="text-gray-900 mb-4" style={{ fontWeight: 600 }}>AI Strategic Insights</h4>
                  <div className="prose prose-sm max-w-none text-gray-700">
                    <div className="whitespace-pre-wrap">{influencerInsight}</div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Content Planner Section */}
      {activeSection === 'content' && (
        <div className="space-y-6">
          {/* Input Card */}
          <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-sm">
            <h3 className="text-gray-900 mb-6">Generate Content Calendar</h3>
            
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-700 mb-2" style={{ fontWeight: 500 }}>
                    Jenis UMKM
                  </label>
                  <input
                    type="text"
                    value={umkmType}
                    onChange={(e) => setUmkmType(e.target.value)}
                    placeholder="Contoh: Kafe, Makanan, Fashion"
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-gray-700 mb-2" style={{ fontWeight: 500 }}>
                    Durasi Konten
                  </label>
                  <select
                    value={contentDuration}
                    onChange={(e) => setContentDuration(parseInt(e.target.value) as any)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value={1}>1 Minggu (7 konten)</option>
                    <option value={2}>2 Minggu (14 konten)</option>
                    <option value={4}>1 Bulan (28 konten)</option>
                  </select>
                </div>
              </div>

              <button
                onClick={handleGenerateContentPlan}
                disabled={loadingContent}
                className="w-full px-6 py-4 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="flex items-center justify-center gap-2">
                  <Calendar className="w-5 h-5" />
                  <span style={{ fontWeight: 600 }}>
                    {loadingContent ? 'Generating...' : 'Generate Content Plan'}
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Calendar Results */}
          {contentCalendar.length > 0 && (
            <div className="space-y-6">
              {/* Export Button */}
              <div className="flex justify-end">
                <button
                  onClick={handleExportCalendar}
                  className="px-6 py-3 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-colors shadow-sm"
                >
                  <div className="flex items-center gap-2">
                    <Download className="w-5 h-5" />
                    <span style={{ fontWeight: 600 }}>Export CSV</span>
                  </div>
                </button>
              </div>

              {/* Content Calendar */}
              <div className="bg-white rounded-2xl p-8 border border-gray-200">
                <h4 className="text-gray-900 mb-6" style={{ fontWeight: 600 }}>
                  Content Calendar - {contentDuration} Minggu
                </h4>

                <div className="space-y-3">
                  {contentCalendar.map((content, index) => (
                    <div
                      key={index}
                      className="flex items-start gap-4 p-4 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex-shrink-0 w-20 text-center">
                        <p className="text-xs text-gray-500">{content.hari}</p>
                        <p className="text-sm text-gray-900" style={{ fontWeight: 600 }}>
                          {content.tanggal}
                        </p>
                      </div>

                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className={`px-3 py-1 rounded-full text-xs ${
                            content.jenisKonten === 'Reel' ? 'bg-purple-100 text-purple-700' :
                            content.jenisKonten === 'Carousel' ? 'bg-blue-100 text-blue-700' :
                            content.jenisKonten === 'Tutorial' ? 'bg-green-100 text-green-700' :
                            'bg-gray-100 text-gray-700'
                          }`} style={{ fontWeight: 600 }}>
                            {content.jenisKonten}
                          </span>
                          <p className="text-sm text-gray-900" style={{ fontWeight: 600 }}>
                            {content.tema}
                          </p>
                        </div>
                        <p className="text-sm text-gray-600 mb-2">{content.caption}</p>
                        <p className="text-xs text-gray-500">
                          {content.hashtags.join(' ')} • Posting: {content.waktuPosting}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* AI Strategy */}
              {contentStrategy && (
                <div className="bg-gradient-to-br from-indigo-50 to-purple-50 rounded-2xl p-8 border border-indigo-200">
                  <h4 className="text-gray-900 mb-4" style={{ fontWeight: 600 }}>AI Content Strategy</h4>
                  <div className="prose prose-sm max-w-none text-gray-700">
                    <div className="whitespace-pre-wrap">{contentStrategy}</div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default SocialMediaPage;