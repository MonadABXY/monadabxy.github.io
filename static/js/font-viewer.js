// Reads globals injected by the template:
//   glyphDataPath, glyphDataFile, emojiDataPath, initialFontFamily, isMonaFont

const tester = document.getElementById("font-textarea");
const sizeInput = document.getElementById("input-size");
const sizeVal = document.getElementById("val-size");
const fontSelect = document.getElementById("input-font-family");
const mainTitle = document.getElementById("main-font-title");
const emojiButtons = document.getElementById("emoji-mode-buttons");
const fontStyleButtons = document.getElementById("font-style-buttons");
const fontWidthButtons = document.getElementById("font-width-buttons");
const fontWeightButtons = document.getElementById("font-weight-buttons");

const glyphToggle = document.getElementById("glyph-browser-toggle");
const glyphBrowserContent = document.getElementById("glyph-browser-content");
const glyphFilterButtons = document.getElementById("glyph-filter-buttons");
const glyphContent = document.getElementById("glyph-content");
const emojiGroupSelect = document.getElementById("emoji-group");
const emojiContent = document.getElementById("emoji-content");
const browserTabs = document.querySelectorAll(".glyph-browser__tab");
const glyphPanel = document.getElementById("glyph-panel");
const emojiPanel = document.getElementById("emoji-panel");

let currentFontFamily = initialFontFamily;
let currentWeight = getActiveWeight();
let preferredEmojiMode = "color";
let previewSizeEdited = false;
let currentFontStyle = "standard";
let currentWidthStyle = getActiveWidthStyle();
let isBrowseLoaded = false;
let glyphCodepoints = [];
const glyphDataRequests = new Map();
const glyphVariantCache = new Map();
let glyphLoadSequence = 0;
let emojiData = null;
let glyphFilterValue = "A";

const GLYPH_GROUPS = {
  A: {
    label: "Letters & Marks",
    blocks: [
      ["Basic Latin", 0x0000, 0x007f],
      ["Latin-1 Supplement", 0x0080, 0x00ff],
      ["Latin Extended-A", 0x0100, 0x017f],
      ["Latin Extended-B", 0x0180, 0x024f],
      ["IPA Extensions", 0x0250, 0x02af],
      ["Combining Diacritical Marks", 0x0300, 0x036f],
      ["Greek and Coptic", 0x0370, 0x03ff],
      ["Cyrillic", 0x0400, 0x04ff],
      ["Cyrillic Supplement", 0x0500, 0x052f],
      ["Latin Extended Additional", 0x1e00, 0x1eff],
      ["Alphabetic Presentation Forms", 0xfb00, 0xfb4f],
    ],
  },
  B: {
    label: "Hangul",
    blocks: [
      ["Hangul Jamo", 0x1100, 0x11ff],
      ["Hangul Compatibility Jamo", 0x3130, 0x318f],
      ["Hangul Jamo Extended-A", 0xa960, 0xa97f],
      ["Hangul Syllables", 0xac00, 0xd7af],
      ["Hangul Jamo Extended-B", 0xd7b0, 0xd7ff],
    ],
  },
  C: {
    label: "CJK",
    blocks: [
      ["CJK Symbols and Punctuation", 0x3000, 0x303f],
      ["Hiragana", 0x3040, 0x309f],
      ["Katakana", 0x30a0, 0x30ff],
      ["Enclosed CJK Letters and Months", 0x3200, 0x32ff],
      ["CJK Compatibility", 0x3300, 0x33ff],
      ["CJK Unified Ideographs Extension A", 0x3400, 0x4dbf],
      ["CJK Unified Ideographs", 0x4e00, 0x9fff],
      ["CJK Compatibility Ideographs", 0xf900, 0xfaff],
      ["Halfwidth and Fullwidth Forms", 0xff00, 0xffef],
    ],
  },
  D: {
    label: "Symbols / Math / Technical",
    blocks: [
      ["General Punctuation", 0x2000, 0x206f],
      ["Superscripts and Subscripts", 0x2070, 0x209f],
      ["Currency Symbols", 0x20a0, 0x20cf],
      ["Letterlike Symbols", 0x2100, 0x214f],
      ["Number Forms", 0x2150, 0x218f],
      ["Arrows", 0x2190, 0x21ff],
      ["Mathematical Operators", 0x2200, 0x22ff],
      ["Miscellaneous Technical", 0x2300, 0x23ff],
      ["Enclosed Alphanumerics", 0x2460, 0x24ff],
      ["Box Drawing", 0x2500, 0x257f],
      ["Block Elements", 0x2580, 0x259f],
      ["Geometric Shapes", 0x25a0, 0x25ff],
      ["Dingbats", 0x2700, 0x27bf],
      ["Miscellaneous Symbols and Arrows", 0x2b00, 0x2bff],
      ["Playing Cards", 0x1f0a0, 0x1f0ff],
      ["Domino Tiles", 0x1f030, 0x1f09f],
      ["Mahjong Tiles", 0x1f000, 0x1f02f],
      ["Enclosed Alphanumeric Supplement", 0x1f100, 0x1f1ff],
      ["Enclosed Ideographic Supplement", 0x1f200, 0x1f2ff],
    ],
  },
  E: {
    label: "Emoji / Pictographs",
    blocks: [
      ["Miscellaneous Symbols", 0x2600, 0x26ff],
      ["Miscellaneous Symbols and Pictographs", 0x1f300, 0x1f5ff],
      ["Emoticons", 0x1f600, 0x1f64f],
      ["Transport and Map Symbols", 0x1f680, 0x1f6ff],
      ["Geometric Shapes Extended", 0x1f780, 0x1f7ff],
      ["Supplemental Symbols and Pictographs", 0x1f900, 0x1f9ff],
      ["Symbols and Pictographs Extended-A", 0x1fa70, 0x1faff],
      ["Symbols for Legacy Computing", 0x1fb00, 0x1fbff],
    ],
  },
};

