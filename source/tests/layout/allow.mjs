// Findings that are right on purpose, each with its reason.
export default [
  /by .*\(div#toast\)/,   // short messages float over the page for 2.6 s; taps go through them
  /^(covered|words covered|overlap): .*(\(div#pop\)|by "(Trophy: First|5 new trophies|Finish your first timed|First stack, Warm|🏅))/   // the trophy pop-up: 3.2 s at the top; taps go through it
];
