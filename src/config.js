export const CONFIG = {
  targetDate: new Date("2027-01-01T00:00:00+05:00"),
  originalLastName: "", // Put your real last name here to restore at midnight
  midnightBio: "Happy 2027! 🎉",
  newYearMessage: "Yangi Yil bilan tabriklayman",
  glitchDelayMs: 200,
  scrambleFrames: 6,
  // Only these people/chats will get the midnight Zalgo broadcast
  broadcastTargets: [
    "me",
    // "@friend_username",
    // "-1001234567890",
  ],
  // Groq auto-reply to New Year greetings in private DMs
  autoReplyEnabled: true,
  // false = test now, true = only trigger after targetDate
  autoReplyOnlyAfterMidnight: false,
};
