import { describe, expect, it, vi } from 'vitest';
import QRCode from 'qrcode';
import {
  BinaryBitmap, DecodeHintType, NotFoundException, QRCodeReader,
  Result, RGBLuminanceSource,
} from '@zxing/library';
import { decodeBothPolarities, EngravedCodeReader } from '../client/src/lib/engravedCodeReader';

function qrSource(inverted: boolean, lowContrast = false) {
  const qr = QRCode.create('LCP50-OT-001', { errorCorrectionLevel: 'M' });
  const scale = 6, margin = 4, width = (qr.modules.size + margin * 2) * scale;
  const light = lowContrast ? 170 : 255, dark = lowContrast ? 90 : 0;
  const pixels = new Uint8ClampedArray(width * width).fill(inverted ? dark : light);
  for (let y = 0; y < qr.modules.size; y++) {
    for (let x = 0; x < qr.modules.size; x++) {
      if (!qr.modules.get(y, x)) continue;
      for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
        pixels[((y + margin) * scale + dy) * width + (x + margin) * scale + dx] = inverted ? light : dark;
      }
    }
  }
  return new RGBLuminanceSource(pixels, width, width);
}

function decode(bitmap: BinaryBitmap) {
  return new QRCodeReader().decode(bitmap, new Map([[DecodeHintType.TRY_HARDER, true]]));
}

describe('lectura de códigos grabados — solo polaridad', () => {
  it('conserva la lectura normal del código interno', () => {
    expect(decodeBothPolarities(qrSource(false), decode).getText()).toBe('LCP50-OT-001');
  });
  it('lee un QR claro sobre fondo oscuro', () => {
    expect(decodeBothPolarities(qrSource(true), decode).getText()).toBe('LCP50-OT-001');
  });
  it('lee un QR invertido con contraste reducido', () => {
    expect(decodeBothPolarities(qrSource(true, true), decode).getText()).toBe('LCP50-OT-001');
  });
  it('no invierte cuando el primer intento tuvo éxito', () => {
    const result = {} as Result, decoder = vi.fn(() => result);
    expect(decodeBothPolarities(qrSource(false), decoder)).toBe(result);
    expect(decoder).toHaveBeenCalledTimes(1);
  });
  it('no inventa una identificación en una superficie sin código', () => {
    const source = new RGBLuminanceSource(new Uint8ClampedArray(200 * 200).fill(120), 200, 200);
    expect(() => decodeBothPolarities(source, decode)).toThrow(NotFoundException);
  });
  it('no oculta errores de programación como un fallo de lectura', () => {
    const error = new TypeError('decoder unavailable'), decoder = vi.fn(() => { throw error; });
    expect(() => decodeBothPolarities(qrSource(false), decoder)).toThrow(error);
    expect(decoder).toHaveBeenCalledTimes(1);
  });
  it('comparte el fallback entre foto y fotogramas de cámara', () => {
    const source = qrSource(true), reader = new EngravedCodeReader();
    // Test uses the same decodeBitmap implementation called by the canvas path.
    expect(decodeBothPolarities(source, bitmap => reader.decodeBitmap(bitmap)).getText()).toBe('LCP50-OT-001');
  });
});
