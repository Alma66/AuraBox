const KEY = 'aurabox_admin_public_site';

export const allowAdminPublicSite = (): void => {
  try {
    sessionStorage.setItem(KEY, '1');
  } catch {
    return;
  }
};

export const resetAdminPublicSite = (): void => {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    return;
  }
};

export const isAdminPublicSiteAllowed = (): boolean => {
  try {
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};