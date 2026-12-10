/**
 * Saves the top 5 X accounts for common industries, so the first visitor
 * to pick one waits for nothing. Each new industry is one paid Grok call
 * (about $0.25). Industries already saved are skipped for free.
 *
 *   pnpm industries:warm              # the default list below
 *   pnpm industries:warm Fintech AI   # only these
 */
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

const DEFAULT = [
  "AI",
  "Fintech",
  "Banking",
  "Payments",
  "Crypto",
  "Cybersecurity",
  "Developer tools",
  "Cloud",
  "E-commerce",
  "Healthtech",
  "Gaming",
  "Electric vehicles",
];

async function main() {
  const { findOrCreateIndustry, savedTopAccounts, topAccountsFor } = await import(
    "../lib/picker/industries"
  );
  const names = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT;
  for (const name of names) {
    try {
      const industry = await findOrCreateIndustry(name);
      const before = (await savedTopAccounts(industry.id)).length;
      const accounts = await topAccountsFor(industry, null);
      console.log(
        `${industry.name}: ${accounts.map((a) => "@" + a.xUsername).join(", ")}${before ? " (already saved)" : ""}`,
      );
    } catch (error) {
      console.error(`${name}: failed`, error instanceof Error ? error.message : error);
    }
  }
  process.exit(0);
}

main();
