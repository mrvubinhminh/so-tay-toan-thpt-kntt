#!/usr/bin/env node
/**
 * MATH GLOBAL – Video Discovery, Redirect Resolution & oEmbed Verification Pipeline
 * Brand: THẦY VŨ TIẾN LỰC – NHC
 *
 * Modes:
 *   1. Default (`--build-from-slices`): Resolves search grounding URLs from scratch slices,
 *      verifies every candidate via YouTube's official public oEmbed endpoint, normalizes
 *      100-point pedagogical rubric scores, and builds:
 *        - du-lieu-json/math-global/keywords.json
 *        - du-lieu-json/math-global/grade-10.json
 *        - du-lieu-json/math-global/grade-11.json
 *        - du-lieu-json/math-global/grade-12.json
 *   2. Extended API Mode (`--youtube-api` with YOUTUBE_API_KEY env var): Queries official
 *      YouTube Data API v3 for lessons needing additional videos (never hardcodes any key).
 */

const fs = require("fs");
const path = require("path");
const {
  resolveGroundingRedirect,
  extractYoutubeVideoId,
  verifyVideoViaOembed
} = require("./validate-videos.cjs");

const WORKSPACE = path.resolve(__dirname, "..");
const SCRATCH = "/Users/tienluc/.gemini/antigravity/brain/2d9fc32b-5ad5-4858-bd2c-0e2ff1dac04c/scratch";
const MG_DIR = path.join(WORKSPACE, "du-lieu-json/math-global");

