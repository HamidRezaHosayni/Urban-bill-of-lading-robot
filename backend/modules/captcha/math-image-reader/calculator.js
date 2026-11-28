export function calculate(expression) {
  if (!expression) throw new Error('CALCULATION_FAILED');

  const { firstNumber, operator, secondNumber } = expression;

  if (
    !Number.isSafeInteger(firstNumber) ||
    !Number.isSafeInteger(secondNumber)
  ) {
    throw new Error('CALCULATION_FAILED');
  }

  let result;

  switch (operator) {
    case '+': result = firstNumber + secondNumber; break;
    case '-': result = firstNumber - secondNumber; break;
    default: throw new Error('CALCULATION_FAILED');
  }

  if (!Number.isSafeInteger(result)) {
    throw new Error('CALCULATION_FAILED');
  }

  return result;
}