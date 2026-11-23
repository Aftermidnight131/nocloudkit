// Tekster på selve fakturaen/tilbuddet. Sproget vælges på dokumentet, uafhængigt af sidens sprog.
import type { DocLang } from './model';

export interface DocLabels {
  invoice: string;
  quote: string;
  number: { invoice: string; quote: string };
  date: string;
  deliveryDate: string;
  dueDate: string;
  validUntil: string;
  seller: string;
  customer: string;
  cvr: string;
  customerCvr: string;
  email: string;
  phone: string;
  description: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  discount: string;
  vat: string;
  amount: string;
  subtotal: string;
  totalDiscount: string;
  vatLine: string;
  vatBase: string;
  total: string;
  noVat: string;
  payment: string;
  regAccount: string;
  iban: string;
  bic: string;
  mobilePay: string;
  paymentRef: string;
  fromQuote: string;
  amountsExclVat: string;
  page: string;
}

export const DOC_LABELS: Record<DocLang, DocLabels> = {
  da: {
    invoice: 'Faktura',
    quote: 'Tilbud',
    number: { invoice: 'Fakturanr.', quote: 'Tilbudsnr.' },
    date: 'Dato',
    deliveryDate: 'Leveringsdato',
    dueDate: 'Forfaldsdato',
    validUntil: 'Gyldigt til',
    seller: 'Fra',
    customer: 'Til',
    cvr: 'CVR/SE-nr.',
    customerCvr: 'CVR-nr.',
    email: 'E-mail',
    phone: 'Telefon',
    description: 'Beskrivelse',
    quantity: 'Antal',
    unit: 'Enhed',
    unitPrice: 'Enhedspris',
    discount: 'Rabat',
    vat: 'Moms',
    amount: 'Beløb',
    subtotal: 'I alt ekskl. moms',
    totalDiscount: 'Heraf rabat',
    vatLine: 'Moms {rate} % af {base}',
    vatBase: 'Momsfrit beløb',
    total: 'I alt',
    noVat: 'Ingen moms',
    payment: 'Betaling',
    regAccount: 'Reg.nr. og konto',
    iban: 'IBAN',
    bic: 'BIC/SWIFT',
    mobilePay: 'MobilePay',
    paymentRef: 'Angiv fakturanummeret ved betaling.',
    fromQuote: 'Jf. tilbud',
    amountsExclVat: 'Priser er ekskl. moms.',
    page: 'Side',
  },
  en: {
    invoice: 'Invoice',
    quote: 'Quote',
    number: { invoice: 'Invoice no.', quote: 'Quote no.' },
    date: 'Date',
    deliveryDate: 'Delivery date',
    dueDate: 'Due date',
    validUntil: 'Valid until',
    seller: 'From',
    customer: 'To',
    cvr: 'VAT/CVR no.',
    customerCvr: 'VAT/CVR no.',
    email: 'Email',
    phone: 'Phone',
    description: 'Description',
    quantity: 'Qty',
    unit: 'Unit',
    unitPrice: 'Unit price',
    discount: 'Discount',
    vat: 'VAT',
    amount: 'Amount',
    subtotal: 'Total excl. VAT',
    totalDiscount: 'Including discount',
    vatLine: 'VAT {rate}% of {base}',
    vatBase: 'VAT-exempt amount',
    total: 'Total',
    noVat: 'No VAT',
    payment: 'Payment',
    regAccount: 'Sort code and account',
    iban: 'IBAN',
    bic: 'BIC/SWIFT',
    mobilePay: 'MobilePay',
    paymentRef: 'Please quote the invoice number with your payment.',
    fromQuote: 'Ref. quote',
    amountsExclVat: 'Prices exclude VAT.',
    page: 'Page',
  },
};
