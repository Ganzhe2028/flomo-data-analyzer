/**
 * Flomo HTML Parser
 * Extracts structured memo data from Flomo HTML export files.
 */
const FlomoParser = (() => {
  /**
   * Parse the entire Flomo HTML string into structured data.
   * @param {string} htmlString - The raw HTML content of the Flomo export
   * @returns {{ memos: Array, user: string, exportDate: string, months: string[] }}
   */
  function parse(htmlString) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlString, "text/html");

    // Extract user info
    const nameEl = doc.querySelector(".name");
    const dateEl = doc.querySelector(".date");
    const user = nameEl
      ? nameEl.textContent.trim().replace(/^@/, "")
      : "未知用户";
    const exportDate = dateEl ? dateEl.textContent.trim() : "";

    // Extract all memos
    const memoEls = doc.querySelectorAll(".memo");
    const memos = [];

    memoEls.forEach((el) => {
      const memo = parseMemo(el);
      if (memo) memos.push(memo);
    });

    // Sort by time descending (newest first)
    memos.sort((a, b) => b.timestamp - a.timestamp);

    // Collect all months
    const monthSet = new Set();
    memos.forEach((m) => monthSet.add(m.month));
    const months = Array.from(monthSet).sort().reverse();

    return { memos, user, exportDate, months };
  }

  /**
   * Parse a single memo element.
   */
  function parseMemo(el) {
    const timeEl = el.querySelector(".time");
    const contentEl = el.querySelector(".content");
    const filesEl = el.querySelector(".files");

    if (!timeEl) return null;

    const timeStr = timeEl.textContent.trim();
    const timestamp = new Date(timeStr.replace(" ", "T") + "+08:00").getTime();
    if (isNaN(timestamp)) return null;

    const dateObj = new Date(timestamp);
    const month = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}`;
    const dateStr = `${month}-${String(dateObj.getDate()).padStart(2, "0")}`;
    const hour = dateObj.getHours();
    const dayOfWeek = dateObj.getDay(); // 0=Sun

    // Extract text content
    const rawHTML = contentEl ? contentEl.innerHTML : "";
    const textContent = contentEl ? contentEl.textContent.trim() : "";

    // Extract tags: #tag or #tag/sub
    const tags = extractTags(rawHTML);

    // Count chars (excluding tags and whitespace noise)
    const cleanText = textContent
      .replace(/#[\w\u4e00-\u9fff/·\-!！🤔🧘‍♂️🥳🐉]+/g, "")
      .trim();
    const charCount = cleanText.length;

    // Extract files
    const images = filesEl ? filesEl.querySelectorAll("img") : [];
    const audios = filesEl
      ? filesEl.querySelectorAll('audio, source[type^="audio"]')
      : [];
    const videos = filesEl ? filesEl.querySelectorAll("video") : [];

    const imageCount = images.length;
    const audioCount = audios.length;
    const videoCount = videos.length;

    // Detect todos
    const todos = extractTodos(contentEl);

    return {
      timeStr,
      timestamp,
      month,
      dateStr,
      hour,
      dayOfWeek,
      tags,
      textContent,
      cleanText,
      charCount,
      rawHTML,
      imageCount,
      audioCount,
      videoCount,
      todos,
    };
  }

  /**
   * Extract tags from HTML content.
   * Tags in Flomo are like: #标签 or #标签/子标签
   */
  function extractTags(html) {
    // Remove HTML tags first to get text
    const text = html.replace(/<[^>]+>/g, " ");
    // Match #tag patterns (Chinese, English, numbers, slashes, dots, emojis, etc.)
    const tagRegex =
      /#([\w\u4e00-\u9fff\u00C0-\u024F][\w\u4e00-\u9fff\u00C0-\u024F/·\-&;:：，。！？""''【】（）\p{Emoji_Presentation}\p{Emoji_Modifier_Base}]*)/gu;
    const tags = new Set();
    let match;
    while ((match = tagRegex.exec(text)) !== null) {
      let tag = match[1];
      // Clean trailing punctuation
      tag = tag.replace(/[，。！？、；：""''【】（）\s]+$/, "");
      // Remove HTML entities
      tag = tag
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">");
      if (tag.length > 0) {
        tags.add(tag);
      }
    }
    return Array.from(tags);
  }

  /**
   * Extract todo items from content.
   */
  function extractTodos(contentEl) {
    if (!contentEl) return { total: 0, completed: 0, items: [] };

    const items = [];

    // Check for checkboxes
    const checkboxes = contentEl.querySelectorAll('input[type="checkbox"]');
    checkboxes.forEach((cb) => {
      items.push({
        completed: cb.checked,
        text: cb.parentElement ? cb.parentElement.textContent.trim() : "",
      });
    });

    // Also check for list items with checkbox-like patterns
    if (items.length === 0) {
      const lis = contentEl.querySelectorAll("li");
      lis.forEach((li) => {
        const text = li.textContent.trim();
        if (
          text.startsWith("☑") ||
          text.startsWith("✅") ||
          text.startsWith("[x]") ||
          text.startsWith("[X]")
        ) {
          items.push({ completed: true, text: text.slice(1).trim() });
        } else if (
          text.startsWith("☐") ||
          text.startsWith("⬜") ||
          text.startsWith("[ ]")
        ) {
          items.push({ completed: false, text: text.slice(1).trim() });
        }
      });
    }

    return {
      total: items.length,
      completed: items.filter((i) => i.completed).length,
      items,
    };
  }

  /**
   * Filter memos by month.
   */
  function filterByMonth(memos, month) {
    return memos.filter((m) => m.month === month);
  }

  return { parse, filterByMonth };
})();