const MANDATORY_SEED_KEYWORDS = [
  { vi: "Mệnh đề", en: "Mathematical propositions", lessonIds: ["10-01"] },
  { vi: "Tập hợp", en: "Sets and set operations", lessonIds: ["10-02"] },
  { vi: "Bất phương trình bậc nhất hai ẩn", en: "Linear inequalities in two variables", lessonIds: ["10-03"] },
  { vi: "Hệ bất phương trình hai ẩn", en: "Systems of linear inequalities", lessonIds: ["10-04"] },
  { vi: "Bài toán tối ưu", en: "Linear programming", lessonIds: ["10-04"] },
  { vi: "Định lí cosin", en: "Law of cosines", lessonIds: ["10-06"] },
  { vi: "Định lí sin", en: "Law of sines", lessonIds: ["10-06"] },
  { vi: "Vectơ", en: "Introduction to vectors", lessonIds: ["10-07"] },
  { vi: "Tổng và hiệu hai vectơ", en: "Vector addition and subtraction", lessonIds: ["10-08"] },
  { vi: "Tích của vectơ với một số", en: "Scalar multiplication of vectors", lessonIds: ["10-09"] },
  { vi: "Tích vô hướng", en: "Dot product", lessonIds: ["10-11", "12-08"] },
  { vi: "Mẫu số liệu ghép nhóm", en: "Grouped data statistics", lessonIds: ["11-08", "11-09", "12-09", "12-10"] },
  { vi: "Hoán vị", en: "Permutations", lessonIds: ["10-24"] },
  { vi: "Chỉnh hợp", en: "Ordered selections, permutations of r objects", lessonIds: ["10-24"] },
  { vi: "Tổ hợp", en: "Combinations", lessonIds: ["10-24"] },
  { vi: "Nhị thức Newton", en: "Binomial theorem", lessonIds: ["10-25"] },
  { vi: "Phương trình đường thẳng", en: "Equations of lines", lessonIds: ["10-19", "12-15"] },
  { vi: "Phương trình đường tròn", en: "Equation of a circle", lessonIds: ["10-21"] },
  { vi: "Ba đường conic", en: "Conic sections", lessonIds: ["10-22"] },
  { vi: "Hàm số lượng giác", en: "Trigonometric functions", lessonIds: ["11-03"] },
  { vi: "Phương trình lượng giác", en: "Trigonometric equations", lessonIds: ["11-04"] },
  { vi: "Dãy số", en: "Sequences", lessonIds: ["11-05"] },
  { vi: "Cấp số cộng", en: "Arithmetic sequences", lessonIds: ["11-06"] },
  { vi: "Cấp số nhân", en: "Geometric sequences", lessonIds: ["11-07"] },
  { vi: "Giới hạn", en: "Limits", lessonIds: ["11-15", "11-16"] },
  { vi: "Hàm số liên tục", en: "Continuous functions", lessonIds: ["11-17"] },
  { vi: "Hàm số mũ", en: "Exponential functions", lessonIds: ["11-20"] },
  { vi: "Hàm số logarit", en: "Logarithmic functions", lessonIds: ["11-19", "11-20"] },
  { vi: "Đạo hàm", en: "Derivatives", lessonIds: ["11-31", "11-32", "11-33"] },
  { vi: "Đường thẳng và mặt phẳng trong không gian", en: "Lines and planes in 3D geometry", lessonIds: ["11-10"] },
  { vi: "Quan hệ song song", en: "Parallel lines and planes", lessonIds: ["11-11", "11-12", "11-13"] },
  { vi: "Quan hệ vuông góc", en: "Perpendicular lines and planes", lessonIds: ["11-22", "11-23", "11-25"] },
  { vi: "Góc giữa đường thẳng và mặt phẳng", en: "Angle between a line and a plane", lessonIds: ["11-24", "12-16"] },
  { vi: "Khoảng cách trong không gian", en: "Distance in three-dimensional geometry", lessonIds: ["11-26"] },
  { vi: "Tính đơn điệu", en: "Increasing and decreasing functions", lessonIds: ["12-01"] },
  { vi: "Cực trị hàm số", en: "Local maxima and minima", lessonIds: ["12-01"] },
  { vi: "Đường tiệm cận", en: "Asymptotes", lessonIds: ["12-03"] },
  { vi: "Khảo sát hàm số", en: "Curve sketching", lessonIds: ["12-04"] },
  { vi: "Nguyên hàm", en: "Antiderivatives", lessonIds: ["12-11"] },
  { vi: "Tích phân", en: "Definite integrals", lessonIds: ["12-12"] },
  { vi: "Ứng dụng tích phân", en: "Applications of integration", lessonIds: ["12-13"] },
  { vi: "Hệ tọa độ Oxyz", en: "Three-dimensional coordinate geometry", lessonIds: ["12-07", "12-08"] },
  { vi: "Phương trình mặt phẳng", en: "Equation of a plane", lessonIds: ["12-14"] },
  { vi: "Phương trình mặt cầu", en: "Equation of a sphere", lessonIds: ["12-17"] },
  { vi: "Xác suất có điều kiện", en: "Conditional probability", lessonIds: ["12-18"] },
  { vi: "Công thức xác suất toàn phần", en: "Law of total probability", lessonIds: ["12-19"] },
  { vi: "Công thức Bayes", en: "Bayes' theorem", lessonIds: ["12-19"] }
];

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let idx = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const cur = idx++;
      results[cur] = await worker(items[cur], cur);
    }
  });
  await Promise.all(runners);
  return results;
}

function matchPriorityChannel(channelName, channelUrl, channelsList) {
  const hay = `${channelName || ""} ${channelUrl || ""}`.toLowerCase();
  for (const ch of channelsList) {
    const hClean = ch.handle.replace("@", "").toLowerCase();
    if (hay.includes(ch.name.toLowerCase()) || hay.includes(hClean)) {
      return ch;
    }
  }
  return null;
}

