import { expect, test } from "@playwright/test";
import { parseCookieDomain } from "../src/domain/keys/cookieDomain";

for (const [text, domain] of [
  ["example.com", "example.com"],
  [" .Example.com ", "example.com"],
  ["https://app.example.com:8080/path", "app.example.com"],
  ["localhost:3000", "localhost"],
  ["münchen.de", "xn--mnchen-3ya.de"],
  ["", undefined],
  ["not a domain", undefined],
  ["ex*mple.com", undefined],
  ["example..com", undefined],
]) {
  test(`reads "${text}" as ${domain ?? "no domain"}`, () => {
    expect(parseCookieDomain(text ?? "")).toBe(domain);
  });
}
