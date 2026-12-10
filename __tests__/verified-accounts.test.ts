import { describe, expect, it } from "vitest";
import {
  isValidHandle,
  parseVerifiedAccounts,
} from "@/lib/grok/verified-accounts";

const cited = [
  "https://x.com/i/status/111",
  "https://x.com/i/status/222",
  "https://x.com/i/status/333",
  "https://x.com/i/user/999",
];

describe("parseVerifiedAccounts", () => {
  it("keeps only accounts whose post Grok really fetched", () => {
    const text = `Here you go
[
  {"name":"Stripe","xUsername":"stripe","postUrl":"https://x.com/stripe/status/111"},
  {"name":"PayPal","xUsername":"@PayPal","postUrl":"https://x.com/PayPal/status/222"},
  {"name":"Made up","xUsername":"madeup","postUrl":"https://x.com/madeup/status/444"},
  {"name":"Mismatch","xUsername":"coinbase","postUrl":"https://x.com/someoneelse/status/333"},
  {"name":"No post","xUsername":"Revolut","postUrl":""},
  {"name":"Bad","xUsername":"not a handle","postUrl":"https://x.com/x/status/111"}
]`;
    expect(parseVerifiedAccounts(text, cited, 5)).toEqual([
      { name: "Stripe", xUsername: "stripe" },
      { name: "PayPal", xUsername: "PayPal" },
    ]);
  });

  it("never rewrites the username Grok gave", () => {
    const text = `[{"name":"Robinhood","xUsername":"RobinhoodApp","postUrl":"https://x.com/robinhoodapp/status/111"}]`;
    expect(parseVerifiedAccounts(text, cited, 5)).toEqual([
      { name: "Robinhood", xUsername: "RobinhoodApp" },
    ]);
  });

  it("stops at the limit and drops duplicates", () => {
    const text = `[
      {"name":"A","xUsername":"a","postUrl":"https://x.com/a/status/111"},
      {"name":"A again","xUsername":"A","postUrl":"https://x.com/A/status/111"},
      {"name":"B","xUsername":"b","postUrl":"https://x.com/b/status/222"},
      {"name":"C","xUsername":"c","postUrl":"https://x.com/c/status/333"}
    ]`;
    expect(parseVerifiedAccounts(text, cited, 2).map((a) => a.xUsername)).toEqual(["a", "b"]);
  });

  it("returns nothing when Grok gives no JSON", () => {
    expect(parseVerifiedAccounts("sorry, no companies", cited, 5)).toEqual([]);
  });
});

describe("isValidHandle", () => {
  it("accepts X's username format only", () => {
    expect(isValidHandle("RobinhoodApp")).toBe(true);
    expect(isValidHandle("a_b_1")).toBe(true);
    expect(isValidHandle("has space")).toBe(false);
    expect(isValidHandle("way_too_long_handle")).toBe(false);
    expect(isValidHandle("")).toBe(false);
  });
});
