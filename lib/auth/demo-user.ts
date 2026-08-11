/**
 * Demo/Development user constants
 * Used in personal mode (no authentication)
 * All resources are scoped by userId so authentication can be added later
 */

export const DEMO_USER = {
  id: process.env.DEMO_USER_ID || 'demo-user-001',
  email: process.env.DEMO_USER_EMAIL || 'demo@bookvox.app',
  name: process.env.DEMO_USER_NAME || 'BookVox User',
} as const;

/**
 * Get the current user ID
 * In personal mode, returns the demo user ID
 * When authentication is added, this will be replaced with session-based user ID
 */
export function getCurrentUserId(): string {
  // TODO: Replace with Auth.js session when authentication is implemented
  return DEMO_USER.id;
}

/**
 * Get the current user context
 * Used by services to scope queries by user ownership
 */
export function getCurrentUser() {
  // TODO: Replace with Auth.js session when authentication is implemented
  return {
    id: DEMO_USER.id,
    email: DEMO_USER.email,
    name: DEMO_USER.name,
  };
}
