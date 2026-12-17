import { PaymentSettingsModel, DEFAULT_PLANS } from '../model/paymentSettingsModel.js';

export const getPaymentSettings = async () => {
  let doc = await PaymentSettingsModel.findOne({ singleton: true });
  if (!doc) {
    doc = await PaymentSettingsModel.create({ singleton: true, plans: DEFAULT_PLANS });
  }
  return doc;
};

export const getPublicPaymentInfo = async () => {
  const doc = await getPaymentSettings();
  return {
    cards: doc.cards
      .filter((c) => c.enabled)
      .map((c) => ({
        cardNumber: c.cardNumber,
        shebaNumber: c.shebaNumber,
        ownerName: c.ownerName,
        bankName: c.bankName,
      })),
    contact: {
      socialNetwork: doc.contact.socialNetwork,
      socialId: doc.contact.socialId,
      displayName: doc.contact.displayName,
    },
    plans: doc.plans.map((p) => ({ key: p.key, title: p.title, months: p.months, price: p.price })),
  };
};

export const updatePaymentSettings = async (data) => {
  const doc = await getPaymentSettings();
  if (data.cards) doc.cards = data.cards;
  if (data.contact) Object.assign(doc.contact, data.contact);
  if (data.plans) doc.plans = data.plans;
  await doc.save();
  return doc;
};