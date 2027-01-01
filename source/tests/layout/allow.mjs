// Findings that are right on purpose, each with its reason.
export default [
  /^(?:.*: )?uneven row: .*Compare › \| (Remove|Sure\?):/,   // a friend's name (opens the comparison) beside its Remove button: same height, not meant to be the same width
  /off centre: "🏆Board\d+"/,   // the number of friend requests sits beside the cup on purpose
  /by .*\(div#toast\)/,   // short messages float over the page for 2.6 s; taps go through them
  /^(covered|words covered|overlap): .*(\(div#pop\)|by "(Trophy: First|5 new trophies|Finish your first timed|First stack, Warm|🏅))/,   // the trophy pop-up: 3.2 s at the top; taps go through it
  /by .*\(div#(grPrev|edPrev)\)/   // the preview stays at the top on purpose while the choices scroll under it
  , /^(?:FAIL )?(?:.*: )?words covered: .*\((?:button#(?:stNo|stGo|stNew|stMap|stKeep|stWear|stSk)|div\.st-btns)\)/,   // storyline pages on a small or sideways phone: the buttons stay at the bottom while the words scroll under them
  /words covered: .*\(i\.cf\)/   // confetti falls over a win for a few seconds
];
