import { BrowserMultiFormatReader, HTMLCanvasElementLuminanceSource } from '@zxing/browser';
import {
  BinaryBitmap, ChecksumException, DecodeHintType, FormatException,
  HybridBinarizer, LuminanceSource, NotFoundException, Result,
} from '@zxing/library';

/** Pixel-only fallback: never guess a code from the printed equipment name. */
export function decodeBothPolarities(
  source: LuminanceSource,
  decode: (bitmap: BinaryBitmap) => Result,
): Result {
  try {
    return decode(new BinaryBitmap(new HybridBinarizer(source)));
  } catch (error) {
    if (!(error instanceof NotFoundException || error instanceof ChecksumException || error instanceof FormatException)) {
      throw error;
    }
    // Laser marks can be light modules on a dark metal surface.
    return decode(new BinaryBitmap(new HybridBinarizer(source.invert())));
  }
}

/** The shared canvas path is used by both camera frames and uploaded photos. */
export class EngravedCodeReader extends BrowserMultiFormatReader {
  constructor() {
    super(new Map([[DecodeHintType.TRY_HARDER, true]]), { delayBetweenScanAttempts: 250 });
  }

  override decodeFromCanvas(canvas: HTMLCanvasElement): Result {
    return decodeBothPolarities(new HTMLCanvasElementLuminanceSource(canvas), bitmap => this.decodeBitmap(bitmap));
  }
}