function getSelectedVariantWeight() {
  return fontSelect?.selectedOptions?.[0]?.dataset.weight || 400;
}

function getActiveWeight() {
  const activeWeightButton = fontWeightButtons?.querySelector(".toggle-btn.active");
  return activeWeightButton?.dataset.weight || getSelectedVariantWeight();
}

function getActiveWidthStyle() {
  const activeWidthButton = fontWidthButtons?.querySelector(".toggle-btn.active");
  return activeWidthButton?.dataset.width || "proportional";
}

function toMonoFamily(family) {
  if (/Mono\d+$/.test(family)) return family;
  return family.replace(/(\d+)$/, "Mono$1");
}

function toProportionalFamily(family) {
  return family.replace(/Mono(?=\d+$)/, "");
}

function getGlyphFontFamily() {
  return isMonaFont ? currentFontFamily : getDisplayFontFamily();
}

function getStyledFontFamily(family) {
  const style = fontStyleButtons?.querySelector(".toggle-btn.active[data-family-prefix]");
  const basePrefix = style?.dataset.baseFamilyPrefix;
  if (basePrefix && family.startsWith(basePrefix)) {
    return style.dataset.familyPrefix + family.slice(basePrefix.length);
  }
  return family;
}

function getDisplayFontFamily() {
  if (!isMonaFont) {
    const family = getStyledFontFamily(currentFontFamily);
    if (!fontWidthButtons) return family;

    return currentWidthStyle === "mono"
      ? toMonoFamily(family)
      : toProportionalFamily(family);
  }

  if (currentFontStyle === "straight" && currentFontFamily.startsWith("Mona")) {
    return currentFontFamily.replace(/^Mona/, "MonaS");
  }

  return currentFontFamily;
}

