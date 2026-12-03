import { CLIENT_BOOTSTRAP } from "./client/bootstrap.js";
import { CLIENT_CANVAS_CARD } from "./client/canvas-card.js";
import { CLIENT_CANVAS_PORTRAIT } from "./client/canvas-portrait.js";
import { CLIENT_DECK_CHROME } from "./client/deck-chrome.js";
import { CLIENT_DECK_SLIDES_A } from "./client/deck-slides-a.js";
import { CLIENT_DECK_SLIDES_B } from "./client/deck-slides-b.js";
import { CLIENT_DECK_SLIDES_C } from "./client/deck-slides-c.js";
import { CLIENT_HELPERS } from "./client/helpers.js";
import { CLIENT_RECEIPT } from "./client/receipt.js";
import { CLIENT_REPORT_FLEET } from "./client/report-fleet.js";
import { CLIENT_REPORT_GIFTS_SHARE } from "./client/report-gifts-share.js";
import { CLIENT_REPORT_OVERVIEW } from "./client/report-overview.js";
import { CLIENT_REPORT_RENDER } from "./client/report-render.js";
import { CLIENT_REPORT_STORY } from "./client/report-story.js";
import { CLIENT_USAGE_IMPORT } from "./client/usage-import.js";

export const WEB_CLIENT_SCRIPT = [
  "(() => {",
  CLIENT_USAGE_IMPORT,
  CLIENT_HELPERS,
  CLIENT_CANVAS_CARD,
  CLIENT_CANVAS_PORTRAIT,
  CLIENT_DECK_CHROME,
  CLIENT_DECK_SLIDES_A,
  CLIENT_DECK_SLIDES_B,
  CLIENT_DECK_SLIDES_C,
  CLIENT_RECEIPT,
  CLIENT_REPORT_OVERVIEW,
  CLIENT_REPORT_FLEET,
  CLIENT_REPORT_STORY,
  CLIENT_REPORT_GIFTS_SHARE,
  CLIENT_REPORT_RENDER,
  CLIENT_BOOTSTRAP,
  "})();"
].join("\n");
