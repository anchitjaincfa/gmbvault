// Stable fixture IDs for the seeded demo org. Read-only contract — the seed
// and the demo-reset purge both key off these. Never change after first seed.
export const FIXTURES = {
  dataset: "demo-v1",
  user: {
    id: "11111111-1111-4111-8111-111111111111",
    email: "demo@gmbvault.app",
    name: "Demo Owner",
    // bcrypt hash of "demo1234" (only used for the demo account)
    password: "demo1234",
  },
  org: {
    id: "22222222-2222-4222-8222-222222222222",
    name: "Northside Local Group",
  },
  membership: {
    id: "33333333-3333-4333-8333-333333333333",
  },
  profileA: {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    externalLocationId: "loc-northside-dental",
  },
  profileB: {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    externalLocationId: "loc-cornerstone-auto",
  },
  profileC: {
    id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    externalLocationId: "loc-daily-grind-cafe",
  },
} as const;

export const DEMO_HISTORY_DAYS = 40;