function getDisplayVariantName(name) {
  const style = fontStyleButtons?.querySelector(".toggle-btn.active[data-name-prefix]");
  const basePrefix = style?.dataset.baseNamePrefix;
  if (basePrefix && name.startsWith(basePrefix)) {
    name = style.dataset.namePrefix + name.slice(basePrefix.length);
  }
  if (!isMonaFont) {
    if (!fontWidthButtons || currentWidthStyle !== "mono") return name;
    if (/모노\d+$/.test(name) || /Mono\d+$/.test(name)) return name;

    return name.replace(/(\d+)$/, " 모노$1");
  }

  if (currentFontStyle !== "straight") return name;

  return name.replace(/^모나/, "모나S").replace(/^Mona/, "MonaS");
}

function updateVariantLabels() {
  if (!fontSelect) return;

  Array.from(fontSelect.options).forEach((option) => {
    if (!option.dataset.originalName) {
      option.dataset.originalName = option.textContent.trim();
    }

    if (!option.dataset.originalFamily) {
      option.dataset.originalFamily = option.dataset.fontFamily || option.value;
    }

    const displayName = getDisplayVariantName(option.dataset.originalName);
    let displayFamily = getStyledFontFamily(option.dataset.originalFamily);

    if (isMonaFont && currentFontStyle === "straight") {
      displayFamily = displayFamily.replace(/^Mona/, "MonaS");
    } else if (!isMonaFont && fontWidthButtons) {
      displayFamily = currentWidthStyle === "mono" ? toMonoFamily(displayFamily) : toProportionalFamily(displayFamily);
    }

    option.textContent = displayName;
    option.style.fontFamily = `'${displayFamily}', ${currentWidthStyle === "mono" ? "monospace" : "sans-serif"}`;
    option.style.fontWeight = option.dataset.weight || "400";
  });
}

function getGlyphFileName() {
  const suffix = String(currentWeight) === "700" ? "-Bold" : "";
  return `${getGlyphFontFamily()}${suffix}.json`;
}

function getGlyphDataFileName() {
  return typeof glyphDataFile === "string" && glyphDataFile ? glyphDataFile : getGlyphFileName();
}

function usesMona10Emoji() {
  return isMonaFont && (currentFontFamily === "Mona10" || currentFontFamily === "MonaS10");
}

function getEmojiMode() {
  return usesMona10Emoji() ? "color" : preferredEmojiMode;
}

function getFontStack() {
  const displayFontFamily = getDisplayFontFamily();
  let finalStack = `'${displayFontFamily}', ${currentWidthStyle === "mono" ? "monospace" : "sans-serif"}`;

  if (isMonaFont) {
    let numFont = '"Num12"';

    if (currentFontFamily.includes("8x12")) numFont = '"Num8"';
    else if (currentFontFamily.includes("10x12")) numFont = '"Num10x12"';
    else if (usesMona10Emoji()) numFont = '"Num10"';

    const emojiFont = usesMona10Emoji()
      ? '"Mona10 Color Emoji"'
      : getEmojiMode() === "mono" ? '"Mona12 Emoji"' : '"Mona12 Color Emoji"';

    finalStack = `${numFont}, ${emojiFont}, '${displayFontFamily}', "Mona12 Text KR", sans-serif`;
  }

  return finalStack;
}

function updateFontStack() {
  if (emojiButtons) {
    for (const button of emojiButtons.querySelectorAll("[data-mode]")) {
      const active = button.dataset.mode === getEmojiMode();
      button.disabled = usesMona10Emoji() && button.dataset.mode === "mono";
      button.title = button.disabled ? "모나10은 아직 컬러 이모지만 지원합니다." : "";
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    }
  }

  if (isMonaFont && !previewSizeEdited && tester && sizeInput && sizeVal) {
    sizeInput.value = usesMona10Emoji() ? "20" : "24";
    sizeVal.textContent = sizeInput.value + "px";
    tester.style.fontSize = sizeVal.textContent;
  }

  const finalStack = getFontStack();
  const displayFontFamily = getDisplayFontFamily();

  if (tester) {
    tester.style.fontFamily = finalStack;
    tester.style.fontWeight = currentWeight;
  }

  if (fontSelect) {
    fontSelect.style.setProperty("font-family", finalStack, "important");
    fontSelect.style.fontWeight = currentWeight;
  }

  updateVariantLabels();
}

