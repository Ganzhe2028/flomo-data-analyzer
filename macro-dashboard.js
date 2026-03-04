/**
 * Flomo Macro Dashboard Renderer
 * Renders analysis results for macro time ranges (quarter, half-year, year).
 */
const FlomoMacroDashboard = (() => {
  /**
   * Render all macro modules.
   */
  function render(results) {
    renderCore(results.core, results.label, results.prevLabel);
    renderTopics(results.topics, results.label, results.prevLabel);
    renderGrowth(results.growth, results.prevLabel);
    renderKeywords(results.keywords, results.prevLabel);
    renderAction(results.action);
    renderTime(results.time);
    renderContinuity(results.continuity);
    renderMonthlyTrend(
      results.time.monthlyTrend,
      results.time.monthlyAvgCharsTrend,
      results.monthsCovered,
    );
    renderTagCooccurrence(results.tagCooccurrence);
    renderExploration(results.exploration);
    renderMultimedia(results.multimedia);
  }

  // ============================
  // Module 1: Core Metrics
  // ============================
  function renderCore(data, label, prevLabel) {
    const el = document.getElementById("macroCore");
    el.innerHTML = [
      metricCardCompare(
        "总 MEMO 数",
        data.totalMemos,
        "条",
        data.prevTotalMemos,
        data.memoChange,
      ),
      metricCardCompare(
        "总字数",
        data.totalChars.toLocaleString(),
        "字",
        data.prevTotalChars.toLocaleString(),
        data.charChange,
      ),
      metricCardCompare(
        "平均每条字数",
        data.avgCharsPerMemo.toFixed(1),
        "字/条",
        data.prevAvgCharsPerMemo.toFixed(1),
        data.avgCharsChange,
      ),
      metricCard("音频数量", data.audioCount, "条"),
      metricCard("图片/视频", data.imageVideoCount, "个"),
      metricCardCompare(
        "活跃天数",
        data.activeDays,
        `/ ${data.totalDaysInRange} 天`,
        data.prevActiveDays,
        data.dayChange,
      ),
      metricCard("日均记录", data.avgPerDay, "次/天"),
    ].join("");
  }

  // ============================
  // Module 2: Topics
  // ============================
  function renderTopics(topics, label, prevLabel) {
    const tbody = document.querySelector("#macroTopicTable tbody");
    const thPrev = document.getElementById("macroTopicPrevHeader");
    if (thPrev) thPrev.textContent = `上期权重`;

    if (topics.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:var(--sp-6)">暂无标签数据</td></tr>';
      return;
    }
    tbody.innerHTML = topics
      .map(
        (t) => `
            <tr>
                <td><span class="tag-name">${esc(t.tag)}</span></td>
                <td>${t.currentWeight.toFixed(1)}%</td>
                <td>${t.prevWeight.toFixed(1)}%</td>
                <td>${changeBadge(t.change)}</td>
                <td>${t.count}</td>
                <td>${t.firstSeen}</td>
                <td>${t.lastSeen}</td>
            </tr>
        `,
      )
      .join("");
  }

  // ============================
  // Module 3: Growth
  // ============================
  function renderGrowth(data, prevLabel) {
    const el = document.getElementById("macroGrowth");
    el.innerHTML = [
      metricCardCompare(
        "成长信号",
        data.currentCount,
        "条",
        data.prevCount,
        data.growthChange,
      ),
      metricCard("成长密度", data.density, "次/周"),
      metricCard("解决问题", data.solvedCount, "个"),
    ].join("");
  }

  // ============================
  // Module 4: Keywords
  // ============================
  function renderKeywords(keywords, prevLabel) {
    const tbody = document.querySelector("#macroKeywordTable tbody");
    if (keywords.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:var(--sp-6)">暂无关键词数据</td></tr>';
      return;
    }
    tbody.innerHTML = keywords
      .map(
        (k) => `
            <tr>
                <td style="color:var(--text-muted)">${k.rank}</td>
                <td style="font-weight:500">${esc(k.word)}</td>
                <td>${k.freq}</td>
                <td>${k.prevFreq || "—"}</td>
                <td>${k.prevFreq > 0 ? changeBadge(k.change) : '<span class="change-badge" style="color:var(--green)">新</span>'}</td>
            </tr>
        `,
      )
      .join("");
  }

  // ============================
  // Module 5: Action vs Thinking
  // ============================
  function renderAction(data) {
    const el = document.getElementById("macroAction");
    el.innerHTML = [
      metricCard("行动类 MEMO", `${data.actionPct}`, "%"),
      metricCard("反思类 MEMO", `${data.thinkPct}`, "%"),
      metricCard("行动/思考比", data.ratio, ""),
    ].join("");

    const barWrap = document.getElementById("macroActionBar");
    const aW = parseFloat(data.actionPct) || 0;
    const tW = parseFloat(data.thinkPct) || 0;
    const total = aW + tW || 1;
    const aPct = ((aW / total) * 100).toFixed(0);
    const tPct = ((tW / total) * 100).toFixed(0);

    barWrap.innerHTML = `
      <div class="ratio-bar">
        <div class="ratio-seg action" style="width:${aPct}%">${aPct}%</div>
        <div class="ratio-seg thinking" style="width:${tPct}%">${tPct}%</div>
      </div>
      <div class="ratio-label-row">
        <span class="ratio-label"><span class="ratio-dot action"></span>行动类</span>
        <span class="ratio-label"><span class="ratio-dot thinking"></span>反思类</span>
      </div>
    `;
  }

  // ============================
  // Module 6: Time Structure
  // ============================
  function renderTime(data) {
    const periodEl = document.getElementById("macroTimePeriod");
    const weekdayEl = document.getElementById("macroWeekday");
    const topDaysEl = document.getElementById("macroTopDays");

    periodEl.innerHTML = renderBarChart(data.periods);
    weekdayEl.innerHTML = renderBarChart(data.weekdays);

    topDaysEl.innerHTML =
      data.topDays
        .map(
          (d, i) => `
            <div class="top-day">
                <span class="top-day-rank">#${i + 1}</span>
                <span class="top-day-date">${d.date}</span>
                <span class="top-day-count">${d.count} 条</span>
            </div>
        `,
        )
        .join("") || '<div class="no-anomaly">暂无数据</div>';
  }

  // ============================
  // Module 7: Continuity
  // ============================
  function renderContinuity(data) {
    const el = document.getElementById("macroContinuity");
    el.innerHTML = [
      metricCard("最长连续", data.maxStreak, "天"),
      metricCard("断档天数", data.gapDays, `/ ${data.totalDaysInRange} 天`),
      metricCard("复现主题", data.recurringCount, "个 (≥5天)"),
    ].join("");
  }

  // ============================
  // Monthly Trend Chart
  // ============================
  function renderMonthlyTrend(monthlyTrend, monthlyAvgCharsTrend, monthsCovered) {
    const memoTrendEl = document.getElementById("macroMonthlyTrend");
    const avgCharsEl = document.getElementById("macroAvgCharsTrend");
    if (!memoTrendEl && !avgCharsEl) return;

    const memoData = {};
    const avgData = {};
    monthsCovered.forEach((m) => {
      memoData[m] = monthlyTrend[m] || 0;
      avgData[m] = monthlyAvgCharsTrend[m] || 0;
    });

    if (memoTrendEl) memoTrendEl.innerHTML = renderLineChart(memoData);
    if (avgCharsEl) {
      avgCharsEl.innerHTML = renderLineChart(
        avgData,
        (v) => `${Number(v).toFixed(1)} 字`,
      );
    }
  }

  // ============================
  // Module 9: Tag Co-occurrence
  // ============================
  function renderTagCooccurrence(data) {
    const matrixEl = document.getElementById("macroTagCoMatrix");
    const listEl = document.getElementById("macroTagCoList");
    if (!matrixEl || !listEl) return;

    if (!data || !data.topPairs || data.topPairs.length === 0) {
      matrixEl.innerHTML = '<div class="no-anomaly">暂无标签共现数据</div>';
      listEl.innerHTML = '<div class="no-anomaly">暂无标签共现数据</div>';
      return;
    }

    const matrix = data.matrix || { tags: [], values: [], maxCell: 0 };
    const tags = matrix.tags || [];
    if (tags.length < 2) {
      matrixEl.innerHTML = '<div class="no-anomaly">标签数量不足，无法构建矩阵</div>';
    } else {
      const header = `
        <tr>
          <th></th>
          ${tags.map((tag) => `<th title="${esc(tag)}">${esc(shortTag(tag))}</th>`).join("")}
        </tr>
      `;

      const rows = tags
        .map((rowTag, i) => {
          const cells = tags
            .map((colTag, j) => {
              if (i === j) {
                return '<td class="co-cell co-cell--diag">—</td>';
              }
              const val = matrix.values?.[i]?.[j] || 0;
              const alpha =
                val > 0 && matrix.maxCell > 0
                  ? 0.12 + (val / matrix.maxCell) * 0.58
                  : 0.05;
              return `<td class="co-cell" style="--co-alpha:${alpha.toFixed(3)}" title="${esc(rowTag)} × ${esc(colTag)}: ${val}">${val > 0 ? val : ""}</td>`;
            })
            .join("");
          return `<tr><th title="${esc(rowTag)}">${esc(shortTag(rowTag))}</th>${cells}</tr>`;
        })
        .join("");

      matrixEl.innerHTML = `
        <div class="co-matrix-wrap">
          <table class="co-matrix">
            <thead>${header}</thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    }

    listEl.innerHTML = data.topPairs
      .map(
        (pair, idx) => `
          <div class="co-pair-item">
            <span class="co-pair-rank">#${idx + 1}</span>
            <span class="co-pair-name"><span class="tag-name">${esc(pair.tagA)}</span> × <span class="tag-name">${esc(pair.tagB)}</span></span>
            <span class="co-pair-count">${pair.count} 次</span>
          </div>
      `,
      )
      .join("");
  }

  // ============================
  // Module 10: Exploration vs Deepening
  // ============================
  function renderExploration(data) {
    const metricsEl = document.getElementById("macroExploration");
    const barEl = document.getElementById("macroExplorationBar");
    const trendEl = document.getElementById("macroExplorationTrend");
    const tagsEl = document.getElementById("macroNewTags");
    if (!metricsEl || !barEl || !trendEl || !tagsEl) return;

    metricsEl.innerHTML = [
      metricCard("新标签数量", data.newTagCount, "个"),
      metricCard("旧标签数量", data.oldTagCount, "个"),
      metricCard("探索占比", data.explorationRatio, "%"),
      metricCard("深耕占比", data.deepeningRatio, "%"),
      metricCard("新标签提及占比", data.newMentionRatio, "%"),
      metricCard("阶段判断", data.phase, ""),
    ].join("");

    const explorePct = Number(data.explorationRatio) || 0;
    const deepPct = Number(data.deepeningRatio) || 0;
    const base = explorePct + deepPct || 1;
    const exploreWidth = ((explorePct / base) * 100).toFixed(0);
    const deepWidth = ((deepPct / base) * 100).toFixed(0);

    barEl.innerHTML = `
      <div class="ratio-bar">
        <div class="ratio-seg new-topic" style="width:${exploreWidth}%">探索 ${explorePct.toFixed(1)}%</div>
        <div class="ratio-seg old-topic" style="width:${deepWidth}%">深耕 ${deepPct.toFixed(1)}%</div>
      </div>
      <div class="ratio-label-row">
        <span class="ratio-label"><span class="ratio-dot new-topic"></span>新话题探索</span>
        <span class="ratio-label"><span class="ratio-dot old-topic"></span>旧话题深耕</span>
      </div>
    `;

    trendEl.innerHTML = renderLineChart(
      data.monthlyExplorationRatio || {},
      (v) => `${Number(v).toFixed(1)}%`,
    );

    if (!data.newTags || data.newTags.length === 0) {
      tagsEl.innerHTML = '<div class="no-anomaly">本期暂无新标签</div>';
      return;
    }
    tagsEl.innerHTML = data.newTags
      .map((tag) => `<span class="tag-chip">${esc(tag)}</span>`)
      .join("");
  }

  // ============================
  // Module 11: Multimedia Pattern
  // ============================
  function renderMultimedia(data) {
    const metricsEl = document.getElementById("macroMediaMetrics");
    const trendEl = document.getElementById("macroMediaTrend");
    const tbody = document.querySelector("#macroMediaTable tbody");
    if (!metricsEl || !trendEl || !tbody || !data) return;

    const overall = data.overall || {};
    metricsEl.innerHTML = [
      metricCard("多媒体 MEMO 占比", overall.multimediaPct ?? 0, "%"),
      metricCard("纯文字 MEMO 占比", overall.textOnlyPct ?? 0, "%"),
      metricCard("音频触达率", overall.audioPct ?? 0, "%"),
      metricCard("图片触达率", overall.imagePct ?? 0, "%"),
      metricCard("视频触达率", overall.videoPct ?? 0, "%"),
    ].join("");

    trendEl.innerHTML = renderLineChart(
      data.monthlyMultimediaPct || {},
      (v) => `${Number(v).toFixed(1)}%`,
    );

    if (!data.monthlyRows || data.monthlyRows.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:var(--sp-6)">暂无多媒体数据</td></tr>';
      return;
    }

    tbody.innerHTML = data.monthlyRows
      .map(
        (row) => `
          <tr>
            <td>${row.month}</td>
            <td>${row.audioPct.toFixed(1)}%</td>
            <td>${row.imagePct.toFixed(1)}%</td>
            <td>${row.videoPct.toFixed(1)}%</td>
            <td>${row.multimediaPct.toFixed(1)}%</td>
            <td>${row.textOnlyPct.toFixed(1)}%</td>
          </tr>
        `,
      )
      .join("");
  }

  // ============================
  // Shared helpers
  // ============================
  function renderBarChart(data, valueFormatter = null) {
    const vals = Object.values(data).map((v) => Number(v) || 0);
    const max = Math.max(...vals, 1);
    const formatter =
      typeof valueFormatter === "function"
        ? valueFormatter
        : (v) => Number(v).toFixed(0);

    return Object.entries(data)
      .map(([label, rawVal]) => {
        const value = Number(rawVal) || 0;
        const pct = ((value / max) * 100).toFixed(0);
        const formatted = formatter(value);
        return `
          <div class="bar-row">
            <span class="bar-label">${label}</span>
            <div class="bar-track">
              <div class="bar-fill" style="width:${pct}%" data-value="${formatted}"></div>
            </div>
            <span class="bar-count">${formatted}</span>
          </div>
        `;
      })
      .join("");
  }

  function renderLineChart(data, valueFormatter = null) {
    const entries = Object.entries(data || {});
    if (entries.length === 0) {
      return '<div class="no-anomaly">暂无趋势数据</div>';
    }

    const values = entries.map(([, v]) => Number(v) || 0);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const range = maxVal - minVal;
    const safeRange = range > 0 ? range : 1;
    const valueToY =
      range === 0
        ? () => 50
        : (v) => 90 - (((v - minVal) / safeRange) * 70 + 10);
    const step = entries.length > 1 ? 100 / (entries.length - 1) : 50;
    const formatter =
      typeof valueFormatter === "function"
        ? valueFormatter
        : (v) => Number(v).toFixed(0);

    const points = entries.map(([label, rawVal], idx) => {
      const value = Number(rawVal) || 0;
      const x = entries.length > 1 ? step * idx : 50;
      const y = valueToY(value);
      return { label, value, x, y, text: formatter(value) };
    });

    const polylinePoints = points
      .map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)
      .join(" ");
    const areaPoints = [
      `0,90`,
      ...points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`),
      `100,90`,
    ].join(" ");

    const dots = points
      .map(
        (p) => `
          <span
            class="line-point-dot"
            style="left:${p.x.toFixed(2)}%;top:${p.y.toFixed(2)}%"
            title="${esc(p.label)}: ${esc(p.text)}"
          ></span>
        `,
      )
      .join("");

    const labels = points
      .map(
        (p) => `
          <div class="line-x-label" title="${esc(p.label)}">${esc(shortMonthLabel(p.label))}</div>
        `,
      )
      .join("");

    const gridLines = [10, 30, 50, 70, 90]
      .map(
        (y) =>
          `<line class="line-grid" x1="0" y1="${y}" x2="100" y2="${y}" vector-effect="non-scaling-stroke"></line>`,
      )
      .join("");

    return `
      <div class="line-chart-wrap">
        <div class="line-plot">
          <svg class="line-chart-svg" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="trend line chart">
            ${gridLines}
            <polygon class="line-area" points="${areaPoints}"></polygon>
            <polyline class="line-path" points="${polylinePoints}" fill="none" vector-effect="non-scaling-stroke"></polyline>
          </svg>
          <div class="line-points-layer">${dots}</div>
        </div>
        <div class="line-x-axis">${labels}</div>
      </div>
    `;
  }

  function metricCard(label, value, unit) {
    return `
      <div class="metric-card">
        <div class="metric-label">${label}</div>
        <div class="metric-value">${value}<span class="unit">${unit || ""}</span></div>
      </div>
    `;
  }

  function metricCardCompare(label, value, unit, prevValue, changeVal) {
    const n = parseFloat(changeVal);
    const cls = n > 0 ? "up" : n < 0 ? "down" : "neutral";
    const arrow = n > 0 ? "↑" : n < 0 ? "↓" : "—";
    const changeText = cls === "up" ? "增长" : cls === "down" ? "下降" : "持平";
    const absVal = Math.abs(n) === Infinity ? "∞" : Math.abs(n).toFixed(0);
    return `
      <div class="metric-card">
        <div class="metric-label">${label}</div>
        <div class="metric-value">${value}<span class="unit">${unit || ""}</span></div>
        <div class="metric-sub" style="margin-top:var(--sp-1);font-size:0.78rem;color:var(--text-muted)">上期: ${prevValue}</div>
        <div class="metric-change ${cls}">${arrow} ${absVal}% ${changeText}</div>
      </div>
    `;
  }

  function changeBadge(val) {
    if (val === Infinity || val === -Infinity) {
      return '<span class="change-badge positive">新</span>';
    }
    const n = parseFloat(val);
    if (isNaN(n) || n === 0) return '<span class="change-badge zero">—</span>';
    const cls = n > 0 ? "positive" : "negative";
    const arrow = n > 0 ? "↑" : "↓";
    return `<span class="change-badge ${cls}">${arrow}${Math.abs(n).toFixed(0)}%</span>`;
  }

  function esc(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function shortTag(tag) {
    if (!tag) return "";
    return tag.length > 8 ? `${tag.slice(0, 8)}…` : tag;
  }

  function shortMonthLabel(label) {
    if (!label) return "";
    const parts = String(label).split("-");
    if (parts.length === 2) return parts[1];
    return label.length > 5 ? `${label.slice(-5)}` : label;
  }

  return { render };
})();
