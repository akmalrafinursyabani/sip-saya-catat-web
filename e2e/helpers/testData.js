let counter = 0;

/**
 * Generates a unique test email per test so repeated E2E runs against
 * the local SQLite database never collide with existing accounts.
 */
export function makeUniqueEmail(prefix = "qa") {
  counter += 1;
  return `${prefix}_${Date.now()}_${counter}@example.com`;
}
