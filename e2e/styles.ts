import type { Page } from '@playwright/test';
interface StyleInspection {
  stylesheetCount: number;
  hasSaasTokens: boolean;
  hasSaasRules: boolean;
  primaryToken: string;
  sidebarToken: string;
}

export async function inspectStyles(page: Page): Promise<StyleInspection> {
  return page.evaluate((dev) => {
    const rootStyle = window.getComputedStyle(document.documentElement);
    const primaryToken = rootStyle.getPropertyValue('--primary').trim();
    const sidebarToken = rootStyle.getPropertyValue('--sidebar').trim();
    const backgroundToken = rootStyle.getPropertyValue('--background').trim();

    const saasRulePattern = /--sidebar|--tw-border-style|--tw-ring-shadow/;
    const hasSaasRules = Array.from(document.styleSheets).some((sheet) => {
      try {
        return Array.from(sheet.cssRules).some((rule) =>
          saasRulePattern.test(rule.cssText),
        );
      } catch {
        return false;
      }
    });

    return {
      stylesheetCount: Array.from(document.styleSheets).filter((sheet) => {
        if (!dev || sheet.href || !sheet.cssRules.length) return true;
        return !Array.from(sheet.cssRules).every(
          (rule) =>
            rule instanceof CSSFontFaceRule &&
            rule.style.fontFamily.includes('__nextjs-Geist'),
        );
      }).length,
      hasSaasTokens: Boolean(primaryToken || sidebarToken || backgroundToken),
      hasSaasRules,
      primaryToken,
      sidebarToken,
    };
  }, process.env.PLAYWRIGHT_MODE === 'dev');
}
