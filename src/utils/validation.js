export function validateName(name) {
  const trimmed = name.trim();
  if (!trimmed) {
    return { isValid: false, message: '⚠️ Player name cannot be empty.' };
  }
  if (trimmed.length <= 3) {
    return { isValid: false, message: '⚠️ Name must be longer than 3 characters.' };
  }
  if (/\s/.test(trimmed)) {
    return { isValid: false, message: '⚠️ Spaces are not allowed in player names.' };
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return { isValid: false, message: '⚠️ Name can only contain letters, numbers, underscores, and hyphens.' };
  }
  return { isValid: true };
}