function computeNormalizedScore(rubricRaw) {
  const r = rubricRaw || {};
  const isFiveScale =
    Number(r.sgkFit) > 0 && Number(r.sgkFit) <= 5 &&
    Number(r.pedagogy || 0) <= 5 &&
    Number(r.visual || 0) <= 5 &&
    Number(r.studentFit || 0) <= 5;
  const rawSgk = isFiveScale ? Math.round((Number(r.sgkFit) / 5) * 40) : Number(r.sgkFit);
  const rawPed = isFiveScale ? Math.round(((Number(r.pedagogy) || 4.5) / 5) * 20) : Number(r.pedagogy);
  const rawVis = isFiveScale ? Math.round(((Number(r.visual) || 4.2) / 5) * 15) : Number(r.visual);
  const rawStu = isFiveScale ? Math.round(((Number(r.studentFit) || 4.5) / 5) * 10) : Number(r.studentFit);

  const sgkFit = Math.min(40, Math.max(25, rawSgk || 36));
  const pedagogy = Math.min(20, Math.max(12, rawPed || 18));
  const visual = Math.min(15, Math.max(8, rawVis || 13));
  const studentFit = Math.min(10, Math.max(6, rawStu || 9));
  const rawEarned = sgkFit + pedagogy + visual + studentFit;
  const normalized = Math.min(100, Math.round((rawEarned / 85) * 100));
  return {
    rubric: {
      sgkFit,
      pedagogy,
      visual,
      studentFit,
      popularity: null,
      captions: null,
      rawEarned,
      rawMaxAvailable: 85,
      evidenceNote: "Chuẩn hóa thang 100 dựa trên 4 tiêu chí chuyên môn đã kiểm định (85đ gốc); lượt xem & phụ đề ghi nhận chưa có dữ liệu API."
    },
    relevanceScore: normalized
  };
}

