/**
 * Flomo Analyzer
 * Implements all 10 analysis modules from V3 spec.
 */
const FlomoAnalyzer = (() => {
  // --- Growth signal keywords ---
  const GROWTH_KEYWORDS = [
    "学会",
    "突破",
    "第一次",
    "搞定",
    "成功",
    "终于",
    "升级",
    "进步",
    "掌握",
    "完成了",
    "做到了",
    "实现了",
    "克服",
    "解决了",
    "攻克",
    "想通了",
    "弄懂了",
    "明白了",
    "领悟",
    "顿悟",
    "开窍",
    "收获",
    "里程碑",
    "发现了",
    "congratulations",
    "cool",
    "太爽了",
  ];

  // --- Action keywords ---
  const ACTION_KEYWORDS = [
    "做了",
    "完成了",
    "实现",
    "开始",
    "尝试",
    "搭建",
    "创建",
    "提交",
    "发布",
    "部署",
    "修复",
    "优化",
    "调整",
    "整理",
    "写了",
    "做完",
    "搞完",
    "弄完",
    "干完",
    "练了",
    "跑了",
    "买了",
    "去了",
    "看了",
    "读了",
    "听了",
    "学了",
  ];

  // --- Thinking keywords ---
  const THINKING_KEYWORDS = [
    "思考",
    "反思",
    "意识到",
    "发现",
    "原来",
    "感悟",
    "启发",
    "领悟",
    "想到",
    "想明白",
    "觉得",
    "认为",
    "感觉",
    "理解",
    "明白",
    "顿悟",
    "审视",
    "观察",
    "分析",
    "总结",
    "复盘",
  ];

  // --- Chinese stop words ---
  const STOP_WORDS = new Set([
    "的",
    "了",
    "在",
    "是",
    "我",
    "有",
    "和",
    "就",
    "不",
    "人",
    "都",
    "一",
    "一个",
    "上",
    "也",
    "很",
    "到",
    "说",
    "要",
    "去",
    "你",
    "会",
    "着",
    "没有",
    "看",
    "好",
    "自己",
    "这",
    "他",
    "她",
    "它",
    "们",
    "那",
    "个",
    "被",
    "让",
    "把",
    "从",
    "但",
    "如果",
    "所以",
    "因为",
    "还",
    "能",
    "对",
    "过",
    "这个",
    "那个",
    "什么",
    "怎么",
    "可以",
    "不是",
    "就是",
    "而且",
    "或者",
    "虽然",
    "但是",
    "以及",
    "然后",
    "其实",
    "已经",
    "可能",
    "比较",
    "这样",
    "那样",
    "之后",
    "之前",
    "时候",
    "这种",
    "一些",
    "大家",
    "真的",
    "应该",
    "需要",
    "开始",
    "知道",
    "觉得",
    "感觉",
    "所有",
    "一样",
    "没有",
    "不会",
    "不能",
    "而是",
    "还是",
    "一直",
    "一定",
    "不过",
    "当然",
    "the",
    "a",
    "an",
    "is",
    "are",
    "was",
    "were",
    "be",
    "been",
    "being",
    "have",
    "has",
    "had",
    "do",
    "does",
    "did",
    "will",
    "would",
    "could",
    "should",
    "may",
    "might",
    "can",
    "shall",
    "to",
    "of",
    "in",
    "for",
    "on",
    "with",
    "at",
    "by",
    "from",
    "and",
    "or",
    "not",
    "but",
    "if",
    "that",
    "this",
    "it",
    "its",
    "my",
    "your",
    "his",
    "her",
    "our",
    "their",
    "me",
    "him",
    "them",
  ]);

  /**
   * Run all 10 modules for a given month.
   */
  function analyze(allMemos, targetMonth, whitelist) {
    const currentMemos = FlomoParser.filterByMonth(allMemos, targetMonth);

    // Compute prev month & same month last year
    const prevMonth = getPrevMonth(targetMonth);
    const sameMonthLastYear = getSameMonthLastYear(targetMonth);
    const prevMemos = FlomoParser.filterByMonth(allMemos, prevMonth);
    const lastYearMemos = FlomoParser.filterByMonth(
      allMemos,
      sameMonthLastYear,
    );

    return {
      core: analyzeCore(currentMemos, targetMonth),
      topics: analyzeTopics(currentMemos, prevMemos, lastYearMemos),
      growth: analyzeGrowth(currentMemos, prevMemos),
      keywords: analyzeKeywords(currentMemos, prevMemos, whitelist),
      todos: analyzeTodos(currentMemos),
      attention: analyzeAttention(currentMemos, prevMemos),
      action: analyzeAction(currentMemos),
      time: analyzeTime(currentMemos),
      continuity: analyzeContinuity(currentMemos, targetMonth, allMemos),
      anomaly: analyzeAnomaly(currentMemos, prevMemos),
    };
  }

  // ============================
  // Module 1: Core Metrics
  // ============================
  function analyzeCore(memos, month) {
    const totalMemos = memos.length;
    const totalChars = memos.reduce((s, m) => s + m.charCount, 0);
    const audioCount = memos.reduce((s, m) => s + m.audioCount, 0);
    const imageCount = memos.reduce((s, m) => s + m.imageCount, 0);
    const videoCount = memos.reduce((s, m) => s + m.videoCount, 0);

    const uniqueDays = new Set(memos.map((m) => m.dateStr));
    const activeDays = uniqueDays.size;

    // Days in month
    const [y, mo] = month.split("-").map(Number);
    const daysInMonth = new Date(y, mo, 0).getDate();
    const avgPerDay =
      daysInMonth > 0 ? (totalMemos / daysInMonth).toFixed(1) : 0;

    return {
      totalMemos,
      totalChars,
      audioCount,
      imageVideoCount: imageCount + videoCount,
      activeDays,
      avgPerDay,
      daysInMonth,
    };
  }

  // ============================
  // Module 2: Topic Table
  // ============================
  function analyzeTopics(current, prev, lastYear) {
    const currentMap = buildTagMap(current);
    const prevMap = buildTagMap(prev);
    const lastYearMap = buildTagMap(lastYear);

    const currentTotal = current.length || 1;
    const prevTotal = prev.length || 1;
    const lastYearTotal = lastYear.length || 1;

    // Sort by count descending, take top 20
    const sorted = Object.entries(currentMap)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 20);

    return sorted.map(([tag, data]) => {
      const curWeight = (data.count / currentTotal) * 100;
      const prevData = prevMap[tag];
      const prevWeight = prevData ? (prevData.count / prevTotal) * 100 : 0;
      const lyData = lastYearMap[tag];
      const lyWeight = lyData ? (lyData.count / lastYearTotal) * 100 : null;

      const momChange =
        prevWeight > 0
          ? ((curWeight - prevWeight) / prevWeight) * 100
          : curWeight > 0
            ? Infinity
            : 0;
      const yoyChange =
        lyWeight !== null && lyWeight > 0
          ? ((curWeight - lyWeight) / lyWeight) * 100
          : null;

      return {
        tag,
        currentWeight: curWeight,
        prevWeight,
        lastYearWeight: lyWeight,
        momChange,
        yoyChange,
        count: data.count,
        firstSeen: data.firstSeen,
        lastSeen: data.lastSeen,
      };
    });
  }

  function buildTagMap(memos) {
    const map = {};
    memos.forEach((m) => {
      m.tags.forEach((tag) => {
        if (!map[tag]) {
          map[tag] = { count: 0, firstSeen: m.dateStr, lastSeen: m.dateStr };
        }
        map[tag].count++;
        if (m.dateStr < map[tag].firstSeen) map[tag].firstSeen = m.dateStr;
        if (m.dateStr > map[tag].lastSeen) map[tag].lastSeen = m.dateStr;
      });
    });
    return map;
  }

  // ============================
  // Module 3: Growth Signals
  // ============================
  function analyzeGrowth(current, prev) {
    const currentCount = countKeywordMemos(current, GROWTH_KEYWORDS);
    const prevCount = countKeywordMemos(prev, GROWTH_KEYWORDS);

    // Count problem-solving signals
    const solveKeywords = ["解决了", "解决", "搞定", "修复", "攻克", "克服"];
    const solvedCount = countKeywordMemos(current, solveKeywords);

    // Weeks in current data range
    const dates = [...new Set(current.map((m) => m.dateStr))].sort();
    const weeks =
      dates.length > 0
        ? Math.max(
            1,
            Math.ceil(
              (new Date(dates[dates.length - 1]) - new Date(dates[0])) /
                (7 * 24 * 3600 * 1000),
            ),
          )
        : 1;
    const density = (currentCount / weeks).toFixed(1);

    const prevDates = [...new Set(prev.map((m) => m.dateStr))].sort();
    const prevWeeks =
      prevDates.length > 0
        ? Math.max(
            1,
            Math.ceil(
              (new Date(prevDates[prevDates.length - 1]) -
                new Date(prevDates[0])) /
                (7 * 24 * 3600 * 1000),
            ),
          )
        : 1;
    const prevDensity = prevCount > 0 ? prevCount / prevWeeks : 0;
    const densityChange =
      prevDensity > 0
        ? (((density - prevDensity) / prevDensity) * 100).toFixed(0)
        : 0;

    // Extract top 5 MEMO excerpts containing growth keywords
    const excerpts = [];
    for (const m of current) {
      const text = m.textContent.toLowerCase();
      const matchedKw = GROWTH_KEYWORDS.find((kw) =>
        text.includes(kw.toLowerCase()),
      );
      if (matchedKw) {
        const snippet =
          m.cleanText.length > 60
            ? m.cleanText.slice(0, 60) + "…"
            : m.cleanText;
        excerpts.push({
          date: m.dateStr,
          snippet,
          keyword: matchedKw,
        });
        if (excerpts.length >= 5) break;
      }
    }

    return {
      currentCount,
      prevCount,
      density,
      solvedCount,
      densityChange,
      excerpts,
    };
  }

  // ============================
  // Module 4: Keywords
  // ============================
  function analyzeKeywords(current, prev, whitelist) {
    const wl = Array.isArray(whitelist) ? whitelist : [];
    const currentFreq = buildWordFrequency(current, wl);
    const prevFreq = buildWordFrequency(prev, wl);

    // Separate whitelist and non-whitelist entries
    const wlSet = new Set(wl.map((w) => w.toLowerCase()));
    const allEntries = Object.entries(currentFreq).sort((a, b) => b[1] - a[1]);

    // Whitelist words first (sorted by freq), then top remaining up to 30 total
    const wlEntries = allEntries.filter(([w]) => wlSet.has(w.toLowerCase()));
    const otherEntries = allEntries.filter(
      ([w]) => !wlSet.has(w.toLowerCase()),
    );
    const combined = [
      ...wlEntries,
      ...otherEntries.slice(0, 30 - wlEntries.length),
    ];

    return combined.map(([word, freq], i) => {
      const prevF = prevFreq[word] || 0;
      const change =
        prevF > 0 ? ((freq - prevF) / prevF) * 100 : freq > 0 ? Infinity : 0;
      return {
        rank: i + 1,
        word,
        freq,
        prevFreq: prevF,
        change,
        isWhitelist: wlSet.has(word.toLowerCase()),
      };
    });
  }

  function buildWordFrequency(memos, whitelist) {
    const wl = Array.isArray(whitelist) ? whitelist : [];
    const freq = {};
    memos.forEach((m) => {
      const text = m.cleanText;
      // First: count whitelist words via exact match
      wl.forEach((w) => {
        if (!w || w.length < 1) return;
        const lowerText = text.toLowerCase();
        const lowerW = w.toLowerCase();
        let idx = 0;
        while ((idx = lowerText.indexOf(lowerW, idx)) !== -1) {
          freq[w] = (freq[w] || 0) + 1;
          idx += lowerW.length;
        }
      });
      // Then: standard segmentation for non-whitelist words
      const segments = simpleSegment(text);
      segments.forEach((w) => {
        if (w.length >= 2 && !STOP_WORDS.has(w)) {
          freq[w] = (freq[w] || 0) + 1;
        }
      });
    });
    return freq;
  }

  /**
   * Simple Chinese text segmentation (no jieba).
   * Uses bi-gram and common pattern extraction.
   */
  function simpleSegment(text) {
    const words = [];
    // First split by non-CJK characters to separate Chinese and English
    const parts = text.split(/[^\u4e00-\u9fff\w]+/);

    parts.forEach((part) => {
      if (!part) return;
      // If it's purely alphabetic, treat as whole word
      if (/^[a-zA-Z]+$/.test(part)) {
        if (part.length >= 2) words.push(part.toLowerCase());
        return;
      }
      // For Chinese text, extract bigrams and trigrams
      for (let len = 2; len <= 4; len++) {
        for (let i = 0; i <= part.length - len; i++) {
          const chunk = part.slice(i, i + len);
          if (/^[\u4e00-\u9fff]+$/.test(chunk)) {
            words.push(chunk);
          }
        }
      }
    });

    return words;
  }

  // ============================
  // Module 5: Todos
  // ============================
  function analyzeTodos(memos) {
    let totalNew = 0;
    let totalCompleted = 0;
    let allItems = [];

    memos.forEach((m) => {
      totalNew += m.todos.total;
      totalCompleted += m.todos.completed;
      m.todos.items.forEach((item) => {
        allItems.push({ ...item, date: m.dateStr });
      });
    });

    const completionRate =
      totalNew > 0 ? ((totalCompleted / totalNew) * 100).toFixed(0) : 0;

    return {
      totalNew,
      totalCompleted,
      completionRate,
      overdue: 0, // Cannot easily compute 30-day without cross-month
      repeated: 0,
    };
  }

  // ============================
  // Module 6: Attention Structure
  // ============================
  function analyzeAttention(current, prev) {
    const tagMap = buildTagMap(current);
    const prevTagMap = buildTagMap(prev);
    const tags = Object.entries(tagMap).sort((a, b) => b[1].count - a[1].count);
    const total = tags.reduce((s, t) => s + t[1].count, 0) || 1;

    // Top 3 concentration
    const top3 = tags.slice(0, 3);
    const top3Count = top3.reduce((s, t) => s + t[1].count, 0);
    const concentration = ((top3Count / total) * 100).toFixed(1);

    // Shannon Entropy
    const probs = tags.map((t) => t[1].count / total);
    const entropy = -probs.reduce(
      (s, p) => s + (p > 0 ? p * Math.log2(p) : 0),
      0,
    );

    // New topics
    const currentTags = new Set(Object.keys(tagMap));
    const prevTags = new Set(Object.keys(prevTagMap));
    const newTopics = [...currentTags].filter((t) => !prevTags.has(t));

    return {
      concentration,
      entropy: entropy.toFixed(2),
      newTopicCount: newTopics.length,
      newTopics: newTopics.slice(0, 10),
      top3: top3.map((t) => t[0]),
    };
  }

  // ============================
  // Module 7: Action vs Thinking
  // ============================
  function analyzeAction(memos) {
    const actionCount = countKeywordMemos(memos, ACTION_KEYWORDS);
    const thinkCount = countKeywordMemos(memos, THINKING_KEYWORDS);
    const total = memos.length || 1;

    const actionPct = ((actionCount / total) * 100).toFixed(1);
    const thinkPct = ((thinkCount / total) * 100).toFixed(1);

    // Ratio
    const ratio = thinkCount > 0 ? (actionCount / thinkCount).toFixed(2) : "∞";

    return {
      actionCount,
      actionPct,
      thinkCount,
      thinkPct,
      ratio,
    };
  }

  // ============================
  // Module 8: Time Structure
  // ============================
  function analyzeTime(memos) {
    // Period distribution
    const periods = {
      "早 (6-12)": 0,
      "午 (12-18)": 0,
      "晚 (18-24)": 0,
      "凌晨 (0-6)": 0,
    };
    memos.forEach((m) => {
      const h = m.hour;
      if (h >= 6 && h < 12) periods["早 (6-12)"]++;
      else if (h >= 12 && h < 18) periods["午 (12-18)"]++;
      else if (h >= 18) periods["晚 (18-24)"]++;
      else periods["凌晨 (0-6)"]++;
    });

    // Weekday distribution
    const weekdays = {
      周一: 0,
      周二: 0,
      周三: 0,
      周四: 0,
      周五: 0,
      周六: 0,
      周日: 0,
    };
    const dayNames = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
    memos.forEach((m) => {
      weekdays[dayNames[m.dayOfWeek]]++;
    });

    // Top 5 days
    const dayCount = {};
    memos.forEach((m) => {
      dayCount[m.dateStr] = (dayCount[m.dateStr] || 0) + 1;
    });
    const topDays = Object.entries(dayCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([date, count]) => ({ date, count }));

    return { periods, weekdays, topDays };
  }

  // ============================
  // Module 9: Continuity
  // ============================
  function analyzeContinuity(memos, month, allMemos) {
    const dates = [...new Set(memos.map((m) => m.dateStr))].sort();

    // Longest streak
    let maxStreak = 0,
      curStreak = 0;
    for (let i = 0; i < dates.length; i++) {
      if (i === 0) {
        curStreak = 1;
      } else {
        const prev = new Date(dates[i - 1]);
        const curr = new Date(dates[i]);
        const diff = (curr - prev) / (24 * 3600 * 1000);
        if (diff === 1) {
          curStreak++;
        } else {
          curStreak = 1;
        }
      }
      maxStreak = Math.max(maxStreak, curStreak);
    }

    // Gap days
    const [y, mo] = month.split("-").map(Number);
    const daysInMonth = new Date(y, mo, 0).getDate();
    const gapDays = daysInMonth - dates.length;

    // Recurring topics (same tag appearing on different days)
    const tagDays = {};
    memos.forEach((m) => {
      m.tags.forEach((tag) => {
        if (!tagDays[tag]) tagDays[tag] = new Set();
        tagDays[tag].add(m.dateStr);
      });
    });
    const recurringCount = Object.values(tagDays).filter(
      (s) => s.size >= 3,
    ).length;

    return {
      maxStreak,
      gapDays,
      recurringCount,
    };
  }

  // ============================
  // Module 10: Anomaly Detection
  // ============================
  function analyzeAnomaly(current, prev) {
    const currentMap = buildTagMap(current);
    const prevMap = buildTagMap(prev);
    const currentTotal = current.length || 1;
    const prevTotal = prev.length || 1;

    // --- Surge anomalies (existing logic) ---
    const surges = [];

    Object.entries(currentMap).forEach(([tag, data]) => {
      if (data.count < 5) return; // Threshold

      const curWeight = (data.count / currentTotal) * 100;
      const prevData = prevMap[tag];
      const prevWeight = prevData ? (prevData.count / prevTotal) * 100 : 0;

      let growthRate = 0;
      if (prevWeight > 0) {
        growthRate = ((curWeight - prevWeight) / prevWeight) * 100;
      }

      const isAnomaly =
        (prevWeight > 0 && curWeight >= prevWeight * 3) ||
        (growthRate >= 300 && data.count >= 5);

      if (isAnomaly) {
        surges.push({
          tag,
          currentWeight: curWeight.toFixed(1),
          prevWeight: prevWeight.toFixed(1),
          growthRate: growthRate.toFixed(0),
          count: data.count,
        });
      }
    });

    // --- Disappeared anomalies (prev Top5 not in current) ---
    const disappeared = [];
    const prevSorted = Object.entries(prevMap)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 5);

    prevSorted.forEach(([tag, data]) => {
      if (!currentMap[tag] || currentMap[tag].count === 0) {
        const prevWeight = (data.count / prevTotal) * 100;
        disappeared.push({
          tag,
          prevWeight: prevWeight.toFixed(1),
          prevCount: data.count,
          lastSeen: data.lastSeen,
        });
      }
    });

    return { surges, disappeared };
  }

  // ============================
  // Helpers
  // ============================
  function countKeywordMemos(memos, keywords) {
    let count = 0;
    memos.forEach((m) => {
      const text = m.textContent.toLowerCase();
      if (keywords.some((kw) => text.includes(kw.toLowerCase()))) {
        count++;
      }
    });
    return count;
  }

  function getPrevMonth(month) {
    const [y, m] = month.split("-").map(Number);
    const d = new Date(y, m - 2, 1); // m-1 is current, m-2 is prev
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  function getSameMonthLastYear(month) {
    const [y, m] = month.split("-").map(Number);
    return `${y - 1}-${String(m).padStart(2, "0")}`;
  }

  return { analyze };
})();
