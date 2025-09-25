import React, { useState, useRef } from 'react';
import { BatchGenerationSettings, BatchImageItem, ImageSettings } from '@/types/imageGenerator';
import { useImageGenerator } from '@/hooks/useImageGenerator';
import { useImageHandler } from '@/hooks/useImageHandler';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Checkbox } from '@/components/ui/checkbox';
import { Trash2, Download, Upload, FileImage, Copy, ClipboardPaste, Image, Link, Settings, Archive } from 'lucide-react';
import { toast } from 'sonner';
import JSZip from 'jszip';

interface BatchImageGeneratorProps {
  baseSettings: ImageSettings;
  onBack: () => void;
}

const BatchImageGenerator: React.FC<BatchImageGeneratorProps> = ({ baseSettings, onBack }) => {
  const multipleFileInputRef = useRef<HTMLInputElement>(null);
  const [batchSettings, setBatchSettings] = useState<BatchGenerationSettings>({
    baseSettings,
    items: [],
    fileNamePrefix: 'tên sản phẩm',
    generateWithIndex: true
  });
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentProgress, setCurrentProgress] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  
  const { canvasRef, generateImageForBatch } = useImageGenerator();

  // Generate framed image with specified dimensions
  const generateFramedImageForBatch = async (originalImageUrl: string, settings: ImageSettings): Promise<string | null> => {
    try {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      // Set canvas to specified dimensions
      canvas.width = settings.width;
      canvas.height = settings.height;

      return new Promise((resolve) => {
        const img = document.createElement('img');
        img.onload = () => {
          // If there's a frame, we need to leave space for it
          if (settings.frameUrl) {
            const frameImg = document.createElement('img');
            frameImg.onload = () => {
              // Fixed frame thickness of 20px
              const frameThickness = 20;
              
              // Calculate inner area for the image (leaving space for frame)
              const innerWidth = settings.width - (frameThickness * 2);
              const innerHeight = settings.height - (frameThickness * 2);
              const innerX = frameThickness;
              const innerY = frameThickness;
              
              // Calculate image positioning within inner area (crop to fill)
              const innerRatio = innerWidth / innerHeight;
              const imageRatio = img.naturalWidth / img.naturalHeight;
              
              let drawWidth, drawHeight, offsetX, offsetY;
              
              if (imageRatio > innerRatio) {
                // Image is wider - fit to inner height and crop sides
                drawHeight = innerHeight;
                drawWidth = drawHeight * imageRatio;
                offsetX = innerX + (innerWidth - drawWidth) / 2;
                offsetY = innerY;
              } else {
                // Image is taller - fit to inner width and crop top/bottom
                drawWidth = innerWidth;
                drawHeight = drawWidth / imageRatio;
                offsetX = innerX;
                offsetY = innerY + (innerHeight - drawHeight) / 2;
              }
              
              // Fill background with white first
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, settings.width, settings.height);
              
              // Draw the image in the inner area
              ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
              
              // Draw frame over the entire canvas
              ctx.drawImage(frameImg, 0, 0, settings.width, settings.height);
              
              resolve(canvas.toDataURL('image/webp', 0.95));
            };
            frameImg.onerror = () => {
              // If frame fails to load, just draw image without frame
              const canvasRatio = settings.width / settings.height;
              const imageRatio = img.naturalWidth / img.naturalHeight;
              
              let drawWidth, drawHeight, offsetX = 0, offsetY = 0;
              
              if (imageRatio > canvasRatio) {
                drawHeight = settings.height;
                drawWidth = drawHeight * imageRatio;
                offsetX = (settings.width - drawWidth) / 2;
              } else {
                drawWidth = settings.width;
                drawHeight = drawWidth / imageRatio;
                offsetY = (settings.height - drawHeight) / 2;
              }
              
              ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
              resolve(canvas.toDataURL('image/webp', 0.95));
            };
            frameImg.src = settings.frameUrl;
          } else {
            // No frame - use full canvas for image
            const canvasRatio = settings.width / settings.height;
            const imageRatio = img.naturalWidth / img.naturalHeight;
            
            let drawWidth, drawHeight, offsetX = 0, offsetY = 0;
            
            if (imageRatio > canvasRatio) {
              // Image is wider - crop sides
              drawHeight = settings.height;
              drawWidth = drawHeight * imageRatio;
              offsetX = (settings.width - drawWidth) / 2;
            } else {
              // Image is taller - crop top/bottom
              drawWidth = settings.width;
              drawHeight = drawWidth / imageRatio;
              offsetY = (settings.height - drawHeight) / 2;
            }
            
            // Draw the image as background (full canvas, cropped and centered)
            ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
            resolve(canvas.toDataURL('image/webp', 0.95));
          }
        };
        img.onerror = () => resolve(null);
        img.src = originalImageUrl;
      });
    } catch (error) {
      console.error('Error generating framed image:', error);
      return null;
    }
  };
  
  // Create setter function for settings
  const setSettings = (newSettings: ImageSettings | ((prev: ImageSettings) => ImageSettings)) => {
    if (typeof newSettings === 'function') {
      setBatchSettings(prev => ({
        ...prev,
        baseSettings: newSettings(prev.baseSettings)
      }));
    } else {
      setBatchSettings(prev => ({
        ...prev,
        baseSettings: newSettings
      }));
    }
  };

  const imageHandler = useImageHandler(batchSettings.baseSettings, setSettings);

  // Handle multiple image upload
  const handleMultipleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const newItems: BatchImageItem[] = [];
    let processedCount = 0;

    Array.from(files).forEach((file, index) => {
      if (!file.type.startsWith('image/')) {
        toast.error(`File ${file.name} không phải là ảnh`);
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const imageUrl = e.target?.result as string;
        const newItem: BatchImageItem = {
          id: `img_${Date.now()}_${index}`,
          title: file.name.replace(/\.[^/.]+$/, ''), // Remove file extension
          originalImageFile: file,
          originalImageUrl: imageUrl,
          phoneNumber: '',
          locationName: '',
          status: 'pending'
        };
        
        newItems.push(newItem);
        processedCount++;

        // When all files are processed, update state
        if (processedCount === files.length) {
          setBatchSettings(prev => ({
            ...prev,
            items: [...prev.items, ...newItems]
          }));
          toast.success(`Đã thêm ${newItems.length} ảnh`);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  // Update item
  const updateItem = (id: string, updates: Partial<BatchImageItem>) => {
    setBatchSettings(prev => ({
      ...prev,
      items: prev.items.map(item => 
        item.id === id ? { ...item, ...updates } : item
      )
    }));
  };

  // Remove item
  const removeItem = (id: string) => {
    setBatchSettings(prev => ({
      ...prev,
      items: prev.items.filter(item => item.id !== id)
    }));
  };



  // Add images from files (paste or drag & drop)
  const addImagesFromFiles = (files: File[], source: 'paste' | 'drop') => {
    const validFiles = Array.from(files).filter(file => file.type.startsWith('image/'));
    
    if (validFiles.length === 0) {
      toast.error('Không tìm thấy ảnh hợp lệ');
      return;
    }

    const newItems: BatchImageItem[] = [];
    let processedCount = 0;

    validFiles.forEach((file, index) => {
      const timestamp = Date.now() + index;
      const fileName = file.name || `${source}_image_${timestamp}.${file.type.split('/')[1]}`;
      
      // Create new File object with proper name
      const namedFile = new File([file], fileName, { type: file.type });
      
      const reader = new FileReader();
      reader.onload = (event) => {
        const imageUrl = event.target?.result as string;
        const newItem: BatchImageItem = {
          id: `${source}_${timestamp}`,
          title: fileName.replace(/\.[^/.]+$/, ''), // Remove extension
          originalImageFile: namedFile,
          originalImageUrl: imageUrl,
          phoneNumber: '',
          locationName: '',
          status: 'pending'
        };
        
        newItems.push(newItem);
        processedCount++;

        // When all files are processed, update state
        if (processedCount === validFiles.length) {
          setBatchSettings(prev => ({
            ...prev,
            items: [...prev.items, ...newItems]
          }));
          toast.success(`Đã thêm ${validFiles.length} ảnh từ ${source === 'paste' ? 'clipboard' : 'kéo thả'}`);
        }
      };
      
      reader.readAsDataURL(namedFile);
    });
  };

  // Handle paste images from clipboard
  const handleImagePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    const files = Array.from(items)
      .filter(item => item.type.startsWith('image/'))
      .map(item => item.getAsFile())
      .filter(file => file !== null) as File[];
    
    if (files.length > 0) {
      addImagesFromFiles(files, 'paste');
    }
    
    e.preventDefault();
  };

  // Handle drag & drop
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      addImagesFromFiles(files, 'drop');
    }
  };

  // Update base settings
  const updateBaseSettings = (newSettings: Partial<ImageSettings>) => {
    setBatchSettings(prev => ({
      ...prev,
      baseSettings: { ...prev.baseSettings, ...newSettings }
    }));
  };

  // Handle logo upload
  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      updateBaseSettings({ logoFile: file, logoUrl: URL.createObjectURL(file) });
      toast.success('Logo đã được tải lên thành công');
    } catch (error) {
      toast.error('Không thể tải lên logo');
    }
  };

  // Handle frame upload
  const handleFrameUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      updateBaseSettings({ frameFile: file, frameUrl: URL.createObjectURL(file) });
      toast.success('Khung đã được tải lên thành công');
    } catch (error) {
      toast.error('Không thể tải lên khung');
    }
  };

  // Remove logo
  const handleRemoveLogo = () => {
    updateBaseSettings({ logoFile: null, logoUrl: '' });
    toast.success('Đã xóa logo');
  };

  // Remove frame
  const handleRemoveFrame = () => {
    updateBaseSettings({ frameFile: null, frameUrl: '' });
    toast.success('Đã xóa khung');
  };

  // Generate all images
  const generateAllImages = async () => {
    if (batchSettings.items.length === 0) {
      toast.error('Vui lòng thêm ít nhất một ảnh để xử lý');
      return;
    }

    setIsGenerating(true);
    setCurrentProgress(0);

    for (let i = 0; i < batchSettings.items.length; i++) {
      const item = batchSettings.items[i];
      
      // Update status to generating
      updateItem(item.id, { status: 'generating' });

      try {
        // Create new image with frame according to specified dimensions
        const itemSettings: ImageSettings = {
          ...batchSettings.baseSettings,
          title: item.title,
          // Use original image as content, not background
          backgroundImageUrl: '', // Don't use as background
          phoneNumber: item.phoneNumber || '',
          locationName: item.locationName || '',
          // Ensure we use the specified dimensions from settings
          width: batchSettings.baseSettings.width,
          height: batchSettings.baseSettings.height
        };

        // Generate framed image with specified dimensions
        const imageUrl = await generateFramedImageForBatch(item.originalImageUrl, itemSettings);
        
        if (imageUrl) {
          updateItem(item.id, { 
            status: 'completed',
            generatedImageUrl: imageUrl
          });
        } else {
          updateItem(item.id, { 
            status: 'error',
            errorMessage: 'Không thể tạo ảnh'
          });
        }
      } catch (error) {
        updateItem(item.id, { 
          status: 'error',
          errorMessage: error instanceof Error ? error.message : 'Lỗi không xác định'
        });
      }

      // Update progress
      setCurrentProgress(((i + 1) / batchSettings.items.length) * 100);
      
      // Small delay to prevent overwhelming the system
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    setIsGenerating(false);
    toast.success('Hoàn thành xử lý ảnh hàng loạt!');
  };

  // Download all completed images
  const downloadAllImages = () => {
    const completedItems = batchSettings.items.filter(item => item.status === 'completed' && item.generatedImageUrl);
    
    if (completedItems.length === 0) {
      toast.error('Không có ảnh nào để tải về');
      return;
    }

    completedItems.forEach((item, index) => {
      if (item.generatedImageUrl) {
        const link = document.createElement('a');
        link.href = item.generatedImageUrl;
        const normalizedPrefix = normalizeFileName(batchSettings.fileNamePrefix);
        const fileName = batchSettings.generateWithIndex 
          ? `${normalizedPrefix}_${index + 1}.webp`
          : `${normalizedPrefix}.webp`;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    });

    toast.success(`Đã tải về ${completedItems.length} ảnh`);
  };

  // Download all images as ZIP file
  const downloadAllImagesAsZip = async () => {
    const completedItems = batchSettings.items.filter(item => item.status === 'completed' && item.generatedImageUrl);
    
    if (completedItems.length === 0) {
      toast.error('Không có ảnh nào để tải về');
      return;
    }

    try {
      const zip = new JSZip();
      const loadingToast = toast.loading('Đang tạo file ZIP...');

      // Add each image to ZIP
      for (let index = 0; index < completedItems.length; index++) {
        const item = completedItems[index];
        if (item.generatedImageUrl) {
          // Convert data URL to blob
          const response = await fetch(item.generatedImageUrl);
          const blob = await response.blob();
          
          // Generate filename
          const normalizedPrefix = normalizeFileName(batchSettings.fileNamePrefix);
          const fileName = batchSettings.generateWithIndex 
            ? `${normalizedPrefix}_${index + 1}.webp`
            : `${normalizedPrefix}_${normalizeFileName(item.title)}.webp`;
          
          // Add to ZIP
          zip.file(fileName, blob);
        }
      }

      // Generate ZIP file
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      
      // Create download link
      const link = document.createElement('a');
      link.href = URL.createObjectURL(zipBlob);
      const normalizedPrefix = normalizeFileName(batchSettings.fileNamePrefix);
      link.download = `${normalizedPrefix}_batch.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // Clean up
      URL.revokeObjectURL(link.href);
      
      toast.dismiss(loadingToast);
      toast.success(`Đã tải về ${completedItems.length} ảnh trong file ZIP`);
    } catch (error) {
      toast.error('Lỗi khi tạo file ZIP');
      console.error('ZIP creation error:', error);
    }
  };

  // Function to normalize filename (remove diacritics and replace spaces with hyphens)
  const normalizeFileName = (text: string) => {
    return text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // Remove diacritics
      .replace(/đ/g, 'd').replace(/Đ/g, 'D') // Handle Vietnamese đ/Đ specifically
      .replace(/[^a-zA-Z0-9\s]/g, '') // Remove special characters except spaces
      .replace(/\s+/g, '-') // Replace spaces with hyphens
      .toLowerCase(); // Convert to lowercase
  };

  const completedCount = batchSettings.items.filter(item => item.status === 'completed').length;
  const errorCount = batchSettings.items.filter(item => item.status === 'error').length;

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">🖼️ Xử Lý Ảnh Hàng Loạt</h1>
          <p className="text-gray-600 mt-1">Tạo ảnh mới có khung theo kích thước quy định, xuất file WebP</p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            onClick={() => setShowSettings(!showSettings)}
            className="flex items-center gap-2"
          >
            <Settings className="w-4 h-4" />
            {showSettings ? 'Ẩn cài đặt' : 'Khung & Xuất file'}
          </Button>
          <Button variant="outline" onClick={onBack}>
            ← Quay lại
          </Button>
        </div>
      </div>

      {/* Settings */}
      <Card>
        <CardHeader>
          <CardTitle>⚙️ Cài Đặt Xuất File</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="filePrefix">Tiền tố tên file</Label>
              <Input
                id="filePrefix"
                value={batchSettings.fileNamePrefix}
                onChange={(e) => setBatchSettings(prev => ({ ...prev, fileNamePrefix: e.target.value }))}
                placeholder="tên sản phẩm"
              />
            </div>
            <div className="flex items-center space-x-2 pt-6">
              <input
                type="checkbox"
                id="generateWithIndex"
                checked={batchSettings.generateWithIndex}
                onChange={(e) => setBatchSettings(prev => ({ ...prev, generateWithIndex: e.target.checked }))}
              />
              <Label htmlFor="generateWithIndex">Thêm số thứ tự vào tên file</Label>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Detailed Image Settings */}
      {showSettings && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="w-5 h-5" />
              Cài Đặt Chi Tiết Ảnh
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Frame Settings */}
            <div>
              <Label className="text-base font-semibold">🖼️ Khung Ảnh</Label>
              <div className="space-y-3 mt-3">
                <div className="flex items-center gap-4">
                  <Button 
                    variant="outline" 
                    onClick={() => document.getElementById('frameUpload')?.click()}
                    className="flex items-center gap-2"
                  >
                    <Upload className="w-4 h-4" />
                    Tải lên khung
                  </Button>
                  {batchSettings.baseSettings.frameUrl && (
                    <Button variant="outline" onClick={handleRemoveFrame} className="text-red-600">
                      <Trash2 className="w-4 h-4 mr-2" />
                      Xóa khung
                    </Button>
                  )}
                  <input
                    id="frameUpload"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFrameUpload}
                  />
                </div>
                
                {batchSettings.baseSettings.frameUrl && (
                  <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                    <p className="text-sm text-green-700 flex items-center gap-2">
                      ✓ Khung đã được tải lên và sẽ được áp dụng cho tất cả ảnh
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Output Settings */}
            <div>
              <Label className="text-base font-semibold">💾 Cài Đặt Xuất File</Label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
                <div>
                  <Label htmlFor="width">Chiều rộng (px)</Label>
                  <Input
                    id="width"
                    type="number"
                    value={batchSettings.baseSettings.width}
                    onChange={(e) => updateBaseSettings({ width: parseInt(e.target.value) || 800 })}
                    min="100"
                    max="2000"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="height">Chiều cao (px)</Label>
                  <Input
                    id="height"
                    type="number"
                    value={batchSettings.baseSettings.height}
                    onChange={(e) => updateBaseSettings({ height: parseInt(e.target.value) || 800 })}
                    min="100"
                    max="2000"
                    className="mt-1"
                  />
                </div>
              </div>
              
              <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-blue-700 flex items-center gap-2">
                  📱 Định dạng: WebP (tối ưu cho web, kích thước nhỏ, chất lượng cao)
                </p>
                <p className="text-sm text-blue-700 flex items-center gap-2 mt-1">
                  🗜️ Hỗ trợ tải về: Từng file riêng lẻ hoặc nén tất cả thành file ZIP
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Upload Images */}
      <Card>
        <CardHeader>
          <CardTitle>📁 Upload Ảnh</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-center">
            <Button 
              onClick={() => multipleFileInputRef.current?.click()}
              className="mb-4 h-16 px-8 text-lg"
              disabled={isGenerating}
            >
              <Upload className="w-6 h-6 mr-3" />
              Chọn nhiều ảnh
            </Button>
            
            <input
              type="file"
              ref={multipleFileInputRef}
              onChange={handleMultipleImageUpload}
              accept="image/*"
              multiple
              className="hidden"
            />
            
            <p className="text-sm text-gray-500">
              Chọn nhiều ảnh cùng lúc (JPG, PNG, WebP). Các cài đặt hiện tại sẽ được áp dụng lên tất cả ảnh.
            </p>
          </div>

          {/* Current Settings Preview */}
          <Alert>
            <FileImage className="h-4 w-4" />
            <AlertDescription>
              <strong>Cài đặt xuất ảnh:</strong> 
              {` ✓ Kích thước: ${batchSettings.baseSettings.width}x${batchSettings.baseSettings.height}px`}
              {batchSettings.baseSettings.frameUrl && ` ✓ Có khung`}
              {` ✓ Định dạng: WebP`}
              {` ✓ Ảnh gốc làm nền, cắt và canh giữa`}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* Paste & Drag Drop Images */}
      <Card>
        <CardHeader>
          <CardTitle>📋 Paste & Kéo Thả Ảnh</CardTitle>
        </CardHeader>
        <CardContent>
          <div 
            className={`text-center p-6 border-2 border-dashed rounded-lg cursor-pointer transition-all duration-200 ${
              isDragOver 
                ? 'border-blue-500 bg-blue-50 scale-105' 
                : 'border-gray-300 bg-gray-50 hover:bg-gray-100 hover:border-blue-400'
            }`}
            onClick={() => document.getElementById('pasteArea')?.focus()}
            onDragOver={handleDragOver}
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="flex items-center justify-center gap-4 mb-3">
              <ClipboardPaste className="w-8 h-8 text-gray-400" />
              <span className="text-gray-300">hoặc</span>
              <Upload className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-base font-medium mb-2">Paste hoặc kéo thả ảnh vào đây</h3>
            <p className="text-sm text-gray-500 mb-3">
              Hỗ trợ: Paste (Ctrl/Cmd + V), kéo thả file, hoặc click để nhập
            </p>
            
            <textarea
              id="pasteArea"
              className="w-full h-16 p-3 border border-gray-300 rounded resize-none opacity-50 focus:opacity-100 transition-opacity"
              placeholder="Paste ảnh (Ctrl/Cmd + V) hoặc kéo thả file vào đây..."
              onPaste={handleImagePaste}
              disabled={isGenerating}
            />
          </div>
        </CardContent>
      </Card>

      {/* Images List */}
      {batchSettings.items.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>🖼️ Danh Sách Ảnh ({batchSettings.items.length})</CardTitle>
              <div className="flex gap-2">
                <Badge variant="secondary">{completedCount} hoàn thành</Badge>
                {errorCount > 0 && <Badge variant="destructive">{errorCount} lỗi</Badge>}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-96 overflow-y-auto">
              {batchSettings.items.map((item, index) => (
                <div key={item.id} className="border rounded-lg p-3 space-y-3">
                  {/* Image Preview */}
                  <div className="relative">
                    <img 
                      src={item.originalImageUrl} 
                      alt={item.title}
                      className="w-full h-32 object-cover rounded"
                    />
                    <div className="absolute top-2 left-2 bg-black/70 text-white px-2 py-1 rounded text-xs">
                      #{index + 1}
                    </div>
                    <div className="absolute top-2 right-2">
                      <Badge 
                        variant={
                          item.status === 'completed' ? 'default' :
                          item.status === 'generating' ? 'secondary' :
                          item.status === 'error' ? 'destructive' : 'outline'
                        }
                      >
                        {item.status === 'pending' && '⏳'}
                        {item.status === 'generating' && '🔄'}
                        {item.status === 'completed' && '✅'}
                        {item.status === 'error' && '❌'}
                      </Badge>
                    </div>
                  </div>
                  
                  {/* Item Controls */}
                  <div className="space-y-2">
                    <Input
                      value={item.title}
                      onChange={(e) => updateItem(item.id, { title: e.target.value })}
                      placeholder="Tiêu đề ảnh"
                      disabled={isGenerating}
                      className="text-sm"
                    />
                    
                    {baseSettings.showPhoneNumber && (
                      <Input
                        value={item.phoneNumber || ''}
                        onChange={(e) => updateItem(item.id, { phoneNumber: e.target.value })}
                        placeholder="Số điện thoại"
                        disabled={isGenerating}
                        className="text-sm"
                      />
                    )}
                    
                    {baseSettings.showLocationInfo && (
                      <Input
                        value={item.locationName || ''}
                        onChange={(e) => updateItem(item.id, { locationName: e.target.value })}
                        placeholder="Địa điểm"
                        disabled={isGenerating}
                        className="text-sm"
                      />
                    )}
                  </div>
                  
                  {/* Action Buttons */}
                  <div className="flex justify-between items-center">
                    {item.status === 'completed' && item.generatedImageUrl && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const link = document.createElement('a');
                          link.href = item.generatedImageUrl!;
                          const normalizedPrefix = normalizeFileName(batchSettings.fileNamePrefix);
                          link.download = `${normalizedPrefix}_${index + 1}.webp`;
                          link.click();
                        }}
                      >
                        <Download className="w-4 h-4 mr-1" />
                        Tải
                      </Button>
                    )}
                    
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => removeItem(item.id)}
                      disabled={isGenerating}
                      className="ml-auto"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                  
                  {item.status === 'error' && item.errorMessage && (
                    <p className="text-xs text-red-600">{item.errorMessage}</p>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Generation Controls */}
      {batchSettings.items.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            {isGenerating && (
              <div className="mb-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">Đang xử lý ảnh...</span>
                  <span className="text-sm text-gray-500">{Math.round(currentProgress)}%</span>
                </div>
                <Progress value={currentProgress} className="w-full" />
              </div>
            )}
            
            <div className="flex gap-3">
              <Button 
                onClick={generateAllImages}
                disabled={isGenerating || batchSettings.items.length === 0}
                className="flex-1"
              >
                {isGenerating ? '🔄 Đang xử lý...' : '🚀 Xử lý tất cả ảnh'}
              </Button>
              
              <Button
                variant="outline"
                onClick={downloadAllImages}
                disabled={completedCount === 0}
              >
                <Download className="w-4 h-4 mr-2" />
                Tải từng file ({completedCount})
              </Button>

              <Button
                variant="outline"
                onClick={downloadAllImagesAsZip}
                disabled={completedCount === 0}
                className="bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200"
              >
                <Archive className="w-4 h-4 mr-2" />
                Tải ZIP ({completedCount})
              </Button>
              
              <Button
                variant="outline"
                onClick={() => setBatchSettings(prev => ({ ...prev, items: [] }))}
                disabled={isGenerating}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Xóa tất cả
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Hidden canvas for image generation */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />
    </div>
  );
};

export default BatchImageGenerator;