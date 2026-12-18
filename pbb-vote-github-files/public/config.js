// ============================================================
//  EDIT THIS FILE to set up your votes.
//  After changing poll or candidate ids, also update choices() in firestore.rules.
// ============================================================
window.VOTE_CONFIG = {
  title: "Vote to save",
  subtitle: "PBB Collab 3.0 · Nomination night",
  question: "Two separate votes: save one Kapamilya and one Kapuso nominee. One vote per account in each.",

  // Voting buttons hide after this time. Written in Qatar time (+03:00): Dec 19, 1:15 PM Qatar = 6:15 PM Philippines.
  // The real cut-off is enforced in firestore.rules (votingOpen); keep both in sync.
  closesAt: "2026-12-19T13:15:00+03:00",

  disclaimer:
    "Unofficial fan poll. Not affiliated with ABS-CBN, GMA Network or the Pinoy Big Brother production. Results do not affect the official vote.",

  // Each poll is a separate vote. Every account gets one vote in each poll.
  // ids: lowercase letters, numbers and dashes only (no underscores). Don't change them once voting starts.
  // photo: put the image in the photos/ folder and write its path. Leave "" to show initials instead.
  // color: the poll's accent colour.
  polls: [
    {
      id: "kapamilya",
      name: "Kapamilya",
      color: "#e0284f",
      candidates: [
        { id: "primo", name: "Primo", photo: "photos/primo.jpg" },
        { id: "daniela", name: "Daniela", photo: "photos/daniela.jpg" },
        { id: "race", name: "Race", photo: "photos/race.jpg" },
      ],
    },
    {
      id: "kapuso",
      name: "Kapuso",
      color: "#1f6fe0",
      candidates: [
        { id: "bela", name: "Bela", photo: "photos/bela.jpg" },
        { id: "lexi", name: "Lexi", photo: "photos/lexi.jpg" },
        { id: "ronnie", name: "Ronnie", photo: "photos/ronnie.jpg" },
      ],
    },
  ],

  // Paste your Firebase web config here (Firebase console > Project settings > Your apps).
  // While this is null the page runs in DEMO MODE: sample numbers, votes kept only in this browser.
  firebase: {
    apiKey: "AIzaSyCaTI2KYO0hEKjl-9GlJObATAolhs-RPk8",
    authDomain: "pbb-fan-vote.firebaseapp.com",
    projectId: "pbb-fan-vote",
    storageBucket: "pbb-fan-vote.firebasestorage.app",
    messagingSenderId: "423093251328",
    appId: "1:423093251328:web:66f187f0367c550c3697e5",
  },
};
