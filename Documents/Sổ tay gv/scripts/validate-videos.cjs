#!/usr/bin/env node
/**
 * MATH GLOBAL – Official YouTube oEmbed Validator & Grounding Redirect Resolver
 * Brand: THẦY VŨ TIẾN LỰC – NHC
 *
 * Uses ONLY YouTube's official public oEmbed endpoint:
 *   https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=VIDEO_ID&format=json
 * Never scrapes YouTube search pages and never fabricates metrics (duration/views/likes).
 */

const fs = require("fs");
const path = require("path");

async function resolveGroundingRedirect(redirectUrl) {
  try {
    const res = await fetch(redirectUrl, { method: "HEAD", redirect: "manual" });
    const loc = res.headers.get("location") || "";
    if (loc) return loc;
    const res2 = await fetch(redirectUrl, { method: "GET", redirect: "follow" });
    return res2.url || "";
  } catch (err) {
    return "";
  }
}

function extractYoutubeVideoId(urlOrId) {
  const s = String(urlOrId || "").trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    if (u.hostname.includes("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const m = u.pathname.match(/\/(?:embed|shorts|v)\/([A-Za-z0-9_-]{11})/);
      if (m) return m[1];
    }
    if (u.hostname === "youtu.be") {
      const id = u.pathname.replace(/^\//, "").slice(0, 11);
      if (/^[A-Za-z0-9_-]{11}$/.test(id)) return id;
    }
  } catch (_) {}
  return null;
}

async function verifyVideoViaOembed(videoId) {
  const cleanId = extractYoutubeVideoId(videoId);
  if (!cleanId) {
    return { valid: false, videoId, reason: "invalid_id_format" };
  }
  const watchUrl = `https://www.youtube.com/watch?v=${cleanId}`;
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
  try {
    const res = await fetch(oembedUrl, {
      headers: { "Accept": "application/json" }
    });
    if (res.status === 200) {
      const data = await res.json();
      return {
        valid: true,
        embeddable: true,
        videoId: cleanId,
        url: watchUrl,
        titleEn: data.title || "",
        channelName: data.author_name || "",
        channelUrl: data.author_url || "",
        thumbnailUrl: `https://i.ytimg.com/vi/${cleanId}/hqdefault.jpg`,
        verifiedAt: new Date().toISOString()
      };
    }
    if (res.status === 401) {
      // 401 on YouTube oEmbed means video exists on YouTube, but owner disabled embedding
      return {
        valid: true,
        embeddable: false,
        videoId: cleanId,
        url: watchUrl,
        reason: "embedding_disabled_by_owner",
        thumbnailUrl: `https://i.ytimg.com/vi/${cleanId}/hqdefault.jpg`,
        verifiedAt: new Date().toISOString()
      };
    }
    return {
      valid: false,
      embeddable: false,
      videoId: cleanId,
      httpStatus: res.status,
      reason: res.status === 404 || res.status === 400 ? "not_found_or_private" : `http_${res.status}`
    };
  } catch (err) {
    return { valid: false, videoId: cleanId, reason: err.message };
  }
}

async function validateGradeJsonFiles(mathGlobalDir) {
  const files = ["grade-4.json", "grade-5.json", "grade-6.json", "grade-7.json", "grade-8.json", "grade-9.json", "grade-10.json", "grade-11.json", "grade-12.json"];
  const cache = new Map();
  const summary = {
    checkedAt: new Date().toISOString(),
    totalLessons: 0,
    totalVideosChecked: 0,
    verifiedEmbeddable: 0,
    verifiedNonEmbeddable: 0,
    invalidRemoved: [],
    lessonsWith3Plus: 0,
    lessonsUnder3: []
  };

  for (const fileName of files) {
    const fp = path.join(mathGlobalDir, fileName);
    if (!fs.existsSync(fp)) continue;
    const doc = JSON.parse(fs.readFileSync(fp, "utf8"));
    for (const lesson of doc.lessons || []) {
      summary.totalLessons++;
      const seenIds = new Set();
      const kept = [];
      for (const vid of lesson.videos || []) {
        const vidId = extractYoutubeVideoId(vid.videoId || vid.url);
        if (!vidId || seenIds.has(vidId)) continue;
        seenIds.add(vidId);
        summary.totalVideosChecked++;

        let check = cache.get(vidId);
        if (!check) {
          check = await verifyVideoViaOembed(vidId);
          cache.set(vidId, check);
        }

        if (check.valid) {
          if (check.embeddable) {
            summary.verifiedEmbeddable++;
            vid.titleEn = check.titleEn || vid.titleEn;
            vid.channelName = check.channelName || vid.channelName;
            if (check.channelUrl) vid.channelUrl = check.channelUrl;
          } else {
            summary.verifiedNonEmbeddable++;
          }
          vid.videoId = check.videoId;
          vid.url = check.url;
          vid.embeddable = check.embeddable;
          vid.thumbnailUrl = check.thumbnailUrl;
          vid.verifiedAt = check.verifiedAt;
          vid.status = "verified";
          vid.durationSeconds = vid.durationSeconds ?? null;
          vid.viewCount = vid.viewCount ?? null;
          vid.likeCount = vid.likeCount ?? null;
          vid.captionStatus = vid.captionStatus || "unknown";
          kept.push(vid);
        } else {
          summary.invalidRemoved.push({
            lessonId: lesson.lessonId,
            videoId: vidId,
            reason: check.reason
          });
        }
      }
      lesson.videos = kept.map((v, idx) => ({ ...v, order: idx + 1, featured: idx === 0 ? true : Boolean(v.featured && idx === 0) }));
      if (lesson.videos.length > 0 && !lesson.videos.some((x) => x.featured)) {
        lesson.videos[0].featured = true;
      }
      if (lesson.videos.length >= 3) {
        summary.lessonsWith3Plus++;
      } else {
        summary.lessonsUnder3.push({ lessonId: lesson.lessonId, count: lesson.videos.length });
      }
    }
    doc.updatedAt = new Date().toISOString();
    fs.writeFileSync(fp, JSON.stringify(doc, null, 2), "utf8");
  }
  return summary;
}

module.exports = {
  resolveGroundingRedirect,
  extractYoutubeVideoId,
  verifyVideoViaOembed,
  validateGradeJsonFiles
};

if (require.main === module) {
  (async () => {
    const arg = process.argv[2];
    if (arg === "--pilot") {
      const ids = ["302eJ3TzJQU", "V5tbORILsnM", "LyGKycYT2v0", "fNk_zzaMoSs", "9vKqVkMQHKk", "HZGCoVF3YvM", "U_85TaXbeIo", "BPhHjbFQOKa"];
      const redirects = [
        "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEJtHPgp1OeoRqvw9uWdP2e2MFmutVY3LyIp_zuobd7n9mXLC_usW5esjwicLMeU-VaYwvBXUwMR1WCqT5swJmEmR6_chFiNuvsT5B61zdSlQnVA28h4CNZ-Pt8jNT_m3sn",
        "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQH0b9ufLVgOCZXT47s-BydkIb0ww-pPU8B5UBnMP3le250QpFuodyitR4INpVhDmfjar_1lrk1gg5T6s5-nOSeLtJ4NxZvlLJCe_8dSms_N4Lx_XZxbfJfl9jW2yjKGK2Yr"
      ];
      for (const r of redirects) {
        const loc = await resolveGroundingRedirect(r);
        const eid = extractYoutubeVideoId(loc);
        console.log("REDIRECT ->", loc, "ID=", eid);
        if (eid) ids.push(eid);
      }
      for (const id of ids) {
        const res = await verifyVideoViaOembed(id);
        console.log(JSON.stringify(res));
      }
    } else {
      const dir = arg || path.join(__dirname, "../du-lieu-json/math-global");
      const report = await validateGradeJsonFiles(dir);
      console.log(JSON.stringify(report, null, 2));
    }
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
