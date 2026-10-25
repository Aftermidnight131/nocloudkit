// Klientlogik for Evigheds-QR: formularen bygger indholdet, QR-studiet klarer resten. Alt sker i browseren.
import { buildPayload, type QrInput, type QrType, type WifiEncryption } from '../../lib/qr/payload';
import { resetFields } from '../../lib/browser';
import { createQrStudio, type QrMessages } from './qr-studio';

export function initQrTool(root: HTMLElement): void {
  resetFields(root);
  const form = root.querySelector<HTMLFormElement>('[data-form]')!;
  const passwordField = root.querySelector<HTMLElement>('[data-wifi-password]')!;
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement | null;
  const value = (name: string) => field(name)?.value ?? '';

  function selectedType(): QrType {
    return (form.querySelector<HTMLInputElement>('input[name="qr-type"]:checked')?.value ?? 'url') as QrType;
  }

  function readInput(type: QrType): QrInput[QrType] {
    switch (type) {
      case 'url':
        return { url: value('url') };
      case 'text':
        return { text: value('text') };
      case 'wifi':
        return {
          ssid: value('ssid'),
          password: value('password'),
          encryption: value('encryption') as WifiEncryption,
          hidden: field('hidden')?.checked ?? false,
        };
      case 'email':
        return { to: value('to'), subject: value('subject'), body: value('body') };
      case 'phone':
        return { phone: value('phone') };
      case 'sms':
        return { phone: value('smsPhone'), message: value('message') };
    }
  }

  function syncPanels(type: QrType) {
    for (const panel of root.querySelectorAll<HTMLElement>('[data-panel]')) {
      panel.hidden = panel.dataset.panel !== type;
    }
    passwordField.hidden = value('encryption') === 'nopass';
  }

  const studio = createQrStudio(root, {
    msg: JSON.parse(root.dataset.strings ?? '{}') as QrMessages,
    lang: root.dataset.lang ?? 'da',
    fileBase: root.dataset.fileBase ?? 'qr',
    getPayload: () => {
      const type = selectedType();
      syncPanels(type);
      return buildPayload(type, readInput(type));
    },
  });

  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', studio.schedule);
  form.addEventListener('change', studio.schedule);

  root.dataset.ready = 'true';
  void studio.update();
}