function toHex(cp) {
  return "U+" + cp.toString(16).toUpperCase().padStart(4, "0");
}

function toTextEmoji(str) {
  const VS15 = "\uFE0E";
  const VS16 = "\uFE0F";
  const ZWJ = "\u200D";

  if (!str) return str;

  let textEmoji = str.replaceAll(VS16, VS15);

  if (textEmoji.includes(VS15)) return textEmoji;
  if (textEmoji.includes(ZWJ)) return textEmoji + VS15;

  return textEmoji + VS15;
}

function expandGlyphRanges(ranges) {
  if (!Array.isArray(ranges)) throw new Error("Invalid glyph ranges");
  const codepoints = [];
  let previous = -1;
  for (const range of ranges) {
    if (!Array.isArray(range) || range.length !== 2) throw new Error("Invalid glyph range");
    const [start, end] = range;
    if (!Number.isInteger(start) || !Number.isInteger(end) || start <= previous ||
        end < start || end > 0x10ffff || (start <= 0xdfff && end >= 0xd800)) {
      throw new Error("Invalid Unicode range");
    }
    for (let cp = start; cp <= end; cp++) codepoints.push(cp);
    previous = end;
  }
  return codepoints;
}

function decodeGlyphCodepoints(data, variant) {
  if (Array.isArray(data.codepoints)) return [...data.codepoints].sort((a, b) => a - b);
  if (data.format !== "shared-ranges-v1" || !Array.isArray(data.variants?.[variant])) {
    throw new Error(`Unsupported glyph data or missing variant: ${variant}`);
  }
  return [...expandGlyphRanges(data.common_ranges), ...expandGlyphRanges(data.variants[variant])]
    .sort((a, b) => a - b);
}

async function fetchGlyphData(url) {
  if (!glyphDataRequests.has(url)) {
    const request = fetch(url, { cache: "no-cache" }).then(async res => {
      if (!res.ok) throw new Error(`glyph data not found: ${url}`);
      return res.json();
    }).catch(error => {
      glyphDataRequests.delete(url);
      throw error;
    });
    glyphDataRequests.set(url, request);
  }
  return glyphDataRequests.get(url);
}

async function loadGlyphsForFont() {
  if (!glyphDataPath) throw new Error("glyph_data_path is not defined");
  const sequence = ++glyphLoadSequence;
  const family = getGlyphFileName().replace(/\.json$/, "");
  const url = `${glyphDataPath}/${getGlyphDataFileName()}`;
  try {
    const data = await fetchGlyphData(url);
    const variant = data.aliases?.[family] ?? family;
    const key = `${url}#${variant}`;
    if (!glyphVariantCache.has(key)) glyphVariantCache.set(key, decodeGlyphCodepoints(data, variant));
    if (sequence === glyphLoadSequence) glyphCodepoints = glyphVariantCache.get(key);
  } catch (error) {
    if (sequence === glyphLoadSequence) throw error;
  }
}

async function loadEmojiData() {
  if (!emojiDataPath) throw new Error("emoji_data_path is not defined");
  if (emojiData) return;

  const res = await fetch(emojiDataPath, { cache: "no-cache" });

  if (!res.ok) throw new Error("emoji data not found");

  emojiData = await res.json();
}