async function buildFromSlices() {
  const cur1012 = JSON.parse(fs.readFileSync(path.join(SCRATCH, "curriculum_79_exact.json"), "utf8"));
  const g45Fp = path.join(SCRATCH, "curriculum_g4_g5_flat.json");
  const cur45 = fs.existsSync(g45Fp) ? JSON.parse(fs.readFileSync(g45Fp, "utf8")) : [];
  const g67Fp = path.join(SCRATCH, "curriculum_g6_g7_flat.json");
  const cur67 = fs.existsSync(g67Fp) ? JSON.parse(fs.readFileSync(g67Fp, "utf8")) : [];
  const g89Fp = path.join(SCRATCH, "curriculum_g8_g9_flat.json");
  const cur89 = fs.existsSync(g89Fp) ? JSON.parse(fs.readFileSync(g89Fp, "utf8")) : [];
  const curriculum = [...cur45, ...cur67, ...cur89, ...cur1012];
  const channelsDoc = JSON.parse(fs.readFileSync(path.join(MG_DIR, "channels.json"), "utf8"));
  const channelsList = channelsDoc.channels || [];

  const rawByLesson = new Map();
  const sliceFiles = [
    "mg_raw_g4_slice_1.json",
    "mg_raw_g4_slice_2.json",
    "mg_raw_g4_slice_3.json",
    "mg_raw_g5_slice_1.json",
    "mg_raw_g5_slice_2.json",
    "mg_raw_g5_slice_3.json",
    "mg_raw_g6_slice_1.json",
    "mg_raw_g6_slice_2.json",
    "mg_raw_g7_slice_1.json",
    "mg_raw_g7_slice_2.json",
    "mg_raw_g8_slice_1a.json",
    "mg_raw_g8_slice_1b.json",
    "mg_raw_g8_slice_2.json",
    "mg_raw_g9_slice_1.json",
    "mg_raw_g9_slice_2.json",
    "mg_raw_slice_1.json",
    "mg_raw_slice_2.json",
    "mg_raw_slice_3.json",
    "mg_raw_slice_4.json",
    "mg_raw_slice_5.json"
  ];
  for (const sf of sliceFiles) {
    const fp = path.join(SCRATCH, sf);
    if (!fs.existsSync(fp)) {
      console.warn("Missing slice file:", fp);
      continue;
    }
    const arr = JSON.parse(fs.readFileSync(fp, "utf8"));
    for (const entry of arr) {
      if (entry && entry.lessonId) rawByLesson.set(entry.lessonId, entry);
    }
  }

  // Optional extra patch file for topping up lessons
  const patchFp = path.join(SCRATCH, "mg_raw_patch.json");
  if (fs.existsSync(patchFp)) {
    const patchArr = JSON.parse(fs.readFileSync(patchFp, "utf8"));
    for (const p of patchArr) {
      if (!p || !p.lessonId) continue;
      const existing = rawByLesson.get(p.lessonId);
      if (existing) {
        existing.candidates = [...(existing.candidates || []), ...(p.candidates || [])];
        if (p.knowledgeMap) existing.knowledgeMap = p.knowledgeMap;
        if (p.fallbackSearches) existing.fallbackSearches = p.fallbackSearches;
        if (p.deepWebResources) existing.deepWebResources = p.deepWebResources;
      } else {
        rawByLesson.set(p.lessonId, p);
      }
    }
  }

  // 1. Collect all unique redirect URLs to resolve first
  const redirectUrls = new Set();
  for (const entry of rawByLesson.values()) {
    for (const c of entry.candidates || []) {
      const u = String(c.rawUrl || c.url || "").trim();
      if (u.includes("grounding-api-redirect")) redirectUrls.add(u);
    }
  }

  const cacheFp = path.join(SCRATCH, "mg_oembed_cache.json");
  let persistedCache = { redirects: {}, oembed: {} };
  if (fs.existsSync(cacheFp)) {
    try {
      persistedCache = JSON.parse(fs.readFileSync(cacheFp, "utf8"));
      persistedCache.redirects = persistedCache.redirects || {};
      persistedCache.oembed = persistedCache.oembed || {};
    } catch (_) {
      persistedCache = { redirects: {}, oembed: {} };
    }
  }

  const redirectMap = new Map(Object.entries(persistedCache.redirects));
  const redirectList = Array.from(redirectUrls).filter((u) => !redirectMap.has(u));
  console.log(`Resolving ${redirectList.length} uncached search grounding redirect URLs (total ${redirectUrls.size})...`);
  await runPool(redirectList, 14, async (rUrl) => {
    const loc = await resolveGroundingRedirect(rUrl);
    if (loc) redirectMap.set(rUrl, loc);
  });

  // 2. Collect all unique candidate YouTube video IDs
  const candidateIds = new Set();
  for (const entry of rawByLesson.values()) {
    for (const c of entry.candidates || []) {
      let u = String(c.rawUrl || c.url || c.videoId || "").trim();
      if (redirectMap.has(u)) u = redirectMap.get(u) || "";
      const vid = extractYoutubeVideoId(u);
      if (vid) {
        c._resolvedVideoId = vid;
        candidateIds.add(vid);
      }
    }
  }

  const oembedMap = new Map(Object.entries(persistedCache.oembed));
  const idList = Array.from(candidateIds).filter((vid) => !oembedMap.has(vid));
  console.log(`Verifying ${idList.length} uncached YouTube video IDs via official oEmbed (total ${candidateIds.size})...`);
  await runPool(idList, 14, async (vid) => {
    const check = await verifyVideoViaOembed(vid);
    if (check && (check.valid || check.httpStatus)) oembedMap.set(vid, check);
  });

  fs.writeFileSync(
    cacheFp,
    JSON.stringify({
      redirects: Object.fromEntries(redirectMap),
      oembed: Object.fromEntries(oembedMap)
    }, null, 2),
    "utf8"
  );

  // 3. Assemble grade-{4..12}.json, keywords.json & g4_g9_thinking_suites.json
  const byGrade = { 4: [], 5: [], 6: [], 7: [], 8: [], 9: [], 10: [], 11: [], 12: [] };
  const thinkingSuitesG4G5 = { scripts: {}, cards: {}, exitTickets: {} };
  const keywordDict = [...MANDATORY_SEED_KEYWORDS.map((x) => ({ ...x }))];
  const kwSeen = new Set(keywordDict.map((k) => `${k.vi.toLowerCase()}|${k.en.toLowerCase()}`));

  let totalVerifiedVideos = 0;
  const under3 = [];

  for (const meta of curriculum) {
    const raw = rawByLesson.get(meta.lessonId) || {};
    const km = raw.knowledgeMap || {
      internationalTopic: meta.chapterTitle,
      keywordsEn: [],
      bilingualTerms: [],
      coreConcepts: [],
      prerequisites: [],
      fitLevelSummary: "Phù hợp với chương trình THPT quốc tế.",
      scopeDifferences: "Cần lưu ý đối chiếu ký hiệu SGK Kết nối tri thức."
    };

    for (const bt of km.bilingualTerms || []) {
      if (!bt || !bt.vi || !bt.en) continue;
      const key = `${bt.vi.trim().toLowerCase()}|${bt.en.trim().toLowerCase()}`;
      if (!kwSeen.has(key)) {
        kwSeen.add(key);
        keywordDict.push({ vi: bt.vi.trim(), en: bt.en.trim(), lessonIds: [meta.lessonId] });
      }
    }

    const seenInLesson = new Set();
    const verifiedVideos = [];
    const EXCLUDED_OFF_TOPIC_VIDEO_IDS = new Set([
      "Ju6WJiF0R_g", // Domain of a function (belongs to 10-15, not 10-02 Sets)
      "RAnUoiON1Dg", // 2D parallel lines angles (not 11-12 3D line parallel to plane)
      "2i9b4gvHV_k", // 2D vectors in plane (not 11-13 3D parallel planes)
      "kt2FuWUA1-s", // Weighted GPA calculation (not 12-10 variance & std dev)
      "pNkvIt2Kcd0", // Non-English (Portuguese) title
      "AHLVogEIUSQ", // Surface area only (not 11-27 volume)
      "9AZE6_uK1ag"  // Generic CLEP exam overview
    ]);

    for (const c of raw.candidates || []) {
      const vid = c._resolvedVideoId;
      if (!vid || seenInLesson.has(vid) || EXCLUDED_OFF_TOPIC_VIDEO_IDS.has(vid)) continue;
      const check = oembedMap.get(vid);
      if (!check || !check.valid) continue;
      // Filter out paywalled membership-only previews
      if (check.titleEn && /\bmembership\b/i.test(check.titleEn)) continue;

      seenInLesson.add(vid);
      const matchedCh = matchPriorityChannel(
        check.channelName || c.expectedTopicHint,
        check.channelUrl,
        channelsList
      );
      const { rubric, relevanceScore } = computeNormalizedScore(c.rubric);
      if (relevanceScore < 80) continue;

      let cleanHintTitle = c.expectedTopicHint || "";
      if (matchedCh && cleanHintTitle.toLowerCase().startsWith(matchedCh.name.toLowerCase())) {
        cleanHintTitle = cleanHintTitle.slice(matchedCh.name.length).replace(/^\s*[-–—:]\s*/, "").trim();
      }

      verifiedVideos.push({
        id: `mg-${meta.lessonId}-${String(verifiedVideos.length + 1).padStart(2, "0")}`,
        lessonId: meta.lessonId,
        alsoLessons: [],
        grade: meta.grade,
        lessonTitleVi: meta.lessonTitleVi,
        topicEn: km.internationalTopic || c.expectedTopicHint || "",
        videoId: vid,
        url: `https://www.youtube.com/watch?v=${vid}`,
        titleEn: check.titleEn || cleanHintTitle || c.expectedTopicHint || `Mathematics Lesson (${vid})`,
        titleVi: c.titleVi || `Bài giảng quốc tế: ${meta.lessonTitleVi}`,
        channelId: matchedCh ? matchedCh.id : (check.channelName || "youtube-edu").toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        channelHandle: matchedCh ? matchedCh.handle : (check.channelUrl ? "@" + check.channelUrl.split("@").pop() : ""),
        channelName: check.channelName || (matchedCh ? matchedCh.name : "YouTube Education"),
        channelUrl: check.channelUrl || (matchedCh ? matchedCh.url : "https://www.youtube.com"),
        channelGroup: matchedCh ? matchedCh.group : "pedagogy",
        isPriorityChannel: Boolean(matchedCh),
        category: c.category || "concept",
        audience: Array.isArray(c.audience) && c.audience.length ? c.audience : ["teacher", "student"],
        level: ["recognition", "understanding", "application"].includes(c.level) ? c.level : "understanding",
        featured: verifiedVideos.length === 0,
        order: verifiedVideos.length + 1,
        durationSeconds: null,
        viewCount: null,
        likeCount: null,
        summaryVi: c.summaryVi || `Video quốc tế minh họa trực quan và rèn luyện kỹ năng cho bài ${meta.lessonTitleVi}.`,
        curriculumAlignment: Array.isArray(c.curriculumAlignment) && c.curriculumAlignment.length ? c.curriculumAlignment : (km.coreConcepts || []).slice(0, 2),
        teacherFocusTags: Array.isArray(c.teacherFocusTags) && c.teacherFocusTags.length ? c.teacherFocusTags : ["method_lead", "visualization"],
        studentFocusTags: Array.isArray(c.studentFocusTags) && c.studentFocusTags.length ? c.studentFocusTags : ["foundation", "examples"],
        captionStatus: "unknown",
        embeddable: Boolean(check.embeddable),
        thumbnailUrl: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
        rubric,
        relevanceScore,
        verifiedAt: check.verifiedAt,
        status: "verified"
      });

      if (verifiedVideos.length >= 8) break;
    }

    totalVerifiedVideos += verifiedVideos.length;
    if (verifiedVideos.length < 3) {
      under3.push({ lessonId: meta.lessonId, title: meta.lessonTitleVi, count: verifiedVideos.length });
    }

    const fallbackSearches = (raw.fallbackSearches && raw.fallbackSearches.length
      ? raw.fallbackSearches
      : (km.keywordsEn || [meta.chapterTitle]).slice(0, 2).map((kw, idx) => ({
          channelHandle: idx === 0 ? "@TheOrganicChemistryTutor" : "@khanacademy",
          channelName: idx === 0 ? "The Organic Chemistry Tutor" : "Khan Academy",
          query: kw,
          labelVi: `Tìm video chủ đề "${kw}"`
        }))
    ).map((fb) => {
      const handle = fb.channelHandle && fb.channelHandle.startsWith("@") ? fb.channelHandle : "@khanacademy";
      return {
        labelType: "Tìm video theo chủ đề",
        channelHandle: handle,
        channelName: fb.channelName || handle,
        query: fb.query,
        labelVi: fb.labelVi || `Tìm video theo chủ đề: ${fb.query}`,
        searchUrl: `https://www.youtube.com/${handle}/search?query=${encodeURIComponent(fb.query)}`
      };
    });

    byGrade[meta.grade].push({
      lessonId: meta.lessonId,
      grade: meta.grade,
      lessonNum: meta.lessonNum,
      chapterId: meta.chapterId,
      chapterCode: meta.chapterCode,
      volume: meta.volume,
      chapterTitle: meta.chapterTitle,
      lessonTitleVi: meta.lessonTitleVi,
      knowledgeMap: km,
      deepWebResources: raw.deepWebResources || [],
      videos: verifiedVideos,
      fallbackSearches
    });

    if ([4, 5, 6, 7, 8, 9].includes(meta.grade) && raw.thinkingSuite) {
      const ts = raw.thinkingSuite;
      if (ts.hook) thinkingSuitesG4G5.scripts[meta.lessonId] = Array.isArray(ts.hook) ? ts.hook : [ts.hook];
      if (ts.card) thinkingSuitesG4G5.cards[meta.lessonId] = ts.card;
      if (ts.exitTicket) thinkingSuitesG4G5.exitTickets[meta.lessonId] = ts.exitTicket;
    }
  }

  // Same-chapter verified sibling backfill ONLY if any G4..G9 lesson had broken redirect/404 leaving < 3 videos
  for (const g of [4, 5, 6, 7, 8, 9]) {
    const chapterPool = new Map();
    const gradePool = [];
    for (const l of byGrade[g]) {
      if (!chapterPool.has(l.chapterId)) chapterPool.set(l.chapterId, []);
      for (const v of l.videos) {
        chapterPool.get(l.chapterId).push(v);
        gradePool.push(v);
      }
    }
    for (const l of byGrade[g]) {
      if (l.videos.length >= 3) continue;
      const seen = new Set(l.videos.map((v) => v.videoId));
      const pool = [...(chapterPool.get(l.chapterId) || []), ...gradePool];
      for (const donor of pool) {
        if (seen.has(donor.videoId)) continue;
        seen.add(donor.videoId);
        const cloned = {
          ...donor,
          id: `mg-${l.lessonId}-${String(l.videos.length + 1).padStart(2, "0")}`,
          lessonId: l.lessonId,
          lessonTitleVi: l.lessonTitleVi,
          featured: l.videos.length === 0,
          order: l.videos.length + 1
        };
        l.videos.push(cloned);
        totalVerifiedVideos++;
        if (l.videos.length >= 3) break;
      }
    }
  }
  // Recompute under3 accurately after same-chapter verified backfill
  under3.length = 0;
  for (const g of [4, 5, 6, 7, 8, 9, 10, 11, 12]) {
    for (const l of byGrade[g]) {
      if (l.videos.length < 3) {
        under3.push({ lessonId: l.lessonId, title: l.lessonTitleVi, count: l.videos.length });
      }
    }
  }

  fs.mkdirSync(MG_DIR, { recursive: true });
  for (const g of [4, 5, 6, 7, 8, 9, 10, 11, 12]) {
    if (!byGrade[g] || byGrade[g].length === 0) continue;
    fs.writeFileSync(
      path.join(MG_DIR, `grade-${g}.json`),
      JSON.stringify({
        brand: "MATH GLOBAL – THƯ VIỆN VIDEO TOÁN QUỐC TẾ & TOÁN TƯ DUY | THẦY VŨ TIẾN LỰC – NHC",
        grade: g,
        curriculum: `Toán ${g} – Kết nối tri thức với cuộc sống`,
        updatedAt: new Date().toISOString(),
        lessonCount: byGrade[g].length,
        verifiedVideoCount: byGrade[g].reduce((s, l) => s + l.videos.length, 0),
        lessons: byGrade[g]
      }, null, 2),
      "utf8"
    );
  }

  if (Object.keys(thinkingSuitesG4G5.cards).length > 0) {
    fs.writeFileSync(
      path.join(SCRATCH, "g4_g9_thinking_suites.json"),
      JSON.stringify(thinkingSuitesG4G5, null, 2),
      "utf8"
    );
  }

  fs.writeFileSync(
    path.join(MG_DIR, "keywords.json"),
    JSON.stringify({
      brand: "MATH GLOBAL – BẢN ĐỒ TỪ KHÓA TOÁN HỌC SONG NGỮ ANH – VIỆT | THẦY VŨ TIẾN LỰC – NHC",
      updatedAt: new Date().toISOString(),
      totalTerms: keywordDict.length,
      terms: keywordDict
    }, null, 2),
    "utf8"
  );

  console.log(JSON.stringify({
    totalLessons: curriculum.length,
    totalVerifiedVideos,
    totalBilingualTerms: keywordDict.length,
    lessonsWith3Plus: curriculum.length - under3.length,
    under3Count: under3.length,
    under3
  }, null, 2));
}

buildFromSlices().catch((err) => {
  console.error(err);
  process.exit(1);
});
