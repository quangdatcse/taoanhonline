
import React, { useState } from 'react';
import { ImageSettings } from '@/types/imageGenerator';
import { useImageGenerator } from '@/hooks/useImageGenerator';
import ImageSettingsPanel from './ImageSettingsPanel';
import ImagePreviewPanel from './ImagePreviewPanel';
import BatchImageGenerator from './BatchImageGenerator';
import Footer from './Footer';

const ArticleImageGenerator = () => {
  const [settings, setSettings] = useState<ImageSettings>({
    title: '',
    width: 800,
    height: 800,
    backgroundColor: '#3B82F6',
    textColor: '#FFFFFF',
    logoFile: null,
    logoUrl: '',
    backgroundImageFile: null,
    backgroundImageUrl: '',
    backgroundUrlInput: '',
    frameFile: null,
    frameUrl: '',
    showTitle: true,
    showLogo: true,
    showLocationInfo: false,
    locationName: '',
    latitude: '',
    longitude: '',
    elevation: '',
    weatherInfo: '',
    designStyle: 'modern',
    textPosition: 'bottom',
    logoPosition: 'topRight',
    logoSize: 50,
    fontSize: 48,
    phoneNumber: '',
    showPhoneNumber: false,
    phoneFontSize: 24,
    enableOverlay: true, // Mặc định bật overlay
    googleMapsUrl: '' // Google Maps URL
  });
  
  const [backgroundInputMethod, setBackgroundInputMethod] = useState<'upload' | 'url'>('upload');
  const [mode, setMode] = useState<'single' | 'batch'>('single');

  const {
    isGenerating,
    generatedImageUrl,
    canvasRef,
    generateImage,
    downloadImage,
    downloadImageWebP,
    downloadImageJPEG,
    downloadImagePNG
  } = useImageGenerator();

  const handleGenerateImage = () => {
    generateImage(settings);
  };

  const handleDownloadImage = (format: 'png' | 'jpeg' | 'webp', quality?: number) => {
    switch (format) {
      case 'webp':
        downloadImageWebP(settings, quality);
        break;
      case 'jpeg':
        downloadImageJPEG(settings, quality);
        break;
      default:
        downloadImagePNG(settings);
    }
  };

  // Show batch generator if in batch mode
  if (mode === 'batch') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <BatchImageGenerator 
          baseSettings={settings}
          onBack={() => setMode('single')}
        />
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-4 mb-4">
            <h1 className="text-4xl font-bold text-gray-800">
              TOOL TẠO ẢNH NHANH BY QUANG ĐẠT
            </h1>
            <button
              onClick={() => setMode('batch')}
              className="px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg font-semibold hover:from-purple-700 hover:to-pink-700 transform hover:scale-105 transition-all duration-200 shadow-lg"
            >
              🚀 Tạo hàng loạt
            </button>
          </div>
          <p className="text-xl text-gray-600">
            Tạo ảnh đại diện chuyên nghiệp với thông tin vị trí từ Google Maps
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <ImageSettingsPanel
            settings={settings}
            setSettings={setSettings}
            backgroundInputMethod={backgroundInputMethod}
            setBackgroundInputMethod={setBackgroundInputMethod}
          />

          <ImagePreviewPanel
            generatedImageUrl={generatedImageUrl}
            settings={settings}
            onDownloadImage={handleDownloadImage}
            onGenerateImage={handleGenerateImage}
            isGenerating={isGenerating}
          />
        </div>

        <canvas
          ref={canvasRef}
          style={{ display: 'none' }}
        />
      </div>
      
      <Footer />
    </div>
  );
};

export default ArticleImageGenerator;