function appendGlyphCells(grid, cps) {
  const stack = getFontStack();

  for (const cp of cps) {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "glyph-cell";
    cell.title = toHex(cp);

    const glyph = document.createElement("span");
    glyph.className = "glyph-cell__glyph";
    glyph.style.fontFamily = stack;
    glyph.style.fontWeight = currentWeight;
    glyph.textContent = String.fromCodePoint(cp);

    const meta = document.createElement("span");
    meta.className = "glyph-cell__meta";
    meta.textContent = toHex(cp);

    cell.appendChild(glyph);
    cell.appendChild(meta);

    cell.addEventListener("click", () => {
      insertToTester(String.fromCodePoint(cp));
    });

    grid.appendChild(cell);
  }
}

function takeBlockCps(start, end, offset, limit) {
  const out = [];
  let seen = 0;

  for (const cp of glyphCodepoints) {
    if (cp < start) continue;
    if (cp > end) break;

    if (seen < offset) {
      seen++;
      continue;
    }

    out.push(cp);
    seen++;

    if (out.length >= limit) break;
  }

  return out;
}

function renderGlyphGrid() {
  if (!glyphContent) return;

  glyphContent.innerHTML = "";

  const group = GLYPH_GROUPS[glyphFilterValue];
  if (!group) return;

  const PAGE = 128;
  let renderedAny = false;

  for (const [blockName, start, end] of group.blocks) {
    let total = 0;

    for (const cp of glyphCodepoints) {
      if (cp >= start && cp <= end) total++;
    }

    if (total === 0) continue;

    renderedAny = true;

    const block = document.createElement("div");
    block.className = "glyph-block";

    const title = document.createElement("h3");
    title.className = "glyph-block__title";
    title.textContent = blockName;

    const subtitle = document.createElement("p");
    subtitle.className = "glyph-block__subtitle";
    subtitle.textContent = `U+${start.toString(16).toUpperCase()}–U+${end.toString(16).toUpperCase()} · ${total.toLocaleString()} glyphs`;

    const grid = document.createElement("div");
    grid.className = "glyph-grid";

    block.appendChild(title);
    block.appendChild(subtitle);
    block.appendChild(grid);

    let offset = 0;
    const first = takeBlockCps(start, end, offset, PAGE);

    appendGlyphCells(grid, first);
    offset += first.length;

    if (offset < total) {
      const more = document.createElement("button");
      more.type = "button";
      more.className = "glyph-more-btn";
      more.textContent = `더 보기 (+${(total - offset).toLocaleString()})`;

      more.addEventListener("click", () => {
        const next = takeBlockCps(start, end, offset, PAGE);

        appendGlyphCells(grid, next);
        offset += next.length;

        if (offset >= total) {
          more.remove();
        } else {
          more.textContent = `더 보기 (+${(total - offset).toLocaleString()})`;
        }
      });

      block.appendChild(more);
    }

    glyphContent.appendChild(block);
  }

  if (!renderedAny) {
    glyphContent.innerHTML = `<div class="glyph-empty">이 범위에 표시할 글리프가 없습니다.</div>`;
  }
}

function renderEmojiGroupOptions() {
  if (!emojiGroupSelect || !emojiData) return;

  emojiGroupSelect.innerHTML = `<option value="__all__">전체 그룹</option>`;

  for (const group of emojiData.groups || []) {
    const option = document.createElement("option");
    option.value = group.name;
    option.textContent = group.name;
    emojiGroupSelect.appendChild(option);
  }
}

function createEmojiCell(item) {
  const cell = document.createElement("button");
  cell.type = "button";
  cell.className = "glyph-cell";
  cell.title = item.name || "";

  const glyph = document.createElement("span");
  glyph.className = "glyph-cell__glyph";
  glyph.style.fontFamily = getFontStack();
  glyph.style.fontWeight = currentWeight;
  if (isMonaFont) glyph.style.fontSize = usesMona10Emoji() ? "20px" : "24px";
  glyph.textContent = getEmojiMode() === "mono" ? toTextEmoji(item.char) : item.char;

  if (item.name) {
    const meta = document.createElement("span");
    meta.className = "glyph-cell__meta";
    meta.textContent = item.name;
    cell.appendChild(glyph);
    cell.appendChild(meta);
  } else {
    cell.appendChild(glyph);
  }

  cell.addEventListener("click", () => {
    insertToTester(glyph.textContent);
  });

  return cell;
}

