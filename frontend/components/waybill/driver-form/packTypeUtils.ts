export const PACK_TYPES = [
  { id: 8, name: 'کارتن' },
  { id: 9, name: 'جعبه' },
  { id: 10, name: 'کیسه' },
  { id: 11, name: 'گونی' },
  { id: 12, name: 'جامبو' },
  { id: 18072, name: 'بشکه' },
  { id: 18073, name: 'رول' },
  { id: 18074, name: 'فله' },
  { id: 18075, name: 'عدل' },
  { id: 18076, name: 'شاخه' },
  { id: 18077, name: 'سایر' },
];

export const findPackTypeIdByName = (packTypeName: string): string => {
  if (!packTypeName) return '';
  const nameLower = packTypeName.toLowerCase().trim();

  const exactMatch = PACK_TYPES.find((p) => p.name.toLowerCase() === nameLower);
  if (exactMatch) return String(exactMatch.id);

  const partialMatch = PACK_TYPES.find(
    (p) => p.name.toLowerCase().includes(nameLower) || nameLower.includes(p.name.toLowerCase())
  );
  if (partialMatch) return String(partialMatch.id);

  return '';
};

export const findPackTypeNameById = (packTypeId: string): string => {
  if (!packTypeId) return '';
  const pack = PACK_TYPES.find((p) => String(p.id) === String(packTypeId));
  return pack?.name || '';
};