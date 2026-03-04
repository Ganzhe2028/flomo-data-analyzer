/**
 * Flomo Macro Analyzer
 * Analyzes data across larger time ranges: quarter, half-year, and year.
 * Compares current range with the previous same-type period.
 */
const FlomoMacroAnalyzer = (() => {
  // Reuse keyword lists from FlomoAnalyzer pattern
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

  // ============================
  // Public API
  // ============================

  /**
   * Get all available ranges for a given rangeType from the list of months.
   * @param {string[]} months - sorted (newest first) month strings like "2025-03"
   * @param {string} rangeType - "quarter" | "half" | "year"
   * @returns {string[]} sorted (newest first) range keys
   */
  function getAvailableRanges(months, rangeType) {
    if (!months || months.length === 0) return [];
    const rangeSet = new Set();
    months.forEach((month) => {
      const key = monthToRangeKey(month, rangeType);
      if (key) rangeSet.add(key);
    });
    return Array.from(rangeSet).sort().reverse();
  }

  /**
   * Get human-readable label for a range key.
   */
  function getRangeLabel(rangeType, rangeKey) {
    if (rangeType === "quarter") {
      // "2025-Q1" → "2025 年 Q1"
      const [y, q] = rangeKey.split("-");
      return `${y} 年 ${q}`;
    }
    if (rangeType === "half") {
      // "2025-H1" → "2025 年上半年" / "2025 年下半年"
      const [y, h] = rangeKey.split("-");
      return `${y} 年${h === "H1" ? "上半年" : "下半年"}`;
    }
    // year: "2025" → "2025 年"
    return `${rangeKey} 年`;
  }

  /**
   * Main entry: analyze data for a macro time range.
   */
  function analyzeMacro(allMemos, rangeType, rangeKey) {
    const currentMonths = getMonthsForRange(rangeType, rangeKey);
    const prevKey = getPrevRangeKey(rangeType, rangeKey);
    const prevMonths = getMonthsForRange(rangeType, prevKey);

    const currentMemos = filterByMonths(allMemos, currentMonths);
    const prevMemos = filterByMonths(allMemos, prevMonths);

    return {
      rangeType,
      rangeKey,
      prevRangeKey: prevKey,
      label: getRangeLabel(rangeType, rangeKey),
      prevLabel: getRangeLabel(rangeType, prevKey),
      monthsCovered: currentMonths,
      core: analyzeCore(currentMemos, prevMemos, currentMonths),
      topics: analyzeTopics(currentMemos, prevMemos),
      growth: analyzeGrowth(currentMemos, prevMemos),
      keywords: analyzeKeywords(currentMemos, prevMemos),
      action: analyzeAction(currentMemos),
      time: analyzeTime(currentMemos, currentMonths),
      continuity: analyzeContinuity(currentMemos, currentMonths),
      tagCooccurrence: analyzeTagCooccurrence(currentMemos),
      exploration: analyzeExploration(
        currentMemos,
        prevMemos,
        currentMonths,
        allMemos,
      ),
      multimedia: analyzeMultimedia(currentMemos, currentMonths),
    };
  }

  // ============================
  // Range computation helpers
  // ============================

  function monthToRangeKey(month, rangeType) {
    const [y, m] = month.split("-").map(Number);
    if (rangeType === "quarter") {
      const q = Math.ceil(m / 3);
      return `${y}-Q${q}`;
    }
    if (rangeType === "half") {
      return m <= 6 ? `${y}-H1` : `${y}-H2`;
    }
    return `${y}`;
  }

  function getMonthsForRange(rangeType, rangeKey) {
    if (rangeType === "quarter") {
      const [y, qStr] = rangeKey.split("-");
      const q = parseInt(qStr.replace("Q", ""), 10);
      const startMonth = (q - 1) * 3 + 1;
      return [0, 1, 2].map(
        (i) => `${y}-${String(startMonth + i).padStart(2, "0")}`,
      );
    }
    if (rangeType === "half") {
      const [y, h] = rangeKey.split("-");
      const start = h === "H1" ? 1 : 7;
      return Array.from(
        { length: 6 },
        (_, i) => `${y}-${String(start + i).padStart(2, "0")}`,
      );
    }
    // year
    const y = rangeKey;
    return Array.from(
      { length: 12 },
      (_, i) => `${y}-${String(i + 1).padStart(2, "0")}`,
    );
  }

  function getPrevRangeKey(rangeType, rangeKey) {
    if (rangeType === "quarter") {
      const [y, qStr] = rangeKey.split("-");
      const q = parseInt(qStr.replace("Q", ""), 10);
      if (q === 1) return `${Number(y) - 1}-Q4`;
      return `${y}-Q${q - 1}`;
    }
    if (rangeType === "half") {
      const [y, h] = rangeKey.split("-");
      if (h === "H1") return `${Number(y) - 1}-H2`;
      return `${y}-H1`;
    }
    // year
    return `${Number(rangeKey) - 1}`;
  }

  function filterByMonths(allMemos, months) {
    const monthSet = new Set(months);
    return allMemos.filter((m) => monthSet.has(m.month));
  }

  // ============================
  // Module 1: Core Metrics
  // ============================
  function analyzeCore(current, prev, months) {
    const totalMemos = current.length;
    const totalChars = current.reduce((s, m) => s + m.charCount, 0);
    const audioCount = current.reduce((s, m) => s + m.audioCount, 0);
    const imageCount = current.reduce((s, m) => s + m.imageCount, 0);
    const videoCount = current.reduce((s, m) => s + m.videoCount, 0);

    const uniqueDays = new Set(current.map((m) => m.dateStr));
    const activeDays = uniqueDays.size;

    // Total possible days in range
    let totalDaysInRange = 0;
    months.forEach((month) => {
      const [y, mo] = month.split("-").map(Number);
      totalDaysInRange += new Date(y, mo, 0).getDate();
    });

    const avgPerDay =
      totalDaysInRange > 0 ? (totalMemos / totalDaysInRange).toFixed(1) : 0;

    // Previous period metrics for comparison
    const prevTotalMemos = prev.length;
    const prevTotalChars = prev.reduce((s, m) => s + m.charCount, 0);
    const prevActiveDays = new Set(prev.map((m) => m.dateStr)).size;
    const avgCharsPerMemo = totalMemos > 0 ? totalChars / totalMemos : 0;
    const prevAvgCharsPerMemo =
      prevTotalMemos > 0 ? prevTotalChars / prevTotalMemos : 0;

    const memoChange =
      prevTotalMemos > 0
        ? (((totalMemos - prevTotalMemos) / prevTotalMemos) * 100).toFixed(0)
        : 0;
    const charChange =
      prevTotalChars > 0
        ? (((totalChars - prevTotalChars) / prevTotalChars) * 100).toFixed(0)
        : 0;
    const dayChange =
      prevActiveDays > 0
        ? (((activeDays - prevActiveDays) / prevActiveDays) * 100).toFixed(0)
        : 0;
    const avgCharsChange =
      prevAvgCharsPerMemo > 0
        ? (
            ((avgCharsPerMemo - prevAvgCharsPerMemo) / prevAvgCharsPerMemo) *
            100
          ).toFixed(0)
        : 0;

    return {
      totalMemos,
      totalChars,
      audioCount,
      imageVideoCount: imageCount + videoCount,
      avgCharsPerMemo,
      activeDays,
      avgPerDay,
      totalDaysInRange,
      prevTotalMemos,
      prevTotalChars,
      prevAvgCharsPerMemo,
      prevActiveDays,
      memoChange,
      charChange,
      avgCharsChange,
      dayChange,
    };
  }

  // ============================
  // Module 2: Topic Table
  // ============================
  function analyzeTopics(current, prev) {
    const currentMap = buildTagMap(current);
    const prevMap = buildTagMap(prev);
    const currentTotal = current.length || 1;
    const prevTotal = prev.length || 1;

    const sorted = Object.entries(currentMap)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 20);

    return sorted.map(([tag, data]) => {
      const curWeight = (data.count / currentTotal) * 100;
      const prevData = prevMap[tag];
      const prevWeight = prevData ? (prevData.count / prevTotal) * 100 : 0;

      const change =
        prevWeight > 0
          ? ((curWeight - prevWeight) / prevWeight) * 100
          : curWeight > 0
            ? Infinity
            : 0;

      return {
        tag,
        currentWeight: curWeight,
        prevWeight,
        change,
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

    const solveKeywords = ["解决了", "解决", "搞定", "修复", "攻克", "克服"];
    const solvedCount = countKeywordMemos(current, solveKeywords);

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

    const growthChange =
      prevCount > 0
        ? (((currentCount - prevCount) / prevCount) * 100).toFixed(0)
        : 0;

    return {
      currentCount,
      prevCount,
      density,
      solvedCount,
      growthChange,
    };
  }

  // ============================
  // Module 4: Keywords
  // ============================
  function analyzeKeywords(current, prev) {
    const currentFreq = buildWordFrequency(current);
    const prevFreq = buildWordFrequency(prev);

    const sorted = Object.entries(currentFreq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 30);

    return sorted.map(([word, freq], i) => {
      const prevF = prevFreq[word] || 0;
      const change =
        prevF > 0 ? ((freq - prevF) / prevF) * 100 : freq > 0 ? Infinity : 0;
      return { rank: i + 1, word, freq, prevFreq: prevF, change };
    });
  }

  function buildWordFrequency(memos) {
    const freq = {};
    memos.forEach((m) => {
      const text = m.cleanText;
      const segments = simpleSegment(text);
      segments.forEach((w) => {
        if (w.length >= 2 && !STOP_WORDS.has(w)) {
          freq[w] = (freq[w] || 0) + 1;
        }
      });
    });
    return freq;
  }

  function simpleSegment(text) {
    const words = [];
    const parts = text.split(/[^\u4e00-\u9fff\w]+/);
    parts.forEach((part) => {
      if (!part) return;
      if (/^[a-zA-Z]+$/.test(part)) {
        if (part.length >= 2) words.push(part.toLowerCase());
        return;
      }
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
  // Module 5: Action vs Thinking
  // ============================
  function analyzeAction(memos) {
    const actionCount = countKeywordMemos(memos, ACTION_KEYWORDS);
    const thinkCount = countKeywordMemos(memos, THINKING_KEYWORDS);
    const total = memos.length || 1;

    const actionPct = ((actionCount / total) * 100).toFixed(1);
    const thinkPct = ((thinkCount / total) * 100).toFixed(1);
    const ratio = thinkCount > 0 ? (actionCount / thinkCount).toFixed(2) : "∞";

    return { actionCount, actionPct, thinkCount, thinkPct, ratio };
  }

  // ============================
  // Module 6: Time Structure
  // ============================
  function analyzeTime(memos, months = []) {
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

    const dayCount = {};
    memos.forEach((m) => {
      dayCount[m.dateStr] = (dayCount[m.dateStr] || 0) + 1;
    });
    const topDays = Object.entries(dayCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([date, count]) => ({ date, count }));

    // Monthly trend line (memo count per month within this range)
    const monthlyTrend = {};
    const monthlyCharTotal = {};
    memos.forEach((m) => {
      monthlyTrend[m.month] = (monthlyTrend[m.month] || 0) + 1;
      monthlyCharTotal[m.month] = (monthlyCharTotal[m.month] || 0) + m.charCount;
    });

    const monthlyAvgCharsTrend = {};
    const monthOrder = months.length > 0 ? months : Object.keys(monthlyTrend).sort();
    monthOrder.forEach((month) => {
      const memoCount = monthlyTrend[month] || 0;
      const charTotal = monthlyCharTotal[month] || 0;
      monthlyAvgCharsTrend[month] =
        memoCount > 0 ? Number((charTotal / memoCount).toFixed(1)) : 0;
    });

    return { periods, weekdays, topDays, monthlyTrend, monthlyAvgCharsTrend };
  }

  // ============================
  // Module 7: Continuity
  // ============================
  function analyzeContinuity(memos, months) {
    const dates = [...new Set(memos.map((m) => m.dateStr))].sort();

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

    let totalDaysInRange = 0;
    months.forEach((month) => {
      const [y, mo] = month.split("-").map(Number);
      totalDaysInRange += new Date(y, mo, 0).getDate();
    });
    const gapDays = totalDaysInRange - dates.length;

    const tagDays = {};
    memos.forEach((m) => {
      m.tags.forEach((tag) => {
        if (!tagDays[tag]) tagDays[tag] = new Set();
        tagDays[tag].add(m.dateStr);
      });
    });
    const recurringCount = Object.values(tagDays).filter(
      (s) => s.size >= 5,
    ).length;

    return { maxStreak, gapDays, recurringCount, totalDaysInRange };
  }

  // ============================
  // Module 8: Tag Co-occurrence
  // ============================
  function analyzeTagCooccurrence(memos) {
    const tagFreq = {};
    const pairMap = {};

    memos.forEach((m) => {
      const tags = [...new Set((m.tags || []).filter(Boolean))];
      tags.forEach((tag) => {
        tagFreq[tag] = (tagFreq[tag] || 0) + 1;
      });

      for (let i = 0; i < tags.length; i++) {
        for (let j = i + 1; j < tags.length; j++) {
          const a = tags[i];
          const b = tags[j];
          const key = a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`;
          pairMap[key] = (pairMap[key] || 0) + 1;
        }
      }
    });

    const topPairs = Object.entries(pairMap)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 10)
      .map(([key, count]) => {
        const [tagA, tagB] = key.split("\u0000");
        return { tagA, tagB, count };
      });

    const tags = Object.entries(tagFreq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([tag]) => tag);
    const idxMap = {};
    tags.forEach((tag, i) => {
      idxMap[tag] = i;
    });
    const values = Array.from({ length: tags.length }, () =>
      Array(tags.length).fill(0),
    );

    Object.entries(pairMap).forEach(([key, count]) => {
      const [a, b] = key.split("\u0000");
      const i = idxMap[a];
      const j = idxMap[b];
      if (i === undefined || j === undefined) return;
      values[i][j] = count;
      values[j][i] = count;
    });

    const maxCell = values.reduce((acc, row, i) => {
      return row.reduce((max, val, j) => {
        if (i === j) return max;
        return Math.max(max, val);
      }, acc);
    }, 0);

    return {
      topPairs,
      matrix: {
        tags,
        values,
        maxCell,
      },
    };
  }

  // ============================
  // Module 9: Exploration vs Deepening
  // ============================
  function analyzeExploration(current, prev, months, allMemos) {
    const currentTagSet = collectTagSet(current);
    const prevTagSet = collectTagSet(prev);

    const newTags = Array.from(currentTagSet).filter((tag) => !prevTagSet.has(tag));
    const oldTags = Array.from(currentTagSet).filter((tag) => prevTagSet.has(tag));

    let totalMentions = 0;
    let newMentions = 0;
    let oldMentions = 0;

    current.forEach((m) => {
      const tags = [...new Set((m.tags || []).filter(Boolean))];
      tags.forEach((tag) => {
        totalMentions++;
        if (prevTagSet.has(tag)) oldMentions++;
        else newMentions++;
      });
    });

    const explorationRatio =
      currentTagSet.size > 0 ? (newTags.length / currentTagSet.size) * 100 : 0;
    const deepeningRatio =
      currentTagSet.size > 0 ? (oldTags.length / currentTagSet.size) * 100 : 0;
    const newMentionRatio =
      totalMentions > 0 ? (newMentions / totalMentions) * 100 : 0;
    const oldMentionRatio =
      totalMentions > 0 ? (oldMentions / totalMentions) * 100 : 0;
    const phase =
      explorationRatio >= 50 ? "探索期" : explorationRatio >= 25 ? "均衡期" : "深耕期";

    const monthlyExplorationRatio = {};
    const orderedMonths = [...months].sort();
    const monthMap = {};
    allMemos.forEach((m) => {
      if (!monthMap[m.month]) monthMap[m.month] = [];
      monthMap[m.month].push(m);
    });

    const seenTags = new Set();
    if (orderedMonths.length > 0) {
      Object.keys(monthMap)
        .sort()
        .forEach((month) => {
          if (month >= orderedMonths[0]) return;
          monthMap[month].forEach((m) => {
            (m.tags || []).forEach((tag) => {
              if (tag) seenTags.add(tag);
            });
          });
        });
    }

    orderedMonths.forEach((month) => {
      const monthTagSet = new Set();
      (monthMap[month] || []).forEach((m) => {
        (m.tags || []).forEach((tag) => {
          if (tag) monthTagSet.add(tag);
        });
      });

      let monthNewCount = 0;
      monthTagSet.forEach((tag) => {
        if (!seenTags.has(tag)) monthNewCount++;
      });

      const ratio =
        monthTagSet.size > 0 ? (monthNewCount / monthTagSet.size) * 100 : 0;
      monthlyExplorationRatio[month] = Number(ratio.toFixed(1));

      monthTagSet.forEach((tag) => seenTags.add(tag));
    });

    return {
      uniqueTags: currentTagSet.size,
      newTagCount: newTags.length,
      oldTagCount: oldTags.length,
      explorationRatio: Number(explorationRatio.toFixed(1)),
      deepeningRatio: Number(deepeningRatio.toFixed(1)),
      newMentionRatio: Number(newMentionRatio.toFixed(1)),
      oldMentionRatio: Number(oldMentionRatio.toFixed(1)),
      phase,
      newTags: newTags.slice(0, 30),
      monthlyExplorationRatio,
    };
  }

  // ============================
  // Module 10: Multimedia Pattern
  // ============================
  function analyzeMultimedia(memos, months) {
    const monthStats = {};
    months.forEach((month) => {
      monthStats[month] = {
        total: 0,
        audio: 0,
        image: 0,
        video: 0,
        multimedia: 0,
        textOnly: 0,
      };
    });

    memos.forEach((m) => {
      if (!monthStats[m.month]) {
        monthStats[m.month] = {
          total: 0,
          audio: 0,
          image: 0,
          video: 0,
          multimedia: 0,
          textOnly: 0,
        };
      }
      const stats = monthStats[m.month];
      const hasAudio = m.audioCount > 0;
      const hasImage = m.imageCount > 0;
      const hasVideo = m.videoCount > 0;
      const hasMedia = hasAudio || hasImage || hasVideo;

      stats.total++;
      if (hasAudio) stats.audio++;
      if (hasImage) stats.image++;
      if (hasVideo) stats.video++;
      if (hasMedia) stats.multimedia++;
      else stats.textOnly++;
    });

    const monthlyMultimediaPct = {};
    const monthlyRows = months.map((month) => {
      const s = monthStats[month] || {
        total: 0,
        audio: 0,
        image: 0,
        video: 0,
        multimedia: 0,
        textOnly: 0,
      };
      const base = s.total > 0 ? s.total : 1;
      const row = {
        month,
        total: s.total,
        audioPct: Number(((s.audio / base) * 100).toFixed(1)),
        imagePct: Number(((s.image / base) * 100).toFixed(1)),
        videoPct: Number(((s.video / base) * 100).toFixed(1)),
        multimediaPct: Number(((s.multimedia / base) * 100).toFixed(1)),
        textOnlyPct: Number(((s.textOnly / base) * 100).toFixed(1)),
      };
      monthlyMultimediaPct[month] = row.multimediaPct;
      return row;
    });

    const total = memos.length > 0 ? memos.length : 1;
    const audioTotal = memos.filter((m) => m.audioCount > 0).length;
    const imageTotal = memos.filter((m) => m.imageCount > 0).length;
    const videoTotal = memos.filter((m) => m.videoCount > 0).length;
    const multimediaTotal = memos.filter(
      (m) => m.audioCount > 0 || m.imageCount > 0 || m.videoCount > 0,
    ).length;
    const textOnlyTotal = memos.length - multimediaTotal;

    return {
      overall: {
        total: memos.length,
        multimediaPct: Number(((multimediaTotal / total) * 100).toFixed(1)),
        textOnlyPct: Number(((textOnlyTotal / total) * 100).toFixed(1)),
        audioPct: Number(((audioTotal / total) * 100).toFixed(1)),
        imagePct: Number(((imageTotal / total) * 100).toFixed(1)),
        videoPct: Number(((videoTotal / total) * 100).toFixed(1)),
      },
      monthlyMultimediaPct,
      monthlyRows,
    };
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

  function collectTagSet(memos) {
    const set = new Set();
    memos.forEach((m) => {
      (m.tags || []).forEach((tag) => {
        if (tag) set.add(tag);
      });
    });
    return set;
  }

  return {
    analyzeMacro,
    getAvailableRanges,
    getRangeLabel,
    getMonthsForRange,
    getPrevRangeKey,
  };
})();