function renderEmoji() {
  if (!emojiData || !emojiContent) return;

  emojiContent.innerHTML = "";

  const filter = emojiGroupSelect ? emojiGroupSelect.value : "__all__";
  const groups = (emojiData.groups || []).filter((group) => filter === "__all__" || group.name === filter);

  for (const group of groups) {
    const groupTitle = document.createElement("h3");
    groupTitle.className = "emoji-group-title";
    groupTitle.textContent = group.name;
    emojiContent.appendChild(groupTitle);

    for (const subgroup of group.subgroups || []) {
      if (!subgroup.items || subgroup.items.length === 0) continue;

      const block = document.createElement("div");
      block.className = "emoji-subgroup";

      const title = document.createElement("h4");
      title.className = "emoji-subgroup__title";
      title.textContent = subgroup.name;

      const grid = document.createElement("div");
      grid.className = "glyph-grid";

      const initial = 200;
      const showing = subgroup.items.slice(0, initial);

      showing.forEach((item) => {
        grid.appendChild(createEmojiCell(item));
      });

      block.appendChild(title);
      block.appendChild(grid);

      if (subgroup.items.length > initial) {
        const more = document.createElement("button");
        more.type = "button";
        more.className = "glyph-more-btn";
        more.textContent = `더 보기 (+${subgroup.items.length - initial})`;

        more.addEventListener("click", () => {
          more.remove();

          subgroup.items.slice(initial).forEach((item) => {
            grid.appendChild(createEmojiCell(item));
          });
        });

        block.appendChild(more);
      }

      emojiContent.appendChild(block);
    }
  }
}

function insertToTester(text) {
  if (!tester) return;

  const start = tester.selectionStart ?? tester.value.length;
  const end = tester.selectionEnd ?? tester.value.length;

  tester.value = tester.value.slice(0, start) + text + tester.value.slice(end);
  tester.focus();

  const next = start + text.length;
  tester.setSelectionRange(next, next);
}

async function loadBrowseData() {
  if (isBrowseLoaded) return;

  if (glyphToggle) glyphToggle.textContent = "데이터 불러오는 중... ⏳";

  if (emojiDataPath) {
    try {
      await loadEmojiData();
      renderEmojiGroupOptions();
      renderEmoji();
    } catch (error) {
      if (emojiContent) {
        emojiContent.innerHTML = `<div class="glyph-empty">emoji 데이터를 불러오지 못했습니다.</div>`;
      }
    }
  }

  if (glyphDataPath) {
    try {
      await loadGlyphsForFont();
      renderGlyphGrid();
    } catch (error) {
      if (glyphContent) {
        glyphContent.innerHTML = `<div class="glyph-empty">glyph 데이터를 불러오지 못했습니다: ${getGlyphDataFileName()}</div>`;
      }
    }
  }

  isBrowseLoaded = true;
}

async function refreshBrowseData() {
  if (!isBrowseLoaded) return;

  if (glyphDataPath) {
    try {
      await loadGlyphsForFont();
      renderGlyphGrid();
    } catch (error) {
      if (glyphContent) {
        glyphContent.innerHTML = `<div class="glyph-empty">glyph 데이터를 불러오지 못했습니다: ${getGlyphDataFileName()}</div>`;
      }
    }
  }

  renderEmoji();
}

if (sizeInput) {
  sizeInput.addEventListener("input", (e) => {
    previewSizeEdited = true;
    tester.style.fontSize = e.target.value + "px";
    sizeVal.textContent = e.target.value + "px";
  });
}

