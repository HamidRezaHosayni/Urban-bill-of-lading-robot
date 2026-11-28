const DIGITS = {
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
};

export function normalizeText(text) {
  return String(text)
    .replace(/[۰-۹٠-٩]/g, char => DIGITS[char])
    .replace(/[−–—﹣－]/g, '-')
    .replace(/[＋]/g, '+')
    .replace(/\s+/g, '')
    .trim();
}

export function parseExpression(text) {
  if (typeof text !== 'string' || !text.trim()) return null;

  const candidates = [...text.split(/\r?\n/), text];

  for (const line of candidates) {
    const normalized = normalizeText(line);
    if (!normalized) continue;

    const match = normalized.match(/(\d{1,15})([+-])(\d{1,15})/);

    if (match) {
      const firstNumber = Number(match[1]);
      const secondNumber = Number(match[3]);

      if (
        Number.isSafeInteger(firstNumber) &&
        Number.isSafeInteger(secondNumber)
      ) {
        return { firstNumber, operator: match[2], secondNumber };
      }
    }
  }

  const normalizedAll = normalizeText(text);
  const tokens = normalizedAll.match(/\d+|[+-]/g) || [];

  for (let i = 0; i < tokens.length - 2; i++) {
    if (
      /^\d+$/.test(tokens[i]) &&
      /^[+-]$/.test(tokens[i + 1]) &&
      /^\d+$/.test(tokens[i + 2])
    ) {
      const firstNumber = Number(tokens[i]);
      const secondNumber = Number(tokens[i + 2]);

      if (
        Number.isSafeInteger(firstNumber) &&
        Number.isSafeInteger(secondNumber)
      ) {
        return { firstNumber, operator: tokens[i + 1], secondNumber };
      }
    }
  }

  return null;
}