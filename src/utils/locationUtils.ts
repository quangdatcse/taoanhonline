// Location utility functions for getting coordinates from place names

export interface LocationInfo {
  name: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  country?: string;
  region?: string;
}

// Extract coordinates from Google Maps URL
export const extractCoordsFromGoogleMaps = (url: string): { latitude: number; longitude: number; name?: string } | null => {
  if (!url || !url.includes('google.com/maps')) {
    console.log('URL không chứa google.com/maps:', url);
    return null;
  }

  try {
    console.log('Parsing Google Maps URL:', url);

    // Pattern 1: @lat,lng,zoom format (most common)
    const coordsMatch = url.match(/@(-?\d+\.?\d*),(-?\d+\.?\d*)/);
    if (coordsMatch) {
      const latitude = parseFloat(coordsMatch[1]);
      const longitude = parseFloat(coordsMatch[2]);
      
      console.log('Found @ pattern coordinates:', { latitude, longitude });
      
      if (latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180) {
        return { latitude, longitude };
      }
    }

    // Pattern 2: ?q=lat,lng format
    const qMatch = url.match(/[?&]q=(-?\d+\.?\d*),(-?\d+\.?\d*)/);
    if (qMatch) {
      const latitude = parseFloat(qMatch[1]);
      const longitude = parseFloat(qMatch[2]);
      
      console.log('Found q= pattern coordinates:', { latitude, longitude });
      
      if (latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180) {
        return { latitude, longitude };
      }
    }

    // Pattern 3: /data= format (từ sharing links)
    const dataMatch = url.match(/!3d(-?\d+\.?\d*)!4d(-?\d+\.?\d*)/);
    if (dataMatch) {
      const latitude = parseFloat(dataMatch[1]);
      const longitude = parseFloat(dataMatch[2]);
      
      console.log('Found !3d!4d pattern coordinates:', { latitude, longitude });
      
      if (latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180) {
        return { latitude, longitude };
      }
    }

    // Pattern 4: place_id or search query - fallback to geocoding
    const placeMatch = url.match(/place\/([^\/\?&]+)/);
    if (placeMatch) {
      const placeName = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ').replace(/%20/g, ' '));
      console.log('Found place name:', placeName);
      return { latitude: 0, longitude: 0, name: placeName };
    }

    console.log('No valid pattern found in URL');
    return null;
  } catch (error) {
    console.error('Error parsing Google Maps URL:', error);
    return null;
  }
};

// Free geocoding service using OpenStreetMap Nominatim
export const getLocationInfo = async (placeName: string): Promise<LocationInfo | null> => {
  console.log('🔍 Đang tìm kiếm địa điểm:', placeName);
  
  if (!placeName.trim()) {
    throw new Error('Vui lòng nhập tên địa điểm');
  }

  try {
    const encodedName = encodeURIComponent(placeName.trim());
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodedName}&limit=1&addressdetails=1`;
    
    console.log('🌐 URL tìm kiếm:', url);
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Post-Gen-Avatar-Creator/1.0'
      }
    });

    console.log('📡 Trạng thái response:', response.status, response.statusText);

    if (!response.ok) {
      throw new Error(`Không thể kết nối đến dịch vụ địa lý (${response.status})`);
    }

    const data = await response.json();
    console.log('📊 Dữ liệu trả về:', data);
    
    if (!data || data.length === 0) {
      // Try alternative geocoding with more specific search
      const alternativeUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodedName}&limit=5&addressdetails=1&countrycodes=vn`;
      console.log('🔄 Thử tìm kiếm với giới hạn Việt Nam:', alternativeUrl);
      
      const altResponse = await fetch(alternativeUrl, {
        headers: {
          'User-Agent': 'Post-Gen-Avatar-Creator/1.0'
        }
      });
      
      if (altResponse.ok) {
        const altData = await altResponse.json();
        console.log('📊 Kết quả tìm kiếm thay thế:', altData);
        
        if (altData && altData.length > 0) {
          const location = altData[0];
          console.log('📍 Sử dụng kết quả thay thế:', location);
          
          return {
            name: location.display_name,
            latitude: parseFloat(location.lat),
            longitude: parseFloat(location.lon),
            country: location.address?.country,
            region: location.address?.state || location.address?.region
          };
        }
      }
      
      throw new Error('Không tìm thấy thông tin cho địa điểm này. Hãy thử:\n• Nhập tên địa điểm bằng tiếng Anh\n• Sử dụng tên địa điểm chi tiết hơn\n• Hoặc sử dụng link Google Maps có tọa độ');
    }

    const location = data[0];
    console.log('📍 Thông tin địa điểm tìm được:', {
      name: location.display_name,
      lat: location.lat,
      lon: location.lon
    });
    
    return {
      name: location.display_name,
      latitude: parseFloat(location.lat),
      longitude: parseFloat(location.lon),
      country: location.address?.country,
      region: location.address?.state || location.address?.region
    };
  } catch (error) {
    console.error('❌ Lỗi khi tìm kiếm địa điểm:', error);
    throw error;
  }
};

// Get elevation data from Open-Elevation API
export const getElevation = async (latitude: number, longitude: number): Promise<number | null> => {
  try {
    const url = `https://api.open-elevation.com/api/v1/lookup?locations=${latitude},${longitude}`;
    
    const response = await fetch(url);
    
    if (!response.ok) {
      console.warn('Elevation service unavailable');
      return null;
    }

    const data = await response.json();
    
    if (data.results && data.results.length > 0) {
      return Math.round(data.results[0].elevation);
    }
    
    return null;
  } catch (error) {
    console.warn('Error fetching elevation:', error);
    return null;
  }
};

// Format coordinates for display
export const formatCoordinates = (lat: number, lng: number): string => {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  
  return `${Math.abs(lat).toFixed(4)}°${latDir}, ${Math.abs(lng).toFixed(4)}°${lngDir}`;
};

// Popular locations with predefined coordinates
export const popularLocations = [
  { name: 'Hà Nội, Việt Nam', latitude: 21.0285, longitude: 105.8542 },
  { name: 'TP. Hồ Chí Minh, Việt Nam', latitude: 10.8231, longitude: 106.6297 },
  { name: 'Đà Nẵng, Việt Nam', latitude: 16.0471, longitude: 108.2068 },
  { name: 'Hạ Long, Quảng Ninh', latitude: 20.9101, longitude: 107.1839 },
  { name: 'Hội An, Quảng Nam', latitude: 15.8801, longitude: 108.3380 },
  { name: 'Sapa, Lào Cai', latitude: 22.3364, longitude: 103.8439 },
  { name: 'Phú Quốc, Kiên Giang', latitude: 10.2899, longitude: 103.9840 },
  { name: 'Nha Trang, Khánh Hòa', latitude: 12.2388, longitude: 109.1967 }
];