if (fontSelect) {
  fontSelect.addEventListener("change", async (e) => {
    currentFontFamily = e.target.value;
    currentWeight = getActiveWeight();

    updateFontStack();
    await refreshBrowseData();
  });
}

if (fontWeightButtons) {
  fontWeightButtons.addEventListener("click", async (e) => {
    const btn = e.target.closest(".toggle-btn");
    if (!btn) return;

    fontWeightButtons.querySelectorAll(".toggle-btn").forEach((button) => {
      button.classList.remove("active");
      button.setAttribute("aria-pressed", "false");
    });

    btn.classList.add("active");
    btn.setAttribute("aria-pressed", "true");
    currentWeight = getActiveWeight();

    updateFontStack();
    await refreshBrowseData();
  });
}

if (fontWidthButtons) {
  fontWidthButtons.addEventListener("click", async (e) => {
    const btn = e.target.closest(".toggle-btn");
    if (!btn) return;

    fontWidthButtons.querySelectorAll(".toggle-btn").forEach((button) => {
      button.classList.remove("active");
      button.setAttribute("aria-pressed", "false");
    });

    btn.classList.add("active");
    btn.setAttribute("aria-pressed", "true");
    currentWidthStyle = getActiveWidthStyle();

    updateFontStack();
    await refreshBrowseData();
  });
}

if (fontStyleButtons) {
  fontStyleButtons.addEventListener("click", async (e) => {
    const btn = e.target.closest(".toggle-btn");
    if (!btn) return;

    fontStyleButtons.querySelectorAll(".toggle-btn").forEach((button) => {
      button.classList.remove("active");
      button.setAttribute("aria-pressed", "false");
    });

    btn.classList.add("active");
    btn.setAttribute("aria-pressed", "true");
    currentFontStyle = btn.dataset.style || "standard";

    updateFontStack();

    if (isBrowseLoaded) {
      await refreshBrowseData();
    }
  });
}

if (emojiButtons) {
  emojiButtons.addEventListener("click", async (e) => {
    const btn = e.target.closest(".toggle-btn");
    if (!btn || btn.disabled) return;
    preferredEmojiMode = btn.dataset.mode;

    updateFontStack();
    await refreshBrowseData();
  });
}

if (glyphFilterButtons) {
  glyphFilterButtons.addEventListener("click", (e) => {
    const btn = e.target.closest(".glyph-browser__filter");
    if (!btn) return;

    glyphFilterButtons.querySelectorAll(".glyph-browser__filter").forEach((button) => {
      button.classList.remove("active");
    });

    btn.classList.add("active");
    glyphFilterValue = btn.dataset.value;

    if (isBrowseLoaded) renderGlyphGrid();
  });
}

if (browserTabs.length > 0) {
  browserTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      browserTabs.forEach((button) => {
        button.classList.remove("active");
        button.setAttribute("aria-selected", "false");
      });
      tab.classList.add("active");
      tab.setAttribute("aria-selected", "true");

      const key = tab.dataset.tab;

      if (glyphPanel) glyphPanel.classList.toggle("active", key === "glyphs");
      if (emojiPanel) emojiPanel.classList.toggle("active", key === "emoji");
    });
  });
}

if (glyphToggle && glyphBrowserContent) {
  glyphToggle.addEventListener("click", async () => {
    const willOpen = glyphBrowserContent.hidden;

    glyphBrowserContent.hidden = !willOpen;
    glyphToggle.setAttribute("aria-expanded", String(willOpen));

    if (willOpen) {
      await loadBrowseData();
      glyphToggle.textContent = emojiDataPath ? "글리프 및 이모지 목록 접기 ▲" : "문자 목록 접기 ▲";
    } else {
      glyphToggle.textContent = emojiDataPath ? "글리프 및 이모지 목록 펼치기 ▼" : "문자 목록 펼치기 ▼";
    }
  });
}

if (emojiGroupSelect) {
  emojiGroupSelect.addEventListener("change", renderEmoji);
}

updateFontStack();
