import { describe, expect, it } from "vitest";
import { toggleReaction } from "@/lib/messages/reactions";

describe("toggleReaction", () => {
  it("adds a reaction for a user", () => {
    const result = toggleReaction({}, "👍", "u1");
    expect(result).toEqual({ "👍": { count: 1, users: ["u1"] } });
  });

  it("adds and removes without mutating input", () => {
    const start = { "👍": { count: 1, users: ["u1"] } };
    const added = toggleReaction(start, "👍", "u2");
    expect(added["👍"]).toEqual({ count: 2, users: ["u1", "u2"] });
    expect(start["👍"].count).toBe(1);

    const removed = toggleReaction(added, "👍", "u1");
    expect(removed["👍"]).toEqual({ count: 1, users: ["u2"] });
  });

  it("removes the key when the last reaction is removed", () => {
    const result = toggleReaction({ "🔥": { count: 1, users: ["u1"] } }, "🔥", "u1");
    expect(result).toEqual({});
  });

  it("leaves other emojis untouched and ignores malformed counts", () => {
    const result = toggleReaction(
      { "❤️": { count: 2, users: ["u1", "u2"] }, "👍": { count: 0, users: [] } },
      "🎉",
      "u3"
    );
    expect(result["❤️"]).toEqual({ count: 2, users: ["u1", "u2"] });
    expect(result["👍"]).toBeUndefined();
    expect(result["🎉"]).toEqual({ count: 1, users: ["u3"] });
  });
});
