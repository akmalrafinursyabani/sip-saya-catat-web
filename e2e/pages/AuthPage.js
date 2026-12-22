import { expect } from "@playwright/test";

/**
 * Page Object Model (POM) for the Sip Saya Catat Authentication screen.
 * Uses user-facing accessible locators (`getByRole`, `getByLabel`) so CSS tweaks
 * never break our E2E tests.
 */
export class AuthPage {
  constructor(page) {
    this.page = page;
    this.signInTab = page.getByRole("button", { name: "Sign in", exact: true }).first();
    this.registerTab = page.getByRole("button", { name: "Create account", exact: true }).first();
    this.emailInput = page.getByLabel("Email address", { exact: true });
    this.passwordInput = page.getByLabel("Password", { exact: true });
    this.form = page.locator("form");
    this.submitButton = this.form.getByRole("button", { name: /^(Sign in|Create account)$/ });
    this.alertBanner = page.getByRole("alert");
  }

  async goto() {
    await this.page.goto("/");
    await expect(this.emailInput).toBeVisible();
  }

  async switchToRegister() {
    await this.registerTab.click();
    await expect(this.registerTab).toHaveAttribute("aria-pressed", "true");
  }

  async switchToSignIn() {
    await this.signInTab.click();
    await expect(this.signInTab).toHaveAttribute("aria-pressed", "true");
  }

  async register(email, password) {
    await this.switchToRegister();
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }

  async signIn(email, password) {
    await this.switchToSignIn();
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }
}
