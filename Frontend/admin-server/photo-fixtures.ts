// Test images with the metadata a phone writes: GPS position, camera, author, and an orientation.
import sharp from 'sharp';

export const GPS_EXIF = {
  IFD0: { Make: 'TestCam', Model: 'TestCam 1', Artist: 'Someone', Copyright: 'Someone' },
  IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '28/1 36/1 0/1', GPSLongitudeRef: 'E', GPSLongitude: '77/1 12/1 0/1' },
};

// The GPS IFD pointer tag (0x8825), little-endian as sharp writes it.
export const GPS_TAG = Buffer.from([0x25, 0x88]);

export const gpsJpeg = (width = 1400, height = 1600) =>
  sharp({ create: { width, height, channels: 3, background: '#336699' } })
    .composite([{ input: { create: { width: Math.round(width / 3), height: Math.round(height / 3), channels: 3, background: '#f2c9a0' } }, top: Math.round(height / 5), left: Math.round(width / 3) }])
    .withExif(GPS_EXIF)
    .jpeg()
    .toBuffer();
