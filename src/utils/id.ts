export function nowTimestamp(): number {
  return Date.now();
}

export function createId(): string {
  return Date.now().toString();
}
