// Typer for jsbarcodes interne indkodere (bruges kun i unit-tests til at tjekke, at formaterne kan kodes).
declare module 'jsbarcode/bin/barcodes/index.js' {
  interface Encoder {
    valid(): boolean;
    encode(): { data: string; text: string };
  }
  type EncoderClass = new (data: string, options: object) => Encoder;
  export const CODE128: EncoderClass;
  export const CODE39: EncoderClass;
  export const EAN13: EncoderClass;
  export const EAN8: EncoderClass;
  export const UPC: EncoderClass;
}
