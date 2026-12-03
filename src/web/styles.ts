import { WEB_STYLES_BASE } from "./styles/base.js";
import { WEB_STYLES_REPORT } from "./styles/report.js";
import { WEB_STYLES_SLIDES } from "./styles/slides.js";

export const WEB_STYLES = [
  WEB_STYLES_BASE,
  WEB_STYLES_SLIDES,
  WEB_STYLES_REPORT
].join("\n\n");
